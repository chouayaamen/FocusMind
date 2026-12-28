import { toAppError, type AppError } from '../domain/errors';
import {
  isSettingsRecordShape,
  type PersistenceRepository,
  type SettingsRecord,
} from '../domain/persistence';
import {
  createDefaultAppSettings,
  DEFAULT_TEMPORAL_CONFIG,
  normalizeAppSettings,
  type AppSettings,
  type AppSettingsInput,
} from '../domain/settings';
import type { TimestampMs } from '../domain/vision';

/** Internal default persisted by earlier builds (too short for a cold model/WASM load). */
const LEGACY_WORKER_STARTUP_TIMEOUT_MS = 15000;

export interface SettingsStore {
  getSettings(): AppSettings;
  /** Merges a nested patch, validates/clamps and publishes a new immutable settings object. */
  updateSettings(patch: AppSettingsInput): AppSettings;
  subscribe(listener: (settings: AppSettings) => void): () => void;
  reset(): void;
  /** Loads persisted settings (persistent implementation only). */
  load?(): Promise<void>;
  /** Waits for pending persistence writes (persistent implementation only). */
  flush?(): Promise<void>;
}

/** Deep-ish merge of partial nested settings while preserving untouched fields. */
export function mergeAppSettings(base: AppSettings, patch: AppSettingsInput): AppSettingsInput {
  const baseRules = base.alerts.rules;
  const patchRules = patch.alerts?.rules;
  return {
    camera: { ...base.camera, ...patch.camera },
    vision: {
      ...base.vision,
      ...patch.vision,
      headOrientation: {
        ...base.vision.headOrientation,
        ...patch.vision?.headOrientation,
      },
    },
    sampler: { ...base.sampler, ...patch.sampler },
    focusScore: {
      ...base.focusScore,
      ...patch.focusScore,
      weights: {
        ...base.focusScore.weights,
        ...patch.focusScore?.weights,
      },
    },
    alerts: {
      ...base.alerts,
      ...patch.alerts,
      rules: {
        phone_detected: { ...baseRules.phone_detected, ...patchRules?.phone_detected },
        eyes_closed_prolonged: {
          ...baseRules.eyes_closed_prolonged,
          ...patchRules?.eyes_closed_prolonged,
        },
        face_absent: { ...baseRules.face_absent, ...patchRules?.face_absent },
        head_orientation_changed: {
          ...baseRules.head_orientation_changed,
          ...patchRules?.head_orientation_changed,
        },
      },
    },
    privacy: { ...base.privacy, ...patch.privacy },
    updatedAt: patch.updatedAt ?? base.updatedAt,
  };
}

/**
 * Phase 6 in-memory settings store. It validates every patch through the canonical
 * normalizers and notifies subscribers (React settings pages, SessionManager reads at
 * session start for immutable snapshots). Persistence arrives in Phase 7.
 */
export class InMemorySettingsStore implements SettingsStore {
  private settings: AppSettings;
  private readonly listeners = new Set<(settings: AppSettings) => void>();
  private readonly now: () => TimestampMs;

  constructor(options: { initial?: AppSettingsInput; now?: () => TimestampMs } = {}) {
    this.now = options.now ?? (() => Date.now());
    this.settings = options.initial
      ? normalizeAppSettings({
          ...options.initial,
          updatedAt: options.initial.updatedAt ?? this.now(),
        })
      : { ...createDefaultAppSettings(), updatedAt: this.now() };
  }

  getSettings(): AppSettings {
    return this.settings;
  }

  updateSettings(patch: AppSettingsInput): AppSettings {
    const merged = mergeAppSettings(this.settings, patch);
    this.settings = normalizeAppSettings({ ...merged, updatedAt: this.now() });
    this.emit();
    return this.settings;
  }

  reset(): void {
    this.settings = { ...createDefaultAppSettings(), updatedAt: this.now() };
    this.emit();
  }

  subscribe(listener: (settings: AppSettings) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of [...this.listeners]) listener(this.settings);
  }
}

function looksLikeStoredSettings(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const settings = value as Record<string, unknown>;
  const vision = settings.vision as Record<string, unknown> | null | undefined;
  const focusScore = settings.focusScore as Record<string, unknown> | null | undefined;
  const alerts = settings.alerts as Record<string, unknown> | null | undefined;
  const weights = focusScore?.weights as Record<string, unknown> | null | undefined;
  const rules = alerts?.rules as Record<string, unknown> | null | undefined;
  const camera = settings.camera as Record<string, unknown> | null | undefined;
  const sampler = settings.sampler as Record<string, unknown> | null | undefined;
  const privacy = settings.privacy as Record<string, unknown> | null | undefined;
  return Boolean(
    vision &&
    typeof vision.prolongedClosureMs === 'number' &&
    typeof vision.headOrientation === 'object' &&
    vision.headOrientation !== null &&
    focusScore &&
    typeof focusScore.minScorableActiveMs === 'number' &&
    weights &&
    typeof weights.phone === 'number' &&
    typeof weights.eyes === 'number' &&
    alerts &&
    typeof alerts.audioEnabledByPreference === 'boolean' &&
    rules &&
    typeof rules.phone_detected === 'object' &&
    rules.phone_detected !== null &&
    camera &&
    'preferredDeviceId' in camera &&
    sampler &&
    typeof sampler.sampleMaxDimension === 'number' &&
    privacy &&
    'retentionDays' in privacy,
  );
}

function settingsEqual(a: AppSettings, b: unknown): boolean {
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

export interface PersistentSettingsStoreOptions {
  repository: PersistenceRepository;
  now?: () => TimestampMs;
  /** Called when a persistence write/read fails (after the in-memory value has been kept/updated). */
  onError?: (error: AppError) => void;
  /** Called when corrupted/out-of-range stored settings are repaired (defaults to console.warn). */
  onRepair?: (message: string) => void;
}

/**
 * Repository-backed SettingsStore: validates/clamps every update, persists asynchronously in
 * order (last write wins), repairs invalid/corrupted stored settings with a warning while
 * leaving sessions untouched, and keeps an in-memory value available synchronously.
 */
export class PersistentSettingsStore implements SettingsStore {
  private readonly repository: PersistenceRepository;
  private readonly now: () => TimestampMs;
  private readonly onError?: (error: AppError) => void;
  private readonly onRepair: (message: string) => void;
  private readonly listeners = new Set<(settings: AppSettings) => void>();
  private settings: AppSettings;
  private queue: Promise<void> = Promise.resolve();
  private loading: Promise<void> | null = null;

  constructor(options: PersistentSettingsStoreOptions) {
    this.repository = options.repository;
    this.now = options.now ?? (() => Date.now());
    this.onError = options.onError;
    this.onRepair =
      options.onRepair ??
      ((message) => {
        console.warn(`[FocusMind] ${message}`);
      });
    this.settings = { ...createDefaultAppSettings(), updatedAt: this.now() };
  }

  getSettings(): AppSettings {
    return this.settings;
  }

  load(): Promise<void> {
    if (this.loading) return this.loading;
    this.loading = this.loadInternal().finally(() => {
      this.loading = null;
    });
    return this.loading;
  }

  updateSettings(patch: AppSettingsInput): AppSettings {
    const merged = mergeAppSettings(this.settings, patch);
    this.settings = normalizeAppSettings({ ...merged, updatedAt: this.now() });
    this.emit();
    this.enqueuePersist();
    return this.settings;
  }

  reset(): void {
    this.settings = { ...createDefaultAppSettings(), updatedAt: this.now() };
    this.emit();
    this.enqueuePersist();
  }

  subscribe(listener: (settings: AppSettings) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async flush(): Promise<void> {
    await this.queue;
  }

  private async loadInternal(): Promise<void> {
    let record: SettingsRecord;
    try {
      record = await this.repository.getSettings();
    } catch (error) {
      const appError = toAppError(error, 'STORAGE_READ_FAILED');
      this.onError?.(appError);
      throw appError;
    }
    const now = this.now();
    if (!isSettingsRecordShape(record) || !looksLikeStoredSettings(record.settings)) {
      this.onRepair('Stored settings were corrupted or incomplete; defaults were restored.');
      this.settings = { ...createDefaultAppSettings(), updatedAt: now };
      this.emit();
      this.enqueuePersist();
      await this.queue;
      return;
    }
    const storedRaw = record.settings;
    // Upgrade the legacy 15 s internal timeout (not user-editable) to the current default.
    const raw =
      storedRaw.vision.workerStartupTimeoutMs === LEGACY_WORKER_STARTUP_TIMEOUT_MS
        ? {
            ...storedRaw,
            vision: {
              ...storedRaw.vision,
              workerStartupTimeoutMs: DEFAULT_TEMPORAL_CONFIG.workerStartupTimeoutMs,
            },
          }
        : storedRaw;
    const normalizedFromRaw = normalizeAppSettings({
      ...raw,
      updatedAt:
        typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) && raw.updatedAt > 0
          ? raw.updatedAt
          : record.updatedAt,
    });
    if (!settingsEqual(normalizedFromRaw, storedRaw)) {
      this.onRepair('Stored settings contained out-of-range values; they were normalized.');
      this.settings = { ...normalizedFromRaw, updatedAt: now };
      this.emit();
      this.enqueuePersist();
      await this.queue;
      return;
    }
    this.settings = normalizedFromRaw;
    this.emit();
  }

  private enqueuePersist(): void {
    const snapshot = this.settings;
    const record: SettingsRecord = {
      key: 'app',
      schemaVersion: 1,
      updatedAt: snapshot.updatedAt,
      settings: snapshot,
    };
    const task = this.queue.then(() => this.repository.putSettings(record));
    this.queue = task.catch((error) => {
      this.onError?.(toAppError(error, 'STORAGE_WRITE_FAILED'));
    });
  }

  private emit(): void {
    for (const listener of [...this.listeners]) listener(this.settings);
  }
}
