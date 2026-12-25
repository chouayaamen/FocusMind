import type { PersistenceRepository, SessionRecord } from '../domain/persistence';
import type { LocalDateRange } from '../application/analytics-service';

const PAGE_SIZE = 200;

/**
 * Loads all sessions whose createdAt falls in `[range.fromMs, range.toMs)` using bounded
 * paginated queries (never a raw unbounded getAll in UI code).
 */
export async function loadSessionsInRange(
  repository: PersistenceRepository,
  range: LocalDateRange,
  subjectKey?: string | null,
): Promise<SessionRecord[]> {
  if (range.toMs <= range.fromMs) return [];
  const results: SessionRecord[] = [];
  let offset = 0;
  for (;;) {
    const page = await repository.listSessions({
      fromCreatedAt: range.fromMs,
      toCreatedAt: range.toMs - 1,
      subjectKey: subjectKey ?? undefined,
      limit: PAGE_SIZE,
      offset,
      sort: 'createdAt_asc',
    });
    results.push(...page);
    if (page.length < PAGE_SIZE) break;
    offset += page.length;
  }
  return results;
}
