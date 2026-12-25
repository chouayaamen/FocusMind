import { createAppError, toAppError } from '../domain/errors';
import type { ExportBundleV1, PersistenceRepository } from '../domain/persistence';
import { normalizeAppSettings } from '../domain/settings';
import type { TimestampMs } from '../domain/vision';
import { APP_VERSION } from '../domain/version';

export interface ExportResult {
  blob: Blob;
  filename: string;
}

export interface ExportBundleResult extends ExportResult {
  bundle: ExportBundleV1;
}

export interface RetentionResult {
  retentionDays: number | null;
  cutoff: TimestampMs | null;
  deletedSessionIds: string[];
}

export interface ApplyRetentionOptions {
  /** When omitted, the persisted privacy.retentionDays setting is used. */
  retentionDays?: number | null;
  now?: TimestampMs;
}

export interface PrivacyServiceOptions {
  repository: PersistenceRepository;
  now?: () => TimestampMs;
  appVersion?: string;
}

const DAY_MS = 86_400_000;

/** Local-time filename `focusmind-export-YYYYMMDD-HHmmss.json` (DATA_MODEL.md §7.1). */
export function exportFilename(exportedAt: TimestampMs): string {
  const date = new Date(exportedAt);
  const pad = (value: number) => String(value).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());
  return `focusmind-export-${year}${month}${day}-${hours}${minutes}${seconds}.json`;
}

export function serializeExportBundle(bundle: ExportBundleV1): string {
  return JSON.stringify(bundle, null, 2);
}

/**
 * Local-only privacy operations: JSON export (no media, no import in v1), single-session
 * cascade deletion, delete-all, and retention pruning (DATA_MODEL.md §7, ADR-0008).
 */
export class PrivacyService {
  private readonly repository: PersistenceRepository;
  private readonly now: () => TimestampMs;
  readonly appVersion: string;

  constructor(options: PrivacyServiceOptions) {
    this.repository = options.repository;
    this.now = options.now ?? (() => Date.now());
    this.appVersion = options.appVersion ?? APP_VERSION;
  }

  /** Builds the v1 export bundle, JSON blob and local filename without touching the network. */
  async buildExport(): Promise<ExportBundleResult> {
    try {
      const bundle = await this.repository.readExportData();
      const blob = new Blob([serializeExportBundle(bundle)], { type: 'application/json' });
      return { blob, filename: exportFilename(bundle.exportedAt), bundle };
    } catch (error) {
      const cause = toAppError(error, 'EXPORT_FAILED');
      throw createAppError('EXPORT_FAILED', 'Export of local data failed.', true, {
        causeName: cause.code,
        context: { causeCode: cause.code },
      });
    }
  }

  async exportAll(): Promise<ExportResult> {
    const { blob, filename } = await this.buildExport();
    return { blob, filename };
  }

  async deleteSession(id: string): Promise<void> {
    try {
      await this.repository.deleteSessionCascade(id);
    } catch (error) {
      throw toAppError(error, 'STORAGE_DELETE_FAILED');
    }
  }

  async deleteAll(): Promise<void> {
    try {
      await this.repository.deleteAllData();
    } catch (error) {
      throw toAppError(error, 'STORAGE_DELETE_FAILED');
    }
  }

  /**
   * Applies the retention setting: retentionDays null keeps everything; integer >= 7 prunes
   * closed sessions whose endedAt is older than `now - days` (and cascades events/alerts).
   */
  async applyRetention(options: ApplyRetentionOptions = {}): Promise<RetentionResult> {
    let retentionDays = options.retentionDays;
    if (retentionDays === undefined) {
      try {
        const record = await this.repository.getSettings();
        retentionDays = normalizeAppSettings(record.settings).privacy.retentionDays;
      } catch (error) {
        throw toAppError(error, 'STORAGE_READ_FAILED');
      }
    }
    if (retentionDays === null || retentionDays === undefined) {
      return { retentionDays: null, cutoff: null, deletedSessionIds: [] };
    }
    if (typeof retentionDays !== 'number' || !Number.isFinite(retentionDays)) {
      return { retentionDays: null, cutoff: null, deletedSessionIds: [] };
    }
    const days = Math.max(7, Math.round(retentionDays));
    const now = options.now ?? this.now();
    const cutoff = now - days * DAY_MS;
    try {
      const result = await this.repository.pruneSessionsBefore(cutoff);
      return { retentionDays: days, cutoff, deletedSessionIds: [...result.deletedSessionIds] };
    } catch (error) {
      throw toAppError(error, 'STORAGE_DELETE_FAILED');
    }
  }
}
