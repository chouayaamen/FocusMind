import {
  addLocalDays,
  aggregateSessions,
  buildWeeklySeries,
  lastIsoWeeksRange,
  lastLocalDaysRange,
  localDateKey,
  startOfIsoWeek,
  type LocalDateRange,
  type PeriodAggregate,
  type PeriodBucket,
} from './analytics-service';
import { isClosedSession, type SessionRecord } from '../domain/persistence';
import type { EventRecord } from '../domain/events';
import type { TimestampMs } from '../domain/vision';

export const COACH_LOOKBACK_DAYS = 14;
export const COACH_WEEK_TREND_WEEKS = 4;
export const COACH_REGULAR_WEEK_DAYS = 7;
export const COACH_REGULAR_WEEK_MIN_DAYS = 3;
export const COACH_PHONE_REPEAT_MIN_EVENTS = 2;
export const COACH_EYES_REPEAT_MIN_EVENTS = 2;
export const COACH_LOW_FACE_COVERAGE_THRESHOLD = 0.5;
export const COACH_POSITIVE_ROUTINE_MIN_SCORE = 85;
export const COACH_POSITIVE_ROUTINE_MIN_SESSIONS = 2;

const DAY_MS = 86_400_000;

export type CoachRuleId =
  | 'phone_visible_repeated'
  | 'eyes_closed_repeated'
  | 'low_face_coverage'
  | 'regular_week'
  | 'positive_routine';

export interface CoachEvidenceValues {
  windowDays: number;
  sessionCount: number;
  scoredSessionCount: number;
  partialSessionCount: number;
  unscoredSessionCount: number;
  recoveredSessionCount: number;
  trackedActiveMs: number;
  phoneDetectedMs: number;
  prolongedEyesClosedMs: number;
  phoneEventCount: number;
  eyesEventCount: number;
  faceCoverageRatio: number | null;
  weightedScore: number | null;
  daysWithSessions: number;
}

/** Structured, traceable evidence for a coach recommendation (session/event IDs + computed values). */
export interface CoachEvidence {
  sessionIds: string[];
  eventIds: string[];
  values: CoachEvidenceValues;
}

export interface CoachRecommendation {
  id: string;
  ruleId: CoachRuleId;
  windowDays: number;
  params: Record<string, number | string>;
  evidence: CoachEvidence;
}

export interface CoachRecommendationInput {
  sessions: readonly SessionRecord[];
  /** Confirmed events keyed by session id (uncertain events are ignored defensively). */
  eventsBySession?: Readonly<Record<string, readonly EventRecord[]>>;
  now: TimestampMs;
  lookbackDays?: number;
}

function confirmedEventsFor(
  sessionId: string,
  eventsBySession: Readonly<Record<string, readonly EventRecord[]>> | undefined,
): EventRecord[] {
  if (!eventsBySession) return [];
  return (eventsBySession[sessionId] ?? []).filter(
    (event) => event.certainty === 'confirmed' && event.sessionId === sessionId,
  );
}

function windowSessionsFor(
  sessions: readonly SessionRecord[],
  fromMs: TimestampMs,
  toMs: TimestampMs,
): SessionRecord[] {
  return sessions.filter(
    (session) =>
      isClosedSession(session) && session.createdAt >= fromMs && session.createdAt <= toMs,
  );
}

function baseEvidenceValues(
  aggregate: PeriodAggregate,
  windowDays: number,
  daysWithSessions: number,
  phoneEvents: readonly EventRecord[],
  eyesEvents: readonly EventRecord[],
): CoachEvidenceValues {
  return {
    windowDays,
    sessionCount: aggregate.sessionCount,
    scoredSessionCount: aggregate.scoredSessionCount,
    partialSessionCount: aggregate.partialSessionCount,
    unscoredSessionCount: aggregate.unscoredSessionCount,
    recoveredSessionCount: aggregate.recoveredSessionCount,
    trackedActiveMs: aggregate.trackedActiveMs,
    phoneDetectedMs: aggregate.phoneDetectedMs,
    prolongedEyesClosedMs: aggregate.prolongedEyesClosedMs,
    phoneEventCount: phoneEvents.length,
    eyesEventCount: eyesEvents.length,
    faceCoverageRatio: aggregate.faceCoverageRatio,
    weightedScore: aggregate.periodScore,
    daysWithSessions,
  };
}

/**
 * Generates deterministic, data-grounded coach recommendations for the rolling lookback window
 * (default 14 days). No recommendation is produced when evidence thresholds are not met.
 */
export function buildRecommendations(input: CoachRecommendationInput): CoachRecommendation[] {
  const lookbackDays = Math.max(1, Math.round(input.lookbackDays ?? COACH_LOOKBACK_DAYS));
  const { now } = input;
  const windowStart = now - lookbackDays * DAY_MS;
  const windowSessions = windowSessionsFor(input.sessions, windowStart, now);
  if (windowSessions.length === 0) return [];

  const aggregate = aggregateSessions(windowSessions);
  const eventsBySession = windowSessions.map((session) => ({
    session,
    events: confirmedEventsFor(session.id, input.eventsBySession),
  }));
  const phoneSessions = eventsBySession.filter(({ events }) =>
    events.some((event) => event.type === 'phone_detected'),
  );
  const eyesSessions = eventsBySession.filter(({ events }) =>
    events.some((event) => event.type === 'eyes_closed_prolonged'),
  );
  const phoneEvents = phoneSessions.flatMap(({ events }) =>
    events.filter((event) => event.type === 'phone_detected'),
  );
  const eyesEvents = eyesSessions.flatMap(({ events }) =>
    events.filter((event) => event.type === 'eyes_closed_prolonged'),
  );
  const daysWithSessions = new Set(windowSessions.map((session) => localDateKey(session.createdAt)))
    .size;
  const values = baseEvidenceValues(
    aggregate,
    lookbackDays,
    daysWithSessions,
    phoneEvents,
    eyesEvents,
  );
  const recommendations: CoachRecommendation[] = [];

  if (phoneEvents.length >= COACH_PHONE_REPEAT_MIN_EVENTS) {
    recommendations.push({
      id: `phone_visible_repeated:${lookbackDays}d`,
      ruleId: 'phone_visible_repeated',
      windowDays: lookbackDays,
      params: {
        events: phoneEvents.length,
        sessionsWithPhone: phoneSessions.length,
        sessions: windowSessions.length,
        days: lookbackDays,
      },
      evidence: {
        sessionIds: phoneSessions.map(({ session }) => session.id),
        eventIds: phoneEvents.map((event) => event.id),
        values,
      },
    });
  }

  if (eyesEvents.length >= COACH_EYES_REPEAT_MIN_EVENTS) {
    recommendations.push({
      id: `eyes_closed_repeated:${lookbackDays}d`,
      ruleId: 'eyes_closed_repeated',
      windowDays: lookbackDays,
      params: {
        events: eyesEvents.length,
        sessionsWithEyes: eyesSessions.length,
        sessions: windowSessions.length,
        days: lookbackDays,
      },
      evidence: {
        sessionIds: eyesSessions.map(({ session }) => session.id),
        eventIds: eyesEvents.map((event) => event.id),
        values,
      },
    });
  }

  const evaluatedSessions = windowSessions.filter(
    (session) => session.metrics.score.status !== 'insufficient_data',
  );
  const lowCoverageSessions = evaluatedSessions.filter(
    (session) =>
      session.metrics.score.status === 'partial' ||
      (session.metrics.faceCoverageRatio !== null &&
        session.metrics.faceCoverageRatio < COACH_LOW_FACE_COVERAGE_THRESHOLD),
  );
  if (lowCoverageSessions.length > 0) {
    recommendations.push({
      id: `low_face_coverage:${lookbackDays}d`,
      ruleId: 'low_face_coverage',
      windowDays: lookbackDays,
      params: {
        sessionsLowCoverage: lowCoverageSessions.length,
        sessionsEvaluated: evaluatedSessions.length,
        partialSessions: aggregate.partialSessionCount,
        days: lookbackDays,
      },
      evidence: {
        sessionIds: lowCoverageSessions.map((session) => session.id),
        eventIds: [],
        values,
      },
    });
  }

  const regularWindowStart = now - COACH_REGULAR_WEEK_DAYS * DAY_MS;
  const regularSessions = windowSessionsFor(input.sessions, regularWindowStart, now);
  const regularDays = new Set(regularSessions.map((session) => localDateKey(session.createdAt)))
    .size;
  if (regularDays >= COACH_REGULAR_WEEK_MIN_DAYS) {
    recommendations.push({
      id: `regular_week:${COACH_REGULAR_WEEK_DAYS}d`,
      ruleId: 'regular_week',
      windowDays: COACH_REGULAR_WEEK_DAYS,
      params: {
        days: COACH_REGULAR_WEEK_DAYS,
        daysWithSessions: regularDays,
        sessions: regularSessions.length,
      },
      evidence: {
        sessionIds: regularSessions.map((session) => session.id),
        eventIds: [],
        values,
      },
    });
  }

  const positiveSessions = windowSessions.filter(
    (session) =>
      session.metrics.score.status === 'available' &&
      session.metrics.score.score !== null &&
      session.metrics.activeMs > 0,
  );
  if (
    aggregate.scoredSessionCount >= COACH_POSITIVE_ROUTINE_MIN_SESSIONS &&
    aggregate.partialSessionCount === 0 &&
    aggregate.periodScore !== null &&
    aggregate.periodScore >= COACH_POSITIVE_ROUTINE_MIN_SCORE &&
    aggregate.faceCoverageRatio !== null &&
    aggregate.faceCoverageRatio >= COACH_LOW_FACE_COVERAGE_THRESHOLD &&
    phoneEvents.length === 0 &&
    eyesEvents.length === 0
  ) {
    recommendations.push({
      id: `positive_routine:${lookbackDays}d`,
      ruleId: 'positive_routine',
      windowDays: lookbackDays,
      params: {
        sessions: aggregate.scoredSessionCount,
        score: aggregate.periodScore,
        days: lookbackDays,
      },
      evidence: {
        sessionIds: positiveSessions.map((session) => session.id),
        eventIds: [],
        values,
      },
    });
  }

  return recommendations;
}

export interface CoachSubjectSummary {
  subjectKey: string;
  subject: string;
  sessionCount: number;
  trackedActiveMs: number;
  weightedScore: number | null;
  estimatedFocusMs: number;
  phoneEventCount: number;
  eyesEventCount: number;
}

/** Per-subject aggregates over closed sessions (only subjects with at least one closed session). */
export function buildSubjectBreakdown(sessions: readonly SessionRecord[]): CoachSubjectSummary[] {
  const groups = new Map<string, SessionRecord[]>();
  for (const session of sessions) {
    if (!isClosedSession(session)) continue;
    const list = groups.get(session.subjectKey) ?? [];
    list.push(session);
    groups.set(session.subjectKey, list);
  }
  const result: CoachSubjectSummary[] = [];
  for (const [subjectKey, list] of groups) {
    const sortedByCreatedAt = [...list].sort(
      (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id),
    );
    const latest = sortedByCreatedAt[sortedByCreatedAt.length - 1];
    const aggregate = aggregateSessions(list);
    result.push({
      subjectKey,
      subject: latest?.draft.subject ?? subjectKey,
      sessionCount: aggregate.sessionCount,
      trackedActiveMs: aggregate.trackedActiveMs,
      weightedScore: aggregate.periodScore,
      estimatedFocusMs: aggregate.estimatedFocusMs,
      phoneEventCount: aggregate.eventCounts.phone_detected,
      eyesEventCount: aggregate.eventCounts.eyes_closed_prolonged,
    });
  }
  return result.sort(
    (a, b) => b.trackedActiveMs - a.trackedActiveMs || a.subject.localeCompare(b.subject, 'fr'),
  );
}

export interface CoachDailySummary {
  dateKey: string;
  range: LocalDateRange;
  aggregate: PeriodAggregate;
  sessions: SessionRecord[];
  subjects: CoachSubjectSummary[];
}

/** Daily summary for the current local calendar day (closed sessions only). */
export function buildDailySummary(
  sessions: readonly SessionRecord[],
  now: TimestampMs,
): CoachDailySummary {
  const range = lastLocalDaysRange(now, 1);
  const todaySessions = windowSessionsFor(sessions, range.fromMs, range.toMs - 1).sort(
    (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id),
  );
  return {
    dateKey: localDateKey(now),
    range,
    aggregate: aggregateSessions(todaySessions),
    sessions: todaySessions,
    subjects: buildSubjectBreakdown(todaySessions),
  };
}

export interface CoachWeeklyDelta {
  trackedActiveMs: number;
  periodScore: number | null;
  estimatedFocusMs: number;
  sessionCount: number;
  phoneEventCount: number;
  eyesEventCount: number;
  alertCount: number;
}

export interface CoachWeeklyTrend {
  weeks: PeriodBucket[];
  currentWeek: PeriodAggregate;
  previousWeek: PeriodAggregate;
  delta: CoachWeeklyDelta;
}

/** Current ISO week vs previous ISO week, plus the last N ISO weeks (default 4). */
export function buildWeeklyTrend(
  sessions: readonly SessionRecord[],
  now: TimestampMs,
  weeks: number = COACH_WEEK_TREND_WEEKS,
): CoachWeeklyTrend {
  const count = Math.max(2, Math.round(weeks));
  const range = lastIsoWeeksRange(now, count);
  const buckets = buildWeeklySeries(sessions, range);
  const emptyWeek = aggregateSessions([]);
  const currentWeek = buckets[buckets.length - 1]?.aggregate ?? emptyWeek;
  const previousWeek = buckets[buckets.length - 2]?.aggregate ?? emptyWeek;
  const delta: CoachWeeklyDelta = {
    trackedActiveMs: currentWeek.trackedActiveMs - previousWeek.trackedActiveMs,
    periodScore:
      currentWeek.periodScore !== null && previousWeek.periodScore !== null
        ? currentWeek.periodScore - previousWeek.periodScore
        : null,
    estimatedFocusMs: currentWeek.estimatedFocusMs - previousWeek.estimatedFocusMs,
    sessionCount: currentWeek.sessionCount - previousWeek.sessionCount,
    phoneEventCount:
      currentWeek.eventCounts.phone_detected - previousWeek.eventCounts.phone_detected,
    eyesEventCount:
      currentWeek.eventCounts.eyes_closed_prolonged -
      previousWeek.eventCounts.eyes_closed_prolonged,
    alertCount: currentWeek.alertCount - previousWeek.alertCount,
  };
  return { weeks: buckets, currentWeek, previousWeek, delta };
}

export interface CoachContext {
  /** Closed or all sessions within the loaded local window; non-closed are ignored. */
  sessions: readonly SessionRecord[];
  eventsBySession?: Readonly<Record<string, readonly EventRecord[]>>;
  now: TimestampMs;
}

export type CoachAssistantIntent =
  | 'daily_summary'
  | 'weekly_summary'
  | 'subject_breakdown'
  | 'phone_observations'
  | 'eyes_observations'
  | 'face_coverage'
  | 'score_summary'
  | 'recommendations'
  | 'unknown';

export interface CoachAssistantSource {
  sessionIds: string[];
  eventIds: string[];
}

export interface CoachAssistantAnswer {
  question: string;
  intent: CoachAssistantIntent;
  matched: boolean;
  foundData: boolean;
  params: Record<string, number | string | null>;
  sources: CoachAssistantSource | null;
  subjects: CoachSubjectSummary[];
  recommendations: CoachRecommendation[];
}

function normalizeQuestion(question: string): string {
  return question
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const KEYWORDS = {
  today: [
    'aujourd',
    'resume du jour',
    'resume de la journee',
    'bilan du jour',
    'journee',
    'today',
    'daily summary',
    'day summary',
  ],
  phone: ['telephone', 'portable', 'phone', 'mobile', 'smartphone'],
  eyes: ['yeux', 'fermeture', 'ferme', 'clign', 'eye', 'eyes', 'blink', 'closed'],
  face: ['visage', 'couverture', 'cadrage', 'face', 'coverage', 'framing'],
  subjects: ['matiere', 'matieres', 'subject', 'subjects', 'topic'],
  recommendations: [
    'conseil',
    'recommand',
    'coach',
    'methode',
    'piste',
    'aide',
    'recommend',
    'advice',
    'suggestion',
    'method',
    'tip',
  ],
  week: ['semaine', 'hebdo', '7 jours', 'sept jours', 'week', 'weekly'],
  score: ['score', 'estimation', 'note', 'rating', 'most focused', 'best time'],
} as const;

function detectIntent(normalized: string): CoachAssistantIntent {
  if (KEYWORDS.today.some((keyword) => normalized.includes(keyword))) return 'daily_summary';
  if (KEYWORDS.phone.some((keyword) => normalized.includes(keyword))) return 'phone_observations';
  if (KEYWORDS.eyes.some((keyword) => normalized.includes(keyword))) return 'eyes_observations';
  if (KEYWORDS.face.some((keyword) => normalized.includes(keyword))) return 'face_coverage';
  if (KEYWORDS.subjects.some((keyword) => normalized.includes(keyword))) return 'subject_breakdown';
  if (KEYWORDS.recommendations.some((keyword) => normalized.includes(keyword)))
    return 'recommendations';
  if (KEYWORDS.week.some((keyword) => normalized.includes(keyword))) return 'weekly_summary';
  if (KEYWORDS.score.some((keyword) => normalized.includes(keyword))) return 'score_summary';
  return 'unknown';
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function sessionsEvents(
  sessions: readonly SessionRecord[],
  eventsBySession: Readonly<Record<string, readonly EventRecord[]>> | undefined,
): EventRecord[] {
  return sessions.flatMap((session) => confirmedEventsFor(session.id, eventsBySession));
}

/**
 * Deterministic local assistant: keyword intent matching over the fixed rule set, answering only
 * from locally persisted sessions/events. Unknown questions and missing data never invent facts
 * or advice; no network or external model is involved.
 */
export function answerCoachQuestion(question: string, context: CoachContext): CoachAssistantAnswer {
  const trimmed = question.trim();
  const normalized = normalizeQuestion(trimmed);
  const intent = detectIntent(normalized);
  const emptyAnswer: CoachAssistantAnswer = {
    question: trimmed,
    intent,
    matched: intent !== 'unknown',
    foundData: false,
    params: {},
    sources: null,
    subjects: [],
    recommendations: [],
  };
  if (intent === 'unknown') return emptyAnswer;

  const { now } = context;
  const windowStart = now - COACH_LOOKBACK_DAYS * DAY_MS;
  const windowSessions = windowSessionsFor(context.sessions, windowStart, now);
  const aggregate = aggregateSessions(windowSessions);
  const daily = buildDailySummary(context.sessions, now);
  const weekly = buildWeeklyTrend(context.sessions, now);

  if (intent === 'daily_summary') {
    if (daily.aggregate.sessionCount === 0) return emptyAnswer;
    return {
      ...emptyAnswer,
      foundData: true,
      params: {
        sessions: daily.aggregate.sessionCount,
        activeMs: daily.aggregate.trackedActiveMs,
        score: daily.aggregate.periodScore,
        phoneEvents: daily.aggregate.eventCounts.phone_detected,
        eyesEvents: daily.aggregate.eventCounts.eyes_closed_prolonged,
      },
      sources: {
        sessionIds: daily.sessions.map((session) => session.id),
        eventIds: [],
      },
    };
  }

  if (intent === 'weekly_summary') {
    if (weekly.currentWeek.sessionCount === 0 && weekly.previousWeek.sessionCount === 0) {
      return emptyAnswer;
    }
    const weekStart = startOfIsoWeek(now);
    const rangeStart = addLocalDays(weekStart, -7);
    const rangeEnd = addLocalDays(weekStart, 7);
    const weeklySessions = windowSessionsFor(context.sessions, rangeStart, rangeEnd - 1);
    return {
      ...emptyAnswer,
      foundData: true,
      params: {
        currentSessions: weekly.currentWeek.sessionCount,
        currentActiveMs: weekly.currentWeek.trackedActiveMs,
        currentScore: weekly.currentWeek.periodScore,
        previousSessions: weekly.previousWeek.sessionCount,
        previousActiveMs: weekly.previousWeek.trackedActiveMs,
        previousScore: weekly.previousWeek.periodScore,
        deltaActiveMs: weekly.delta.trackedActiveMs,
        deltaScore: weekly.delta.periodScore,
      },
      sources: {
        sessionIds: weeklySessions.map((session) => session.id),
        eventIds: [],
      },
    };
  }

  if (intent === 'phone_observations') {
    if (windowSessions.length === 0) return emptyAnswer;
    const phoneSessions = windowSessions.filter((session) =>
      confirmedEventsFor(session.id, context.eventsBySession).some(
        (event) => event.type === 'phone_detected',
      ),
    );
    const phoneEvents = sessionsEvents(phoneSessions, context.eventsBySession).filter(
      (event) => event.type === 'phone_detected',
    );
    return {
      ...emptyAnswer,
      foundData: true,
      params: {
        events: phoneEvents.length,
        sessionsWithPhone: phoneSessions.length,
        sessions: windowSessions.length,
        phoneDetectedMs: aggregate.phoneDetectedMs,
        days: COACH_LOOKBACK_DAYS,
      },
      sources: {
        sessionIds: phoneSessions.map((session) => session.id),
        eventIds: phoneEvents.map((event) => event.id),
      },
    };
  }

  if (intent === 'eyes_observations') {
    if (windowSessions.length === 0) return emptyAnswer;
    const eyesSessions = windowSessions.filter((session) =>
      confirmedEventsFor(session.id, context.eventsBySession).some(
        (event) => event.type === 'eyes_closed_prolonged',
      ),
    );
    const eyesEvents = sessionsEvents(eyesSessions, context.eventsBySession).filter(
      (event) => event.type === 'eyes_closed_prolonged',
    );
    return {
      ...emptyAnswer,
      foundData: true,
      params: {
        events: eyesEvents.length,
        sessionsWithEyes: eyesSessions.length,
        sessions: windowSessions.length,
        prolongedEyesClosedMs: aggregate.prolongedEyesClosedMs,
        days: COACH_LOOKBACK_DAYS,
      },
      sources: {
        sessionIds: eyesSessions.map((session) => session.id),
        eventIds: eyesEvents.map((event) => event.id),
      },
    };
  }

  if (intent === 'face_coverage') {
    if (windowSessions.length === 0 || aggregate.faceCoverageRatio === null) return emptyAnswer;
    const lowCoverage = windowSessions.filter(
      (session) =>
        session.metrics.score.status === 'partial' ||
        (session.metrics.faceCoverageRatio !== null &&
          session.metrics.faceCoverageRatio < COACH_LOW_FACE_COVERAGE_THRESHOLD),
    );
    const supporting = lowCoverage.length > 0 ? lowCoverage : windowSessions;
    return {
      ...emptyAnswer,
      foundData: true,
      params: {
        coverage: aggregate.faceCoverageRatio,
        sessions: windowSessions.length,
        lowCoverageSessions: lowCoverage.length,
        partialSessions: aggregate.partialSessionCount,
        days: COACH_LOOKBACK_DAYS,
      },
      sources: {
        sessionIds: supporting.map((session) => session.id),
        eventIds: [],
      },
    };
  }

  if (intent === 'subject_breakdown') {
    if (windowSessions.length === 0) return emptyAnswer;
    const subjects = buildSubjectBreakdown(windowSessions);
    return {
      ...emptyAnswer,
      foundData: true,
      params: {
        sessions: windowSessions.length,
        days: COACH_LOOKBACK_DAYS,
      },
      sources: {
        sessionIds: windowSessions.map((session) => session.id),
        eventIds: [],
      },
      subjects,
    };
  }

  if (intent === 'score_summary') {
    if (aggregate.periodScore === null) return emptyAnswer;
    const scoredSessions = windowSessions.filter(
      (session) =>
        (session.metrics.score.status === 'available' ||
          session.metrics.score.status === 'partial') &&
        session.metrics.score.score !== null &&
        session.metrics.activeMs > 0,
    );
    return {
      ...emptyAnswer,
      foundData: true,
      params: {
        score: aggregate.periodScore,
        sessions: windowSessions.length,
        scoredSessions: aggregate.scoredSessionCount,
        partialSessions: aggregate.partialSessionCount,
        unscoredSessions: aggregate.unscoredSessionCount,
        days: COACH_LOOKBACK_DAYS,
      },
      sources: {
        sessionIds: scoredSessions.map((session) => session.id),
        eventIds: [],
      },
    };
  }

  // recommendations
  if (windowSessions.length === 0) return emptyAnswer;
  const recommendations = buildRecommendations({
    sessions: context.sessions,
    eventsBySession: context.eventsBySession,
    now,
    lookbackDays: COACH_LOOKBACK_DAYS,
  });
  const supportingSessions =
    recommendations.length > 0
      ? unique(recommendations.flatMap((recommendation) => recommendation.evidence.sessionIds))
      : windowSessions.map((session) => session.id);
  const supportingEvents =
    recommendations.length > 0
      ? unique(recommendations.flatMap((recommendation) => recommendation.evidence.eventIds))
      : [];
  return {
    ...emptyAnswer,
    foundData: true,
    params: {
      count: recommendations.length,
      days: COACH_LOOKBACK_DAYS,
    },
    sources: {
      sessionIds: supportingSessions,
      eventIds: supportingEvents,
    },
    recommendations,
  };
}
