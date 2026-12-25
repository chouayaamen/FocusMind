import { createContext, useContext, useSyncExternalStore } from 'react';
import type {
  ExportResult,
  PrivacyService,
  RetentionResult,
} from '../../application/privacy-service';
import type { AppError } from '../../domain/errors';
import type { PersistenceRepository, SessionRecord } from '../../domain/persistence';
import type { TimestampMs } from '../../domain/vision';

export type PersistenceInitStatus = 'initializing' | 'ready' | 'degraded';

/** Small external store bumped whenever persisted data changes (session finalized/deleted). */
export class DataChangeBus {
  private version = 0;
  private readonly listeners = new Set<() => void>();

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getVersion = (): number => this.version;

  emit = (): void => {
    this.version += 1;
    for (const listener of [...this.listeners]) listener();
  };
}

export interface PersistenceContextValue {
  repository: PersistenceRepository;
  privacy: PrivacyService;
  status: PersistenceInitStatus;
  error: AppError | null;
  recoveredSessions: readonly SessionRecord[];
  bus: DataChangeBus;
  now: () => TimestampMs;
  retryInitialization(): Promise<void>;
  exportData(): Promise<ExportResult>;
  deleteSession(id: string): Promise<void>;
  deleteAllData(): Promise<void>;
  applyRetentionNow(): Promise<RetentionResult>;
}

export const PersistenceContext = createContext<PersistenceContextValue | null>(null);

export function usePersistence(): PersistenceContextValue {
  const value = useContext(PersistenceContext);
  if (!value) {
    throw new Error('usePersistence must be used inside a PersistenceProvider.');
  }
  return value;
}

export function useDataRevision(): number {
  const { bus } = usePersistence();
  return useSyncExternalStore(bus.subscribe, bus.getVersion, bus.getVersion);
}
