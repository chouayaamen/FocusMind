import { IndexedDbPersistenceRepository } from '../adapters/indexeddb-repository';
import type { AlertRecord } from '../domain/alerts';
import type { EventRecord } from '../domain/events';
import type { SessionRecord } from '../domain/persistence';

export interface SeedEntry {
  session: SessionRecord;
  events?: readonly EventRecord[];
  alerts?: readonly AlertRecord[];
}

/**
 * Opens the default test IndexedDB repository (fake-indexeddb global, cleaned between tests)
 * and seeds committed sessions/events/alerts. The returned repository is passed to
 * `AppProviders`/`renderWithRouter`, which owns and closes it on unmount.
 */
export async function seedGlobalRepository(
  entries: readonly SeedEntry[],
  options: { now?: () => number } = {},
): Promise<IndexedDbPersistenceRepository> {
  const repository = new IndexedDbPersistenceRepository({
    now: options.now ?? (() => Date.now()),
  });
  await repository.open();
  for (const entry of entries) {
    await repository.commitCheckpoint(entry.session, entry.events ?? [], entry.alerts ?? []);
  }
  return repository;
}
