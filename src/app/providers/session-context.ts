import { createContext, useCallback, useContext, useSyncExternalStore } from 'react';
import type { AlertManager, AlertManagerState } from '../../application/alert-manager';
import type { AudioService } from '../../application/audio-service';
import type { SessionManager, SessionSnapshot } from '../../application/session-manager';

export const SessionManagerContext = createContext<SessionManager | null>(null);
export const AudioServiceContext = createContext<AudioService | null>(null);

export function useSessionManager(): SessionManager {
  const manager = useContext(SessionManagerContext);
  if (!manager) {
    throw new Error('useSessionManager must be used inside a SessionProvider.');
  }
  return manager;
}

export function useSessionSnapshot(): SessionSnapshot {
  const manager = useSessionManager();
  const subscribe = useCallback(
    (onChange: () => void) => {
      return manager.subscribe(() => onChange());
    },
    [manager],
  );
  const getSnapshot = useCallback(() => manager.getSnapshot(), [manager]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useAlertManager(): AlertManager {
  return useSessionManager().getAlertManager();
}

export function useAlertManagerState(): AlertManagerState {
  const alertManager = useAlertManager();
  const subscribe = useCallback(
    (onChange: () => void) => {
      return alertManager.subscribe(() => onChange());
    },
    [alertManager],
  );
  const getSnapshot = useCallback(() => alertManager.getState(), [alertManager]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useAudioService(): AudioService {
  const audioService = useContext(AudioServiceContext);
  if (!audioService) {
    throw new Error('useAudioService must be used inside a SessionProvider.');
  }
  return audioService;
}
