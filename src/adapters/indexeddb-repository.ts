import {
  assertNoForbiddenMediaFields,
  DB_NAME,
  DB_VERSION,
  EXPORT_FORMAT,
  EXPORT_VERSION,
  isNonTerminalPersistedState,
  isSettingsRecordShape,
  type DbMetaRecord,
  type ExportBundleV1,
  type PersistenceRepository,
  type SessionQuery,
  type SessionRecord,
  type SettingsRecord,
  type SubjectSummary,
} from '../domain/persistence';
import type { AlertRecord } from '../domain/alerts';
import { createAppError, type AppError, type AppErrorCode } from '../domain/errors';
import type { EventRecord } from '../domain/events';
import { createDefaultAppSettings } from '../domain/settings';
import type { TimestampMs } from '../domain/vision';
import { APP_VERSION } from '../domain/version';

export interface StorageMigrationContext {
  db: IDBDatabase;
  transaction: IDBTransaction;
  oldVersion: number;
  newVersion: number;
  appVersion: string;
  now: () => TimestampMs;
}

export interface StorageMigration {
  version: number;
  migrate(context: StorageMigrationContext): void;
}

/** Schema v1 (DATA_MODEL.md §2): stores and indexes created in the upgrade transaction. */
export const SCHEMA_V1_MIGRATION: StorageMigration = {
  version: 1,
  migrate({ db }) {
    const sessions = db.createObjectStore('sessions', { keyPath: 'id' });
    sessions.createIndex('by_createdAt', 'createdAt');
    sessions.createIndex('by_startedAt', 'startedAt');
    sessions.createIndex('by_status', 'state');
    sessions.createIndex('by_subjectKey_createdAt', ['subjectKey', 'createdAt']);

    const events = db.createObjectStore('events', { keyPath: 'id' });
    events.createIndex('by_sessionId', 'sessionId');
    events.createIndex('by_session_startedAt', ['sessionId', 'startedAt']);
    events.createIndex('by_type_startedAt', ['type', 'startedAt']);

    const alerts = db.createObjectStore('alerts', { keyPath: 'id' });
    alerts.createIndex('by_sessionId', 'sessionId');
    alerts.createIndex('by_session_triggeredAt', ['sessionId', 'triggeredAt']);

    db.createObjectStore('settings', { keyPath: 'key' });
    db.createObjectStore('meta', { keyPath: 'key' });
  },
};

export const DEFAULT_STORAGE_MIGRATIONS: readonly StorageMigration[] = [SCHEMA_V1_MIGRATION];

export interface IndexedDbRepositoryOptions {
  /** Defaults to global `indexedDB`; pass `null` to simulate unavailable storage. */
  indexedDB?: IDBFactory | null;
  dbName?: string;
  version?: number;
  migrations?: readonly StorageMigration[];
  appVersion?: string;
  now?: () => TimestampMs;
  /** Notified when another connection requests a version change and this connection closes. */
  onVersionChange?: () => void;
}

function errorName(error: unknown): string {
  if (error && typeof error === 'object' && 'name' in error) {
    return String((error as { name?: unknown }).name ?? 'Error');
  }
  return 'Error';
}

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message?: unknown }).message ?? '');
  }
  return String(error ?? '');
}

function isAppError(error: unknown): error is AppError {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'code' in error &&
    'message' in error &&
    'recoverable' in error,
  );
}

/** Maps raw DOMException/IndexedDB failures to typed AppError codes (never leaks DOMExceptions). */
export function mapStorageError(error: unknown, fallbackCode: AppErrorCode): AppError {
  if (isAppError(error)) return error;
  const name = errorName(error);
  const detail = errorMessage(error).slice(0, 200);
  const context = detail ? { detail } : undefined;
  if (name === 'QuotaExceededError') {
    return createAppError(
      'STORAGE_QUOTA_EXCEEDED',
      'Local storage quota exceeded while writing data.',
      true,
      { causeName: name, context },
    );
  }
  if (name === 'VersionError') {
    return createAppError(
      'STORAGE_OPEN_FAILED',
      'The local database was created by a newer application version; downgrade is unsupported.',
      true,
      { causeName: name, context },
    );
  }
  return createAppError(fallbackCode, detail || 'Local storage operation failed.', true, {
    causeName: name,
    ...(context ? { context } : {}),
  });
}

function toInteger(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
}

function assertConfirmedEvents(events: readonly EventRecord[]): void {
  for (const event of events) {
    if (event.certainty !== 'confirmed') {
      throw createAppError(
        'STORAGE_WRITE_FAILED',
        'Only confirmed events can be persisted.',
        true,
        { context: { eventId: event.id, certainty: String(event.certainty) } },
      );
    }
    assertNoForbiddenMediaFields(event, 'event');
  }
}

function assertSessionRecord(session: SessionRecord): void {
  if (!session || typeof session !== 'object' || typeof session.id !== 'string' || !session.id) {
    throw createAppError('STORAGE_WRITE_FAILED', 'Session record is missing an id.', true);
  }
  assertNoForbiddenMediaFields(session, 'session');
}

function sortEvents(events: EventRecord[]): EventRecord[] {
  return events.sort(
    (a, b) => a.startedAt - b.startedAt || a.createdAt - b.createdAt || a.id.localeCompare(b.id),
  );
}

function sortAlerts(alerts: AlertRecord[]): AlertRecord[] {
  return alerts.sort(
    (a, b) =>
      a.triggeredAt - b.triggeredAt || a.createdAt - b.createdAt || a.id.localeCompare(b.id),
  );
}

function isValidMetaRecord(value: unknown): value is DbMetaRecord {
  if (!value || typeof value !== 'object') return false;
  const meta = value as Partial<DbMetaRecord>;
  return (
    meta.key === 'meta' &&
    typeof meta.schemaVersion === 'number' &&
    Number.isFinite(meta.schemaVersion) &&
    typeof meta.createdAt === 'number' &&
    Number.isFinite(meta.createdAt) &&
    typeof meta.appVersion === 'string'
  );
}

function boundRange(
  fromCreatedAt: TimestampMs | undefined,
  toCreatedAt: TimestampMs | undefined,
): IDBKeyRange | undefined {
  const hasFrom = typeof fromCreatedAt === 'number' && Number.isFinite(fromCreatedAt);
  const hasTo = typeof toCreatedAt === 'number' && Number.isFinite(toCreatedAt);
  if (hasFrom && hasTo) return IDBKeyRange.bound(fromCreatedAt, toCreatedAt);
  if (hasFrom) return IDBKeyRange.lowerBound(fromCreatedAt);
  if (hasTo) return IDBKeyRange.upperBound(toCreatedAt);
  return undefined;
}

/**
 * IndexedDB persistence adapter for database `focusmind` (DATA_MODEL.md §2–§7).
 * The sole code that touches IndexedDB in the app; every error is mapped to an AppError code.
 */
export class IndexedDbPersistenceRepository implements PersistenceRepository {
  private readonly idb: IDBFactory | null;
  private readonly dbName: string;
  private readonly version: number;
  private readonly migrations: readonly StorageMigration[];
  private readonly appVersion: string;
  private readonly now: () => TimestampMs;
  private readonly onVersionChange?: () => void;

  private db: IDBDatabase | null = null;
  private opening: Promise<void> | null = null;

  constructor(options: IndexedDbRepositoryOptions = {}) {
    this.idb =
      options.indexedDB !== undefined
        ? options.indexedDB
        : typeof globalThis.indexedDB !== 'undefined'
          ? globalThis.indexedDB
          : null;
    this.dbName = options.dbName ?? DB_NAME;
    this.version = options.version ?? DB_VERSION;
    this.migrations = [...(options.migrations ?? DEFAULT_STORAGE_MIGRATIONS)].sort(
      (a, b) => a.version - b.version,
    );
    this.appVersion = options.appVersion ?? APP_VERSION;
    this.now = options.now ?? (() => Date.now());
    this.onVersionChange = options.onVersionChange;
  }

  async open(): Promise<void> {
    if (this.db) return;
    if (this.opening) return this.opening;
    this.opening = this.openInternal().finally(() => {
      this.opening = null;
    });
    return this.opening;
  }

  async close(): Promise<void> {
    if (this.opening) {
      try {
        await this.opening;
      } catch {
        // Failed opens have no retained connection.
      }
    }
    const db = this.db;
    this.db = null;
    if (db) {
      db.onversionchange = null;
      db.onclose = null;
      db.close();
    }
  }

  async getDbInfo(): Promise<{ name: string; version: number; schemaVersion: number }> {
    const db = this.requireDb();
    const meta = await this.getMeta();
    return { name: this.dbName, version: db.version, schemaVersion: meta.schemaVersion };
  }

  async getMeta(): Promise<DbMetaRecord> {
    const db = this.requireDb();
    return new Promise<DbMetaRecord>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(['meta'], 'readwrite');
      } catch (error) {
        reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
        return;
      }
      let result: DbMetaRecord | null = null;
      let settled = false;
      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        if (result) resolve(result);
        else reject(createAppError('STORAGE_READ_FAILED', 'Metadata record is unavailable.', true));
      };
      tx.onabort = () => {
        if (settled) return;
        settled = true;
        reject(mapStorageError(tx.error, 'STORAGE_READ_FAILED'));
      };
      tx.onerror = () => undefined;
      try {
        const store = tx.objectStore('meta');
        const getReq = store.get('meta');
        getReq.onsuccess = () => {
          const raw = getReq.result;
          if (isValidMetaRecord(raw) && raw.schemaVersion === this.version) {
            result = raw;
            return;
          }
          const repaired: DbMetaRecord = isValidMetaRecord(raw)
            ? { ...raw, schemaVersion: this.version, appVersion: this.appVersion }
            : {
                key: 'meta',
                schemaVersion: this.version,
                createdAt: this.now(),
                appVersion: this.appVersion,
              };
          result = repaired;
          store.put(repaired);
        };
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        if (!settled) {
          settled = true;
          reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
        }
      }
    });
  }

  async putSession(session: SessionRecord): Promise<void> {
    assertSessionRecord(session);
    await this.runTransaction(
      ['sessions'],
      'readwrite',
      (tx) => {
        tx.objectStore('sessions').put(session);
      },
      'STORAGE_WRITE_FAILED',
    );
  }

  async getSession(id: string): Promise<SessionRecord | null> {
    const db = this.requireDb();
    return new Promise<SessionRecord | null>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(['sessions'], 'readonly');
      } catch (error) {
        reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
        return;
      }
      let settled = false;
      let result: SessionRecord | null = null;
      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        resolve(result);
      };
      tx.onabort = () => {
        if (settled) return;
        settled = true;
        reject(mapStorageError(tx.error, 'STORAGE_READ_FAILED'));
      };
      tx.onerror = () => undefined;
      try {
        const req = tx.objectStore('sessions').get(id);
        req.onsuccess = () => {
          result = (req.result as SessionRecord | undefined) ?? null;
        };
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        if (!settled) {
          settled = true;
          reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
        }
      }
    });
  }

  async listSessions(query: SessionQuery = {}): Promise<SessionRecord[]> {
    const db = this.requireDb();
    const limit = Math.min(500, Math.max(1, toInteger(query.limit, 50)));
    const offset = Math.max(0, toInteger(query.offset, 0));
    const sort = query.sort ?? 'createdAt_desc';
    const states = query.states && query.states.length > 0 ? new Set(query.states) : null;
    const subjectKey = query.subjectKey || null;
    const fromCreatedAt =
      typeof query.fromCreatedAt === 'number' && Number.isFinite(query.fromCreatedAt)
        ? query.fromCreatedAt
        : undefined;
    const toCreatedAt =
      typeof query.toCreatedAt === 'number' && Number.isFinite(query.toCreatedAt)
        ? query.toCreatedAt
        : undefined;

    return new Promise<SessionRecord[]>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(['sessions'], 'readonly');
      } catch (error) {
        reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
        return;
      }
      let settled = false;
      const results: SessionRecord[] = [];
      let skipped = 0;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolve(results);
      };
      tx.oncomplete = () => {
        // Cursor may have stopped early when limit was reached.
        finish();
      };
      tx.onabort = () => {
        if (settled) return;
        settled = true;
        reject(mapStorageError(tx.error, 'STORAGE_READ_FAILED'));
      };
      tx.onerror = () => undefined;
      try {
        const index = tx.objectStore('sessions').index('by_createdAt');
        const range = boundRange(fromCreatedAt, toCreatedAt);
        const request = index.openCursor(range, sort === 'createdAt_asc' ? 'next' : 'prev');
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) {
            finish();
            return;
          }
          const session = cursor.value as SessionRecord;
          const matches =
            (!states || states.has(session.state)) &&
            (!subjectKey || session.subjectKey === subjectKey);
          if (matches) {
            if (skipped < offset) {
              skipped += 1;
            } else {
              results.push(session);
              if (results.length >= limit) {
                finish();
                return;
              }
            }
          }
          cursor.continue();
        };
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        if (!settled) {
          settled = true;
          reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
        }
      }
    });
  }

  async listSubjects(): Promise<SubjectSummary[]> {
    const db = this.requireDb();
    return new Promise<SubjectSummary[]>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(['sessions'], 'readonly');
      } catch (error) {
        reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
        return;
      }
      let settled = false;
      const map = new Map<string, SubjectSummary>();
      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        resolve([...map.values()].sort((a, b) => a.subject.localeCompare(b.subject, 'fr')));
      };
      tx.onabort = () => {
        if (settled) return;
        settled = true;
        reject(mapStorageError(tx.error, 'STORAGE_READ_FAILED'));
      };
      tx.onerror = () => undefined;
      try {
        const request = tx
          .objectStore('sessions')
          .index('by_createdAt')
          .openCursor(undefined, 'prev');
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;
          const session = cursor.value as SessionRecord;
          const existing = map.get(session.subjectKey);
          if (existing) existing.sessionCount += 1;
          else {
            map.set(session.subjectKey, {
              subjectKey: session.subjectKey,
              subject: session.draft.subject,
              sessionCount: 1,
            });
          }
          cursor.continue();
        };
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        if (!settled) {
          settled = true;
          reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
        }
      }
    });
  }

  async commitCheckpoint(
    session: SessionRecord,
    events: readonly EventRecord[] = [],
    alerts: readonly AlertRecord[] = [],
  ): Promise<void> {
    assertSessionRecord(session);
    assertConfirmedEvents(events);
    for (const alert of alerts) assertNoForbiddenMediaFields(alert, 'alert');
    await this.runTransaction(
      ['sessions', 'events', 'alerts'],
      'readwrite',
      (tx) => {
        tx.objectStore('sessions').put(session);
        const eventStore = tx.objectStore('events');
        for (const event of events) eventStore.put(event);
        const alertStore = tx.objectStore('alerts');
        for (const alert of alerts) alertStore.put(alert);
      },
      'STORAGE_WRITE_FAILED',
    );
  }

  async putEvent(event: EventRecord): Promise<void> {
    await this.putEvents([event]);
  }

  async putEvents(events: EventRecord[]): Promise<void> {
    assertConfirmedEvents(events);
    if (events.length === 0) {
      this.requireDb();
      return;
    }
    await this.runTransaction(
      ['events'],
      'readwrite',
      (tx) => {
        const store = tx.objectStore('events');
        for (const event of events) store.put(event);
      },
      'STORAGE_WRITE_FAILED',
    );
  }

  async listEventsBySession(sessionId: string): Promise<EventRecord[]> {
    const db = this.requireDb();
    return new Promise<EventRecord[]>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(['events'], 'readonly');
      } catch (error) {
        reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
        return;
      }
      let settled = false;
      let result: EventRecord[] = [];
      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        resolve(sortEvents(result));
      };
      tx.onabort = () => {
        if (settled) return;
        settled = true;
        reject(mapStorageError(tx.error, 'STORAGE_READ_FAILED'));
      };
      tx.onerror = () => undefined;
      try {
        const req = tx
          .objectStore('events')
          .index('by_sessionId')
          .getAll(IDBKeyRange.only(sessionId));
        req.onsuccess = () => {
          result = Array.isArray(req.result) ? (req.result as EventRecord[]) : [];
        };
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        if (!settled) {
          settled = true;
          reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
        }
      }
    });
  }

  async listConfirmedEvents(sessionId: string): Promise<EventRecord[]> {
    const events = await this.listEventsBySession(sessionId);
    return events.filter((event) => event.certainty === 'confirmed');
  }

  async putAlert(alert: AlertRecord): Promise<void> {
    assertNoForbiddenMediaFields(alert, 'alert');
    await this.runTransaction(
      ['alerts'],
      'readwrite',
      (tx) => {
        tx.objectStore('alerts').put(alert);
      },
      'STORAGE_WRITE_FAILED',
    );
  }

  async listAlertsBySession(sessionId: string): Promise<AlertRecord[]> {
    const db = this.requireDb();
    return new Promise<AlertRecord[]>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(['alerts'], 'readonly');
      } catch (error) {
        reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
        return;
      }
      let settled = false;
      let result: AlertRecord[] = [];
      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        resolve(sortAlerts(result));
      };
      tx.onabort = () => {
        if (settled) return;
        settled = true;
        reject(mapStorageError(tx.error, 'STORAGE_READ_FAILED'));
      };
      tx.onerror = () => undefined;
      try {
        const req = tx
          .objectStore('alerts')
          .index('by_sessionId')
          .getAll(IDBKeyRange.only(sessionId));
        req.onsuccess = () => {
          result = Array.isArray(req.result) ? (req.result as AlertRecord[]) : [];
        };
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        if (!settled) {
          settled = true;
          reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
        }
      }
    });
  }

  async getSettings(): Promise<SettingsRecord> {
    const db = this.requireDb();
    return new Promise<SettingsRecord>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(['settings'], 'readwrite');
      } catch (error) {
        reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
        return;
      }
      let settled = false;
      let result: SettingsRecord | null = null;
      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        if (result) resolve(result);
        else reject(createAppError('STORAGE_READ_FAILED', 'Settings record is unavailable.', true));
      };
      tx.onabort = () => {
        if (settled) return;
        settled = true;
        reject(mapStorageError(tx.error, 'STORAGE_READ_FAILED'));
      };
      tx.onerror = () => undefined;
      try {
        const store = tx.objectStore('settings');
        const getReq = store.get('app');
        getReq.onsuccess = () => {
          const raw = getReq.result;
          if (isSettingsRecordShape(raw)) {
            result = raw;
            return;
          }
          const now = this.now();
          const created: SettingsRecord = {
            key: 'app',
            schemaVersion: 1,
            updatedAt: now,
            settings: { ...createDefaultAppSettings(), updatedAt: now },
          };
          store.put(created);
          result = created;
        };
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        if (!settled) {
          settled = true;
          reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
        }
      }
    });
  }

  async putSettings(settings: SettingsRecord): Promise<void> {
    if (!settings || settings.key !== 'app' || settings.schemaVersion !== 1) {
      throw createAppError(
        'STORAGE_WRITE_FAILED',
        'Settings record must use key "app" and schemaVersion 1.',
        true,
      );
    }
    assertNoForbiddenMediaFields(settings, 'settings');
    await this.runTransaction(
      ['settings'],
      'readwrite',
      (tx) => {
        tx.objectStore('settings').put(settings);
      },
      'STORAGE_WRITE_FAILED',
    );
  }

  async readExportData(): Promise<ExportBundleV1> {
    const db = this.requireDb();
    return new Promise<ExportBundleV1>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(['sessions', 'events', 'alerts', 'settings', 'meta'], 'readonly');
      } catch (error) {
        reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
        return;
      }
      let settled = false;
      let sessions: SessionRecord[] = [];
      let events: EventRecord[] = [];
      let alerts: AlertRecord[] = [];
      let settings: SettingsRecord | null = null;
      let meta: DbMetaRecord | null = null;

      const fail = (error: unknown) => {
        if (settled) return;
        settled = true;
        reject(mapStorageError(error, 'STORAGE_READ_FAILED'));
      };
      tx.oncomplete = () => {
        if (settled) return;
        if (!settings || !isSettingsRecordShape(settings)) {
          fail(createAppError('STORAGE_READ_FAILED', 'Settings record is unavailable.', true));
          return;
        }
        const sessionsSorted = [...sessions].sort(
          (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id),
        );
        const eventsBySession = new Map<string, EventRecord[]>();
        for (const event of events) {
          const list = eventsBySession.get(event.sessionId) ?? [];
          list.push(event);
          eventsBySession.set(event.sessionId, list);
        }
        const alertsBySession = new Map<string, AlertRecord[]>();
        for (const alert of alerts) {
          const list = alertsBySession.get(alert.sessionId) ?? [];
          list.push(alert);
          alertsBySession.set(alert.sessionId, list);
        }
        const bundle: ExportBundleV1 = {
          exportFormat: EXPORT_FORMAT,
          exportVersion: EXPORT_VERSION,
          exportedAt: this.now(),
          appVersion: this.appVersion,
          dbSchemaVersion: isValidMetaRecord(meta) ? meta.schemaVersion : this.version,
          settings: settings.settings,
          sessions: sessionsSorted.map((session) => ({
            ...session,
            events: sortEvents(eventsBySession.get(session.id) ?? []),
            alerts: sortAlerts(alertsBySession.get(session.id) ?? []),
          })),
        };
        settled = true;
        resolve(bundle);
      };
      tx.onabort = () => fail(tx.error);
      tx.onerror = () => undefined;
      try {
        const sReq = tx.objectStore('sessions').getAll();
        sReq.onsuccess = () => {
          sessions = Array.isArray(sReq.result) ? (sReq.result as SessionRecord[]) : [];
        };
        const eReq = tx.objectStore('events').getAll();
        eReq.onsuccess = () => {
          events = Array.isArray(eReq.result) ? (eReq.result as EventRecord[]) : [];
        };
        const aReq = tx.objectStore('alerts').getAll();
        aReq.onsuccess = () => {
          alerts = Array.isArray(aReq.result) ? (aReq.result as AlertRecord[]) : [];
        };
        const stReq = tx.objectStore('settings').get('app');
        stReq.onsuccess = () => {
          settings = (stReq.result as SettingsRecord | undefined) ?? null;
        };
        const mReq = tx.objectStore('meta').get('meta');
        mReq.onsuccess = () => {
          meta = (mReq.result as DbMetaRecord | undefined) ?? null;
        };
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        fail(error);
      }
    });
  }

  async deleteSessionCascade(id: string): Promise<void> {
    const db = this.requireDb();
    await new Promise<void>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(['sessions', 'events', 'alerts'], 'readwrite');
      } catch (error) {
        reject(mapStorageError(error, 'STORAGE_DELETE_FAILED'));
        return;
      }
      let settled = false;
      let explicitError: AppError | null = null;
      const finish = (callback: () => void) => {
        if (settled) return;
        settled = true;
        callback();
      };
      tx.oncomplete = () => finish(() => resolve());
      tx.onabort = () =>
        finish(() => reject(explicitError ?? mapStorageError(tx.error, 'STORAGE_DELETE_FAILED')));
      tx.onerror = () => undefined;
      try {
        const sessionStore = tx.objectStore('sessions');
        const eventStore = tx.objectStore('events');
        const alertStore = tx.objectStore('alerts');
        const getReq = sessionStore.get(id);
        getReq.onsuccess = () => {
          const session = getReq.result as SessionRecord | undefined;
          if (
            session &&
            isNonTerminalPersistedState(session.state) &&
            !(session.state === 'starting' && session.startedAt === null)
          ) {
            explicitError = createAppError(
              'SESSION_INVALID_TRANSITION',
              'Cannot delete a session that is still in progress.',
              true,
              { context: { sessionId: id, reason: 'session_not_terminal' } },
            );
            try {
              tx.abort();
            } catch {
              // ignore
            }
            return;
          }
          const range = IDBKeyRange.only(id);
          const eventKeysReq = eventStore.index('by_sessionId').getAllKeys(range);
          eventKeysReq.onsuccess = () => {
            const keys = Array.isArray(eventKeysReq.result) ? eventKeysReq.result : [];
            for (const key of keys) eventStore.delete(key as IDBValidKey);
          };
          const alertKeysReq = alertStore.index('by_sessionId').getAllKeys(range);
          alertKeysReq.onsuccess = () => {
            const keys = Array.isArray(alertKeysReq.result) ? alertKeysReq.result : [];
            for (const key of keys) alertStore.delete(key as IDBValidKey);
          };
          sessionStore.delete(id);
        };
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        finish(() => reject(mapStorageError(error, 'STORAGE_DELETE_FAILED')));
      }
    });
  }

  async deleteAllData(): Promise<void> {
    const db = this.requireDb();
    await new Promise<void>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(['sessions', 'events', 'alerts', 'settings', 'meta'], 'readwrite');
      } catch (error) {
        reject(mapStorageError(error, 'STORAGE_DELETE_FAILED'));
        return;
      }
      let settled = false;
      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      tx.onabort = () => {
        if (settled) return;
        settled = true;
        reject(mapStorageError(tx.error, 'STORAGE_DELETE_FAILED'));
      };
      tx.onerror = () => undefined;
      try {
        tx.objectStore('sessions').clear();
        tx.objectStore('events').clear();
        tx.objectStore('alerts').clear();
        tx.objectStore('settings').clear();
        tx.objectStore('meta').clear();
        const now = this.now();
        const freshSettings: SettingsRecord = {
          key: 'app',
          schemaVersion: 1,
          updatedAt: now,
          settings: { ...createDefaultAppSettings(), updatedAt: now },
        };
        const freshMeta: DbMetaRecord = {
          key: 'meta',
          schemaVersion: this.version,
          createdAt: now,
          appVersion: this.appVersion,
        };
        tx.objectStore('settings').put(freshSettings);
        tx.objectStore('meta').put(freshMeta);
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        if (!settled) {
          settled = true;
          reject(mapStorageError(error, 'STORAGE_DELETE_FAILED'));
        }
      }
    });
  }

  async pruneSessionsBefore(cutoff: TimestampMs): Promise<{ deletedSessionIds: string[] }> {
    if (typeof cutoff !== 'number' || !Number.isFinite(cutoff)) {
      throw createAppError('STORAGE_DELETE_FAILED', 'Invalid retention cutoff timestamp.', true);
    }
    const db = this.requireDb();
    return new Promise<{ deletedSessionIds: string[] }>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(['sessions', 'events', 'alerts'], 'readwrite');
      } catch (error) {
        reject(mapStorageError(error, 'STORAGE_DELETE_FAILED'));
        return;
      }
      let settled = false;
      const deleted: string[] = [];
      let resultReady = false;
      const finishSuccess = () => {
        if (settled || !resultReady) return;
        settled = true;
        resolve({ deletedSessionIds: [...deleted].sort((a, b) => a.localeCompare(b)) });
      };
      tx.oncomplete = finishSuccess;
      tx.onabort = () => {
        if (settled) return;
        settled = true;
        reject(mapStorageError(tx.error, 'STORAGE_DELETE_FAILED'));
      };
      tx.onerror = () => undefined;
      try {
        const sessionStore = tx.objectStore('sessions');
        const eventStore = tx.objectStore('events');
        const alertStore = tx.objectStore('alerts');
        const request = sessionStore.openCursor();
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) {
            resultReady = true;
            return;
          }
          const session = cursor.value as SessionRecord;
          if (
            (session.state === 'completed' || session.state === 'error') &&
            session.endedAt !== null &&
            session.endedAt < cutoff
          ) {
            deleted.push(session.id);
            const range = IDBKeyRange.only(session.id);
            const eventKeysReq = eventStore.index('by_sessionId').getAllKeys(range);
            eventKeysReq.onsuccess = () => {
              const keys = Array.isArray(eventKeysReq.result) ? eventKeysReq.result : [];
              for (const key of keys) eventStore.delete(key as IDBValidKey);
            };
            const alertKeysReq = alertStore.index('by_sessionId').getAllKeys(range);
            alertKeysReq.onsuccess = () => {
              const keys = Array.isArray(alertKeysReq.result) ? alertKeysReq.result : [];
              for (const key of keys) alertStore.delete(key as IDBValidKey);
            };
            sessionStore.delete(session.id);
          }
          cursor.continue();
        };
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        if (!settled) {
          settled = true;
          reject(mapStorageError(error, 'STORAGE_DELETE_FAILED'));
        }
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------------

  private async openInternal(): Promise<void> {
    if (!this.idb) {
      throw createAppError(
        'STORAGE_UNAVAILABLE',
        'IndexedDB is not available in this browser/context.',
        true,
      );
    }
    const factory = this.idb;
    await new Promise<void>((resolve, reject) => {
      let request: IDBOpenDBRequest;
      try {
        request = factory.open(this.dbName, this.version);
      } catch (error) {
        reject(mapStorageError(error, 'STORAGE_OPEN_FAILED'));
        return;
      }
      let settled = false;
      let blocked = false;
      let migrationError: unknown = null;
      let bootstrapError: unknown = null;

      request.onupgradeneeded = (event) => {
        const oldVersion = event.oldVersion;
        const newVersion = this.version;
        const transaction = request.transaction;
        if (!transaction) return;
        const db = request.result;
        try {
          const ordered = this.migrations
            .filter(
              (migration) => migration.version > oldVersion && migration.version <= newVersion,
            )
            .sort((a, b) => a.version - b.version);
          for (const migration of ordered) {
            migration.migrate({
              db,
              transaction,
              oldVersion,
              newVersion,
              appVersion: this.appVersion,
              now: this.now,
            });
          }
          const metaStore = transaction.objectStore('meta');
          const getMetaReq = metaStore.get('meta');
          getMetaReq.onsuccess = () => {
            const previous = isValidMetaRecord(getMetaReq.result) ? getMetaReq.result : undefined;
            const now = this.now();
            const next: DbMetaRecord = {
              key: 'meta',
              schemaVersion: newVersion,
              createdAt: previous?.createdAt ?? now,
              appVersion: this.appVersion,
              ...(oldVersion > 0 ? { migratedFrom: oldVersion, lastMigrationAt: now } : {}),
            };
            metaStore.put(next);
          };
        } catch (error) {
          migrationError = error;
          try {
            transaction.abort();
          } catch {
            // ignore
          }
        }
      };

      request.onblocked = () => {
        blocked = true;
        if (settled) return;
        settled = true;
        reject(
          createAppError(
            'STORAGE_OPEN_FAILED',
            'The local database upgrade is blocked by another open tab.',
            true,
            { context: { reason: 'blocked' } },
          ),
        );
      };

      request.onerror = () => {
        if (settled) return;
        settled = true;
        if (migrationError) {
          reject(
            createAppError(
              'STORAGE_MIGRATION_FAILED',
              'Local database migration failed; existing data was preserved.',
              true,
              {
                causeName: errorName(migrationError),
                context: { detail: errorMessage(migrationError).slice(0, 200) },
              },
            ),
          );
          return;
        }
        reject(mapStorageError(request.error, 'STORAGE_OPEN_FAILED'));
      };

      request.onsuccess = () => {
        const db = request.result;
        if (settled || blocked) {
          db.close();
          return;
        }
        this.attachDb(db);
        this.ensureBootstrapRecords()
          .then(() => {
            if (settled) return;
            settled = true;
            resolve();
          })
          .catch((error) => {
            bootstrapError = error;
            this.db = null;
            db.onversionchange = null;
            db.onclose = null;
            db.close();
            if (settled) return;
            settled = true;
            reject(mapStorageError(bootstrapError, 'STORAGE_OPEN_FAILED'));
          });
      };
    });
  }

  private attachDb(db: IDBDatabase): void {
    this.db = db;
    db.onversionchange = () => {
      db.close();
      if (this.db === db) this.db = null;
      this.onVersionChange?.();
    };
    db.onclose = () => {
      if (this.db === db) this.db = null;
    };
  }

  private async ensureBootstrapRecords(): Promise<void> {
    const db = this.requireDb();
    await new Promise<void>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(['settings', 'meta'], 'readwrite');
      } catch (error) {
        reject(mapStorageError(error, 'STORAGE_OPEN_FAILED'));
        return;
      }
      let settled = false;
      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      tx.onabort = () => {
        if (settled) return;
        settled = true;
        reject(mapStorageError(tx.error, 'STORAGE_OPEN_FAILED'));
      };
      tx.onerror = () => undefined;
      try {
        const settingsStore = tx.objectStore('settings');
        const metaStore = tx.objectStore('meta');
        const settingsGet = settingsStore.get('app');
        settingsGet.onsuccess = () => {
          if (!isSettingsRecordShape(settingsGet.result)) {
            const now = this.now();
            const created: SettingsRecord = {
              key: 'app',
              schemaVersion: 1,
              updatedAt: now,
              settings: { ...createDefaultAppSettings(), updatedAt: now },
            };
            settingsStore.put(created);
          }
        };
        const metaGet = metaStore.get('meta');
        metaGet.onsuccess = () => {
          const raw = metaGet.result;
          if (isValidMetaRecord(raw) && raw.schemaVersion === this.version) return;
          const repaired: DbMetaRecord = isValidMetaRecord(raw)
            ? { ...raw, schemaVersion: this.version, appVersion: this.appVersion }
            : {
                key: 'meta',
                schemaVersion: this.version,
                createdAt: this.now(),
                appVersion: this.appVersion,
              };
          metaStore.put(repaired);
        };
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        if (!settled) {
          settled = true;
          reject(mapStorageError(error, 'STORAGE_OPEN_FAILED'));
        }
      }
    });
  }

  private requireDb(): IDBDatabase {
    if (!this.db) {
      throw createAppError('STORAGE_UNAVAILABLE', 'Local storage connection is not open.', true, {
        context: { reason: 'not_open' },
      });
    }
    return this.db;
  }

  private async runTransaction(
    stores: string[],
    mode: IDBTransactionMode,
    work: (tx: IDBTransaction) => void,
    fallbackCode: AppErrorCode,
  ): Promise<void> {
    const db = this.requireDb();
    await new Promise<void>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(stores, mode);
      } catch (error) {
        reject(mapStorageError(error, fallbackCode));
        return;
      }
      let settled = false;
      let requestError: unknown = null;
      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      tx.onabort = () => {
        if (settled) return;
        settled = true;
        reject(mapStorageError(requestError ?? tx.error, fallbackCode));
      };
      tx.onerror = (event) => {
        const target = event.target as IDBRequest | IDBTransaction | null;
        if (target && 'error' in target && target.error) requestError = target.error;
      };
      try {
        work(tx);
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // ignore
        }
        if (!settled) {
          settled = true;
          reject(mapStorageError(error, fallbackCode));
        }
      }
    });
  }
}
