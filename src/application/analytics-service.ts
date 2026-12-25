import type { AlertRecord } from '../domain/alerts';
import {
  emptyEventCounts,
  isConfirmedEvent,
  type EventCounts,
  type EventRecord,
} from '../domain/events';
import { isClosedSession, type SessionRecord } from '../domain/persistence';
import type { TimestampMs } from '../domain/vision';

/** Local calendar range [fromMs, toMs). */
export interface LocalDateRange {
  fromMs: TimestampMs;
  toMs: TimestampMs;
}

export interface PeriodAggregate {
  /** Closed sessions (completed or error) in the period/subject selection. */
  sessionCount: number;
  completedSessionCount: number;
  errorSessionCount: number;
  /** Sessions with `available` or `partial` score and `activeMs > 0`. */
  scoredSessionCount: number;
  /** Sessions excluded from the score average (insufficient_data or zero active). */
  unscoredSessionCount: number;
  partialSessionCount: number;
  /** Recovered/interrupted sessions included with their last-checkpoint data. */
  recoveredSessionCount: number;
  /** Sum of activeMs across all closed sessions. */
  trackedActiveMs: number;
  faceObservedMs: number;
  faceCoverageRatio: number | null;
  /** activeMs-weighted average of scored session scores, rounded; null when none. */
  periodScore: number | null;
  /** Sum of estimatedFocusMs over scored sessions (derived estimate). */
  estimatedFocusMs: number;
  phoneDetectedMs: number;
  prolongedEyesClosedMs: number;
  faceAbsentMs: number;
  eventCounts: EventCounts;
  alertCount: number;
}

export interface PeriodBucket {
  key: string;
  startMs: TimestampMs;
  endMs: TimestampMs;
  aggregate: PeriodAggregate;
}

export interface PeriodSelectionOptions {
  /** Exact normalized subject key filter. */
  subjectKey?: string | null;
}

export type SessionTimelineItem =
  | { kind: 'event'; at: TimestampMs; event: EventRecord }
  | { kind: 'alert'; at: TimestampMs; alert: AlertRecord };

export interface SessionReport {
  session: SessionRecord;
  events: EventRecord[];
  alerts: AlertRecord[];
  timeline: SessionTimelineItem[];
}

export interface SessionMetricDelta {
  activeMs: number;
  pausedMs: number;
  score: number | null;
  estimatedFocusMs: number | null;
  phoneDetectedMs: number;
  prolongedEyesClosedMs: number;
  faceAbsentMs: number;
  faceCoverageRatio: number | null;
  alertCount: number;
  eventCounts: EventCounts;
}

export interface SessionComparison {
  first: SessionRecord;
  second: SessionRecord;
  /** second − first for every numeric metric (null when a value is not available). */
  delta: SessionMetricDelta;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function startOfLocalDay(timestampMs: TimestampMs): TimestampMs {
  const date = new Date(timestampMs);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0).getTime();
}

/** Adds calendar days in local time (DST-safe). `timestampMs` is normalized to local midnight. */
export function addLocalDays(timestampMs: TimestampMs, days: number): TimestampMs {
  const start = startOfLocalDay(timestampMs);
  const date = new Date(start);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 0, 0, 0, 0).getTime();
}

/** ISO week starts on Monday at local midnight (OQ-12 approved definition). */
export function startOfIsoWeek(timestampMs: TimestampMs): TimestampMs {
  const dayStart = startOfLocalDay(timestampMs);
  const date = new Date(dayStart);
  const dayOfWeek = date.getDay(); // 0 = Sunday
  const offset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + offset,
    0,
    0,
    0,
    0,
  ).getTime();
}

/** Local calendar date key `YYYY-MM-DD` (not UTC). */
export function localDateKey(timestampMs: TimestampMs): string {
  const date = new Date(timestampMs);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function currentIsoWeekRange(nowMs: TimestampMs): LocalDateRange {
  const fromMs = startOfIsoWeek(nowMs);
  return { fromMs, toMs: addLocalDays(fromMs, 7) };
}

/** Last `days` local calendar days, including today. */
export function lastLocalDaysRange(nowMs: TimestampMs, days: number): LocalDateRange {
  const count = Math.max(1, Math.round(days));
  const today = startOfLocalDay(nowMs);
  return { fromMs: addLocalDays(today, -(count - 1)), toMs: addLocalDays(today, 1) };
}

/** Last `weeks` ISO weeks (Monday start), including the current week. */
export function lastIsoWeeksRange(nowMs: TimestampMs, weeks: number): LocalDateRange {
  const count = Math.max(1, Math.round(weeks));
  const currentWeekStart = startOfIsoWeek(nowMs);
  return {
    fromMs: addLocalDays(currentWeekStart, -(count - 1) * 7),
    toMs: addLocalDays(currentWeekStart, 7),
  };
}

/** Selects closed sessions in `[fromMs, toMs)` by local createdAt anchor and optional subject. */
export function selectClosedSessions(
  sessions: readonly SessionRecord[],
  range: LocalDateRange,
  options: PeriodSelectionOptions = {},
): SessionRecord[] {
  const subjectKey = options.subjectKey?.trim() || null;
  return sessions.filter((session) => {
    if (!isClosedSession(session)) return false;
    if (session.createdAt < range.fromMs || session.createdAt >= range.toMs) return false;
    if (subjectKey && session.subjectKey !== subjectKey) return false;
    return true;
  });
}

/** Aggregate closed sessions using the approved OQ-12 definitions (FOCUS_SCORING_SPEC §7). */
export function aggregateSessions(sessions: readonly SessionRecord[]): PeriodAggregate {
  const counts = emptyEventCounts();
  let sessionCount = 0;
  let completedSessionCount = 0;
  let errorSessionCount = 0;
  let scoredSessionCount = 0;
  let unscoredSessionCount = 0;
  let partialSessionCount = 0;
  let recoveredSessionCount = 0;
  let trackedActiveMs = 0;
  let faceObservedMs = 0;
  let weightedScoreSum = 0;
  let scoreWeightSum = 0;
  let estimatedFocusMs = 0;
  let phoneDetectedMs = 0;
  let prolongedEyesClosedMs = 0;
  let faceAbsentMs = 0;
  let alertCount = 0;

  for (const session of sessions) {
    if (!isClosedSession(session)) continue;
    const metrics = session.metrics;
    sessionCount += 1;
    if (session.state === 'error') errorSessionCount += 1;
    else completedSessionCount += 1;
    if (session.recoveredAt !== null || session.endReason === 'interrupted') {
      recoveredSessionCount += 1;
    }

    const activeMs = Math.max(0, metrics.activeMs);
    trackedActiveMs += activeMs;
    faceObservedMs += clamp(metrics.faceObservedMs, 0, activeMs);
    phoneDetectedMs += Math.max(0, metrics.phoneDetectedMs);
    prolongedEyesClosedMs += Math.max(0, metrics.prolongedEyesClosedMs);
    faceAbsentMs += Math.max(0, metrics.faceAbsentMs);
    alertCount += Math.max(0, metrics.alertCount);
    counts.face_absent += metrics.eventCounts.face_absent;
    counts.eyes_closed_prolonged += metrics.eventCounts.eyes_closed_prolonged;
    counts.phone_detected += metrics.eventCounts.phone_detected;
    counts.head_orientation_changed += metrics.eventCounts.head_orientation_changed;

    const score = metrics.score;
    const scored =
      (score.status === 'available' || score.status === 'partial') &&
      score.score !== null &&
      activeMs > 0;
    if (scored && score.score !== null) {
      scoredSessionCount += 1;
      if (score.status === 'partial') partialSessionCount += 1;
      weightedScoreSum += score.score * activeMs;
      scoreWeightSum += activeMs;
      if (score.estimatedFocusMs !== null) {
        estimatedFocusMs += Math.max(0, score.estimatedFocusMs);
      }
    } else {
      unscoredSessionCount += 1;
    }
  }

  return {
    sessionCount,
    completedSessionCount,
    errorSessionCount,
    scoredSessionCount,
    unscoredSessionCount,
    partialSessionCount,
    recoveredSessionCount,
    trackedActiveMs,
    faceObservedMs,
    faceCoverageRatio: trackedActiveMs > 0 ? clamp(faceObservedMs / trackedActiveMs, 0, 1) : null,
    periodScore: scoreWeightSum > 0 ? Math.round(weightedScoreSum / scoreWeightSum) : null,
    estimatedFocusMs,
    phoneDetectedMs,
    prolongedEyesClosedMs,
    faceAbsentMs,
    eventCounts: counts,
    alertCount,
  };
}

export function aggregatePeriod(
  sessions: readonly SessionRecord[],
  range: LocalDateRange,
  options: PeriodSelectionOptions = {},
): PeriodAggregate {
  return aggregateSessions(selectClosedSessions(sessions, range, options));
}

/** Daily buckets covering `range.fromMs` (local midnight) through `range.toMs` exclusive. */
export function buildDailySeries(
  sessions: readonly SessionRecord[],
  range: LocalDateRange,
  options: PeriodSelectionOptions = {},
): PeriodBucket[] {
  const buckets: PeriodBucket[] = [];
  let cursor = startOfLocalDay(range.fromMs);
  while (cursor < range.toMs) {
    const next = addLocalDays(cursor, 1);
    const endMs = Math.min(next, range.toMs);
    buckets.push({
      key: localDateKey(cursor),
      startMs: cursor,
      endMs,
      aggregate: aggregateSessions(
        selectClosedSessions(sessions, { fromMs: cursor, toMs: endMs }, options),
      ),
    });
    cursor = next;
  }
  return buckets;
}

/** ISO-week buckets (Monday local midnight) covering weeks intersecting the range. */
export function buildWeeklySeries(
  sessions: readonly SessionRecord[],
  range: LocalDateRange,
  options: PeriodSelectionOptions = {},
): PeriodBucket[] {
  const buckets: PeriodBucket[] = [];
  let cursor = startOfIsoWeek(range.fromMs);
  while (cursor < range.toMs) {
    const next = addLocalDays(cursor, 7);
    const endMs = Math.min(next, range.toMs);
    const aggregate = aggregateSessions(
      selectClosedSessions(sessions, { fromMs: cursor, toMs: endMs }, options),
    );
    buckets.push({
      key: localDateKey(cursor),
      startMs: cursor,
      endMs,
      aggregate,
    });
    cursor = next;
  }
  return buckets;
}

/** Case/diacritic-preserving local lowercase search over subject and objective. */
export function sessionMatchesSubjectQuery(
  session: Pick<SessionRecord, 'subjectKey' | 'draft'>,
  query: string,
): boolean {
  const needle = query.trim().toLocaleLowerCase('fr');
  if (!needle) return true;
  if (session.subjectKey.includes(needle)) return true;
  return session.draft.objective.toLocaleLowerCase('fr').includes(needle);
}

export function filterSessionsBySubject(
  sessions: readonly SessionRecord[],
  query: string,
): SessionRecord[] {
  const needle = query.trim();
  if (!needle) return [...sessions];
  return sessions.filter((session) => sessionMatchesSubjectQuery(session, needle));
}

function sortConfirmedEvents(events: readonly EventRecord[]): EventRecord[] {
  return events
    .filter(isConfirmedEvent)
    .slice()
    .sort(
      (a, b) => a.startedAt - b.startedAt || a.createdAt - b.createdAt || a.id.localeCompare(b.id),
    );
}

function sortAlerts(alerts: readonly AlertRecord[]): AlertRecord[] {
  return alerts
    .slice()
    .sort(
      (a, b) =>
        a.triggeredAt - b.triggeredAt || a.createdAt - b.createdAt || a.id.localeCompare(b.id),
    );
}

export function buildSessionTimeline(
  events: readonly EventRecord[],
  alerts: readonly AlertRecord[] = [],
): SessionTimelineItem[] {
  const items: SessionTimelineItem[] = [
    ...sortConfirmedEvents(events).map((event) => ({
      kind: 'event' as const,
      at: event.startedAt,
      event,
    })),
    ...sortAlerts(alerts).map((alert) => ({
      kind: 'alert' as const,
      at: alert.triggeredAt,
      alert,
    })),
  ];
  return items.sort((a, b) => {
    if (a.at !== b.at) return a.at - b.at;
    if (a.kind !== b.kind) return a.kind === 'event' ? -1 : 1;
    const aId = a.kind === 'event' ? a.event.id : a.alert.id;
    const bId = b.kind === 'event' ? b.event.id : b.alert.id;
    return aId.localeCompare(bId);
  });
}

export function computeSessionReport(
  session: SessionRecord,
  events: readonly EventRecord[],
  alerts: readonly AlertRecord[],
): SessionReport {
  const confirmedEvents = sortConfirmedEvents(events);
  const sortedAlerts = sortAlerts(alerts);
  return {
    session,
    events: confirmedEvents,
    alerts: sortedAlerts,
    timeline: buildSessionTimeline(confirmedEvents, sortedAlerts),
  };
}

/** Compares two sessions; every delta is `second − first`. */
export function compareSessions(first: SessionRecord, second: SessionRecord): SessionComparison {
  const a = first.metrics;
  const b = second.metrics;
  const counts = emptyEventCounts();
  counts.face_absent = b.eventCounts.face_absent - a.eventCounts.face_absent;
  counts.eyes_closed_prolonged =
    b.eventCounts.eyes_closed_prolonged - a.eventCounts.eyes_closed_prolonged;
  counts.phone_detected = b.eventCounts.phone_detected - a.eventCounts.phone_detected;
  counts.head_orientation_changed =
    b.eventCounts.head_orientation_changed - a.eventCounts.head_orientation_changed;

  return {
    first,
    second,
    delta: {
      activeMs: b.activeMs - a.activeMs,
      pausedMs: b.pausedMs - a.pausedMs,
      score:
        a.score.score !== null && b.score.score !== null ? b.score.score - a.score.score : null,
      estimatedFocusMs:
        a.score.estimatedFocusMs !== null && b.score.estimatedFocusMs !== null
          ? b.score.estimatedFocusMs - a.score.estimatedFocusMs
          : null,
      phoneDetectedMs: b.phoneDetectedMs - a.phoneDetectedMs,
      prolongedEyesClosedMs: b.prolongedEyesClosedMs - a.prolongedEyesClosedMs,
      faceAbsentMs: b.faceAbsentMs - a.faceAbsentMs,
      faceCoverageRatio:
        a.faceCoverageRatio !== null && b.faceCoverageRatio !== null
          ? b.faceCoverageRatio - a.faceCoverageRatio
          : null,
      alertCount: b.alertCount - a.alertCount,
      eventCounts: counts,
    },
  };
}
