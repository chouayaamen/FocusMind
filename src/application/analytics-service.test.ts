import { describe, expect, it } from 'vitest';
import {
  addLocalDays,
  aggregatePeriod,
  aggregateSessions,
  buildDailySeries,
  buildSessionTimeline,
  buildWeeklySeries,
  compareSessions,
  computeSessionReport,
  currentIsoWeekRange,
  filterSessionsBySubject,
  lastIsoWeeksRange,
  lastLocalDaysRange,
  localDateKey,
  selectClosedSessions,
  sessionMatchesSubjectQuery,
  startOfIsoWeek,
  startOfLocalDay,
} from './analytics-service';
import { makeAlertRecord, makeEventRecord, makeSessionRecord } from '../test/persistence-fixtures';

const at = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(y, m - 1, d, h, min, 0, 0).getTime();

const DAY1 = at(2026, 12, 21, 9); // Monday
const DAY2 = at(2026, 12, 22, 9);
const DAY3 = at(2026, 12, 23, 9);
const DAY4 = at(2026, 12, 24, 9);

function aggregateFixture() {
  const s1 = makeSessionRecord({
    id: 's1',
    draft: { subject: 'Mathématiques', objective: 'Intégrales', plannedDurationMin: 25 },
    createdAt: DAY1,
    activeMs: 60_000,
  });
  const phone = makeEventRecord('phone_detected', {
    id: 'e-phone',
    sessionId: 's2',
    startedAt: DAY2,
    confirmedAt: DAY2 + 1_500,
    endedAt: DAY2 + 240_000,
  });
  const eyes = makeEventRecord('eyes_closed_prolonged', {
    id: 'e-eyes',
    sessionId: 's2',
    startedAt: DAY2,
    confirmedAt: DAY2 + 1_500,
    endedAt: DAY2 + 192_000,
  });
  const alert = makeAlertRecord({
    id: 'a-s2',
    sessionId: 's2',
    eventId: phone.id,
    triggeredAt: DAY2 + 1_500,
  });
  const s2 = makeSessionRecord(
    {
      id: 's2',
      draft: { subject: 'Mathématiques', objective: 'Exercices', plannedDurationMin: 25 },
      createdAt: DAY2,
      activeMs: 240_000,
    },
    { events: [phone, eyes], alerts: [alert], faceObservedMs: 192_000 },
  );
  const partialPhone = makeEventRecord('phone_detected', {
    id: 'e-partial-phone',
    sessionId: 's3',
    startedAt: DAY3,
    confirmedAt: DAY3 + 1_500,
    endedAt: DAY3 + 6_000,
  });
  const s3 = makeSessionRecord(
    {
      id: 's3',
      draft: { subject: 'Physique', objective: 'Fiches', plannedDurationMin: null },
      createdAt: DAY3,
      activeMs: 60_000,
      endReason: 'user',
      recoveredAt: DAY3 + 120_000,
    },
    { events: [partialPhone], faceObservedMs: 0 },
  );
  const s4 = makeSessionRecord(
    {
      id: 's4',
      draft: { subject: 'Physique', objective: 'Lecture', plannedDurationMin: null },
      createdAt: DAY4,
      activeMs: 20_000,
    },
    { faceObservedMs: 0 },
  );
  const active = makeSessionRecord({
    id: 's-active',
    state: 'active',
    createdAt: DAY3,
    endedAt: null,
    endReason: null,
    activeMs: 60_000,
  });
  return { s1, s2, s3, s4, active, phone, eyes, alert };
}

describe('Analytics local calendar boundaries and ISO weeks', () => {
  it('computes local day boundaries, day keys and Monday-start ISO weeks across year boundaries', () => {
    const sundayLate = at(2026, 12, 27, 23, 30);
    const mondayEarly = at(2026, 12, 28, 0, 30);
    expect(startOfLocalDay(sundayLate)).toBe(at(2026, 12, 27));
    expect(localDateKey(sundayLate)).toBe('2026-12-27');
    expect(localDateKey(at(2026, 1, 5, 12))).toBe('2026-01-05');
    expect(startOfIsoWeek(sundayLate)).toBe(at(2026, 12, 21));
    expect(startOfIsoWeek(mondayEarly)).toBe(at(2026, 12, 28));
    // Friday 2027-01-01 still belongs to the ISO week starting Monday 2026-12-28.
    expect(startOfIsoWeek(at(2027, 1, 1, 12))).toBe(at(2026, 12, 28));
    expect(addLocalDays(at(2026, 12, 21), 7)).toBe(at(2026, 12, 28));
    expect(currentIsoWeekRange(at(2026, 12, 24, 15))).toEqual({
      fromMs: at(2026, 12, 21),
      toMs: at(2026, 12, 28),
    });
  });

  it('builds last-N-days and last-N-ISO-weeks ranges including the current period', () => {
    const now = at(2026, 12, 24, 15); // Thursday
    expect(lastLocalDaysRange(now, 7)).toEqual({
      fromMs: at(2026, 12, 18),
      toMs: at(2026, 12, 25),
    });
    expect(lastIsoWeeksRange(now, 3)).toEqual({
      fromMs: at(2026, 12, 7),
      toMs: at(2026, 12, 28),
    });
  });
});

describe('Analytics aggregation definitions (OQ-12)', () => {
  it('computes activeMs-weighted period score, summed estimated focus time, counts and coverage', () => {
    const { s1, s2, s3, s4, active } = aggregateFixture();
    const aggregate = aggregateSessions([s1, s2, s3, s4, active]);

    expect(s1.metrics.score).toMatchObject({ status: 'available', score: 100 });
    expect(s2.metrics.score).toMatchObject({ status: 'available', score: 0 });
    expect(s3.metrics.score).toMatchObject({
      status: 'partial',
      score: 90,
      estimatedFocusMs: 54_000,
    });
    expect(s4.metrics.score).toMatchObject({ status: 'insufficient_data', score: null });

    expect(aggregate.sessionCount).toBe(4); // non-terminal active session excluded
    expect(aggregate.completedSessionCount).toBe(4);
    expect(aggregate.errorSessionCount).toBe(0);
    expect(aggregate.scoredSessionCount).toBe(3);
    expect(aggregate.unscoredSessionCount).toBe(1);
    expect(aggregate.partialSessionCount).toBe(1);
    expect(aggregate.recoveredSessionCount).toBe(1);
    // round((100*60000 + 0*240000 + 90*60000) / (60000+240000+60000)) = 32
    expect(aggregate.periodScore).toBe(32);
    expect(aggregate.estimatedFocusMs).toBe(114_000);
    expect(aggregate.trackedActiveMs).toBe(380_000);
    expect(aggregate.faceObservedMs).toBe(240_000);
    expect(aggregate.faceCoverageRatio).toBeCloseTo(240_000 / 380_000, 6);
    expect(aggregate.phoneDetectedMs).toBe(246_000);
    expect(aggregate.prolongedEyesClosedMs).toBe(192_000);
    expect(aggregate.eventCounts).toMatchObject({
      phone_detected: 2,
      eyes_closed_prolonged: 1,
      face_absent: 0,
      head_orientation_changed: 0,
    });
    expect(aggregate.alertCount).toBe(1);
  });

  it('returns a null score and zero estimated focus when no session is scored', () => {
    const { s4 } = aggregateFixture();
    const aggregate = aggregateSessions([s4]);
    expect(aggregate.sessionCount).toBe(1);
    expect(aggregate.scoredSessionCount).toBe(0);
    expect(aggregate.unscoredSessionCount).toBe(1);
    expect(aggregate.periodScore).toBeNull();
    expect(aggregate.estimatedFocusMs).toBe(0);
    expect(aggregate.trackedActiveMs).toBe(20_000);
    expect(aggregate.faceCoverageRatio).toBe(0);
    expect(aggregateSessions([])).toMatchObject({
      sessionCount: 0,
      periodScore: null,
      estimatedFocusMs: 0,
      faceCoverageRatio: null,
    });
  });

  it('filters by local createdAt range [from, to) and exact subjectKey', () => {
    const { s1, s2, s3, s4 } = aggregateFixture();
    const sessions = [s1, s2, s3, s4];
    const range = { fromMs: DAY2, toMs: DAY4 };
    const selected = selectClosedSessions(sessions, range);
    expect(selected.map((session) => session.id)).toEqual(['s2', 's3']);

    const maths = aggregatePeriod(sessions, range, { subjectKey: 'mathématiques' });
    expect(maths.sessionCount).toBe(1);
    expect(maths.periodScore).toBe(0);
    expect(maths.trackedActiveMs).toBe(240_000);

    const all = aggregatePeriod(sessions, range);
    expect(all.sessionCount).toBe(2);
    expect(all.periodScore).toBe(18); // round((0*240000 + 90*60000)/300000)
    expect(aggregatePeriod(sessions, { fromMs: DAY4 + 1, toMs: DAY4 + 1000 }).sessionCount).toBe(0);
  });

  it('builds zero-filled daily and weekly buckets from real sessions', () => {
    const { s1, s2, s3, s4 } = aggregateFixture();
    const sessions = [s1, s2, s3, s4];
    const week = currentIsoWeekRange(at(2026, 12, 24, 12));
    const daily = buildDailySeries(sessions, week);
    expect(daily).toHaveLength(7);
    expect(daily.map((bucket) => bucket.key)).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
    expect(daily[0]?.aggregate).toMatchObject({ sessionCount: 1, periodScore: 100 });
    expect(daily[1]?.aggregate).toMatchObject({ sessionCount: 1, periodScore: 0 });
    expect(daily[2]?.aggregate).toMatchObject({
      sessionCount: 1,
      scoredSessionCount: 1,
      partialSessionCount: 1,
      periodScore: 90,
    });
    expect(daily[3]?.aggregate).toMatchObject({
      sessionCount: 1,
      unscoredSessionCount: 1,
      periodScore: null,
    });
    expect(daily[4]?.aggregate).toMatchObject({ sessionCount: 0, periodScore: null });

    const weeklyRange = { fromMs: at(2026, 12, 14), toMs: at(2026, 12, 28) };
    const weekly = buildWeeklySeries(sessions, weeklyRange);
    expect(weekly).toHaveLength(2);
    expect(weekly[0]).toMatchObject({ key: '2026-12-14' });
    expect(weekly[0]?.aggregate.sessionCount).toBe(0);
    expect(weekly[1]).toMatchObject({ key: '2026-12-21' });
    expect(weekly[1]?.aggregate).toMatchObject({
      sessionCount: 4,
      scoredSessionCount: 3,
      partialSessionCount: 1,
      unscoredSessionCount: 1,
      periodScore: 32,
    });
  });

  it('filters sessions by subject search over subject and objective text', () => {
    const { s1, s2, s3 } = aggregateFixture();
    expect(sessionMatchesSubjectQuery(s1, 'math')).toBe(true);
    expect(sessionMatchesSubjectQuery(s1, 'INTÉGRALES')).toBe(true);
    expect(sessionMatchesSubjectQuery(s1, 'physique')).toBe(false);
    expect(filterSessionsBySubject([s1, s2, s3], 'fiches').map((session) => session.id)).toEqual([
      's3',
    ]);
    expect(filterSessionsBySubject([s1, s2, s3], '  ')).toHaveLength(3);
  });
});

describe('Analytics session report, timeline and comparison', () => {
  it('builds a confirmed-only sorted report and merged timeline (events before alerts on ties)', () => {
    const { s2, phone, eyes, alert } = aggregateFixture();
    const uncertain = makeEventRecord('face_absent', {
      id: 'uncertain',
      sessionId: 's2',
      startedAt: DAY2 - 500,
      certainty: 'uncertain',
    });
    const earlyAlert = makeAlertRecord({
      id: 'alert-early',
      sessionId: 's2',
      eventId: phone.id,
      triggeredAt: DAY2,
    });
    const report = computeSessionReport(s2, [eyes, uncertain, phone], [alert, earlyAlert]);
    expect(report.events.map((event) => event.id)).toEqual([eyes.id, phone.id]);
    expect(report.alerts.map((item) => item.id)).toEqual(['alert-early', alert.id]);
    expect(report.timeline.map((item) => `${item.kind}:${item.at}`)).toEqual([
      `event:${DAY2}`,
      `event:${DAY2}`,
      `alert:${DAY2}`,
      `alert:${alert.triggeredAt}`,
    ]);

    const timeline = buildSessionTimeline([phone, eyes], [alert]);
    expect(timeline.filter((item) => item.kind === 'event')).toHaveLength(2);
    expect(timeline[0]).toMatchObject({ kind: 'event', event: { id: eyes.id } });
  });

  it('compares two sessions with second − first deltas and null when a score is unavailable', () => {
    const { s1, s2, s3, s4 } = aggregateFixture();
    const comparison = compareSessions(s1, s2);
    expect(comparison.delta).toMatchObject({
      activeMs: 180_000,
      score: -100,
      estimatedFocusMs: -60_000,
      phoneDetectedMs: 240_000,
      prolongedEyesClosedMs: 192_000,
      alertCount: 1,
    });
    expect(comparison.delta.eventCounts.phone_detected).toBe(1);
    expect(comparison.delta.eventCounts.eyes_closed_prolonged).toBe(1);
    expect(comparison.delta.faceCoverageRatio).toBeCloseTo(0.8 - 0.8, 6);

    const partialComparison = compareSessions(s1, s3);
    expect(partialComparison.delta.score).toBe(-10);
    expect(partialComparison.delta.faceCoverageRatio).toBeCloseTo(-0.8, 6);

    const insufficient = compareSessions(s1, s4);
    expect(insufficient.delta.score).toBeNull();
    expect(insufficient.delta.estimatedFocusMs).toBeNull();
    expect(insufficient.delta.faceCoverageRatio).toBeCloseTo(-0.8, 6);
  });
});
