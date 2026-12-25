import { createContext, useCallback, useContext, useSyncExternalStore } from 'react';
import type { SettingsStore } from '../../application/settings-store';
import type { AppSettings } from '../../domain/settings';

export const SettingsContext = createContext<SettingsStore | null>(null);

export function useSettingsStore(): SettingsStore {
  const store = useContext(SettingsContext);
  if (!store) throw new Error('useSettingsStore must be used inside a SettingsProvider.');
  return store;
}

export function useAppSettings(): AppSettings {
  const store = useSettingsStore();
  const subscribe = useCallback(
    (onChange: () => void) => {
      return store.subscribe(() => onChange());
    },
    [store],
  );
  const getSnapshot = useCallback(() => store.getSettings(), [store]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
