import type { AlertRecord } from './alerts';
import type { EventRecord } from './events';
import { createAppError, type AppErrorCode } from './errors';
import type { SessionMetrics } from './session-metrics';
import type { AppSettings, SessionConfigSnapshot } from './settings';
import type { SessionDraft, SessionEndReason } from './session';
import type { TimestampMs } from './vision';

export const DB_NAME = 'focusmind';
export const DB_VERSION = 1;
export const EXPORT_FORMAT = 'focusmind-export' as const;
export const EXPORT_VERSION = 1 as const;

export type PersistedSessionState =
  'starting' | 'active' | 'paused' | 'stopping' | 'completed' | 'error';

export type SessionSource = 'user' | 'demo';

export interface SessionErrorSnapshot {
  code: AppErrorCode;
  message: string;
  recoverable: boolean;
  occurredAt: TimestampMs;
  context?: Record<string, string | number | boolean>;
}

/** Canonical persisted session record (DATA_MODEL.md §3). */
export interface SessionRecord {
  id: string;
  state: PersistedSessionState;
  source: SessionSource;
  draft: SessionDraft;
  /** `draft.subject.trim().toLocaleLowerCase('fr')` for subject filtering/indexing. */
  subjectKey: string;
  createdAt: TimestampMs;
  updatedAt: TimestampMs;
  /** First time the session entered `active`; null if it never became active. */
  startedAt: TimestampMs | null;
  /** Completion/error/stop boundary when closed. */
  endedAt: TimestampMs | null;
  activeMs: number;
  pausedMs: number;
  /** Set when state is `completed` (`user` or `interrupted` recovery). */
  endReason: SessionEndReason | null;
  /** Set when reconstructed on startup after a reload/crash. */
  recoveredAt: TimestampMs | null;
  error: SessionErrorSnapshot | null;
  configSnapshot: SessionConfigSnapshot;
  metrics: SessionMetrics;
  lastCheckpointAt: TimestampMs | null;
  appVersion: string;
}

export interface SettingsRecord {
  key: 'app';
  schemaVersion: 1;
  updatedAt: TimestampMs;
  settings: AppSettings;
}

export interface DbMetaRecord {
  key: 'meta';
  schemaVersion: number;
  createdAt: TimestampMs;
  appVersion: string;
  migratedFrom?: number;
  lastMigrationAt?: TimestampMs;
}

export interface ExportBundleV1 {
  exportFormat: typeof EXPORT_FORMAT;
  exportVersion: typeof EXPORT_VERSION;
  exportedAt: TimestampMs;
  appVersion: string;
  dbSchemaVersion: number;
  settings: AppSettings;
  sessions: Array<SessionRecord & { events: EventRecord[]; alerts: AlertRecord[] }>;
}

export interface SessionQuery {
  states?: PersistedSessionState[];
  subjectKey?: string;
  fromCreatedAt?: TimestampMs;
  toCreatedAt?: TimestampMs;
  /** Default 50, capped at 500. */
  limit?: number;
  /** Default 0. */
  offset?: number;
  sort?: 'createdAt_desc' | 'createdAt_asc';
}

export interface SubjectSummary {
  subjectKey: string;
  /** Most recent non-empty display label observed for this subject key. */
  subject: string;
  sessionCount: number;
}

/**
 * Persistence contract (DATA_MODEL.md §4) plus Phase 7 repository extensions:
 * - `listSubjects` supplies distinct subject filter options without loading all sessions into UI memory;
 * - `commitCheckpoint` atomically writes a session record together with its events/alerts.
 */
export interface PersistenceRepository {
  open(): Promise<void>;
  close(): Promise<void>;
  getDbInfo(): Promise<{ name: string; version: number; schemaVersion: number }>;
  getMeta(): Promise<DbMetaRecord>;

  putSession(session: SessionRecord): Promise<void>;
  getSession(id: string): Promise<SessionRecord | null>;
  listSessions(query?: SessionQuery): Promise<SessionRecord[]>;
  listSubjects(): Promise<SubjectSummary[]>;
  commitCheckpoint(
    session: SessionRecord,
    events?: readonly EventRecord[],
    alerts?: readonly AlertRecord[],
  ): Promise<void>;

  putEvent(event: EventRecord): Promise<void>;
  /** Single transaction atomic batch. */
  putEvents(events: EventRecord[]): Promise<void>;
  listEventsBySession(sessionId: string): Promise<EventRecord[]>;
  /** Defensive confirmation filter (`certainty === 'confirmed'`). */
  listConfirmedEvents(sessionId: string): Promise<EventRecord[]>;

  putAlert(alert: AlertRecord): Promise<void>;
  listAlertsBySession(sessionId: string): Promise<AlertRecord[]>;

  getSettings(): Promise<SettingsRecord>;
  putSettings(settings: SettingsRecord): Promise<void>;

  readExportData(): Promise<ExportBundleV1>;
  deleteSessionCascade(id: string): Promise<void>;
  deleteAllData(): Promise<void>;
  pruneSessionsBefore(cutoff: TimestampMs): Promise<{ deletedSessionIds: string[] }>;
}

/** Forbidden raw-media/observation field names that must never appear in persisted records. */
export const FORBIDDEN_MEDIA_KEYS: readonly string[] = [
  'image',
  'frame',
  'video',
  'audio',
  'blob',
  'blobData',
  'landmarks',
  'embedding',
  'blendshapes',
];

const FORBIDDEN_MEDIA_KEY_SET = new Set(FORBIDDEN_MEDIA_KEYS.map((key) => key.toLowerCase()));

/**
 * Recursively searches record keys for forbidden media/observation fields.
 * Returns the dotted path of the first offending key, or null when clean.
 */
export function findForbiddenMediaKey(value: unknown, path = ''): string | null {
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      const found = findForbiddenMediaKey(value[index], `${path}[${index}]`);
      if (found) return found;
    }
    return null;
  }
  if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      const nextPath = path ? `${path}.${key}` : key;
      if (FORBIDDEN_MEDIA_KEY_SET.has(key.toLowerCase())) return nextPath;
      const found = findForbiddenMediaKey(entry, nextPath);
      if (found) return found;
    }
  }
  return null;
}

/** Throws STORAGE_WRITE_FAILED when a record contains forbidden media/observation keys. */
export function assertNoForbiddenMediaFields(value: unknown, label: string): void {
  const found = findForbiddenMediaKey(value);
  if (found) {
    throw createAppError(
      'STORAGE_WRITE_FAILED',
      `Refusing to persist raw media/observation field "${found}" in ${label}.`,
      true,
      { context: { field: found, record: label } },
    );
  }
}

export function toSubjectKey(subject: string): string {
  return subject.trim().toLocaleLowerCase('fr');
}

export function isTerminalPersistedState(state: PersistedSessionState): boolean {
  return state === 'completed' || state === 'error';
}

export function isClosedSession(session: Pick<SessionRecord, 'state'>): boolean {
  return isTerminalPersistedState(session.state);
}

export function isNonTerminalPersistedState(state: PersistedSessionState): boolean {
  return !isTerminalPersistedState(state);
}

/** Defensive runtime check used by the settings store to detect corrupted records. */
export function isSettingsRecordShape(value: unknown): value is SettingsRecord {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<SettingsRecord>;
  if (record.key !== 'app') return false;
  if (record.schemaVersion !== 1) return false;
  if (typeof record.updatedAt !== 'number' || !Number.isFinite(record.updatedAt)) return false;
  return Boolean(record.settings) && typeof record.settings === 'object';
}
