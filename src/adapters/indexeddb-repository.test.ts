import { afterEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import {
  DEFAULT_STORAGE_MIGRATIONS,
  IndexedDbPersistenceRepository,
  mapStorageError,
  type StorageMigration,
} from './indexeddb-repository';
import { createAppError } from '../domain/errors';
import {
  DB_NAME,
  DB_VERSION,
  FORBIDDEN_MEDIA_KEYS,
  findForbiddenMediaKey,
  type SessionRecord,
  type SettingsRecord,
} from '../domain/persistence';
import { makeAlertRecord, makeEventRecord, makeSessionRecord } from '../test/persistence-fixtures';

const NOW = new Date(2026, 11, 25, 12, 0, 0).getTime();

function makeRepo(
  factory: IDBFactory,
  options: Partial<ConstructorParameters<typeof IndexedDbPersistenceRepository>[0]> = {},
) {
  return new IndexedDbPersistenceRepository({
    indexedDB: factory,
    now: () => NOW,
    ...options,
  });
}

function openRaw(
  factory: IDBFactory,
  name: string,
  version?: number,
  onUpgrade?: (db: IDBDatabase, tx: IDBTransaction) => void,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = version === undefined ? factory.open(name) : factory.open(name, version);
    request.onupgradeneeded = () => {
      if (request.transaction) onUpgrade?.(request.result, request.transaction);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('raw open blocked'));
  });
}

async function rawPut(factory: IDBFactory, storeName: string, value: unknown): Promise<void> {
  const db = await openRaw(factory, DB_NAME);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([storeName], 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      tx.objectStore(storeName).put(value);
    });
  } finally {
    db.close();
  }
}

function scanKeys(value: unknown, found: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const entry of value) scanKeys(entry, found);
  } else if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      found.push(key.toLowerCase());
      scanKeys(entry, found);
    }
  }
  return found;
}

const openRepos: IndexedDbPersistenceRepository[] = [];

function track(repo: IndexedDbPersistenceRepository): IndexedDbPersistenceRepository {
  openRepos.push(repo);
  return repo;
}

afterEach(async () => {
  for (const repo of openRepos.splice(0)) {
    await repo.close().catch(() => undefined);
  }
});

describe('IndexedDbPersistenceRepository — schema v1 and bootstrap', () => {
  it('creates the focusmind v1 stores/indexes, meta and default settings on a fresh install', async () => {
    const factory = new IDBFactory();
    const repo = track(makeRepo(factory));
    await repo.open();

    expect(await repo.getDbInfo()).toEqual({ name: 'focusmind', version: 1, schemaVersion: 1 });
    expect(await repo.getMeta()).toEqual({
      key: 'meta',
      schemaVersion: 1,
      createdAt: NOW,
      appVersion: '2.0.0',
    });
    const settings = await repo.getSettings();
    expect(settings.key).toBe('app');
    expect(settings.schemaVersion).toBe(1);
    expect(settings.settings.privacy.retentionDays).toBeNull();
    expect(settings.settings.vision.prolongedClosureMs).toBe(1500);
    expect(settings.settings.focusScore.weights).toEqual({ phone: 60, eyes: 40 });

    const raw = await openRaw(factory, DB_NAME);
    try {
      expect(Array.from(raw.objectStoreNames).sort()).toEqual([
        'alerts',
        'events',
        'meta',
        'sessions',
        'settings',
      ]);
      const tx = raw.transaction(['sessions', 'events', 'alerts'], 'readonly');
      expect(Array.from(tx.objectStore('sessions').indexNames).sort()).toEqual([
        'by_createdAt',
        'by_startedAt',
        'by_status',
        'by_subjectKey_createdAt',
      ]);
      expect(Array.from(tx.objectStore('events').indexNames).sort()).toEqual([
        'by_sessionId',
        'by_session_startedAt',
        'by_type_startedAt',
      ]);
      expect(Array.from(tx.objectStore('alerts').indexNames).sort()).toEqual([
        'by_sessionId',
        'by_session_triggeredAt',
      ]);
    } finally {
      raw.close();
    }
  });

  it('rejects opening when IndexedDB is unavailable and maps raw DOMExceptions', async () => {
    const repo = track(new IndexedDbPersistenceRepository({ indexedDB: null }));
    await expect(repo.open()).rejects.toMatchObject({ code: 'STORAGE_UNAVAILABLE' });

    const quota = Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
    expect(mapStorageError(quota, 'STORAGE_WRITE_FAILED')).toMatchObject({
      code: 'STORAGE_QUOTA_EXCEEDED',
      recoverable: true,
    });
    const version = Object.assign(new Error('version'), { name: 'VersionError' });
    expect(mapStorageError(version, 'STORAGE_OPEN_FAILED')).toMatchObject({
      code: 'STORAGE_OPEN_FAILED',
    });
    const generic = Object.assign(new Error('boom'), { name: 'UnknownError' });
    expect(mapStorageError(generic, 'STORAGE_READ_FAILED')).toMatchObject({
      code: 'STORAGE_READ_FAILED',
      message: 'boom',
    });
    const existing = createAppError('STORAGE_DELETE_FAILED', 'delete failed', true);
    expect(mapStorageError(existing, 'STORAGE_READ_FAILED')).toBe(existing);
  });
});

describe('IndexedDbPersistenceRepository — sessions, events, alerts and queries', () => {
  it('persists across close/reopen and lists sessions with filters, sorting and pagination', async () => {
    const factory = new IDBFactory();
    const repo = track(makeRepo(factory));
    await repo.open();
    const day = 86_400_000;
    const sessions: SessionRecord[] = [
      makeSessionRecord({
        id: 's-old',
        draft: { subject: 'Histoire', objective: 'Chronologie', plannedDurationMin: null },
        createdAt: NOW - 4 * day,
        state: 'completed',
      }),
      makeSessionRecord({
        id: 's-active',
        draft: { subject: 'Mathématiques', objective: '', plannedDurationMin: null },
        createdAt: NOW - 3 * day,
        state: 'active',
        startedAt: NOW - 3 * day,
        endedAt: null,
        endReason: null,
      }),
      makeSessionRecord({
        id: 's-error',
        draft: { subject: 'Mathématiques', objective: 'Erreur', plannedDurationMin: null },
        createdAt: NOW - 2 * day,
        state: 'error',
        endReason: null,
        error: {
          code: 'VISION_WORKER_CRASHED',
          message: 'crashed',
          recoverable: true,
          occurredAt: NOW - 2 * day,
        },
      }),
      makeSessionRecord({
        id: 's-new',
        draft: { subject: 'Physique', objective: '', plannedDurationMin: null },
        createdAt: NOW - day,
        state: 'completed',
      }),
    ];
    for (const session of sessions) await repo.putSession(session);
    await repo.close();

    const reopened = track(makeRepo(factory));
    await reopened.open();
    const byId = await reopened.getSession('s-new');
    expect(byId).toMatchObject({
      id: 's-new',
      subjectKey: 'physique',
      state: 'completed',
      metrics: { score: { status: 'available', score: 100 } },
    });
    expect(await reopened.getSession('missing')).toBeNull();

    const all = await reopened.listSessions();
    expect(all.map((session) => session.id)).toEqual(['s-new', 's-error', 's-active', 's-old']);

    const asc = await reopened.listSessions({ sort: 'createdAt_asc' });
    expect(asc.map((session) => session.id)).toEqual(['s-old', 's-active', 's-error', 's-new']);

    const completed = await reopened.listSessions({ states: ['completed'] });
    expect(completed.map((session) => session.id)).toEqual(['s-new', 's-old']);

    const maths = await reopened.listSessions({ subjectKey: 'mathématiques' });
    expect(maths.map((session) => session.id)).toEqual(['s-error', 's-active']);

    const ranged = await reopened.listSessions({
      fromCreatedAt: NOW - 2 * day,
      toCreatedAt: NOW - day,
    });
    expect(ranged.map((session) => session.id)).toEqual(['s-new', 's-error']);

    const page1 = await reopened.listSessions({ limit: 2, offset: 0 });
    const page2 = await reopened.listSessions({ limit: 2, offset: 2 });
    expect(page1.map((session) => session.id)).toEqual(['s-new', 's-error']);
    expect(page2.map((session) => session.id)).toEqual(['s-active', 's-old']);

    const subjects = await reopened.listSubjects();
    expect(subjects).toEqual([
      { subjectKey: 'histoire', subject: 'Histoire', sessionCount: 1 },
      { subjectKey: 'mathématiques', subject: 'Mathématiques', sessionCount: 2 },
      { subjectKey: 'physique', subject: 'Physique', sessionCount: 1 },
    ]);
  });

  it('caps listSessions default limit at 50 rows ordered by createdAt', async () => {
    const factory = new IDBFactory();
    const repo = track(makeRepo(factory));
    await repo.open();
    const raw = await openRaw(factory, DB_NAME);
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = raw.transaction(['sessions'], 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
        for (let index = 0; index < 55; index += 1) {
          tx.objectStore('sessions').put(
            makeSessionRecord({
              id: `bulk-${String(index).padStart(2, '0')}`,
              createdAt: NOW - index * 1_000,
              updatedAt: NOW - index * 1_000,
              lastCheckpointAt: NOW - index * 1_000,
            }),
          );
        }
      });
    } finally {
      raw.close();
    }
    const page = await repo.listSessions();
    expect(page).toHaveLength(50);
    expect(page[0]?.id).toBe('bulk-00');
    expect(page[49]?.id).toBe('bulk-49');
  });

  it('writes events/alerts atomically and filters confirmed events defensively', async () => {
    const factory = new IDBFactory();
    const repo = track(makeRepo(factory));
    await repo.open();
    const session = makeSessionRecord({ id: 'sess-1' });
    await repo.putSession(session);
    const phone1 = makeEventRecord('phone_detected', {
      id: 'evt-phone-1',
      sessionId: 'sess-1',
      startedAt: NOW + 1_000,
      endedAt: NOW + 3_000,
    });
    const phone2 = makeEventRecord('phone_detected', {
      id: 'evt-phone-2',
      sessionId: 'sess-1',
      startedAt: NOW + 500,
      endedAt: NOW + 2_000,
    });
    await repo.putEvents([phone1, phone2]);
    expect((await repo.listEventsBySession('sess-1')).map((event) => event.id)).toEqual([
      'evt-phone-2',
      'evt-phone-1',
    ]);

    // Uncertain event is rejected and an atomic batch writes nothing.
    const uncertain = makeEventRecord('face_absent', {
      id: 'evt-uncertain',
      sessionId: 'sess-1',
      certainty: 'uncertain',
    });
    const valid = makeEventRecord('face_absent', {
      id: 'evt-valid',
      sessionId: 'sess-1',
      startedAt: NOW + 4_000,
    });
    await expect(repo.putEvents([valid, uncertain])).rejects.toMatchObject({
      code: 'STORAGE_WRITE_FAILED',
    });
    expect((await repo.listEventsBySession('sess-1')).map((event) => event.id)).toEqual([
      'evt-phone-2',
      'evt-phone-1',
    ]);

    const alerts = [
      makeAlertRecord({ id: 'alert-2', sessionId: 'sess-1', triggeredAt: NOW + 2_000 }),
      makeAlertRecord({ id: 'alert-1', sessionId: 'sess-1', triggeredAt: NOW + 1_500 }),
    ];
    for (const alert of alerts) await repo.putAlert(alert);
    expect((await repo.listAlertsBySession('sess-1')).map((alert) => alert.id)).toEqual([
      'alert-1',
      'alert-2',
    ]);

    // Defensive confirmation filter: inject an uncertain row directly into the store.
    await rawPut(factory, 'events', { ...valid, id: 'evt-injected', certainty: 'uncertain' });
    const all = await repo.listEventsBySession('sess-1');
    expect(all.map((event) => event.id)).toContain('evt-injected');
    const confirmed = await repo.listConfirmedEvents('sess-1');
    expect(confirmed.map((event) => event.id)).not.toContain('evt-injected');
    expect(confirmed.every((event) => event.certainty === 'confirmed')).toBe(true);
  });

  it('commitCheckpoint writes session + events + alerts in one transaction', async () => {
    const factory = new IDBFactory();
    const repo = track(makeRepo(factory));
    await repo.open();
    const session = makeSessionRecord({ id: 'sess-atomic' });
    const event = makeEventRecord('phone_detected', {
      id: 'evt-atomic',
      sessionId: 'sess-atomic',
      startedAt: NOW + 100,
      endedAt: NOW + 600,
    });
    const alert = makeAlertRecord({
      id: 'alert-atomic',
      sessionId: 'sess-atomic',
      eventId: 'evt-atomic',
      triggeredAt: NOW + 600,
    });
    await repo.commitCheckpoint(session, [event], [alert]);
    expect(await repo.getSession('sess-atomic')).toMatchObject({ id: 'sess-atomic' });
    expect((await repo.listEventsBySession('sess-atomic')).map((item) => item.id)).toEqual([
      'evt-atomic',
    ]);
    expect((await repo.listAlertsBySession('sess-atomic')).map((item) => item.id)).toEqual([
      'alert-atomic',
    ]);

    // Invalid event validation aborts before any write (session update not applied).
    const updatedSession = makeSessionRecord({ id: 'sess-atomic', pausedMs: 99 });
    const uncertain = makeEventRecord('face_absent', { id: 'bad', certainty: 'uncertain' });
    await expect(repo.commitCheckpoint(updatedSession, [uncertain], [])).rejects.toMatchObject({
      code: 'STORAGE_WRITE_FAILED',
    });
    expect((await repo.getSession('sess-atomic'))?.pausedMs).toBe(0);
  });

  it('refuses forbidden media/observation keys recursively and persists only structured records', async () => {
    const factory = new IDBFactory();
    const repo = track(makeRepo(factory));
    await repo.open();
    const session = makeSessionRecord({ id: 'sess-media' });
    await expect(
      repo.putSession({ ...session, frame: 'data:image/png;base64,xxx' } as SessionRecord),
    ).rejects.toMatchObject({ code: 'STORAGE_WRITE_FAILED' });
    const event = makeEventRecord('phone_detected', {
      id: 'evt-media',
      sessionId: 'sess-media',
      details: {
        ...(makeEventRecord('phone_detected', { id: 'base' }).details as object),
        landmarks: [1, 2, 3],
      } as never,
    });
    await expect(repo.putEvent(event)).rejects.toMatchObject({ code: 'STORAGE_WRITE_FAILED' });
    const alert = makeAlertRecord({ id: 'alert-media', sessionId: 'sess-media' });
    await expect(repo.putAlert({ ...alert, blobData: 'xxx' } as never)).rejects.toMatchObject({
      code: 'STORAGE_WRITE_FAILED',
    });
    const settings = await repo.getSettings();
    await expect(
      repo.putSettings({
        ...settings,
        settings: { ...settings.settings, audio: 'raw' },
      } as unknown as SettingsRecord),
    ).rejects.toMatchObject({ code: 'STORAGE_WRITE_FAILED' });

    expect(await repo.getSession('sess-media')).toBeNull();
    const bad = findForbiddenMediaKey({ nested: [{ blendshapes: [] }] });
    expect(bad).toBe('nested[0].blendshapes');
    expect(findForbiddenMediaKey(session)).toBeNull();

    const goodEvent = makeEventRecord('phone_detected', {
      id: 'evt-good',
      sessionId: 'sess-media',
      startedAt: NOW + 100,
      endedAt: NOW + 400,
    });
    const goodAlert = makeAlertRecord({
      id: 'alert-good',
      sessionId: 'sess-media',
      eventId: 'evt-good',
    });
    await repo.commitCheckpoint(session, [goodEvent], [goodAlert]);
    const exported = await repo.readExportData();
    const keys = scanKeys(exported);
    for (const forbidden of FORBIDDEN_MEDIA_KEYS) {
      expect(keys).not.toContain(forbidden.toLowerCase());
    }
    const raw = await openRaw(factory, DB_NAME);
    try {
      expect(Array.from(raw.objectStoreNames)).not.toContain('blobs');
      expect(Array.from(raw.objectStoreNames)).not.toContain('files');
    } finally {
      raw.close();
    }
  });
});

describe('IndexedDbPersistenceRepository — export, deletion and retention', () => {
  it('builds a consistent export bundle with nested sorted events/alerts and settings', async () => {
    const factory = new IDBFactory();
    let now = NOW;
    const repo = track(makeRepo(factory, { now: () => now }));
    await repo.open();
    const eventA = makeEventRecord('face_absent', {
      id: 'evt-a',
      sessionId: 'sess-b',
      startedAt: NOW + 1_000,
      endedAt: NOW + 2_000,
    });
    const eventB = makeEventRecord('phone_detected', {
      id: 'evt-b',
      sessionId: 'sess-b',
      startedAt: NOW + 500,
      endedAt: NOW + 800,
    });
    const alertA = makeAlertRecord({
      id: 'alert-a',
      sessionId: 'sess-b',
      eventId: 'evt-b',
      triggeredAt: NOW + 800,
    });
    await repo.commitCheckpoint(
      makeSessionRecord({ id: 'sess-b', createdAt: NOW + 10_000, activeMs: 60_000 }),
      [eventA, eventB],
      [alertA],
    );
    await repo.putSession(
      makeSessionRecord({ id: 'sess-a', createdAt: NOW - 10_000, activeMs: 60_000 }),
    );
    const settings = await repo.getSettings();
    const changed: SettingsRecord = {
      ...settings,
      updatedAt: NOW + 1,
      settings: { ...settings.settings, privacy: { retentionDays: 30 } },
    };
    await repo.putSettings(changed);
    now = NOW + 50_000;
    const bundle = await repo.readExportData();
    expect(bundle.exportFormat).toBe('focusmind-export');
    expect(bundle.exportVersion).toBe(1);
    expect(bundle.exportedAt).toBe(NOW + 50_000);
    expect(bundle.appVersion).toBe('2.0.0');
    expect(bundle.dbSchemaVersion).toBe(1);
    expect(bundle.settings.privacy.retentionDays).toBe(30);
    expect(bundle.sessions.map((session) => session.id)).toEqual(['sess-a', 'sess-b']);
    expect(bundle.sessions[1]?.events.map((event) => event.id)).toEqual(['evt-b', 'evt-a']);
    expect(bundle.sessions[1]?.alerts.map((alert) => alert.id)).toEqual(['alert-a']);
    expect(bundle.sessions[0]?.events).toEqual([]);
  });

  it('deletes one session cascade, rejects non-terminal sessions and leaves settings intact', async () => {
    const factory = new IDBFactory();
    const repo = track(makeRepo(factory));
    await repo.open();
    const completed = makeSessionRecord({ id: 'sess-done' });
    const active = makeSessionRecord({
      id: 'sess-active',
      state: 'active',
      endedAt: null,
      endReason: null,
    });
    const eventDone = makeEventRecord('phone_detected', {
      id: 'evt-done',
      sessionId: 'sess-done',
    });
    const eventActive = makeEventRecord('phone_detected', {
      id: 'evt-active',
      sessionId: 'sess-active',
    });
    const alertDone = makeAlertRecord({
      id: 'alert-done',
      sessionId: 'sess-done',
      eventId: 'evt-done',
    });
    const alertActive = makeAlertRecord({
      id: 'alert-active',
      sessionId: 'sess-active',
      eventId: 'evt-active',
    });
    await repo.commitCheckpoint(completed, [eventDone], [alertDone]);
    await repo.commitCheckpoint(active, [eventActive], [alertActive]);

    await expect(repo.deleteSessionCascade('sess-active')).rejects.toMatchObject({
      code: 'SESSION_INVALID_TRANSITION',
    });
    expect(await repo.getSession('sess-active')).not.toBeNull();

    await repo.deleteSessionCascade('sess-done');
    expect(await repo.getSession('sess-done')).toBeNull();
    expect(await repo.listEventsBySession('sess-done')).toEqual([]);
    expect(await repo.listAlertsBySession('sess-done')).toEqual([]);
    expect(await repo.getSession('sess-active')).not.toBeNull();
    expect(await repo.listEventsBySession('sess-active')).toHaveLength(1);
    expect(await repo.listAlertsBySession('sess-active')).toHaveLength(1);
    expect((await repo.getSettings()).key).toBe('app');

    // A starting record that never became active can be deleted (cancel initial start).
    const cancelled = makeSessionRecord({
      id: 'sess-cancelled',
      state: 'starting',
      startedAt: null,
      endedAt: null,
      endReason: null,
    });
    await repo.putSession(cancelled);
    await repo.deleteSessionCascade('sess-cancelled');
    expect(await repo.getSession('sess-cancelled')).toBeNull();
  });

  it('clears all stores and writes fresh default settings/meta on deleteAllData', async () => {
    const factory = new IDBFactory();
    let now = NOW;
    const repo = track(makeRepo(factory, { now: () => now }));
    await repo.open();
    const event = makeEventRecord('phone_detected', { id: 'evt-del', sessionId: 'sess-del' });
    const alert = makeAlertRecord({ id: 'alert-del', sessionId: 'sess-del', eventId: 'evt-del' });
    await repo.commitCheckpoint(
      makeSessionRecord({ id: 'sess-del', createdAt: NOW - 1_000 }),
      [event],
      [alert],
    );
    const settings = await repo.getSettings();
    await repo.putSettings({
      ...settings,
      updatedAt: NOW,
      settings: { ...settings.settings, privacy: { retentionDays: 90 } },
    });
    now = NOW + 10_000;
    await repo.deleteAllData();
    expect(await repo.listSessions()).toEqual([]);
    expect(await repo.listEventsBySession('sess-del')).toEqual([]);
    expect(await repo.listAlertsBySession('sess-del')).toEqual([]);
    const freshSettings = await repo.getSettings();
    expect(freshSettings.updatedAt).toBe(NOW + 10_000);
    expect(freshSettings.settings.privacy.retentionDays).toBeNull();
    const freshMeta = await repo.getMeta();
    expect(freshMeta.createdAt).toBe(NOW + 10_000);
    expect(freshMeta.schemaVersion).toBe(1);
    const bundle = await repo.readExportData();
    expect(bundle.sessions).toEqual([]);
  });

  it('prunes only closed sessions older than the cutoff with their events/alerts', async () => {
    const factory = new IDBFactory();
    const repo = track(makeRepo(factory));
    await repo.open();
    const cutoff = NOW;
    const oldCompleted = makeSessionRecord({
      id: 'old-completed',
      createdAt: NOW - 20 * 86_400_000,
      endedAt: NOW - 10 * 86_400_000,
      activeMs: 60_000,
    });
    const oldError = makeSessionRecord({
      id: 'old-error',
      state: 'error',
      endReason: null,
      createdAt: NOW - 20 * 86_400_000,
      endedAt: NOW - 9 * 86_400_000,
      activeMs: 60_000,
    });
    const recent = makeSessionRecord({
      id: 'recent',
      createdAt: NOW - 5 * 86_400_000,
      endedAt: NOW + 3_600_000,
      activeMs: 60_000,
    });
    const active = makeSessionRecord({
      id: 'old-active-orphan',
      state: 'active',
      createdAt: NOW - 30 * 86_400_000,
      startedAt: NOW - 30 * 86_400_000,
      endedAt: null,
      endReason: null,
      activeMs: 60_000,
    });
    for (const session of [oldCompleted, oldError, recent, active]) {
      const event = makeEventRecord('phone_detected', {
        id: `evt-${session.id}`,
        sessionId: session.id,
      });
      const alert = makeAlertRecord({
        id: `alert-${session.id}`,
        sessionId: session.id,
        eventId: event.id,
      });
      await repo.commitCheckpoint(session, [event], [alert]);
    }

    const result = await repo.pruneSessionsBefore(cutoff);
    expect(result.deletedSessionIds).toEqual(['old-completed', 'old-error']);
    expect(await repo.getSession('old-completed')).toBeNull();
    expect(await repo.getSession('old-error')).toBeNull();
    expect(await repo.listEventsBySession('old-completed')).toEqual([]);
    expect(await repo.listAlertsBySession('old-error')).toEqual([]);
    expect(await repo.getSession('recent')).not.toBeNull();
    expect(await repo.getSession('old-active-orphan')).not.toBeNull();
    expect(await repo.listEventsBySession('recent')).toHaveLength(1);
    expect(await repo.listAlertsBySession('recent')).toHaveLength(1);
    await expect(repo.pruneSessionsBefore(Number.NaN)).rejects.toMatchObject({
      code: 'STORAGE_DELETE_FAILED',
    });
  });
});

describe('IndexedDbPersistenceRepository — migrations and connection events', () => {
  it('upgrades v1 → v2 through ordered migrations, preserving records and updating meta', async () => {
    const factory = new IDBFactory();
    let now = NOW;
    const v1 = track(makeRepo(factory, { now: () => now }));
    await v1.open();
    await v1.putSession(makeSessionRecord({ id: 'sess-migrated' }));
    await v1.close();

    const v2Migration: StorageMigration = {
      version: 2,
      migrate({ db, transaction }) {
        db.createObjectStore('notes', { keyPath: 'id' });
        transaction.objectStore('sessions').createIndex('by_appVersion', 'appVersion');
      },
    };
    now = NOW + 60_000;
    const v2 = track(
      makeRepo(factory, {
        version: 2,
        migrations: [...DEFAULT_STORAGE_MIGRATIONS, v2Migration],
        now: () => now,
      }),
    );
    await v2.open();
    expect(await v2.getDbInfo()).toEqual({ name: 'focusmind', version: 2, schemaVersion: 2 });
    expect(await v2.getSession('sess-migrated')).toMatchObject({ id: 'sess-migrated' });
    const meta = await v2.getMeta();
    expect(meta).toMatchObject({
      key: 'meta',
      schemaVersion: 2,
      createdAt: NOW,
      appVersion: '2.0.0',
      migratedFrom: 1,
      lastMigrationAt: NOW + 60_000,
    });
    const raw = await openRaw(factory, DB_NAME);
    try {
      expect(Array.from(raw.objectStoreNames)).toContain('notes');
      const tx = raw.transaction(['sessions'], 'readonly');
      expect(Array.from(tx.objectStore('sessions').indexNames)).toContain('by_appVersion');
    } finally {
      raw.close();
    }
  });

  it('aborts a failing migration, leaves v1 data intact and surfaces STORAGE_MIGRATION_FAILED', async () => {
    const factory = new IDBFactory();
    const v1 = track(makeRepo(factory));
    await v1.open();
    await v1.putSession(makeSessionRecord({ id: 'sess-safe' }));
    await v1.close();

    const failing: StorageMigration = {
      version: 2,
      migrate({ db }) {
        db.createObjectStore('should_not_exist', { keyPath: 'id' });
        throw new Error('synthetic migration failure');
      },
    };
    const broken = track(
      makeRepo(factory, { version: 2, migrations: [...DEFAULT_STORAGE_MIGRATIONS, failing] }),
    );
    await expect(broken.open()).rejects.toMatchObject({ code: 'STORAGE_MIGRATION_FAILED' });

    const reopened = track(makeRepo(factory));
    await reopened.open();
    expect(await reopened.getSession('sess-safe')).toMatchObject({ id: 'sess-safe' });
    expect((await reopened.getMeta()).schemaVersion).toBe(1);
    const raw = await openRaw(factory, DB_NAME);
    try {
      expect(Array.from(raw.objectStoreNames)).not.toContain('should_not_exist');
    } finally {
      raw.close();
    }
  });

  it('surfaces STORAGE_OPEN_FAILED on a newer-version database without deleting data', async () => {
    const factory = new IDBFactory();
    const v2Migration: StorageMigration = {
      version: 2,
      migrate({ db }) {
        db.createObjectStore('notes', { keyPath: 'id' });
      },
    };
    const v2 = track(
      makeRepo(factory, { version: 2, migrations: [...DEFAULT_STORAGE_MIGRATIONS, v2Migration] }),
    );
    await v2.open();
    await v2.putSession(makeSessionRecord({ id: 'sess-newer' }));
    await v2.close();

    const older = track(makeRepo(factory));
    await expect(older.open()).rejects.toMatchObject({
      code: 'STORAGE_OPEN_FAILED',
      causeName: 'VersionError',
    });
    const reopened = track(
      makeRepo(factory, { version: 2, migrations: [...DEFAULT_STORAGE_MIGRATIONS, v2Migration] }),
    );
    await reopened.open();
    expect(await reopened.getSession('sess-newer')).toMatchObject({ id: 'sess-newer' });
  });

  it('repairs missing/corrupted meta and invalid settings records without touching sessions', async () => {
    const factory = new IDBFactory();
    const repo = track(makeRepo(factory));
    await repo.open();
    await repo.putSession(makeSessionRecord({ id: 'sess-keep' }));
    await repo.close();

    // Corrupt meta and settings directly.
    const raw = await openRaw(factory, DB_NAME);
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = raw.transaction(['meta', 'settings'], 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
        tx.objectStore('meta').put({ key: 'meta', schemaVersion: 'broken' });
        tx.objectStore('settings').put({
          key: 'app',
          schemaVersion: 1,
          updatedAt: NOW,
          settings: null,
        });
      });
    } finally {
      raw.close();
    }

    const repaired = track(makeRepo(factory));
    await repaired.open();
    expect(await repaired.getMeta()).toMatchObject({
      key: 'meta',
      schemaVersion: 1,
      createdAt: NOW,
      appVersion: '2.0.0',
    });
    const settings = await repaired.getSettings();
    expect(settings.settings.privacy.retentionDays).toBeNull();
    expect(settings.settings.vision.prolongedClosureMs).toBe(1500);
    expect(await repaired.getSession('sess-keep')).toMatchObject({ id: 'sess-keep' });
  });

  it('rejects STORAGE_OPEN_FAILED when another connection blocks an upgrade, then recovers after it closes', async () => {
    const factory = new IDBFactory();
    const blocker = await openRaw(factory, DB_NAME, 1, (db) => {
      db.createObjectStore('meta', { keyPath: 'key' });
      db.createObjectStore('settings', { keyPath: 'key' });
      db.createObjectStore('sessions', { keyPath: 'id' });
      db.createObjectStore('events', { keyPath: 'id' });
      db.createObjectStore('alerts', { keyPath: 'id' });
    });
    const v2Migration: StorageMigration = {
      version: 2,
      migrate({ db }) {
        db.createObjectStore('notes', { keyPath: 'id' });
      },
    };
    const repo = track(
      makeRepo(factory, { version: 2, migrations: [...DEFAULT_STORAGE_MIGRATIONS, v2Migration] }),
    );
    await expect(repo.open()).rejects.toMatchObject({
      code: 'STORAGE_OPEN_FAILED',
      context: { reason: 'blocked' },
    });
    blocker.close();
    // Allow the blocked upgrade request to settle/close if it proceeded late.
    await new Promise((resolve) => setTimeout(resolve, 10));
    const reopened = track(
      makeRepo(factory, { version: 2, migrations: [...DEFAULT_STORAGE_MIGRATIONS, v2Migration] }),
    );
    await reopened.open();
    expect((await reopened.getDbInfo()).version).toBe(2);
  });

  it('closes the connection and reports it when another context requests a version change', async () => {
    const factory = new IDBFactory();
    const onVersionChange = vi.fn();
    const repo = track(makeRepo(factory, { onVersionChange }));
    await repo.open();
    await repo.putSession(makeSessionRecord({ id: 'sess-before-upgrade' }));

    const newer = await openRaw(factory, DB_NAME, DB_VERSION + 1);
    expect(onVersionChange).toHaveBeenCalledTimes(1);
    await expect(repo.listSessions()).rejects.toMatchObject({ code: 'STORAGE_UNAVAILABLE' });
    expect(Array.from(newer.objectStoreNames)).toContain('sessions');
    newer.close();
  });
});
