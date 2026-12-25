import type { ReactNode } from 'react';
import type { SettingsStore } from '../../application/settings-store';
import { SettingsContext } from './settings-context';

export function SettingsProvider({
  store,
  children,
}: {
  store: SettingsStore;
  children: ReactNode;
}) {
  return <SettingsContext.Provider value={store}>{children}</SettingsContext.Provider>;
}
