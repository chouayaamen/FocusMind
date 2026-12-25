import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PrivacyService, RetentionResult } from '../../application/privacy-service';
import type { SessionManager } from '../../application/session-manager';
import type { SettingsStore } from '../../application/settings-store';
import { createAppError, toAppError, type AppError } from '../../domain/errors';
import type { PersistenceRepository, SessionRecord } from '../../domain/persistence';
import type { TimestampMs } from '../../domain/vision';
import { downloadBlob } from '../../lib/download';
import {
  PersistenceContext,
  type DataChangeBus,
  type PersistenceContextValue,
  type PersistenceInitStatus,
} from './persistence-context';

interface PersistenceProviderProps {
  repository: PersistenceRepository;
  privacy: PrivacyService;
  store: SettingsStore;
  manager: SessionManager;
  bus: DataChangeBus;
  now: () => TimestampMs;
  /** Resolves the start gate once the first initialization attempt finishes (even if degraded). */
  onInitialAttempted?: () => void;
  children: ReactNode;
}

function isSessionInProgress(manager: SessionManager): boolean {
  const state = manager.getSnapshot().state;
  return state === 'starting' || state === 'active' || state === 'paused' || state === 'stopping';
}

/**
 * Initializes local persistence at app start: opens IndexedDB, loads/repairs settings, recovers
 * interrupted sessions (ADR-0010) and applies the retention policy. Exposes storage status and
 * privacy actions (export, single-session delete, delete-all, retention) to pages.
 */
export function PersistenceProvider({
  repository,
  privacy,
  store,
  manager,
  bus,
  now,
  onInitialAttempted,
  children,
}: PersistenceProviderProps) {
  const [status, setStatus] = useState<PersistenceInitStatus>('initializing');
  const [error, setError] = useState<AppError | null>(null);
  const [recoveredSessions, setRecoveredSessions] = useState<readonly SessionRecord[]>([]);
  const initPromiseRef = useRef<Promise<void> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const initialize = useCallback((): Promise<void> => {
    if (initPromiseRef.current) return initPromiseRef.current;
    const task = (async () => {
      if (mountedRef.current) {
        setStatus('initializing');
        setError(null);
      }
      try {
        await repository.open();
        if (store.load) await store.load();
        const recovered = await manager.recoverOnStartup();
        await privacy.applyRetention({
          retentionDays: store.getSettings().privacy.retentionDays,
        });
        if (mountedRef.current) {
          setRecoveredSessions(recovered);
          setStatus('ready');
          setError(null);
        }
      } catch (caught) {
        const appError = toAppError(caught, 'STORAGE_OPEN_FAILED');
        if (mountedRef.current) {
          setStatus('degraded');
          setError(appError);
        }
      } finally {
        onInitialAttempted?.();
        bus.emit();
      }
    })();
    initPromiseRef.current = task;
    void task.finally(() => {
      if (initPromiseRef.current === task) initPromiseRef.current = null;
    });
    return task;
  }, [bus, manager, onInitialAttempted, privacy, repository, store]);

  useEffect(() => {
    mountedRef.current = true;
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    void initialize();
    return () => {
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        mountedRef.current = false;
        void repository.close().catch(() => undefined);
      }, 0);
    };
  }, [initialize, repository]);

  const retryInitialization = useCallback(async () => {
    initPromiseRef.current = null;
    await initialize();
  }, [initialize]);

  const exportData = useCallback(async () => {
    const result = await privacy.exportAll();
    downloadBlob(result.blob, result.filename);
    return result;
  }, [privacy]);

  const deleteSession = useCallback(
    async (id: string) => {
      const snapshot = manager.getSnapshot();
      if (isSessionInProgress(manager) && snapshot.sessionId === id) {
        throw createAppError(
          'SESSION_INVALID_TRANSITION',
          'Cannot delete a session that is still in progress.',
          true,
        );
      }
      await privacy.deleteSession(id);
      bus.emit();
    },
    [bus, manager, privacy],
  );

  const deleteAllData = useCallback(async () => {
    if (isSessionInProgress(manager)) {
      throw createAppError(
        'SESSION_INVALID_TRANSITION',
        'Cannot delete all local data while a session is in progress.',
        true,
      );
    }
    await privacy.deleteAll();
    store.reset();
    if (store.flush) await store.flush();
    setRecoveredSessions([]);
    bus.emit();
  }, [bus, manager, privacy, store]);

  const applyRetentionNow = useCallback(async (): Promise<RetentionResult> => {
    const result = await privacy.applyRetention({
      retentionDays: store.getSettings().privacy.retentionDays,
    });
    if (result.deletedSessionIds.length > 0) bus.emit();
    return result;
  }, [bus, privacy, store]);

  const value = useMemo<PersistenceContextValue>(
    () => ({
      repository,
      privacy,
      status,
      error,
      recoveredSessions,
      bus,
      now,
      retryInitialization,
      exportData,
      deleteSession,
      deleteAllData,
      applyRetentionNow,
    }),
    [
      repository,
      privacy,
      status,
      error,
      recoveredSessions,
      bus,
      now,
      retryInitialization,
      exportData,
      deleteSession,
      deleteAllData,
      applyRetentionNow,
    ],
  );

  return <PersistenceContext.Provider value={value}>{children}</PersistenceContext.Provider>;
}
