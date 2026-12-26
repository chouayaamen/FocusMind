import { createContext, useContext } from 'react';

/**
 * True when an AppProviders ancestor already supplies local services (tests or custom hosts).
 * AuthenticatedApp uses this to avoid nesting a second set of services while keeping the
 * production path (no outer providers) scoped to the signed-in user id.
 */
export const AppServicesPresentContext = createContext(false);

export function useAppServicesPresent(): boolean {
  return useContext(AppServicesPresentContext);
}
