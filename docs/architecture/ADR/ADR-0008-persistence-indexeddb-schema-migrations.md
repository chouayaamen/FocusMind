# ADR-0008 — IndexedDB schema v1, migrations, export/delete/retention

- **Status:** Accepted (Gate 3 owner approval, 2026-12-25)
- **Date:** 2026-12-25
- **Deciders:** Project owner, Technical lead

## Context
PRD FR-08/FR-09/FR-11 and AC-08/AC-09/AC-12 require local persistence of sessions/events/statistics, history across reload, export and deletion. NFR-04 mandates IndexedDB as target; privacy rules forbid raw video/image/audio storage. Roadmap Phase 3 requires schema, schema versions, migrations, export and deletion; Phase 7 implements. OQ-11 (retention/export format/import) and OQ-28 (multi-tab/quota) were open; proposed defaults are recorded for Gate 3 approval.

## Decision
- Use a single IndexedDB database **`focusmind`**, initial schema version **1**, with object stores `sessions`, `events`, `alerts`, `settings`, `meta` and indexes as detailed in `docs/architecture/DATA_MODEL.md` §2.
- **Structured data only:** no media blobs, frames, landmarks arrays, embeddings, snapshots or raw observations are persisted. Confirmed events only in v1 (no uncertain events). Records typed canonically in `DATA_MODEL.md` / `EVENT_TAXONOMY.md`; `PersistenceRepository` is the sole adapter that touches IndexedDB.
- **Schema versioning/migrations:** ordered migration steps in one versionchange transaction; migration failure aborts leaving old DB intact and surfaces `STORAGE_MIGRATION_FAILED`; migration tests seed prior-version fixtures (planned Phase 7); no `deleteDatabase` in normal upgrades; future breaking changes require schema version bump + migration; export bundle carries `exportVersion`/`dbSchemaVersion`.
- **Export (v1):** local JSON **`ExportBundleV1`** containing settings, all sessions with nested events + alerts, exportedAt/appVersion/dbSchemaVersion; downloaded locally, no upload; no media/observations; **no import** in v1 (not requested by PRD; revisit if owner wants restore). User warned export contains subject/objective free text.
- **Delete:** single session cascade (`deleteSessionCascade`: session + events + alerts in one transaction; only when not active); delete-all clears stores and resets default settings/meta in one transaction with explicit confirmation. Retention proposed default `null` (keep until manual deletion); if enabled (integer days ≥7), prune only closed sessions with `endedAt < cutoff` and their events/alerts on startup/after session end.
- **Checkpointing/recovery:** SessionManager writes session checkpoint every 5 s + on events/transitions; startup reconciliation finalizes non-terminal records as `completed`/`interrupted` per ADR-0010 preserving last-checkpoint metrics and closing open events; never extrapolates unobserved time.
- **Multi-tab:** one active monitoring session per browser profile via cross-tab lock (Web Locks API `ifAvailable` proposed; fallback check if unsupported, verified Phase 4/7); second tab cannot start a session and does not overwrite active session; read-only history allowed. Quota/write failures surface `STORAGE_QUOTA_EXCEEDED`/`STORAGE_WRITE_FAILED` with export/delete guidance; session is never falsely marked persisted.
- **Settings storage:** single `settings` record `key:'app'`; validated/clamped by SettingsStore; defaults created on first open; corrupted settings repaired to defaults with warning (sessions untouched).

## Consequences
- Positive: local-first privacy-compliant persistence, simple typed repository, deterministic export, cascade deletion, recoverable interrupted sessions, no backend.
- Negative/limitations: data is bound to browser origin/profile; clearing site data/browser eviction can remove it (document user guidance/export); no cross-device sync; no import/restore in v1 (export is backup/report file only); multi-tab lock API fallback needs verification; schema migrations add future work.
- Privacy: user-entered subjects/objectives exported/downloaded outside app; no media stored; delete-all cannot remove files user already exported.

## Alternatives considered
- localStorage for everything: rejected — size/transaction limits, synchronous.
- SQLite WASM/OPFS: rejected — heavier dependency; IndexedDB target in PRD.
- Store raw observations/landmarks for analytics: rejected — privacy/size, unnecessary.
- Import/restore in v1: deferred — not required by PRD; would need validation/merge policy.
- Automatic short retention by default: rejected — unexpected data loss; default keep-until-delete, opt-in pruning.

## References
- `DATA_MODEL.md`; `ARCHITECTURE.md` §6/§9; `OPEN_QUESTIONS.md` OQ-11/OQ-28; PRD FR-08/FR-09/FR-11, AC-08/AC-09/AC-12; Roadmap Phase 3/7.
