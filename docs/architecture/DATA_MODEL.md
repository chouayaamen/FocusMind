# FocusMind AI — Data Model & Persistence (Phase 3)

| Field | Value |
| --- | --- |
| Phase | 3 — Architecture et conception détaillée |
| Status | **Approved at Gate 3 (owner, 2026-12-25).** Schema v1 design baseline; persistence implementation begins in Phase 7. |
| Date | 2026-12-25 |
| Related | `ARCHITECTURE.md` §4/§6/§8; `EVENT_TAXONOMY.md`; `FOCUS_SCORING_SPEC.md`; ADR-0008; PRD §7/§10/§11; AC-08/AC-09/AC-12 |

## 1. Storage principles

1. **Local-first, single-user:** all persistent data lives in browser **IndexedDB** database **`focusmind`** on the app origin; no backend, no cloud, no sync.
2. **Structured data only:** sessions, domain events, alerts, settings, meta. **No raw frames, images, video, audio blobs, canvas snapshots, face embeddings or landmark dumps** are stored. Observations remain transient in memory/worker.
3. **No fake data as real:** demo/fixture data (if Phase 4 shows any) must use separate clearly labeled records or a separate store/flag and never mix with user sessions; v1 data model contains only real user data plus optional explicit `isDemo` flag if needed. Proposed: `SessionRecord.isDemo?: boolean` default false, never enabled in production paths; demo UI uses labeled in-memory samples only (no persistence) unless Phase 4 approves a dedicated `demo` flag with visible badge. Keep optional `source: 'user' | 'demo'` default `'user'` on SessionRecord for explicit separation.
4. **Typed contracts:** IDs are UUID v4 strings; timestamps are Unix epoch milliseconds (`number`, UTC); durations are integer/number milliseconds; score/config versions are explicit strings for reproducibility.
5. **Transactions and invariants:** session + events + alerts are written/updated in transactions; delete operations cascade; records never contain dangling references after successful operations. IndexedDB schema version is managed by versioned migrations; export includes its own schema version.

---

## 2. IndexedDB schema v1

- **Database name:** `focusmind`
- **Initial version:** `1`
- **Object stores / indexes:**

| Object store | Key path | Indexes | Purpose |
| --- | --- | --- | --- |
| `sessions` | `id` | `by_createdAt` (`createdAt`), `by_startedAt` (`startedAt`), `by_status` (`state`), `by_subjectKey_createdAt` (`['subjectKey','createdAt']`) | Session records with final/current metrics & score |
| `events` | `id` | `by_sessionId` (`sessionId`), `by_session_startedAt` (`['sessionId','startedAt']`), `by_type_startedAt` (`['type','startedAt']`) | Confirmed (and optionally uncertain) domain event records |
| `alerts` | `id` | `by_sessionId` (`sessionId`), `by_session_triggeredAt` (`['sessionId','triggeredAt']`) | Alert delivery records for confirmed events |
| `settings` | `key` | — | Single `SettingsRecord` with `key: 'app'` |
| `meta` | `key` | — | Single metadata record with `key: 'meta'` |

- IndexedDB indexes skip records where the indexed key path evaluates to invalid key (e.g., `startedAt: null` for sessions that never became active); list queries that need all rows sort by `by_createdAt` or full getAll fallback. `getAll()` usage must be bounded/paginated for history if record counts grow.
- No `blobs`/`files` stores; validation test scans persisted record object keys for forbidden media fields (`image`, `frame`, `video`, `audio`, `blob`, `blobData`, `landmarks`, `embedding`, `blendshapes`) — see T-PRIV-04/T-PERSIST-01.

---

## 3. Core persisted types (canonical)

```ts
export type EntityId = string;       // UUID v4
export type TimestampMs = number;    // Unix epoch ms UTC

export type PersistedSessionState =
  | 'starting'
  | 'active'
  | 'paused'
  | 'stopping'
  | 'completed'
  | 'error';

export type SessionEndReason = 'user' | 'interrupted';

export interface SessionDraft {
  subject: string;          // trimmed; 1..60 chars required
  objective?: string;       // trimmed; 0..200 chars optional; stored as '' if omitted? normalize: '' allowed
  plannedDurationMin?: number | null; // integer 1..600 or null
}

export interface SessionErrorSnapshot {
  code: AppErrorCode;
  message: string;
  recoverable: boolean;
  occurredAt: TimestampMs;
  context?: Record<string, string | number | boolean>;
}

export interface SessionConfigSnapshot {
  configVersion: string;              // e.g. 'config-v1'
  appVersion: string;
  temporal: TemporalConfig;           // from EVENT_TAXONOMY.md (canonical type there)
  focusScore: FocusScoreConfig;       // from FOCUS_SCORING_SPEC.md (canonical type there)
  alerts: AlertsConfig;               // from EVENT_TAXONOMY.md §6 (canonical type there)
}

export interface SessionRecord {
  id: EntityId;
  state: PersistedSessionState;
  source: 'user' | 'demo';            // production paths always 'user'; demo must be labeled
  draft: SessionDraft;
  subjectKey: string;                 // draft.subject.trim().toLocaleLowerCase() for filtering
  createdAt: TimestampMs;
  updatedAt: TimestampMs;
  startedAt: TimestampMs | null;      // first time session entered active; null if never active
  endedAt: TimestampMs | null;        // completion/error/stop boundary when closed
  activeMs: number;                   // accumulated active monitoring time (monotonic deltas)
  pausedMs: number;                   // accumulated paused time
  endReason: SessionEndReason | null; // set when state='completed' (user or interrupted recovery)
  recoveredAt: TimestampMs | null;    // set when reconstructed on startup after crash/reload
  error: SessionErrorSnapshot | null; // relevant for state='error' records
  configSnapshot: SessionConfigSnapshot; // immutable per-session thresholds/weights/alerts settings
  metrics: SessionMetrics;            // current/last computed metrics + score
  lastCheckpointAt: TimestampMs | null;
  appVersion: string;
}
```

### 3.1 Session metrics and score reference

`SessionMetrics` is persisted inside each `SessionRecord` and updated on checkpoints/completion:

```ts
export interface EventCounts {
  face_absent: number;
  eyes_closed_prolonged: number;
  phone_detected: number;
  head_orientation_changed: number;
}

export interface SessionMetrics {
  activeMs: number;
  pausedMs: number;
  faceObservedMs: number;         // active ms with valid face observation (see FOCUS_SCORING_SPEC §2)
  faceAbsentMs: number;           // total confirmed face_absent durations within active intervals
  faceCoverageRatio: number | null; // faceObservedMs / activeMs when activeMs>0 else null
  phoneDetectedMs: number;        // total confirmed phone_detected interval durations within active time
  prolongedEyesClosedMs: number;  // total confirmed eyes_closed_prolonged durations within active time
  eventCounts: EventCounts;       // counts of confirmed events (uncertain excluded)
  alertCount: number;             // count of AlertRecord issued for this session
  framesCaptured: number;
  framesSkippedBackpressure: number;
  staleObservations: number;
  workerErrors: number;
  score: FocusScoreResult;        // defined in FOCUS_SCORING_SPEC.md (value|null, breakdown, version, computedAt)
  computedAt: TimestampMs;
}
```

`metrics.score.score` is `null` when `status === 'insufficient_data'`; reports must show “Données insuffisantes” rather than a number in that case. All durations are clamped to `[0, activeMs]` where overlapping/monotonic anomalies would otherwise produce negative or overcounting values.

### 3.2 Settings

```ts
export interface SettingsRecord {
  key: 'app';
  schemaVersion: 1;
  updatedAt: TimestampMs;
  settings: AppSettings;
}

export interface AppSettings {
  camera: {
    preferredDeviceId: string | null; // null = default/auto selection
  };
  vision: TemporalConfig;             // canonical definition in EVENT_TAXONOMY.md §5 (includes analysisIntervalMs, thresholds)
  focusScore: FocusScoreConfig;       // canonical definition in FOCUS_SCORING_SPEC.md §4
  alerts: AlertsConfig;               // canonical definition in EVENT_TAXONOMY.md §6
  privacy: {
    retentionDays: number | null;     // null = keep until manual deletion (default); integer >= 7 when enabled
  };
  sampler: {
    sampleMaxDimension: number;       // default 640, range 320..1280
    staleObservationThresholdMs: number; // default 1000
    observationGapResetMs: number;    // default 1000
  };
}
```

- Canonical config types/defaults live in `EVENT_TAXONOMY.md` (`TemporalConfig`, `AlertsConfig`, thresholds) and `FOCUS_SCORING_SPEC.md` (`FocusScoreConfig`); no duplicate divergent defaults are allowed — Phase 4 implements one `defaultSettings()` based on those tables and tests it.
- UI language preference is not yet in `AppSettings`; OQ-03 remains open. Strings are still routed through i18n keys from Phase 4 so language can be added without schema/data redesign (adding an optional `ui.locale` field later is a schema version/migration decision).
- Settings record is created with defaults on first open if absent. Validation/clamping occurs in `SettingsStore` before `putSettings`; corrupted/invalid stored settings are repaired to defaults with a non-fatal warning logged (no silent data overwrite of sessions).

### 3.3 Metadata

```ts
export interface DbMetaRecord {
  key: 'meta';
  schemaVersion: number;   // mirrors DB version; used for export/migration diagnostics
  createdAt: TimestampMs;
  appVersion: string;
  migratedFrom?: number;
  lastMigrationAt?: TimestampMs;
}
```

### 3.4 Event and alert records
- Event records are exactly the discriminated union `EventRecord` defined in `EVENT_TAXONOMY.md` §3, stored in `events` with `id` key.
- Alert records are `AlertRecord` defined in `EVENT_TAXONOMY.md` §6, stored in `alerts` with `id` key.
- Persistence policy v1: persist **confirmed** events only (`certainty: 'confirmed'`); uncertain candidates are in-memory diagnostics and are not stored. Schema/indexes accept `certainty` so later versions can persist uncertain events if approved; analytics/score/UI must filter `certainty === 'confirmed'` defensively.

---

## 4. Repository contract and queries

```ts
export interface SessionQuery {
  states?: PersistedSessionState[];
  subjectKey?: string;
  fromCreatedAt?: TimestampMs;
  toCreatedAt?: TimestampMs;
  limit?: number;              // default 50, max 500
  offset?: number;
  sort?: 'createdAt_desc' | 'createdAt_asc';
}

export interface PersistenceRepository {
  open(): Promise<void>;
  close(): Promise<void>;
  getDbInfo(): Promise<{ name: string; version: number; schemaVersion: number }>;
  getMeta(): Promise<DbMetaRecord>;

  putSession(session: SessionRecord): Promise<void>;
  getSession(id: EntityId): Promise<SessionRecord | null>;
  listSessions(query?: SessionQuery): Promise<SessionRecord[]>;

  putEvent(event: EventRecord): Promise<void>;
  putEvents(events: EventRecord[]): Promise<void>; // single transaction atomic batch
  listEventsBySession(sessionId: EntityId): Promise<EventRecord[]>;
  listConfirmedEvents(sessionId: EntityId): Promise<EventRecord[]>; // certainty filter defensive

  putAlert(alert: AlertRecord): Promise<void>;
  listAlertsBySession(sessionId: EntityId): Promise<AlertRecord[]>;

  getSettings(): Promise<SettingsRecord>;
  putSettings(settings: SettingsRecord): Promise<void>;

  readExportData(): Promise<ExportBundleV1>;
  deleteSessionCascade(id: EntityId): Promise<void>;
  deleteAllData(): Promise<void>;
  pruneSessionsBefore(cutoff: TimestampMs): Promise<{ deletedSessionIds: EntityId[] }>;
}
```

Implementation notes:
- `readExportData` opens a readonly transaction across `sessions/events/alerts/settings` at a consistent snapshot; sort events by `startedAt`, alerts by `triggeredAt`, sessions by `createdAt`.
- `putEvents` is atomic; updating an active event (start → end/detail updates) uses `putEvent`. Session checkpoint updates use `putSession` in its own readwrite transaction; on every confirmed event `SessionManager` writes event + session checkpoint in one transaction when possible (extend repo method `commitCheckpoint(session, events[])` in Phase 4 if needed; architecture permits adding it).
- Query bounds: `listSessions` paginated; Phase 7 chooses UI pagination/viewport; no unbounded loads in UI. IndexedDB `getAll` only for small known sets (events/alerts per session).
- Repository errors are mapped to `AppError` codes defined in `ARCHITECTURE.md` §8.3; raw DOMExceptions are not leaked to UI. `blocked`/`versionchange` events close the connection cleanly and surface a recoverable session warning.

---

## 5. Schema versioning and migrations

1. **Version source:** `DB_VERSION` constant in persistence code (starts at `1`). On `indexedDB.open(DB_NAME, DB_VERSION)`, `onupgradeneeded` runs an ordered migration list from `oldVersion` to `newVersion` inside the versionchange transaction. Schema v1 creation is migration step `1`: create stores/indexes in §2 and write initial `meta` record.
2. **Migration rules:**
   - One transaction per upgrade; if any step throws, the transaction aborts, the old database remains intact, and the app surfaces `STORAGE_MIGRATION_FAILED` with guidance (export/backup path if available; no silent data loss).
   - Never delete/recreate stores containing user data without an explicit migration that transforms records; never rely on `deleteDatabase` in normal upgrades.
   - Migrations must be idempotent/guarded by `oldVersion` ranges and have fixture tests that seed the previous version and assert records/indexes after upgrade (T-PERSIST-03).
   - Downgrade is unsupported; if an older app opens a newer DB (`VersionError`), surface `STORAGE_OPEN_FAILED` with a clear message and do not delete data.
3. **Record-level evolution:** additive optional fields are preferred within a DB version when backward compatible; breaking field changes require a DB version bump and migration. Exported bundles carry `exportVersion` and `dbSchemaVersion`; no import feature in v1.
4. **Planned migration test matrix (Phase 7):** fresh install v1; v1 → v2 synthetic fixture (created in tests); corrupted/missing meta record repaired; upgrade abort preserves old data; open blocked by another tab handled; versionchange closes connection.

---

## 6. Session lifecycle persistence & multi-tab

- **Creation/checkpoints:** when `SessionManager.start` begins, create `SessionRecord` with `state:'starting'`, `createdAt`, draft, config snapshot, empty metrics, `metrics.score` insufficient; persist. Transition to `active` persists `state`, `startedAt` (first activation), `updatedAt`, checkpoint. During active: checkpoint every **5 s** and on each confirmed event/state change with current `activeMs`, metrics, open event updates. Pause persists `state:'paused'` + activeMs + `pausedMs`; resume returns `starting` then `active` (persist); stop finalizes `state:'completed'`, `endedAt`, `endReason`, metrics + score, and closes open events; error persists `state:'error'` + error snapshot + partial metrics/activeMs. `lastCheckpointAt` updated each checkpoint.
- **Startup recovery (ADR-0010, proposed OQ-07):** `PersistenceRepository.listSessions({ states:['starting','active','paused','stopping'], ...all })` are reconciled by `SessionManager.recoverOnStartup()`:
  - For each non-terminal record: load events; close any active events at `min(updatedAt/lastCheckpointAt, now)`; set `state:'completed'`, `endReason:'interrupted'`, `endedAt = updatedAt` (last known checkpoint time, not now, to avoid counting unobserved time), `recoveredAt = now`; recompute metrics/score from persisted events/intervals/activeMs as of last checkpoint (since observations aren't persisted, score may have less faceObserved precision; recompute using stored metrics counts/durations only; mark `score.coverage`/`recovered` honesty accordingly). Wait: metrics stored at last checkpoint already reflect score at checkpoint; to avoid recalculating from missing observation data, keep stored metrics (computed at last checkpoint) and set `computedAt` unchanged; mark `recoveredAt` and ensure score/disclaimer says recovered. Define in `FOCUS_SCORING_SPEC` metrics persistence policy. Simpler: preserve `metrics` as last checkpoint, close open events (update event endedAt -> adjust corresponding accumulated durations? Last checkpoint metrics may include ongoing event duration only up to checkpoint; closing at updatedAt adds at most tiny delta; recompute metrics using event durations? We can state Phase 7 implements deterministic `recomputeMetrics(session, events, alerts)` from closed events and stored `activeMs`/`faceObserved`? Without faceObserved raw we can't recompute; so store `faceObservedMs` in checkpoint metrics; preserve that value; recompute event duration sums and score using preserved faceObservedMs. Good define in `FOCUS_SCORING_SPEC`.)
  - User sees recovered/interrupted badge; no automatic resume of monitoring. They can delete it.
- **Multi-tab (proposed OQ-28):** one active monitoring session per browser profile. `SessionManager` acquires a cross-tab lock before `starting` (exact mechanism — Web Locks API with `navigator.locks.request('focusmind-active-session', { ifAvailable: true })`, fallback to BroadcastChannel/localStorage check if unavailable; final choice verified Phase 4/7). If lock unavailable: second tab shows “Une session est déjà active dans un autre onglet” and cannot start; can still read history? To avoid concurrent write confusion, second tab enters read-only mode for session persistence (or prompts to close); no silent overwrite. All writes are transactional; settings writes allowed but last-write-wins with updatedAt; sessions/events/alerts writes require lock ownership.
- **Unload/hidden:** auto-pause on hidden tab per ADR-0010 flushes checkpoint; `pagehide` attempts best-effort flush (async IDB not guaranteed); recovery handles worst case.

---

## 7. Export, deletion, retention

### 7.1 Export JSON (v1)

```ts
export interface ExportBundleV1 {
  exportFormat: 'focusmind-export';
  exportVersion: 1;
  exportedAt: TimestampMs;
  appVersion: string;
  dbSchemaVersion: number;
  settings: AppSettings;
  sessions: Array<SessionRecord & { events: EventRecord[]; alerts: AlertRecord[] }>;
}
```

- Produced locally by `PrivacyService.exportAll()` from `PersistenceRepository.readExportData()`; downloaded via `Blob` + temporary `<a download>`; filename e.g. `focusmind-export-YYYYMMDD-HHmmss.json` (local time); no network request, no upload.
- Includes sessions (all states), their events and alerts sorted chronologically, plus settings. **No media, no frames, no observations/landmarks.** Export does not include uncertain/transient observations.
- Import/restore is not in v1 (not requested by PRD; OQ-11 open). Export file contains raw user-entered subject/objective text — UI warns user to store it appropriately.
- Export format is versioned; future additions should remain additive or bump `exportVersion` with a migration/compatibility note.

### 7.2 Deletion
- **Single session:** `deleteSessionCascade(id)` in one readwrite transaction across `sessions/events/alerts`: delete session row, all events with `sessionId`, all alerts with `sessionId`. UI asks confirmation; does not affect settings. Cannot delete currently active/paused session until stopped (end session first). (Proposed OQ-13: allow deleting completed/error sessions.)
- **All data:** `deleteAllData()` clears `sessions`, `events`, `alerts`, `settings`, `meta`, then writes fresh default `SettingsRecord` and `meta` record (schema remains). UI requires explicit confirmation describing that local history/settings will be removed and cannot be undone (exports are user-managed files outside app). Does not clear HTTP cache/PWA assets (not user data); no other app storage exists.
- **Retention (proposed OQ-11):** `privacy.retentionDays` default `null` (keep until manual deletion). If set to an integer ≥ 7, `PrivacyService.applyRetention()` on app startup and after each completed session computes `cutoff = now - retentionDays*86_400_000` and calls `pruneSessionsBefore(cutoff)`, which deletes only sessions with non-null `endedAt < cutoff` and their events/alerts in a transaction. Active/paused/error sessions with null endedAt are not pruned automatically. UI Settings states the policy and shows last prune time? optional.
- **Storage failure:** on `QuotaExceededError`/write failure, show `STORAGE_QUOTA_EXCEEDED`/`STORAGE_WRITE_FAILED` with guidance (export/delete old sessions), do not silently discard session data in memory; keep UI session summary available until stop; never mark session persisted when not.

---

## 8. Data flow / privacy mapping

| Data item | Stored? | Where | Notes |
| --- | --- | --- | --- |
| Camera stream / video frames | ❌ never | — | transient `ImageBitmap` only, closed after worker observation |
| Landmarks / blendshape vectors / pose matrices per frame | ❌ never persisted | — | reduced in worker to eyeBlinkAvg/earAvg/pose-present scalars in observation |
| `FrameObservation` | ❌ not persisted | memory | 4 Hz transient; rejected if stale/obsolete |
| Confirmed `EventRecord` | ✅ | `events` | structured only; details hold aggregate numbers, timestamps, thresholds |
| Uncertain event candidates | ❌ v1 | memory only | no alerts/score; future optional |
| `SessionRecord` + `SessionMetrics` + `FocusScoreResult` | ✅ | `sessions` | no media; score breakdown & config snapshot |
| `AlertRecord` | ✅ | `alerts` | delivery statuses only |
| `SettingsRecord` | ✅ | `settings` | thresholds, alerts, retention, preferred camera ID |
| Export JSON | user file only | user download | no upload/import in v1 |
| Telemetry/analytics | ❌ none | — | runtime CSP/network guard blocks MediaPipe odml logger |

---

## 9. Gate 3 approval items for this document

- Store/index names and record shapes above (schema v1).
- Default retention policy (`null` = keep until manual deletion; optional integer days) — proposed OQ-11.
- Export bundle v1 (JSON all data; no media; no import) — proposed OQ-11.
- Single-session cascade delete + delete-all semantics.
- Startup recovery behavior for non-terminal sessions (with ADR-0010/OQ-07).
- Single-active-session cross-tab policy (proposed OQ-28; exact lock API verified Phase 4/7).
- Persist confirmed events only in v1; uncertain candidates in-memory only.

## 10. Phase 7 implementation notes (2026-12-25)

- **Repository additions:** `listSubjects()` (distinct normalized subject options/counts for UI filters, cursor scan without loading all sessions) and `commitCheckpoint(session, events, alerts)` (single readwrite transaction for session + events + alerts) implement the extension permitted in §4; all §4 methods remain implemented.
- **Canonical record shape:** `SessionConfigSnapshot` keeps the Gate 6 consolidated shape (gap/stale timing only in `vision: TemporalConfig`, `sampler` only `sampleMaxDimension`). `SettingsRecord.settings` stores the validated `AppSettings` with `updatedAt` mirrored on the record.
- **Database bootstrap:** `open()` creates defaults when `settings` is absent and repairs missing/invalid `meta`; a `starting` record whose `startedAt` is `null` may be removed by `deleteSessionCascade` so cancelling an initial start leaves no empty session in history. Other non-terminal sessions reject deletion with `SESSION_INVALID_TRANSITION`. `error` records are terminal with an `endedAt` and are therefore eligible for retention pruning.
- **Startup recovery:** `endedAt = min(now, lastCheckpointAt ?? updatedAt)`; open events close at that boundary; checkpointed `activeMs`/`pausedMs`/`faceObservedMs`/counters are preserved; durations and score are recomputed from closed events with `configSnapshot.focusScore` (`computedAt = boundary`); `recoveredAt = now`; no unobserved time is added. Recovery is skipped when another tab owns the active-session lock.
- **Analytics period anchor:** daily/weekly aggregation groups closed sessions by local `createdAt` (consistent with `by_createdAt`/`fromCreatedAt`/`toCreatedAt`); ISO weeks start Monday local time. `createdAt` is the local period anchor; see `research/technical-discovery/PHASE7_VALIDATION.md` §2.
- **Retention/export/delete:** retention prunes terminal (`completed`/`error`) sessions with non-null `endedAt < cutoff`; export stays JSON v1 with no media and no import; delete-all is rejected while a session is in progress. JSON filename is `focusmind-export-YYYYMMDD-HHmmss.json` local time.
