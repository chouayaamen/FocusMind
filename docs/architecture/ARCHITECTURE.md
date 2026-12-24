# FocusMind AI — Architecture (Phase 3)

| Field | Value |
| --- | --- |
| Phase | 3 — Architecture et conception détaillée |
| Status | **Approved at Gate 3 (owner, 2026-12-25).** Implementation baseline for Phases 4+; Phase 4 foundation implemented separately under token/phase gates. |
| Date | 2026-12-25 |
| Sources | PRD §5–§10; Roadmap Phase 3 & Gate 3; Phase 2 evidence and owner Gate 2 approvals (`OPEN_QUESTIONS.md`); `docs/architecture/{DATA_MODEL,EVENT_TAXONOMY,FOCUS_SCORING_SPEC}.md`; ADRs under `docs/architecture/ADR/` |
| Scope | Architecture, module boundaries, TypeScript contracts, lifecycle/data flows, privacy/security boundaries, proposed settings and defaults. Phase 4 begins the application once this is approved. |

> **Architecture at a glance:** local-first, single-user, static React/TypeScript/Vite SPA. No backend, no network service, no analytics/telemetry, no raw-media persistence. A dedicated **classic Web Worker** hosts MediaPipe Face Landmarker and MediaPipe EfficientDet-Lite0 (CPU delegate, int8 model) using self-hosted WASM/models. Main thread owns camera stream, UI, `FocusEngine` temporal rules, `SessionManager`, `AlertManager`, `PersistenceRepository` (IndexedDB) and reporting services. All app-level network egress is prevented by strict CSP (`connect-src 'self'`) plus a runtime network guard; this is mandatory because MediaPipe 1.5.0 has built-in usage logging (ADR-0005).

---

## 1. Goals, constraints and non-goals

### 1.1 Goals (from PRD/Master + Phase 2 evidence)
- Webcam processing stays entirely in the browser; no frame/image/video is uploaded, recorded or stored by default.
- Functional scope: camera lifecycle, face/eye analysis, temporal blink vs prolonged closure, phone-visible detection with temporal persistence, explainable Focus Score, configurable visual/sound alerts with cooldown, local session/history/analytics, local deterministic Study Coach, privacy export/delete.
- Desktop-first, keyboard-accessible UI; single-user; local-first; no mandatory backend.
- Heavy inference off the main thread (`NFR-02`) using a classic worker (`@mediapipe/tasks-vision` 1.5.0 cannot initialize in an ES-module worker).
- Explainable and cautious: never claim attention measurement, sleep/drowsiness diagnosis, phone usage, identity or emotion; head orientation is optional and never automatically a distraction.
- Reproducible and testable: pure domain logic separated from browser adapters, IndexedDB repository isolate, no fake data presented as real.

### 1.2 Hard constraints
- Fixed stack: React + TypeScript + Vite; Tailwind CSS + shadcn/ui + Lucide; Recharts; IndexedDB; MediaDevices API; MediaPipe Tasks Vision classic worker; CPU delegate; no backend in initial version.
- Phase 2 owner-approved decisions: **MediaPipe Face Landmarker** (classic worker, CPU default) + **MediaPipe EfficientDet-Lite0 int8** (classic worker, CPU) for phone; **YOLOS/Transformers.js dropped from MVP**; strict CSP/network guard blocking MediaPipe telemetry; self-hosted WASM/models; reference baseline = the tested Dell G15 class machine/Windows 11 with Microsoft Edge 159 / Chromium 147, Firefox/Safari Tier-2 functional best-effort; payload budget ~18 MiB for MediaPipe face+phone path (WASM shared + models + app assets), measured prototype ~17.6–18.1 MiB per scenario.
- Secure context only (HTTPS or localhost); camera permission strictly user-initiated; audio needs explicit user gesture to unlock.
- No MediaPipe identity/emotion/diagnosis features; Face Landmarker configured only for landmarks/blendshapes/pose matrix presence as needed.
- No raw frames in logs, persistence, exports, alerts, coach or reports.

### 1.3 Non-goals for initial architecture
- No authentication/accounts/multi-user/cloud sync/backend.
- No native mobile app, multi-angle surveillance, or simultaneous multiple cameras.
- No video/audio recording, replay, face snapshots or debug frame capture.
- No external LLM calls/network AI in initial version (future optional feature would require a new ADR and owner approval; no port is implemented now).
- No forced phone blocking or control of other applications.

---

## 2. System context and component diagram

```text
┌──────────────────────────────── Browser (single origin, static HTTPS/localhost) ────────────────────────────────┐
│                                                                                                                 │
│  UI Layer (React, Phase 4)                                                                                      │
│  ├─ DashboardPage  ├─ StudySessionPage  ├─ AnalyticsPage  ├─ SessionHistoryPage  ├─ AICoachPage  └─ SettingsPage │
│         │                   │                   │                  │                     │              │         │
│         └───────────────────┴───────────┬───────┴──────────────────┴─────────────────────┴──────────────┘         │
│                                         ▼                                                                         │
│  Application/Orchestration (TypeScript, framework-agnostic)                                                      │
│  ├─ SessionManager  ── uses ──► CameraService, VisionWorkerClient, FocusEngine, AlertManager,                   │
│  │                                  PersistenceRepository, AnalyticsService, SettingsStore                       │
│  ├─ AlertManager (visual/sound alerts, cooldown, audio unlock)                                                   │
│  ├─ FocusEngine (pure temporal rules: observations → confirmed/uncertain events)                                 │
│  ├─ FrameSampler (4 Hz default, single in-flight, captures ImageBitmap from video preview)                        │
│  ├─ AnalyticsService (pure aggregations over persisted sessions/events/alerts)                                   │
│  ├─ StudyCoachService (local deterministic recommendations/reports; no network)                                  │
│  ├─ PrivacyService (export bundle, deletion, retention pruning)                                                  │
│  └─ PersistenceRepository (IndexedDB schema/migrations/queries; no UI knowledge)                                 │
│            │                         │                                   │                                         │
│            ▼                         ▼                                   ▼                                         │
│   IndexedDB `focusmind`      navigator.mediaDevices             Classic Web Worker `/workers/vision.worker.js`    │
│   sessions/events/alerts/    getUserMedia / enumerateDevices     ├─ FaceAnalyzer  (MediaPipe FaceLandmarker VIDEO)│
│   settings/meta (structured  MediaStreamTrack.stop()             ├─ ObjectDetector (MediaPipe ObjectDetector IMAGE)│
│   data only; NO media blobs)  <video> preview on main thread      └─ self-hosted WASM + model files                │
│                                                                                                                 │
│  Network boundary: static same-origin asset fetches ONLY. CSP connect-src 'self'; network guard blocks any       │
│  non-same-origin request (notably MediaPipe odml.pa.googleapis.com usage logger). No backend, no telemetry.      │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

| Module | Layer | Owns | Must not do |
| --- | --- | --- | --- |
| `CameraService` | Main / adapter | `MediaStream` + video track lifecycle, device enumeration, preview attachment, error mapping | Analyze frames, store media, call backend |
| `FrameSampler` | Main / adapter | Timing of frame capture, offscreen canvas draw from preview video, `createImageBitmap` transfer, in-flight guard/stale dropping | Queue frames, run inference, persist images |
| `VisionWorkerClient` | Main / adapter | Typed messaging with classic worker, init/configure/pause/resume/stop, stale-generation filtering, error events | Contain MediaPipe APIs or DOM assumptions |
| `VisionWorker` (`vision.worker.js`) | Worker | Hosts `FaceAnalyzer` + `ObjectDetector`, processes at most one frame batch at a time, returns compact observations | Access DOM, persist data, emit user-facing alerts |
| `FaceAnalyzer` | Worker (pure wrapper) | MediaPipe Face Landmarker config/run/cleanup, extracts landmarks-derived eye signals + pose-matrix presence | Decide events/thresholds/scores, identify persons, infer emotion |
| `ObjectDetector` | Worker (pure wrapper) | MediaPipe ObjectDetector config/run/cleanup, filters `cell phone` score + box | Decide persistence/alert, persist frames, claim phone “use” |
| `FocusEngine` | Main / pure domain | Temporal rules/hysteresis/smoothing → confirmed/uncertain events; per-session event intervals; threshold config snapshot | Touch DOM/IndexedDB/MediaPipe; run inference; alert directly |
| `SessionManager` | Main / orchestration | Session state machine, timing, checkpointing, coordination, recovery, error transitions | Directly manipulate IDB stores or DOM; own model code |
| `AlertManager` | Main / application | Evaluate alert rules per confirmed event, cooldown/repetition prevention, visual alert state, sound playback request, `AlertRecord` creation | Alert on uncertain events; bypass audio unlock; network |
| `PersistenceRepository` | Main / adapter | IndexedDB open/upgrade/migrations/queries/transactions, export read, delete/prune | UI state, React imports, business thresholds |
| `AnalyticsService` | Main / domain | Pure aggregation/timeline/report calculations from persisted data | Mutate sessions, network calls |
| `StudyCoachService` | Main / domain | Deterministic local recommendations and summaries from stored data | Network/LLM calls, claims about mental state, invent data |
| `PrivacyService` | Main / application | Export bundle creation/download, delete session/all, retention pruning, consent text (no external consent needed now) | Upload, include raw frames |
| `SettingsStore` | Main / application | Load defaults, validate/clamp settings, persist via repository, expose current settings + change notification | Store media, accept out-of-range thresholds |
| UI pages | Presentation | Render state/events/metrics, collect input, localize labels, accessibility | Import MediaPipe/IndexedDB directly; compute scores/thresholds in components |

Module dependency rule: **UI → application services → domain/ports → adapters**. Domain modules (`FocusEngine`, scoring/analytics/coach pure functions, types) import no React, no browser adapters, no worker libraries. Worker script imports only worker-safe libraries (`@mediapipe/tasks-vision` classic bundle via `importScripts`). Enforce via lint/architecture test in Phase 4.

---

## 3. Threading and data flow

### 3.1 Threads
- **Main thread:** UI, DOM, camera preview `<video>`, `FrameSampler`, `FocusEngine`, `SessionManager`, `AlertManager`, IndexedDB operations (async), reporting/coach.
- **VisionWorker (single classic worker by default):** MediaPipe Face Landmarker + MediaPipe ObjectDetector loaded once per worker lifetime; processes one frame batch at a time. A single worker is chosen because Phase 2 measured face ~15–20 ms and EfficientDet int8 ~50 ms = ~66 ms per sampled frame, comfortably within a 250 ms (4 Hz) sample interval while avoiding duplicate MediaPipe WASM runtime memory. Splitting into two workers remains a contract-compatible future option if end-to-end latency requires it (ADR-0004/0006).
- **No inference on main thread** in production. A worker startup failure puts the session in explicit `error` state; it is not silently replaced by main-thread inference.

### 3.2 Frame flow (happy path)
1. `SessionManager.start()` validates draft, snapshots session config, creates/updates `SessionRecord` (`starting`), asks `CameraService.start()` (explicit user click already happened), initializes `VisionWorkerClient` (loads self-hosted WASM/models), then transitions to `active` only after both camera and worker are ready.
2. `FrameSampler` ticks every `analysisIntervalMs` (default 250 ms, drift-corrected): if `inFlight === false` and session is active, it draws the current `<video>` frame into an offscreen canvas (downscaled to `sampleMaxDimension` 640), creates an `ImageBitmap`, and transfers it to the worker with `{ generation, frameId, capturedAt }`; sets `inFlight = true`. If a batch is already in flight, the tick is skipped and `framesSkippedBackpressure++` (no queue).
3. Worker receives the bitmap, runs `FaceAnalyzer.observe(bitmap, capturedAt)` then `ObjectDetector.observe(bitmap)`, returns `FrameObservation` (compact numbers/booleans only; closes bitmap). It never returns image data.
4. Main receives observation; if `generation` is stale or session is no longer active, it is ignored. If `now - capturedAt > staleObservationThresholdMs` (default 1000 ms), the observation is discarded as stale (`staleObservations++`). Otherwise `FocusEngine.applyObservation(observation)` updates temporal state and returns zero or more events/updates; `SessionManager` persists confirmed events/updates and calls `AlertManager.onEngineOutput(...)`.
5. On pause/stop, sampler stops, generation increments, worker frame loop is halted (pause) or terminated (stop), camera tracks are released as required by the transition (§6).

### 3.3 Backpressure and stale-frame policy (explicit)
- **At most 1 frame in flight** (`maxInFlightFrames = 1`); **no queue** (`maxQueuedFrames = 0`).
- Sampling is fixed-interval (default **250 ms / 4 Hz**), not free-running rAF; this bounds CPU and avoids processing every 30 fps camera frame.
- If worker batch exceeds interval, subsequent ticks drop frames; next frame is sampled fresh after the in-flight batch resolves (latest state, not historical).
- A completed observation older than `staleObservationThresholdMs` (1000 ms default) or from an obsolete generation is ignored and counted; it never updates temporal state.
- `observationGapResetMs = 1000`: if no valid observation reaches `FocusEngine` for longer than this (e.g., camera/worker stall), temporal windows reset; open events are closed at last known observation time (not retroactively extended over unobserved gap).
- Metrics counters `framesCaptured`, `framesSkippedBackpressure`, `staleObservations`, `workerErrors` are kept in memory and summarised in session diagnostics/metrics (counts only).

---

## 4. Module contracts (canonical TypeScript)

Canonical persisted/event types are defined in `DATA_MODEL.md` and `EVENT_TAXONOMY.md`; the interfaces below are the service contracts. All timestamps are epoch milliseconds (`TimestampMs = number`). All async methods reject with typed `AppError` objects (see §9) rather than raw DOMExceptions.

### 4.1 `CameraService`

```ts
export interface CameraDeviceInfo {
  deviceId: string;
  label: string;
  hasLabel: boolean;
  groupId: string;
}

export type CameraStatus =
  | { phase: 'idle' }
  | { phase: 'requesting' }
  | { phase: 'active'; stream: MediaStream; track: MediaStreamTrack; deviceLabel: string; settings: MediaTrackSettings }
  | { phase: 'stopped' }
  | { phase: 'error'; error: AppError };

export interface CameraService {
  getStatus(): CameraStatus;
  isSupported(): boolean; // secure context + mediaDevices.getUserMedia available
  listDevices(): Promise<CameraDeviceInfo[]>;
  /** Must be invoked from explicit user action. Starts video-only 640x480 ideal stream. */
  start(deviceId?: string | null): Promise<CameraStatus & { phase: 'active' }>;
  /** Stops all tracks immediately, clears caller video via onChange, idempotent. */
  stop(): Promise<void>;
  subscribe(listener: (status: CameraStatus) => void): () => void;
  /** Video element binding is done by the session page via attachPreview(video, stream). */
  attachPreview(video: HTMLVideoElement, stream: MediaStream): Promise<void>;
}
```

- Emits track `ended`/`mute` events as `AppError` (`CAMERA_TRACK_ENDED`) and updates status to `stopped`/`error` for `SessionManager` to react.
- No automatic `getUserMedia` on construction; `listDevices` labels may be blank until permission granted (handled in UI).
- Stop is immediate and idempotent; called on pause, stop, error, and page unload (best effort).

### 4.2 `FrameSampler` and `VisionWorkerClient`

```ts
export interface SamplerConfig {
  analysisIntervalMs: number;        // default 250 (4 Hz), clamp 100..2000
  sampleMaxDimension: number;        // default 640
  staleObservationThresholdMs: number; // default 1000
  observationGapResetMs: number;     // default 1000
}

export interface VisionWorkerConfig {
  assetBaseUrl: string;              // same-origin '/assets' or '/models'
  faceModelUrl: string;              // self-hosted face_landmarker.task
  phoneModelUrl: string;             // self-hosted efficientdet_lite0_int8.tflite
  wasmBaseUrl: string;               // self-hosted MediaPipe wasm dir
  delegate: 'CPU';                   // fixed for MVP; GPU not recommended by Phase 2
  faceConfidence: { detection: number; presence: number; tracking: number }; // defaults 0.5
  phoneMinScoreForObservation: number; // default 0.20 (used by ObjectDetector to set detected flag; max score always returned)
}

export interface VisionWorkerClient {
  init(config: VisionWorkerConfig): Promise<{ initMs: number; workerProtocol: 'classic' }>;
  /** Starts a new sampling generation; rejects if worker not ready or already running. */
  start(sessionId: string, generation: number, samplerConfig: SamplerConfig, video: HTMLVideoElement): Promise<void>;
  pause(): void;   // stop sampling; any in-flight result for old generation ignored
  resume(generation: number): Promise<void>;
  stop(): Promise<void>; // halt sampling, ask worker shutdown, terminate after timeout, release all resources
  onObservation(cb: (obs: FrameObservation, meta: ObservationMeta) => void): () => void;
  onError(cb: (error: AppError) => void): () => void;
}
```

Worker protocol messages (versioned `protocol: 'fm-vision-v1'`):

```ts
type MainToVisionWorker =
  | { protocol: 'fm-vision-v1'; type: 'init'; requestId: string; config: VisionWorkerConfig }
  | { protocol: 'fm-vision-v1'; type: 'frame'; sessionId: string; generation: number; frameId: number; capturedAt: TimestampMs; bitmap: ImageBitmap; width: number; height: number }
  | { protocol: 'fm-vision-v1'; type: 'clear-session'; generation: number }
  | { protocol: 'fm-vision-v1'; type: 'shutdown'; requestId: string };

type VisionWorkerToMain =
  | { protocol: 'fm-vision-v1'; type: 'ready'; requestId: string; initMs: number; models: { face: 'ready'; phone: 'ready' } }
  | { protocol: 'fm-vision-v1'; type: 'observation'; observation: FrameObservation; meta: ObservationMeta }
  | { protocol: 'fm-vision-v1'; type: 'issue'; requestId?: string; error: AppError }
  | { protocol: 'fm-vision-v1'; type: 'shutdown-complete'; requestId: string };

export interface ObservationMeta {
  framesCaptured: number;
  framesSkippedBackpressure: number;
  staleObservations: number;
  workerErrors: number;
  lastRoundTripMs: number | null;
  lastFaceInferenceMs: number | null;
  lastPhoneInferenceMs: number | null;
}
```

Worker constructor rule: **classic worker** (`new Worker('/workers/vision.worker.js')`, no `type:'module'`). Worker startup timeout `workerStartupTimeoutMs = 15000`; timeout/crash ⇒ `VISION_WORKER_START_FAILED` / `VISION_WORKER_CRASHED` (fatal for session active state → `error`). All model paths must be same-origin and resolved through the local asset base; no CDN defaults.

### 4.3 `FaceAnalyzer` and `ObjectDetector` (worker-internal)

```ts
export interface FaceAnalyzer {
  init(config: VisionWorkerConfig, wasmFileset: WasmFilesetLike): Promise<void>;
  observe(bitmap: ImageBitmap, timestampMs: number): FaceObservation;
  close(): void;
}

export interface ObjectDetector {
  init(config: VisionWorkerConfig, wasmFileset: WasmFilesetLike): Promise<void>;
  observe(bitmap: ImageBitmap): PhoneObservation;
  close(): void;
}
```

- `FaceAnalyzer` uses `FaceLandmarker` in `VIDEO` running mode with `numFaces: 1`, `outputFaceBlendshapes: true`, `outputFacialTransformationMatrixes: true` (matrix presence/serialization optional; head orientation disabled by default).
- `ObjectDetector` uses `ObjectDetector` in `IMAGE` running mode with `scoreThreshold: 0.01`, `maxResults: 20`, and reduces to the maximum `cell phone` category score + optional top box; all other classes discarded.
- Each analyzer call is wrapped in try/catch; one analyzer failing yields partial observation + `VisionIssue` and increments `workerErrors`; repeated/fatal failures (e.g., model resource lost) emit fatal issue → session error. Bitmaps always closed in `finally`.

### 4.4 `FocusEngine`

```ts
export interface FocusEngine {
  /** Immutable per-session threshold snapshot applied to every observation. */
  readonly config: TemporalEngineConfig;
  /** Pure-ish stateful reducer for one session. Returns updates/events caused by this observation. */
  applyObservation(obs: FrameObservation): FocusEngineOutput;
  /** Called on pause/stop to close open events at the boundary timestamp and clear windows. */
  closeOpenEvents(at: TimestampMs, reason: 'paused' | 'session_ended'): EngineEventUpdate[];
  reset(): void;
}
```

`FocusEngine` owns all threshold interpretation, event confirmation/ending, and event detail construction. It is deterministic and has no timers: time is supplied via observation timestamps. Unit tests can feed synthetic observation sequences (Phase 6). Canonical types in `EVENT_TAXONOMY.md`; algorithm rules and initial config in `EVENT_TAXONOMY.md` §3/§5.

### 4.5 `SessionManager`

```ts
export type SessionState = 'idle' | 'starting' | 'active' | 'paused' | 'stopping' | 'completed' | 'error';

export interface SessionDraft {
  subject: string;          // required, trimmed, 1..60 chars
  objective?: string;       // optional, trimmed, <=200 chars
  plannedDurationMin?: number | null; // optional, integer 1..600
}

export interface SessionRuntimeState {
  state: SessionState;
  sessionId: string | null;
  draft: SessionDraft | null;
  startedAt: TimestampMs | null;
  activeSince: TimestampMs | null;   // monotonic anchor on main
  activeMs: number;                   // accumulated, monotonic
  pausedReason: 'user' | 'tab_hidden' | 'camera_stopped' | null;
  error: AppError | null;
  monitoring: boolean;               // true only when camera active AND sampler active AND worker ready
  visibility: 'visible' | 'hidden';
}

export interface SessionManager {
  getState(): SessionRuntimeState;
  setDraft(draft: SessionDraft): void;
  start(draft?: SessionDraft): Promise<void>;   // called from explicit user event
  pause(reason?: 'user'): Promise<void>;
  resume(): Promise<void>;                      // called from explicit user event
  stop(): Promise<void>;                        // user ends session
  stopCameraImmediately(): Promise<void>;       // immediate privacy control; active → paused(reason camera_stopped)
  retryFromError(): Promise<void>;              // explicit user action
  discardError(): Promise<void>;                // error → idle; optionally delete failed record
  subscribe(listener: (state: SessionRuntimeState) => void): () => void;
  recoverOnStartup(): Promise<void>;            // finalize interrupted sessions per ADR-0010
}
```

See §6 for transition table. Session timing uses monotonic `performance.now()` deltas (wall-clock anchor only for display/persistence timestamps), so browser timer throttling cannot inflate/deflate active time. Active time accrues only in `active` state; `paused`, `starting`, `stopping`, `error` do not accrue.

### 4.6 `AlertManager` / `AudioService`

```ts
export interface AudioService {
  isUnlocked(): boolean;
  /** Must be called directly in a user gesture handler; unlocks HTMLAudioElement / AudioContext. */
  unlock(): Promise<boolean>;
  /** Synthesized tone(s); no third-party sound assets. Returns delivered/failed. */
  playAlertTone(tone: AlertTone, volume: number): Promise<'played' | 'failed_not_unlocked' | 'failed_other'>;
  setVolume(volume: number): void;
}

export interface AlertManager {
  /** Confirm settings snapshot / audio preference at session start. */
  beginSession(sessionId: string, alertsConfig: AlertsConfig): void;
  /** Evaluate confirmed events; returns records to persist and UI alert directives. */
  onEvents(events: EventRecord[], now: TimestampMs): AlertManagerOutput;
  endSession(at: TimestampMs): void;
  subscribe(listener: (state: AlertManagerState) => void): () => void;
}

export interface AlertManagerOutput {
  records: AlertRecord[];       // including suppressed/failed status when persisted? persisted alert records only for delivered/attempted alerts
  visualAlerts: VisualAlertDirective[];
}
```

- Only `confirmed` events eligible; alert rule evaluated once per event occurrence start; repeating pulse suppressed by cooldown and "same active event" guard. Audio failure is non-fatal: visual alert remains, `AlertRecord.delivery.sound = 'failed_not_unlocked'|'failed_other'`, UI indicates sound unavailable. Visual alerts are dismissible and accessible (`aria-live="assertive"` when urgent, not color-only, reduced-motion aware).
- Sound preference (`alerts.soundEnabled`) is user-configured; first sound enable requires explicit gesture calling `AudioService.unlock()`. Defaults: audio preference disabled until user enables sound; visual alerts enabled for phone/eyes; cooldown defaults in §7.

### 4.7 `PersistenceRepository`, `AnalyticsService`, `StudyCoachService`, `PrivacyService`, `SettingsStore`

Full TypeScript record/query contracts are in `DATA_MODEL.md` §4. Method summary:

```ts
export interface PersistenceRepository {
  open(): Promise<void>;
  close(): Promise<void>;
  getMeta(): Promise<DbMetaRecord>;
  // Sessions
  putSession(session: SessionRecord): Promise<void>;
  getSession(id: EntityId): Promise<SessionRecord | null>;
  listSessions(query?: SessionQuery): Promise<SessionRecord[]>;
  deleteSessionCascade(id: EntityId): Promise<void>;
  // Events
  putEvent(event: EventRecord): Promise<void>;
  listEventsBySession(sessionId: EntityId): Promise<EventRecord[]>;
  // Alerts
  putAlert(alert: AlertRecord): Promise<void>;
  listAlertsBySession(sessionId: EntityId): Promise<AlertRecord[]>;
  // Settings
  getSettings(): Promise<SettingsRecord>;
  putSettings(settings: SettingsRecord): Promise<void>;
  // Privacy/maintenance
  readExportData(): Promise<ExportBundleV1>;
  deleteAllData(): Promise<void>;           // clears sessions/events/alerts and resets settings to defaults
  pruneSessionsBefore(cutoff: TimestampMs): Promise<{ deletedSessionIds: EntityId[] }>;
}
```

- `SettingsStore` (`src/application/settings-store.ts` planned) exposes typed `getSettings(): AppSettings`, `updateSettings(patch)`, validates/clamps every threshold to allowed ranges, persists a `SettingsRecord` via `PersistenceRepository`. Components never read `localStorage` or IndexedDB directly.
- `AnalyticsService` pure functions: `computeSessionReport(session, events, alerts)`, `buildTimeline(events)`, `aggregatePeriod(sessions, range, definitions)`. Definitions pending OQ-12 Gate 3 approval (§8).
- `StudyCoachService` pure functions over stored data only; returns recommendations with `evidenceRefs` (session/event IDs + values) and wording constraints; no network.
- `PrivacyService`: `exportAll(): Promise<{blob: Blob; filename: string}>` (uses `PersistenceRepository.readExportData`), `deleteSession(id)`, `deleteAll()`, `applyRetention()`.

---

## 5. Camera and vision lifecycle

### 5.1 Camera lifecycle

| State | Entered by | Actions | Exit |
| --- | --- | --- | --- |
| `idle` | initial / after stop | no stream; browser permission not requested | `requesting` on explicit start/resume |
| `requesting` | user click Start/Resume/Retry | call `getUserMedia({video:{width:{ideal:640},height:{ideal:480}, deviceId?}, audio:false})`; UI shows pending; prompt may be ignored → user can cancel | `active` on resolve; `error` on reject; `stopped` on cancel |
| `active` | stream resolved | bind preview, `video.play()`; track listeners; browser camera indicator + app "monitoring active" indicator | `stopped` on stop/end/pause; `error` if track ends unexpectedly |
| `stopped` | stop called (pause/end/error cleanup) | stop all tracks; clear `srcObject`; remove listeners; verify all `ended` | `requesting` on next start/resume |
| `error` | getUserMedia rejection or track lost | map error code; no stream retained; release any partial stream | retry/cancel handled by `SessionManager` |

Device selection: camera list from `enumerateDevices` (`kind === 'videoinput'`), blank labels before permission shown as “Camera 1…”. At most one active camera. If selected device disappears, fall back to default on next start or show error (`CAMERA_NOT_FOUND`). Preview video is muted, `playsInline`; no audio track is requested at all (camera only).

### 5.2 Worker lifecycle

| Worker state | Trigger | Behavior |
| --- | --- | --- |
| `uninitialized` | constructed | no models loaded |
| `initializing` | `init(config)` | serve local WASM/model; create FaceLandmarker (VIDEO) and ObjectDetector (IMAGE); timeout 15 s; errors are fatal (`VISION_INIT_FAILED`) |
| `ready` | ready message | idle, waiting for frames; models stay resident across pause/resume |
| `running` | sampler sends frames (generation G) | one frame at a time; results tagged with G/frameId/capturedAt; no internal frame queue |
| `paused` | `SessionManager.pause` | main stops sampler, increments generation; worker may finish an in-flight frame; late result ignored; models kept resident (no camera frames while paused) |
| `stopping/shutdown` | `SessionManager.stop`/error cleanup | clear session, close MediaPipe tasks (`close()`), post shutdown-complete; main terminates worker after 2000 ms timeout regardless; clears references |
| `crashed` | worker `error`/`messageerror` | fatal error to `SessionManager` (`VISION_WORKER_CRASHED`); camera stopped; session → `error`; UI offers Retry or End |

Cleanup guarantees: tracks stopped before worker termination on session end/pause; all `ImageBitmap`s closed; late worker messages ignored via generation token; `URL.createObjectURL` not used for frames; no frame data kept after observation handling.

---

## 6. Session state machine

States are the Roadmap set: `idle`, `starting`, `active`, `paused`, `stopping`, `completed`, `error`. `monitoring === true` ONLY in `active` with camera stream live and sampler/worker running.

| From | Event / action | Guard / side effects | To |
| --- | --- | --- | --- |
| `idle` | `setDraft(valid draft)` | validate subject/objective/duration | `idle` |
| `idle` | `start()` (user) | create session record status `starting` (checkpoint), snapshot `engineConfigSnapshot`, start camera (requesting) + initialize worker | `starting` |
| `starting` | camera active AND worker ready | start sampler generation, set `startedAt`, monitoring indicator ON | `active` |
| `starting` | camera error / worker init error / timeout / user cancel | release camera/worker; record session `error` (or delete if not yet persisted? record kept as error for transparency); show reason/retry/discard | `error` |
| `active` | `pause('user')` or `pause('tab_hidden')` | stop sampler, increment generation, stop camera tracks, close open events at boundary, checkpoint session status `paused` + activeMs; worker stays ready; `pausedReason` set | `paused` |
| `active` | `stopCameraImmediately()` | same as pause with `pausedReason='camera_stopped'` (immediate release; monitoring OFF) | `paused` |
| `active` | `stop()` (user ends) | stop sampler, release camera, close open events, finalize metrics/score, persist session `completed` (status transitions via `stopping`) | `stopping` → `completed` |
| `active` | camera track ended / worker fatal error / unrecoverable error | stop sampler, release camera, close open events, persist partial state/status `error` with activeMs so far; monitoring OFF | `error` |
| `active` | document becomes hidden | auto-pause immediately (proposed default): same actions as pause with `pausedReason='tab_hidden'`; on return user manually resumes | `paused` |
| `paused` | `resume()` (explicit user action) | re-request camera (same selected device), if worker alive reuse; errors → `error`; on success new generation, monitoring ON; `pausedReason=null` | `starting` → `active` |
| `paused` | `stop()` | finalize session as completed with endReason `user` | `stopping` → `completed` |
| `stopping` | finalization done | ensure final persistence commit; release worker; clear runtime session | `completed` then `idle` (runtime) |
| `error` | `retryFromError()` | if session record recoverable, restart camera/worker via `starting`; elapsed error time excluded from activeMs | `starting` |
| `error` | `discardError()` / user dismiss | reset runtime session; failed session record handled per OQ-13 policy (kept marked error or deleted by user) | `idle` |
| `completed` | reset/new draft | runtime returns to `idle` for next session | `idle` |

**Timing rules (proposed defaults for Gate 3):**
- Active time accrues from monotonic clock only while state=`active`; `starting/paused/stopping/error` time excluded. Pause/resume requires explicit user action; auto-pause on hidden tab (`visibilitychange hidden`) immediately stops camera/sampling and records reason. Planned duration is display-only countdown; reaching zero shows “durée atteinte” and continues in overtime unless user ends (no auto-stop silently). These are proposed answers to `OQ-06`, pending Gate 3 approval.
- Checkpoints: persist active session snapshot every **5 s** and on every confirmed event/state transition/pause/stop; `activeMs` anchored from monotonic timer + wall-clock checkpoint. This bounds loss on crash/reload to ≤5 s.
- **Crash/reload recovery (proposed, `OQ-07`):** `SessionManager.recoverOnStartup()` finds sessions with non-terminal status (`starting|active|paused|stopping`), closes any open events at last checkpoint/updatedAt, sets status `completed` with `endReason:'interrupted'` and `recoveredAt: now`, recomputes metrics/score over recorded events/activeMs only (never extrapolates unobserved time), and flags the session in history as “interrompue / récupérée”. No silent claim that monitoring continued. User may delete it.
- **Duration semantics:** optional `plannedDurationMin` integer 1..600; countdown displays remaining; overtime shows `+mm:ss`; timer continues in active state only.
- **Tab visibility:** hidden tab auto-pauses (privacy + avoids counting/throttling gaps). User returns → sees paused reason “Onglet inactif — session mise en pause” and must click Resume (fresh camera gesture).

---

## 7. Event pipeline, alerts and initial defaults

`FrameObservation` → `FocusEngine` (temporal rules, `EVENT_TAXONOMY.md`) → confirmed events → `SessionManager` persists event + updates metrics → `AlertManager` evaluates alert rules → visual state + optional synthesized sound + persisted `AlertRecord`. `AnalyticsService`/`StudyCoachService` read only persisted structured data.

Initial **experimental** configuration defaults (full table and allowed ranges in `EVENT_TAXONOMY.md` §5; all are configurable, stored in `SettingsRecord`, snapshotted per session; not scientific truths):

| Parameter | Proposed default | Basis |
| --- | --- | --- |
| `analysisIntervalMs` | 250 ms (4 Hz) | Phase 2: face ~16 ms + EfficientDet ~50 ms ≈ 66 ms/frame measured; 4 Hz gives large CPU headroom |
| `prolongedClosureMs` | 1500 ms | Phase 2 clear closed-eye fixture + experimental 800 ms worked; longer default reduces blink false positives; needs calibration |
| `faceAbsentConfirmMs` | 1500 ms | Avoid noise on brief tracking dropouts; event is informational, not distraction |
| `phoneScoreThreshold` | 0.20 | Phase 2 EfficientDet int8 smoke: 3/6 detected at ≥0.20 vs 2/6 at ≥0.30; highest negative score 0.066; tiny corpus — provisional only |
| `phoneMinPositiveSamples` / `phoneWindowSamples` / `phoneClearSamples` | 3 / 5 / 3 | Temporal persistence at 4 Hz (~1.25 s window); single detections never alert |
| `eyeBlinkClosedThreshold` / `eyeClosureEarThreshold` | 0.55 / 0.12 | Phase 2 clear closed-eye (0.686 / 0.045) vs open (0.05–0.33 / 0.19–0.35); occlusion cases missed — provisional |
| `eyeBlinkOpenThreshold` / `eyeOpenEarThreshold` | 0.35 / 0.20 | Hysteresis release thresholds |
| Focus Score weights / coverage | phone 60, eyes 40; min active 30 s, min face observed 10 s, min face coverage 20% | Proposed v1; see `FOCUS_SCORING_SPEC.md`; experimental |

Proposed default alert matrix (proposed answer to `OQ-08`, pending Gate 3 approval; all configurable in Settings):

| Event | Alert eligible | Default visual | Default sound | Cooldown | Score penalty |
| --- | --- | --- | --- | --- | --- |
| `phone_detected` | confirmed only | ✅ ON | ✅ ON when audio unlocked; preference default OFF until user enables sound | 60 s | ✅ phone exposure |
| `eyes_closed_prolonged` | confirmed only | ✅ ON | ✅ ON when audio unlocked | 60 s | ✅ closure exposure |
| `face_absent` | confirmed only | ⬜ OFF by default | ⬜ OFF | 120 s (if enabled) | ❌ not a distraction |
| `head_orientation_changed` | feature disabled by default | ⬜ OFF | ⬜ OFF | n/a | ❌ not a distraction |

- Alert repetition prevention: each confirmed event occurrence triggers at most one alert at confirmation; while the event stays active no repeat pulses; after it ends, a new alert only if same event type re-confirms after cooldown. Global per-event cooldown default 60 s. Visual alert should be dismissible, non-color-only, `aria-live` accessible, reduced-motion aware. Sound is synthesized locally (no asset licensing); no sound plays until `AudioService.unlock()` succeeded via explicit user gesture (if not unlocked, alert record marks `sound: failed_not_unlocked`, visual alert still shown, settings UI indicates “Son désactivé tant que non activé”).
- Uncertain events never alert or affect score.

---

## 8. Privacy, security and wording architecture

### 8.1 Local-only and network guard (ADR-0005)
- Runtime CSP (response headers, static host): `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'`. Header must apply to **all** responses including classic worker script; Phase 2 CSP audit validated this configuration with built prototype and observed zero non-local requests.
- App-level runtime network guard (defence in depth): before worker/init and on app bootstrap, patch/wrap `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `navigator.sendBeacon`, and Worker `fetch`? (worker global patch loaded in worker before MediaPipe bundle) to reject any URL whose origin ≠ `location.origin`; log only counts/errors (no media/data). This protects against future dependency telemetry/data exfil and makes the CSP failure visible in tests. It must not break same-origin static asset loads.
- Self-host all WASM/model assets with pinned versions & verified hashes; disable all remote-loading defaults (MediaPipe local `FilesetResolver`, no Cross-Origin Storage `*`; Transformers.js not used in MVP; ORT not loaded in MVP path). If any future phase adds a remote-capable loader, must default off + network guard + audit.
- MediaPipe 1.5.0 telemetry: blocked by CSP/guard; documented in privacy disclosure/third-party notices; owner approved this approach (OQ-31, 2026-12-25). Must add automated network audit tests (T-PRIV-01) in Phase 4/5/9.
- No analytics, crash reporting, remote logging, CDN fonts, or external LLM in initial version. No service worker caching of camera data; no PWA requirement decided (OQ-30); static assets may be cached normally by browser HTTP cache.
- Camera preview never rendered onto a canvas exported/stored; frames exist only transiently in memory/worker and are closed immediately after observation. No `MediaRecorder`, no blob URLs for camera data, no image in IndexedDB/logs/URLs.

### 8.2 Data protection
- IndexedDB contains only structured data (sessions, events, alerts, settings, meta); no raw media blobs. Export is local JSON download; no upload/import. Delete session/all + retention prune implemented transactionally. Retention default: keep until user deletes (proposed, `OQ-11`).
- Permissions: camera requested only from user gesture; immediate stop control always accessible during active/paused? During active/paused, Stop camera/pause; on paused camera already released. The browser camera indicator complements app monitoring state; app must not claim monitoring when camera/worker inactive.
- Audio explicit gesture; no microphone requested.
- No identity recognition/emotion/diagnosis code/models; Face Landmarker outputs limited to landmarks/blendshapes/optional matrix; no face embeddings or identification. No face data persisted; only derived events/metrics.
- Wording guardrails: UI/report/coach copy must never claim scientific attention measurement, sleep diagnosis, phone usage, identity or emotion. Focus Score always labeled behavioral estimate with visible components; phone event label “Téléphone détecté” (localized); head orientation labeled optional/cautious; absence time shown as unobserved/face absent, not distraction. Add copy test/lint rules/copy review in Phase 4/9 (T-UI-06).

### 8.3 Error taxonomy (`AppError`)

```ts
export type AppErrorCode =
  // camera
  | 'CAMERA_INSECURE_CONTEXT' | 'CAMERA_NOT_SUPPORTED' | 'CAMERA_PERMISSION_DENIED'
  | 'CAMERA_NOT_FOUND' | 'CAMERA_BUSY_OR_UNREADABLE' | 'CAMERA_CONSTRAINTS_UNSATISFIED'
  | 'CAMERA_TRACK_ENDED' | 'CAMERA_ABORTED' | 'CAMERA_INVALID_STATE' | 'CAMERA_UNKNOWN'
  // vision/worker
  | 'VISION_WORKER_START_FAILED' | 'VISION_WORKER_TIMEOUT' | 'VISION_WORKER_CRASHED'
  | 'VISION_MODEL_LOAD_FAILED' | 'VISION_MODEL_INVALID' | 'VISION_FRAME_FAILED'
  | 'VISION_INFERENCE_FAILED' | 'VISION_ASSET_NETWORK_BLOCKED'
  // persistence
  | 'STORAGE_UNAVAILABLE' | 'STORAGE_OPEN_FAILED' | 'STORAGE_MIGRATION_FAILED'
  | 'STORAGE_QUOTA_EXCEEDED' | 'STORAGE_WRITE_FAILED' | 'STORAGE_READ_FAILED'
  | 'STORAGE_DELETE_FAILED' | 'EXPORT_FAILED'
  // session/domain
  | 'SESSION_INVALID_DRAFT' | 'SESSION_INVALID_TRANSITION' | 'SESSION_ALREADY_ACTIVE'
  | 'SESSION_INTERRUPTED_RECOVERED' | 'AUDIO_NOT_UNLOCKED' | 'ASSET_LOAD_FAILED'
  | 'NETWORK_BLOCKED' | 'UNEXPECTED_ERROR';

export interface AppError {
  code: AppErrorCode;
  message: string;          // user-safe localized key/message
  recoverable: boolean;     // whether Retry can help
  causeName?: string;       // original DOMException/Error name, no stack/data
  context?: Record<string, string | number | boolean>; // non-sensitive diagnostics (e.g., component, phase)
}
```

- Mapping from DOMExceptions: NotAllowedError→CAMERA_PERMISSION_DENIED, NotFoundError→CAMERA_NOT_FOUND, NotReadableError→CAMERA_BUSY_OR_UNREADABLE, OverconstrainedError→CAMERA_CONSTRAINTS_UNSATISFIED, SecurityError/TypeError in insecure context→CAMERA_INSECURE_CONTEXT, NotSupportedError→CAMERA_NOT_SUPPORTED, AbortError→CAMERA_ABORTED, InvalidStateError→CAMERA_INVALID_STATE. MediaPipe/worker errors map to vision codes; storage DOMException `QuotaExceededError`→STORAGE_QUOTA_EXCEEDED.
- Recovery: camera/worker errors in `starting` or during `active` → session `error` with Retry/Discard/End options; audio failure non-fatal; persistence write failure sets `persistenceDegraded` warning in UI, retries with backoff; if final commit fails, in-memory summary offered with Retry export/save; never silently claim persisted.
- Error UI must present plain-language recovery action and never fake monitoring (no fake camera feed, no fake events/scores). Any test/demo data must be labeled and isolated (no mixed records).

---

## 9. Browser/platform baseline and build/deployment constraints

- **Reference baseline (owner-approved Gate 2, OQ-17):** Windows 11 desktop/laptop class machine tested (Dell G15 5530, i5-13450HX, ~24 GB RAM, integrated webcam). Primary: Chromium-based desktop browsers — Microsoft Edge 159 and Chromium 147 were tested; Tier-2 functional best effort: current Firefox (Windows) and Safari 26+ macOS pending real tests; no mobile support in v1. Secure context required (HTTPS or localhost).
- **Execution backends:** WASM/CPU mandatory; WebGPU not required for MVP. MediaPipe uses CPU delegate by default in classic worker (Phase 2: ~16 ms face, ~50 ms EfficientDet int8). GPU delegate/WebGPU paths are not used in production MVP; if enabled later, re-benchmark. YOLOS/Transformers/ORT is excluded from production bundle (keeps payload and dependencies smaller).
- **Classic worker artifact:** build must emit a classic worker (IIFE/no ES module) for MediaPipe; verified Phase 2 approach uses a classic worker script with `importScripts('/wasm/mediapipe/vision_bundle.js')` and self-hosted WASM. Vite dev needs middleware for missing assets returning 404 and direct raw serving of WASM `.mjs`/`.wasm` files; production static server must serve equivalent headers/files.
- **Headers:** HTTPS/localhost; CSP as in §8.1 on all responses including workers; COOP/COEP (`same-origin` / `require-corp`) can be set for `crossOriginIsolated` capability but are not required by the MediaPipe CPU single-thread path (Phase 2 CSP audit worked with them enabled); if enabled, all assets same-origin so compatible. Verify static host header support before Phase 10 deployment (OQ-30).
- **Payload budget:** ~18 MiB approved target for MediaPipe face+phone path (measured prototype per scenario 17.6–18.1 MiB including 13.15 MiB MediaPipe WASM + ~3.6–4.4 MiB model + JS/fixture). Production build should trim fixture/demo and avoid ORT bundle; re-measure in Phase 4/5.
- **Planned source layout (Phase 4 creates; nothing implemented yet):**

```text
src/
  app/            # bootstrap, routes, ThemeProvider, query/client providers
  pages/          # DashboardPage, StudySessionPage, AnalyticsPage, SessionHistoryPage, AICoachPage, SettingsPage
  components/     # ui primitives (shadcn), charts, layout, alerts
  application/    # session-manager, alert-manager, privacy-service, analytics-service, settings-store, study-coach-service
  domain/         # focus-engine, scoring, event taxonomy types, analytics pure functions, validation
  adapters/
    camera/       # camera-service
    vision/       # vision-worker-client, frame-sampler
    persistence/  # persistence-repository, indexeddb, migrations
    audio/        # audio-service
  workers/
    vision.worker.ts (built as classic worker / vendored classic wrapper) + face-analyzer/object-detector worker code
  i18n/           # copy/translation keys (UI language pending OQ-03)
  styles/         # Tailwind entry + design tokens
public/
  models/         # pinned face/efficientdet model files (+ manifest)
  wasm/mediapipe/ # pinned MediaPipe wasm/bundle (self-hosted)
docs/             # architecture, ADR, specifications, research evidence
```

- Tests planned (Phase 4+): pure unit tests (FocusEngine, scoring, settings validation, analytics), fake-timer lifecycle tests, IndexedDB repository/migration tests, worker integration tests with fixture server, Playwright browser/E2E journeys including camera fake device + network audit + accessibility checks. Tooling chosen Phase 4 with license audit already completed.

---

## 10. Proposed product policy defaults requiring Gate 3 confirmation

These were open in Phase 0; the architecture uses the following proposals so contracts are concrete. Each is configurable or isolated so the owner can change it without redesign; none is silently adopted as a PRD change.

| OQ | Proposed design default for Gate 3 | Where configurable |
| --- | --- | --- |
| `OQ-03` UI language | French UI copy first (PRD language), all strings via i18n keys; architecture/code identifiers English; switch/bilingual deferred. | `src/i18n` |
| `OQ-06` Timing/pause | Pause stops camera, sampling and timer; resume requires explicit click; hidden tab auto-pauses; planned duration countdown with overtime (no auto-stop). | SessionManager policy + Settings? (fixed behavior) |
| `OQ-07` Recovery | Orphaned active/paused sessions finalized as `completed` with `endReason:'interrupted'`, using last checkpoint; clearly marked recovered; no extrapolation. | SessionManager recovery |
| `OQ-08` Alert defaults | Visual ON, sound ON after explicit unlock, cooldown 60 s, one alert per event occurrence, face_absent/head orientation default OFF (see §7). | `AlertsConfig` settings |
| `OQ-09` Head orientation | Event type exists but feature disabled by default; no score/alert; no auto-distraction; enable only after Phase 5/6 validation and explicit owner opt-in. | `VisionConfig.headOrientation.enabled=false` |
| `OQ-10` Face absence | Continues phone detection; face-dependent indicators suspended; no alert by default; not score penalty. | FocusEngine + AlertsConfig |
| `OQ-11` Retention/export | Default keep until manual deletion (`retentionDays:null`); optional 30/90/180/365-day prune; export JSON bundle v1 (no media, no import). | Settings + PrivacyService |
| `OQ-12` Analytics definitions | Daily/weekly boundaries local calendar dates, week starts Monday? **Proposed:** local timezone, ISO week starting Monday; tracked time = activeMs; focus-time estimate derived from Focus Score (see FOCUS_SCORING_SPEC). Pending explicit Gate 3 confirmation. | AnalyticsService config |
| `OQ-13` Subject/objective | Subject required free text 1..60 chars; objective optional free text ≤200 chars; `subjectKey` normalized lowercase trim for filtering; completed sessions not editable, individually deletable with confirmation. | SessionDraft + UI |
| `OQ-14` Quick launch/comparison/demo | Quick launch starts new session prefilled with last subject (or blank); comparison = side-by-side two sessions/periods by subject (detailed UI Phase 7); demo data clearly labeled and never mixed with real records. | UI Phase 7 |
| `OQ-15` Accessibility/preview | Target WCAG 2.2 AA; live preview visible during active monitoring but can be visually minimized? **Proposed:** preview may be collapsed while persistent high-contrast "Surveillance active" indicator + immediate Stop button remain visible. | UI Phase 4 |
| `OQ-19` Payload budget | ~18 MiB target for MediaPipe path (owner approved); no ORT/YOLOS bundle in production. | Build budget test |
| `OQ-23` Sound | Synthesized Web Audio tones, no third-party audio assets; default volume 0.7; explicit enable gesture. | AudioService + Settings |
| `OQ-28` Multi-tab | One active monitoring session per browser profile via cross-tab lock; second tab can view history/settings read-only or is prompted to close; write conflicts rejected with `SESSION_ALREADY_ACTIVE`; exact lock mechanism verified Phase 4/7. | SessionManager/PersistenceRepository |
| `OQ-29` Visual design | Clean, accessible desktop-first design system built on Tailwind + shadcn/ui tokens; no brand assets supplied; palette/typography proposal in Phase 4. | Design tokens |

Items not needed for architecture or explicitly deferred: `OQ-04` project license (before distribution), `OQ-05` interactive coach scope (Phase 8), `OQ-24` external LLM (post-MVP, requires new ADR/owner approval), `OQ-30` hosting target/PWA (Phase 10).

---

## 11. Gate 3 checklist / decisions requested

- [x] Module boundaries and dependency rules defined (`CameraService`, `VisionWorker`, `FaceAnalyzer`, `ObjectDetector`, `FocusEngine`, `AlertManager`, `SessionManager`, `PersistenceRepository`, plus analytics/coach/privacy/settings/UI boundaries).
- [x] TypeScript contracts defined for observations, events, session state, metrics, alerts, settings, errors (see this doc + `DATA_MODEL.md` + `EVENT_TAXONOMY.md`).
- [x] Camera and worker lifecycle (start/pause/resume/stop/error/cleanup) defined.
- [x] Sampling frequency (4 Hz default), backpressure (single in-flight, no queue), stale-frame handling and gap reset defined.
- [x] IndexedDB schema v1, versioning/migrations, export/deletion/retention defined (`DATA_MODEL.md`).
- [x] Focus Score v1 behavioral-estimate formula, components, coverage rules, versioning and display rules defined (`FOCUS_SCORING_SPEC.md`).
- [x] Initial thresholds documented as experimental, configurable, with ranges and Phase 2 basis (`EVENT_TAXONOMY.md`).
- [x] Security/privacy architecture, CSP/network guard, MediaPipe telemetry block and wording guardrails defined.
- [x] ADRs recorded under `docs/architecture/ADR/` (see index).
- [ ] **Owner approval of Gate 3 and the proposed defaults in §10** (particularly OQ-06/07/08/09/10/11/12/13/14/15/28). On approval, Phase 4 may begin application foundation; no production code is written yet.
