import { describe, expect, it } from 'vitest';
import {
  answerCoachQuestion,
  buildDailySummary,
  buildRecommendations,
  buildSubjectBreakdown,
  buildWeeklyTrend,
  COACH_LOOKBACK_DAYS,
  type CoachContext,
} from './study-coach-service';
import type { EventRecord } from '../domain/events';
import type { SessionRecord } from '../domain/persistence';
import { makeEventRecord, makeSessionRecord } from '../test/persistence-fixtures';

const NOW = new Date(2026, 11, 25, 12, 0, 0, 0).getTime(); // Friday 2026-12-25 (ISO week starts Mon 21)

function at(month: number, day: number, hour = 9, minute = 0) {
  return new Date(2026, month - 1, day, hour, minute, 0, 0).getTime();
}

function cleanSession(
  id: string,
  subject: string,
  createdAt: number,
  options: { activeMs?: number; faceObservedMs?: number; events?: EventRecord[] } = {},
): SessionRecord {
  const activeMs = options.activeMs ?? 60_000;
  const faceObservedMs = options.faceObservedMs ?? Math.round(Math.min(activeMs, activeMs * 0.8));
  return makeSessionRecord(
    {
      id,
      draft: { subject, objective: '', plannedDurationMin: null },
      createdAt,
      activeMs,
    },
    { events: options.events ?? [], faceObservedMs },
  );
}

function phoneEvent(id: string, sessionId: string, createdAt: number): EventRecord {
  return makeEventRecord('phone_detected', {
    id,
    sessionId,
    startedAt: createdAt + 1_000,
    confirmedAt: createdAt + 2_500,
    endedAt: createdAt + 7_000,
  });
}

function eyesEvent(id: string, sessionId: string, createdAt: number): EventRecord {
  return makeEventRecord('eyes_closed_prolonged', {
    id,
    sessionId,
    startedAt: createdAt + 1_000,
    confirmedAt: createdAt + 2_500,
    endedAt: createdAt + 7_000,
  });
}

function eventsMap(entries: Array<[string, EventRecord[]]>): Record<string, EventRecord[]> {
  return Object.fromEntries(entries);
}

describe('StudyCoachService — deterministic recommendations', () => {
  it('returns no recommendation for empty, sparse or out-of-window data and is deterministic', () => {
    expect(buildRecommendations({ sessions: [], now: NOW })).toEqual([]);
    const cleanOne = cleanSession('s-one', 'Maths', at(12, 22));
    expect(buildRecommendations({ sessions: [cleanOne], now: NOW })).toEqual([]);
    const oldPhone = phoneEvent('e-old', 's-old', at(11, 1));
    const oldSession = cleanSession('s-old', 'Maths', at(11, 1), { events: [oldPhone] });
    expect(
      buildRecommendations({
        sessions: [oldSession],
        eventsBySession: eventsMap([['s-old', [oldPhone]]]),
        now: NOW,
      }),
    ).toEqual([]);

    const sessions = [
      cleanSession('s-a', 'Maths', at(12, 21)),
      cleanSession('s-b', 'Physique', at(12, 22)),
    ];
    const first = buildRecommendations({ sessions, now: NOW });
    const second = buildRecommendations({ sessions, now: NOW });
    expect(first).toEqual(second);
    expect(first.map((recommendation) => recommendation.ruleId)).toEqual(['positive_routine']);
  });

  it('triggers phone_visible_repeated only with at least two confirmed phone events and cites sessions/events', () => {
    const s1At = at(12, 21);
    const s2At = at(12, 22);
    const p1 = phoneEvent('evt-phone-1', 's-phone-1', s1At);
    const p2 = phoneEvent('evt-phone-2', 's-phone-2', s2At);
    const s1 = cleanSession('s-phone-1', 'Maths', s1At, { events: [p1] });
    const s2 = cleanSession('s-phone-2', 'Physique', s2At, { events: [p2] });
    const eventsBySession = eventsMap([
      ['s-phone-1', [p1]],
      ['s-phone-2', [p2]],
    ]);

    const single = buildRecommendations({
      sessions: [s1],
      eventsBySession: eventsMap([['s-phone-1', [p1]]]),
      now: NOW,
    });
    expect(single.find((rec) => rec.ruleId === 'phone_visible_repeated')).toBeUndefined();

    const recommendations = buildRecommendations({
      sessions: [s1, s2],
      eventsBySession,
      now: NOW,
    });
    const phone = recommendations.find((rec) => rec.ruleId === 'phone_visible_repeated');
    expect(phone).toMatchObject({
      id: 'phone_visible_repeated:14d',
      ruleId: 'phone_visible_repeated',
      windowDays: 14,
      params: { events: 2, sessionsWithPhone: 2, sessions: 2, days: 14 },
      evidence: {
        sessionIds: ['s-phone-1', 's-phone-2'],
        eventIds: ['evt-phone-1', 'evt-phone-2'],
      },
    });
    expect(phone?.evidence.values).toMatchObject({
      windowDays: 14,
      sessionCount: 2,
      phoneEventCount: 2,
      phoneDetectedMs: 12_000,
      trackedActiveMs: 120_000,
    });

    // Uncertain events are ignored defensively even if passed.
    const uncertain = { ...p1, certainty: 'uncertain' as const };
    expect(
      buildRecommendations({
        sessions: [s1],
        eventsBySession: eventsMap([['s-phone-1', [uncertain]]]),
        now: NOW,
      }).some((rec) => rec.ruleId === 'phone_visible_repeated'),
    ).toBe(false);
  });

  it('triggers eyes_closed_repeated only with at least two confirmed prolonged-closure events', () => {
    const s1At = at(12, 21);
    const s2At = at(12, 22);
    const e1 = eyesEvent('evt-eyes-1', 's-eyes-1', s1At);
    const e2 = eyesEvent('evt-eyes-2', 's-eyes-2', s2At);
    const s1 = cleanSession('s-eyes-1', 'Maths', s1At, { events: [e1] });
    const s2 = cleanSession('s-eyes-2', 'Histoire', s2At, { events: [e2] });
    const eventsBySession = eventsMap([
      ['s-eyes-1', [e1]],
      ['s-eyes-2', [e2]],
    ]);
    expect(
      buildRecommendations({
        sessions: [s1],
        eventsBySession: eventsMap([['s-eyes-1', [e1]]]),
        now: NOW,
      }).some((rec) => rec.ruleId === 'eyes_closed_repeated'),
    ).toBe(false);
    const eyes = buildRecommendations({
      sessions: [s1, s2],
      eventsBySession,
      now: NOW,
    }).find((rec) => rec.ruleId === 'eyes_closed_repeated');
    expect(eyes).toMatchObject({
      id: 'eyes_closed_repeated:14d',
      params: { events: 2, sessionsWithEyes: 2, sessions: 2, days: 14 },
      evidence: {
        sessionIds: ['s-eyes-1', 's-eyes-2'],
        eventIds: ['evt-eyes-1', 'evt-eyes-2'],
      },
    });
    expect(eyes?.evidence.values.eyesEventCount).toBe(2);
    expect(eyes?.evidence.values.prolongedEyesClosedMs).toBe(12_000);
  });

  it('triggers low_face_coverage from scored partial/low-coverage sessions and ignores insufficient ones', () => {
    const partialAt = at(12, 22);
    const partialSession = cleanSession('s-partial', 'Physique', partialAt, {
      activeMs: 60_000,
      faceObservedMs: 0,
    });
    const insufficient = cleanSession('s-short', 'Anglais', at(12, 23), {
      activeMs: 20_000,
      faceObservedMs: 0,
    });
    const recommendations = buildRecommendations({
      sessions: [partialSession, insufficient],
      now: NOW,
    });
    const low = recommendations.find((rec) => rec.ruleId === 'low_face_coverage');
    expect(low).toMatchObject({
      id: 'low_face_coverage:14d',
      params: { sessionsLowCoverage: 1, sessionsEvaluated: 1, partialSessions: 1, days: 14 },
      evidence: { sessionIds: ['s-partial'], eventIds: [] },
    });
    expect(
      buildRecommendations({ sessions: [insufficient], now: NOW }).some(
        (rec) => rec.ruleId === 'low_face_coverage',
      ),
    ).toBe(false);

    const mediumCoverage = cleanSession('s-medium', 'Maths', at(12, 24), {
      activeMs: 60_000,
      faceObservedMs: 24_000, // 40 % available (>= 20 %) but below 50 % coaching threshold
    });
    const mediumRecs = buildRecommendations({ sessions: [mediumCoverage], now: NOW });
    expect(
      mediumRecs.find((rec) => rec.ruleId === 'low_face_coverage')?.evidence.sessionIds,
    ).toEqual(['s-medium']);
    expect(mediumRecs.some((rec) => rec.ruleId === 'positive_routine')).toBe(false);
  });

  it('triggers regular_week only for sessions spread across at least 3 distinct local days in the last 7 days', () => {
    const twoDays = [
      cleanSession('s-d1', 'Maths', at(12, 21)),
      cleanSession('s-d2', 'Maths', at(12, 23)),
    ];
    expect(
      buildRecommendations({ sessions: twoDays, now: NOW }).some(
        (rec) => rec.ruleId === 'regular_week',
      ),
    ).toBe(false);

    const sessions = [
      cleanSession('s-d1', 'Maths', at(12, 21)),
      cleanSession('s-d2', 'Maths', at(12, 23)),
      cleanSession('s-d3', 'Physique', at(12, 24)),
      // Outside last 7 days (> Dec 18 12:00) but inside 14-day window: not part of regular_week.
      cleanSession('s-older', 'Histoire', at(12, 15)),
    ];
    const regular = buildRecommendations({ sessions, now: NOW }).find(
      (rec) => rec.ruleId === 'regular_week',
    );
    expect(regular).toMatchObject({
      id: 'regular_week:7d',
      windowDays: 7,
      params: { days: 7, daysWithSessions: 3, sessions: 3 },
      evidence: { sessionIds: ['s-d1', 's-d2', 's-d3'], eventIds: [] },
    });
  });

  it('triggers positive_routine only with >= 2 scored clean sessions, score >= 85 and coverage >= 50 %', () => {
    const s1 = cleanSession('s-pos-1', 'Maths', at(12, 21));
    const s2 = cleanSession('s-pos-2', 'Physique', at(12, 22));
    const positive = buildRecommendations({ sessions: [s1, s2], now: NOW }).find(
      (rec) => rec.ruleId === 'positive_routine',
    );
    expect(positive).toMatchObject({
      id: 'positive_routine:14d',
      params: { sessions: 2, score: 100, days: 14 },
      evidence: { sessionIds: ['s-pos-1', 's-pos-2'], eventIds: [] },
    });
    expect(positive?.evidence.values.weightedScore).toBe(100);
    expect(positive?.evidence.values.faceCoverageRatio).toBeCloseTo(0.8, 6);

    // Phone event lowers the score and disables positive_routine (phone rule instead).
    const p = phoneEvent('evt-p', 's-pos-3', at(12, 23));
    const s3 = cleanSession('s-pos-3', 'Anglais', at(12, 23), { events: [p] });
    const withPhone = buildRecommendations({
      sessions: [s1, s3],
      eventsBySession: eventsMap([['s-pos-3', [p]]]),
      now: NOW,
    });
    expect(withPhone.some((rec) => rec.ruleId === 'positive_routine')).toBe(false);
    expect(withPhone.some((rec) => rec.ruleId === 'low_face_coverage')).toBe(false);

    // Partial session disables positive_routine.
    const partial = cleanSession('s-pos-partial', 'SVT', at(12, 24), { faceObservedMs: 0 });
    expect(
      buildRecommendations({ sessions: [s2, partial], now: NOW }).some(
        (rec) => rec.ruleId === 'positive_routine',
      ),
    ).toBe(false);

    // Only one session is not enough.
    expect(
      buildRecommendations({ sessions: [s1], now: NOW }).some(
        (rec) => rec.ruleId === 'positive_routine',
      ),
    ).toBe(false);
  });

  it('emits recommendations in a stable rule order and exposes full evidence values', () => {
    const d1 = at(12, 21);
    const d2 = at(12, 22);
    const d3 = at(12, 23);
    const p1 = phoneEvent('e-p1', 's-1', d1);
    const p2 = phoneEvent('e-p2', 's-2', d2);
    const e1 = eyesEvent('e-e1', 's-1', d1);
    const e2 = eyesEvent('e-e2', 's-3', d3);
    const s1 = cleanSession('s-1', 'Maths', d1, { events: [p1, e1], faceObservedMs: 0 });
    const s2 = cleanSession('s-2', 'Physique', d2, { events: [p2], faceObservedMs: 0 });
    const s3 = cleanSession('s-3', 'Histoire', d3, { events: [e2], faceObservedMs: 0 });
    const recommendations = buildRecommendations({
      sessions: [s1, s2, s3],
      eventsBySession: eventsMap([
        ['s-1', [p1, e1]],
        ['s-2', [p2]],
        ['s-3', [e2]],
      ]),
      now: NOW,
    });
    expect(recommendations.map((rec) => rec.ruleId)).toEqual([
      'phone_visible_repeated',
      'eyes_closed_repeated',
      'low_face_coverage',
      'regular_week',
    ]);
    for (const recommendation of recommendations) {
      expect(recommendation.evidence.sessionIds.length).toBeGreaterThan(0);
      expect(recommendation.evidence.values.windowDays).toBe(COACH_LOOKBACK_DAYS);
      expect(recommendation.evidence.values.sessionCount).toBe(3);
      expect(recommendation.params.days).toBe(recommendation.windowDays);
    }
  });
});

describe('StudyCoachService — summaries and weekly trends', () => {
  it('groups subject breakdown by subjectKey, ignores non-closed sessions and sorts by tracked time', () => {
    const maths1 = cleanSession('m1', 'Mathématiques', at(12, 21), { activeMs: 60_000 });
    const maths2 = cleanSession('m2', 'Mathématiques', at(12, 22), { activeMs: 180_000 });
    const physique = cleanSession('p1', 'Physique', at(12, 23), { activeMs: 90_000 });
    const active = makeSessionRecord({
      id: 'active',
      draft: { subject: 'Anglais', objective: '', plannedDurationMin: null },
      state: 'active',
      createdAt: at(12, 24),
      endedAt: null,
      endReason: null,
      activeMs: 600_000,
    });
    const subjects = buildSubjectBreakdown([maths1, maths2, physique, active]);
    expect(subjects.map((subject) => subject.subject)).toEqual(['Mathématiques', 'Physique']);
    expect(subjects[0]).toMatchObject({
      subjectKey: 'mathématiques',
      sessionCount: 2,
      trackedActiveMs: 240_000,
      weightedScore: 100,
      phoneEventCount: 0,
      eyesEventCount: 0,
    });
    expect(subjects[0]?.estimatedFocusMs).toBe(240_000);
    expect(subjects[1]?.trackedActiveMs).toBe(90_000);
  });

  it('builds the daily summary from local-day boundaries only', () => {
    const yesterdayLate = cleanSession('s-yesterday', 'Maths', at(12, 24, 23, 55), {
      activeMs: 60_000,
    });
    const todayEarly = cleanSession('s-today-1', 'Maths', at(12, 25, 0, 5), {
      activeMs: 60_000,
    });
    const p = phoneEvent('e-today', 's-today-2', at(12, 25, 9));
    const todaySecond = cleanSession('s-today-2', 'Physique', at(12, 25, 9), {
      activeMs: 120_000,
      events: [p],
    });
    const summary = buildDailySummary([yesterdayLate, todayEarly, todaySecond], NOW);
    expect(summary.dateKey).toBe('2026-12-25');
    expect(summary.range).toEqual({ fromMs: at(12, 25, 0), toMs: at(12, 26, 0) });
    expect(summary.sessions.map((session) => session.id)).toEqual(['s-today-1', 's-today-2']);
    expect(summary.aggregate).toMatchObject({
      sessionCount: 2,
      trackedActiveMs: 180_000,
      eventCounts: { phone_detected: 1 },
    });
    expect(summary.aggregate.periodScore).toBe(98); // (100*60k + 97*120k)/180k
    expect(summary.subjects.map((subject) => subject.subject)).toEqual(['Physique', 'Maths']);

    const empty = buildDailySummary([yesterdayLate], NOW);
    expect(empty.aggregate.sessionCount).toBe(0);
    expect(empty.sessions).toEqual([]);
    expect(empty.subjects).toEqual([]);
  });

  it('compares current vs previous ISO week and returns four weekly buckets with deltas', () => {
    const currentAt = at(12, 22);
    const previousAt = at(12, 15);
    const olderAt = at(12, 8);
    const oldestAt = at(12, 1);
    const p = phoneEvent('e-week', 's-current', currentAt);
    const current = cleanSession('s-current', 'Maths', currentAt, { events: [p] });
    const previous = cleanSession('s-previous', 'Physique', previousAt);
    const older = cleanSession('s-older', 'Histoire', olderAt);
    const oldest = cleanSession('s-oldest', 'SVT', oldestAt);
    const trend = buildWeeklyTrend([current, previous, older, oldest], NOW);
    expect(trend.weeks).toHaveLength(4);
    expect(trend.weeks.map((week) => week.key)).toEqual([
      '2026-11-30',
      '2026-12-07',
      '2026-12-14',
      '2026-12-21',
    ]);
    expect(trend.currentWeek).toMatchObject({
      sessionCount: 1,
      trackedActiveMs: 60_000,
      periodScore: 94,
      eventCounts: { phone_detected: 1 },
    });
    expect(trend.previousWeek).toMatchObject({
      sessionCount: 1,
      trackedActiveMs: 60_000,
      periodScore: 100,
    });
    expect(trend.delta).toEqual({
      trackedActiveMs: 0,
      periodScore: -6,
      estimatedFocusMs: 56_400 - 60_000,
      sessionCount: 0,
      phoneEventCount: 1,
      eyesEventCount: 0,
      alertCount: 0,
    });

    const noPreviousScore = buildWeeklyTrend([current], NOW);
    expect(noPreviousScore.previousWeek.sessionCount).toBe(0);
    expect(noPreviousScore.delta.periodScore).toBeNull();
    expect(noPreviousScore.delta.trackedActiveMs).toBe(60_000);
    expect(noPreviousScore.delta.sessionCount).toBe(1);
  });
});

describe('StudyCoachService — local deterministic assistant', () => {
  function buildContext(): CoachContext {
    const todayAt = at(12, 25, 9);
    const phoneAt = at(12, 22);
    const prevAt = at(12, 15);
    const phone = phoneEvent('evt-phone', 's-phone', phoneAt);
    const eyes = eyesEvent('evt-eyes', 's-phone', phoneAt);
    const todaySession = cleanSession('s-today', 'Mathématiques', todayAt);
    const phoneSession = cleanSession('s-phone', 'Physique', phoneAt, {
      events: [phone, eyes],
      faceObservedMs: 24_000,
    });
    const previousSession = cleanSession('s-prev', 'Histoire', prevAt);
    return {
      sessions: [todaySession, phoneSession, previousSession],
      eventsBySession: eventsMap([
        ['s-phone', [phone, eyes]],
        ['s-today', []],
        ['s-prev', []],
      ]),
      now: NOW,
    };
  }

  it('answers weekly and daily summaries only from matching local sessions with sources', () => {
    const context = buildContext();
    const weekly = answerCoachQuestion('Résume ma semaine', context);
    expect(weekly).toMatchObject({
      intent: 'weekly_summary',
      matched: true,
      foundData: true,
      params: {
        currentSessions: 2,
        previousSessions: 1,
        currentActiveMs: 120_000,
        previousActiveMs: 60_000,
        currentScore: 92,
        previousScore: 100,
        deltaActiveMs: 60_000,
        deltaScore: -8,
      },
    });
    expect(weekly.sources?.sessionIds.sort()).toEqual(['s-phone', 's-prev', 's-today']);

    const daily = answerCoachQuestion('RÉSUMÉ DU JOUR', context);
    expect(daily).toMatchObject({
      intent: 'daily_summary',
      foundData: true,
      params: { sessions: 1, activeMs: 60_000, score: 100, phoneEvents: 0, eyesEvents: 0 },
      sources: { sessionIds: ['s-today'], eventIds: [] },
    });
  });

  it('answers phone, eyes, face coverage, score and subject questions with traceable sources', () => {
    const context = buildContext();
    const phone = answerCoachQuestion("Combien d'événements téléphone ?", context);
    expect(phone).toMatchObject({
      intent: 'phone_observations',
      foundData: true,
      params: {
        events: 1,
        sessionsWithPhone: 1,
        sessions: 3,
        phoneDetectedMs: 6_000,
        days: 14,
      },
      sources: { sessionIds: ['s-phone'], eventIds: ['evt-phone'] },
    });

    const eyes = answerCoachQuestion('Y a-t-il eu des fermetures des yeux ?', context);
    expect(eyes).toMatchObject({
      intent: 'eyes_observations',
      foundData: true,
      params: { events: 1, sessionsWithEyes: 1, sessions: 3, prolongedEyesClosedMs: 6_000 },
      sources: { sessionIds: ['s-phone'], eventIds: ['evt-eyes'] },
    });

    const coverage = answerCoachQuestion('Quelle est ma couverture du visage ?', context);
    expect(coverage).toMatchObject({
      intent: 'face_coverage',
      foundData: true,
      params: {
        sessions: 3,
        lowCoverageSessions: 1,
        partialSessions: 0,
        days: 14,
      },
      sources: { eventIds: [] },
    });
    expect(coverage.params.coverage).toBeCloseTo(120_000 / 180_000, 6);
    expect(coverage.sources?.sessionIds).toEqual(['s-phone']);

    const score = answerCoachQuestion('Quel est mon score ?', context);
    expect(score).toMatchObject({
      intent: 'score_summary',
      foundData: true,
      params: {
        score: 95,
        sessions: 3,
        scoredSessions: 3,
        partialSessions: 0,
        unscoredSessions: 0,
      },
    });
    expect(score.sources?.sessionIds.sort()).toEqual(['s-phone', 's-prev', 's-today']);

    const subjects = answerCoachQuestion('Quelles matières ai-je travaillées ?', context);
    expect(subjects).toMatchObject({
      intent: 'subject_breakdown',
      foundData: true,
      params: { sessions: 3, days: 14 },
    });
    expect(subjects.subjects.map((subject) => subject.subject)).toEqual([
      'Histoire',
      'Mathématiques',
      'Physique',
    ]);
    expect(subjects.sources?.sessionIds.sort()).toEqual(['s-phone', 's-prev', 's-today']);
  });

  it('answers recommendations from the deterministic rules and reports when none trigger', () => {
    const context = buildContext();
    const answer = answerCoachQuestion('Quelles recommandations ?', context);
    expect(answer.intent).toBe('recommendations');
    expect(answer.foundData).toBe(true);
    expect(answer.recommendations.map((rec) => rec.ruleId)).toEqual(['low_face_coverage']);
    expect(answer.params).toEqual({ count: 1, days: 14 });
    expect(answer.sources?.sessionIds).toEqual(['s-phone']);
    expect(answer.sources?.eventIds).toEqual([]);

    const clean = cleanSession('s-clean', 'Maths', at(12, 22));
    const none = answerCoachQuestion('Quels conseils ?', {
      sessions: [clean],
      eventsBySession: {},
      now: NOW,
    });
    expect(none.foundData).toBe(true);
    expect(none.recommendations).toEqual([]);
    expect(none.params).toEqual({ count: 0, days: 14 });
    expect(none.sources?.sessionIds).toEqual(['s-clean']);
  });

  it('returns explicit unknown/no-data answers without inventing facts or advice', () => {
    const context = buildContext();
    const unknown = answerCoachQuestion('Raconte-moi une blague', context);
    expect(unknown).toMatchObject({
      intent: 'unknown',
      matched: false,
      foundData: false,
      params: {},
      sources: null,
      subjects: [],
      recommendations: [],
    });

    const empty: CoachContext = { sessions: [], eventsBySession: {}, now: NOW };
    for (const [question, intent] of [
      ['Résume ma semaine', 'weekly_summary'],
      ['Résumé du jour', 'daily_summary'],
      ['Combien de téléphones ?', 'phone_observations'],
      ['Mes yeux ?', 'eyes_observations'],
      ['Ma couverture du visage ?', 'face_coverage'],
      ['Mes matières ?', 'subject_breakdown'],
      ['Mon score ?', 'score_summary'],
      ['Des recommandations ?', 'recommendations'],
    ] as const) {
      const answer = answerCoachQuestion(question, empty);
      expect(answer).toMatchObject({
        intent,
        matched: true,
        foundData: false,
        sources: null,
        subjects: [],
        recommendations: [],
      });
    }

    // A session older than the 14-day lookback is not used for score/phone/coverage answers.
    const oldPhone = phoneEvent('e-old', 's-old', at(11, 1));
    const old = cleanSession('s-old', 'Maths', at(11, 1), { events: [oldPhone] });
    const oldContext: CoachContext = {
      sessions: [old],
      eventsBySession: eventsMap([['s-old', [oldPhone]]]),
      now: NOW,
    };
    const oldScore = answerCoachQuestion('Mon score ?', oldContext);
    expect(oldScore.foundData).toBe(false);
    const oldPhoneAnswer = answerCoachQuestion('Des téléphones ?', oldContext);
    expect(oldPhoneAnswer.foundData).toBe(false);
  });
});
