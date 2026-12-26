import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Lightbulb,
  MessageSquare,
  Play,
  Send,
  TrendingUp,
  Trash2,
} from 'lucide-react';
import { lastIsoWeeksRange } from '../application/analytics-service';
import {
  answerCoachQuestion,
  buildDailySummary,
  buildRecommendations,
  buildWeeklyTrend,
  COACH_LOOKBACK_DAYS,
  type CoachAssistantAnswer,
  type CoachRecommendation,
  type CoachWeeklyTrend,
} from '../application/study-coach-service';
import { useDataRevision, usePersistence } from '../app/providers/persistence-context';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { StorageStatusAlert } from '../components/StorageStatusAlert';
import { Alert } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { buttonClasses } from '../components/ui/button-variants';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { toAppError, type AppError } from '../domain/errors';
import type { EventRecord } from '../domain/events';
import type { SessionRecord } from '../domain/persistence';
import { copy } from '../i18n';
import { storageErrorMessage } from '../i18n/errors';
import {
  formatClockDuration,
  formatLocalDate,
  formatPercent,
  formatSignedDecimal,
  formatTemplate,
} from '../lib/format';
import { loadSessionsInRange } from '../lib/repository-queries';

const page = copy.pages.coach;
const DAY_MS = 86_400_000;

function scoreText(score: number | null): string {
  return score === null ? copy.common.scoreInsufficient : `${score} / 100`;
}

function signedDuration(ms: number): string {
  return `${formatSignedDecimal(ms / 1000, 1)} s`;
}

function signedCount(value: number): string {
  return formatSignedDecimal(value, 0);
}

function signedScore(value: number | null): string {
  return value === null ? copy.common.notAvailable : formatSignedDecimal(value, 0);
}

function numberParam(value: number | string | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function scoreParam(value: number | string | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function formatAssistantAnswer(answer: CoachAssistantAnswer): string {
  if (!answer.foundData) {
    if (answer.intent === 'unknown') return page.assistant.unknown;
    if (answer.intent === 'daily_summary') return page.assistant.dailyNoData;
    if (answer.intent === 'weekly_summary') return page.assistant.weeklyNoData;
    if (answer.intent === 'score_summary') {
      return formatTemplate(page.assistant.scoreNoData, {
        days: numberParam(answer.params.days) || COACH_LOOKBACK_DAYS,
      });
    }
    return page.assistant.noData;
  }
  const params = answer.params;
  switch (answer.intent) {
    case 'daily_summary':
      return formatTemplate(page.assistant.daily_summary, {
        sessions: numberParam(params.sessions),
        activeTime: formatClockDuration(numberParam(params.activeMs)),
        score: scoreText(scoreParam(params.score)),
        phoneEvents: numberParam(params.phoneEvents),
        eyesEvents: numberParam(params.eyesEvents),
      });
    case 'weekly_summary':
      return formatTemplate(page.assistant.weekly_summary, {
        currentSessions: numberParam(params.currentSessions),
        currentActiveTime: formatClockDuration(numberParam(params.currentActiveMs)),
        currentScore: scoreText(scoreParam(params.currentScore)),
        previousSessions: numberParam(params.previousSessions),
        previousActiveTime: formatClockDuration(numberParam(params.previousActiveMs)),
        previousScore: scoreText(scoreParam(params.previousScore)),
        activeDelta: signedDuration(numberParam(params.deltaActiveMs)),
        scoreDelta: signedScore(scoreParam(params.deltaScore)),
      });
    case 'phone_observations':
      return formatTemplate(page.assistant.phone_observations, {
        events: numberParam(params.events),
        sessionsWithPhone: numberParam(params.sessionsWithPhone),
        sessions: numberParam(params.sessions),
        phoneTime: formatClockDuration(numberParam(params.phoneDetectedMs)),
        days: numberParam(params.days),
      });
    case 'eyes_observations':
      return formatTemplate(page.assistant.eyes_observations, {
        events: numberParam(params.events),
        sessionsWithEyes: numberParam(params.sessionsWithEyes),
        sessions: numberParam(params.sessions),
        eyesTime: formatClockDuration(numberParam(params.prolongedEyesClosedMs)),
        days: numberParam(params.days),
      });
    case 'face_coverage':
      return formatTemplate(page.assistant.face_coverage, {
        coverage: formatPercent(typeof params.coverage === 'number' ? params.coverage : null),
        sessions: numberParam(params.sessions),
        lowCoverageSessions: numberParam(params.lowCoverageSessions),
        partialSessions: numberParam(params.partialSessions),
        days: numberParam(params.days),
      });
    case 'score_summary':
      return formatTemplate(page.assistant.score_summary, {
        score: scoreText(scoreParam(params.score)),
        scoredSessions: numberParam(params.scoredSessions),
        partialSessions: numberParam(params.partialSessions),
        unscoredSessions: numberParam(params.unscoredSessions),
        days: numberParam(params.days),
      });
    case 'subject_breakdown':
      return formatTemplate(page.assistant.subject_breakdown, {
        sessions: numberParam(params.sessions),
        days: numberParam(params.days),
      });
    case 'recommendations':
      if (answer.recommendations.length === 0) {
        return formatTemplate(page.assistant.recommendationsNone, {
          days: numberParam(params.days),
        });
      }
      return formatTemplate(page.assistant.recommendations, {
        days: numberParam(params.days),
        count: numberParam(params.count),
      });
    case 'unknown':
    default:
      return page.assistant.unknown;
  }
}

function ruleParams(recommendation: CoachRecommendation): Record<string, string | number> {
  return {
    ...recommendation.params,
    phoneTime: formatClockDuration(recommendation.evidence.values.phoneDetectedMs),
    eyesTime: formatClockDuration(recommendation.evidence.values.prolongedEyesClosedMs),
  };
}

function WeeklyComparisonTable({ trend }: { trend: CoachWeeklyTrend }) {
  const current = trend.currentWeek;
  const previous = trend.previousWeek;
  const delta = trend.delta;
  const rows: Array<{
    key: string;
    label: string;
    current: string;
    previous: string;
    delta: string;
  }> = [
    {
      key: 'sessions',
      label: page.weeklyColumns.sessions,
      current: String(current.sessionCount),
      previous: String(previous.sessionCount),
      delta: signedCount(delta.sessionCount),
    },
    {
      key: 'active',
      label: page.weeklyColumns.activeTime,
      current: formatClockDuration(current.trackedActiveMs),
      previous: formatClockDuration(previous.trackedActiveMs),
      delta: signedDuration(delta.trackedActiveMs),
    },
    {
      key: 'score',
      label: page.weeklyColumns.score,
      current: scoreText(current.periodScore),
      previous: scoreText(previous.periodScore),
      delta: signedScore(delta.periodScore),
    },
    {
      key: 'phone',
      label: page.weeklyColumns.phoneEvents,
      current: String(current.eventCounts.phone_detected),
      previous: String(previous.eventCounts.phone_detected),
      delta: signedCount(delta.phoneEventCount),
    },
    {
      key: 'eyes',
      label: page.weeklyColumns.eyeEvents,
      current: String(current.eventCounts.eyes_closed_prolonged),
      previous: String(previous.eventCounts.eyes_closed_prolonged),
      delta: signedCount(delta.eyesEventCount),
    },
  ];

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto">
        <table
          className="w-full min-w-[560px] border-collapse text-left text-sm"
          data-testid="coach-weekly-comparison"
        >
          <caption className="sr-only">{page.weeklyTitle}</caption>
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500">
              <th scope="col" className="py-2 pr-3 font-medium">
                {page.weeklyMetricColumn}
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                {page.weeklyCurrentLabel}
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                {page.weeklyPreviousLabel}
              </th>
              <th scope="col" className="py-2 font-medium">
                {page.weeklyDeltaColumn}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-b border-slate-100 last:border-0">
                <th scope="row" className="py-2 pr-3 font-medium text-slate-800">
                  {row.label}
                </th>
                <td className="py-2 pr-3 text-slate-700">{row.current}</td>
                <td className="py-2 pr-3 text-slate-700">{row.previous}</td>
                <td className="py-2 font-mono text-xs text-slate-900">{row.delta}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">{page.weeklyDeltaNote}</p>
    </div>
  );
}

function FourWeekTable({ trend }: { trend: CoachWeeklyTrend }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-slate-900">{page.weeklyFourTitle}</h3>
      <div className="overflow-x-auto">
        <table
          className="w-full min-w-[640px] border-collapse text-left text-xs"
          data-testid="coach-four-week-table"
        >
          <caption className="sr-only">{page.weeklyFourTitle}</caption>
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th scope="col" className="py-2 pr-3 font-medium">
                {page.weeklyColumns.week}
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                {page.weeklyColumns.sessions}
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                {page.weeklyColumns.activeTime}
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                {page.weeklyColumns.score}
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                {page.weeklyColumns.phoneEvents}
              </th>
              <th scope="col" className="py-2 font-medium">
                {page.weeklyColumns.eyeEvents}
              </th>
            </tr>
          </thead>
          <tbody>
            {trend.weeks.map((week) => (
              <tr key={week.key} className="border-b border-slate-100 last:border-0">
                <th scope="row" className="py-2 pr-3 font-medium whitespace-nowrap text-slate-700">
                  {formatTemplate(page.weeklyOf, { date: formatLocalDate(week.startMs) })}
                </th>
                <td className="py-2 pr-3 text-slate-700">{week.aggregate.sessionCount}</td>
                <td className="py-2 pr-3 font-mono text-slate-700">
                  {formatClockDuration(week.aggregate.trackedActiveMs)}
                </td>
                <td className="py-2 pr-3 text-slate-700">
                  {scoreText(week.aggregate.periodScore)}
                </td>
                <td className="py-2 pr-3 text-slate-700">
                  {week.aggregate.eventCounts.phone_detected}
                </td>
                <td className="py-2 text-slate-700">
                  {week.aggregate.eventCounts.eyes_closed_prolonged}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface AssistantExchange {
  id: number;
  question: string;
  answer: CoachAssistantAnswer;
}

export default function AICoachPage() {
  const { repository, now, status } = usePersistence();
  const revision = useDataRevision();
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AppError | null>(null);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [eventsBySession, setEventsBySession] = useState<Record<string, EventRecord[]>>({});

  const [question, setQuestion] = useState('');
  const [assistantError, setAssistantError] = useState<string | null>(null);
  const [exchanges, setExchanges] = useState<AssistantExchange[]>([]);
  const nextExchangeId = useRef(1);

  useEffect(() => {
    if (status !== 'ready') return;
    let cancelled = false;
    const nowMs = now();
    const range = lastIsoWeeksRange(nowMs, 4);
    const eventWindowStart = nowMs - COACH_LOOKBACK_DAYS * DAY_MS;
    void (async () => {
      // Defer state updates out of the synchronous effect body (avoids cascading renders).
      await Promise.resolve();
      if (cancelled) return;
      setLoading(true);
      setError(null);
      try {
        const loaded = await loadSessionsInRange(repository, range);
        const closedInWindow = loaded.filter(
          (session) =>
            (session.state === 'completed' || session.state === 'error') &&
            session.createdAt >= eventWindowStart &&
            session.createdAt <= nowMs,
        );
        const eventEntries = await Promise.all(
          closedInWindow.map(async (session) => ({
            sessionId: session.id,
            events: await repository.listConfirmedEvents(session.id),
          })),
        );
        if (cancelled) return;
        const map: Record<string, EventRecord[]> = {};
        for (const entry of eventEntries) map[entry.sessionId] = entry.events;
        setSessions(loaded);
        setEventsBySession(map);
        setLoading(false);
      } catch (caught) {
        if (cancelled) return;
        setError(toAppError(caught, 'STORAGE_READ_FAILED'));
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repository, now, status, revision, reloadKey]);

  const nowMs = now();
  const daily = useMemo(() => buildDailySummary(sessions, now()), [sessions, now]);
  const weekly = useMemo(() => buildWeeklyTrend(sessions, now()), [sessions, now]);
  const recommendations = useMemo(
    () =>
      buildRecommendations({
        sessions,
        eventsBySession,
        now: now(),
        lookbackDays: COACH_LOOKBACK_DAYS,
      }),
    [sessions, eventsBySession, now],
  );
  const sessionsById = useMemo(() => {
    const map = new Map<string, SessionRecord>();
    for (const session of sessions) map.set(session.id, session);
    return map;
  }, [sessions]);
  const closedSessionsCount = useMemo(
    () =>
      sessions.filter((session) => session.state === 'completed' || session.state === 'error')
        .length,
    [sessions],
  );
  const hasClosedSessions = closedSessionsCount > 0;

  const askQuestion = (questionText: string) => {
    const trimmed = questionText.trim();
    if (trimmed.length < 1 || trimmed.length > 240) {
      setAssistantError(page.assistantInvalid);
      return;
    }
    const answer = answerCoachQuestion(trimmed, {
      sessions,
      eventsBySession,
      now: now(),
    });
    setExchanges((previous) => [
      ...previous,
      { id: nextExchangeId.current++, question: trimmed, answer },
    ]);
    setQuestion('');
    setAssistantError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    askQuestion(question);
  };

  const renderSourceLinks = (sessionIds: readonly string[], testId: string) => {
    const uniqueIds = [...new Set(sessionIds)];
    if (uniqueIds.length === 0) return null;
    return (
      <ul className="space-y-1" data-testid={testId}>
        {uniqueIds.map((sessionId) => {
          const session = sessionsById.get(sessionId);
          return (
            <li key={sessionId}>
              <Link
                to={`/history?session=${encodeURIComponent(sessionId)}`}
                className="text-xs font-medium text-blue-800 underline decoration-blue-300 underline-offset-2 hover:bg-blue-50"
              >
                {session
                  ? formatTemplate(page.sourceSession, {
                      date: formatLocalDate(session.createdAt),
                      subject: session.draft.subject,
                    })
                  : formatTemplate(page.assistantSessionFallback, {
                      id: sessionId.slice(0, 8),
                    })}
              </Link>
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <>
      <PageHeader
        title={page.title}
        description={page.description}
        actions={
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent-text)]">
              <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
              Local coach · Rules-based
            </span>
            <Link to="/focus" className={buttonClasses('primary')}>
              <Play className="h-4 w-4" aria-hidden="true" />
              {copy.pages.dashboard.startSession}
            </Link>
          </>
        }
      />

      <div className="space-y-5">
        <StorageStatusAlert />

        <Alert
          variant="info"
          title={page.localOnlyTitle}
          data-testid="coach-local-only"
          className="bg-slate-50 text-slate-800"
        >
          <p>{page.localOnlyBody}</p>
        </Alert>

        {status === 'initializing' || (status === 'ready' && loading) ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-slate-600" role="status">
              {page.loading}
            </CardContent>
          </Card>
        ) : null}

        {status === 'ready' && error ? (
          <Alert variant="error" role="alert" title={page.loadError} data-testid="coach-error">
            <p>{storageErrorMessage(error)}</p>
            <div className="mt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setReloadKey((value) => value + 1)}
              >
                {copy.storage.retryLoad}
              </Button>
            </div>
          </Alert>
        ) : null}

        {status === 'ready' && !loading && !error && !hasClosedSessions ? (
          <div data-testid="coach-empty">
            <EmptyState
              icon={Lightbulb}
              title={page.emptyTitle}
              description={page.emptyBody}
              action={
                <Link to="/session" className={buttonClasses('primary', 'sm')}>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  {copy.pages.dashboard.startSession}
                </Link>
              }
            />
          </div>
        ) : null}

        {status === 'ready' && !loading && !error && hasClosedSessions ? (
          <>
            <Card data-testid="coach-daily-summary">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <CardTitle className="flex items-center gap-2">
                      <CalendarDays className="h-4 w-4 text-blue-700" aria-hidden="true" />
                      {page.dailyTitle}
                    </CardTitle>
                    <CardDescription>{page.dailyDescription}</CardDescription>
                  </div>
                  <span className="text-xs text-slate-500">{formatLocalDate(nowMs)}</span>
                </div>
              </CardHeader>
              <CardContent>
                {daily.aggregate.sessionCount === 0 ? (
                  <p className="text-sm text-slate-600" data-testid="coach-daily-empty">
                    {page.dailyNoSessions}
                  </p>
                ) : (
                  <dl className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <DailyStat
                      label={page.dailyStats.sessions}
                      value={String(daily.aggregate.sessionCount)}
                      testId="coach-daily-sessions"
                    />
                    <DailyStat
                      label={page.dailyStats.activeTime}
                      value={formatClockDuration(daily.aggregate.trackedActiveMs)}
                      testId="coach-daily-active"
                    />
                    <DailyStat
                      label={page.dailyStats.score}
                      value={scoreText(daily.aggregate.periodScore)}
                      testId="coach-daily-score"
                    />
                    <DailyStat
                      label={page.dailyStats.estimatedFocus}
                      value={formatClockDuration(daily.aggregate.estimatedFocusMs)}
                      testId="coach-daily-estimated-focus"
                    />
                    <DailyStat
                      label={page.dailyStats.phoneEvents}
                      value={String(daily.aggregate.eventCounts.phone_detected)}
                      testId="coach-daily-phone-events"
                    />
                    <DailyStat
                      label={page.dailyStats.eyeEvents}
                      value={String(daily.aggregate.eventCounts.eyes_closed_prolonged)}
                      testId="coach-daily-eye-events"
                    />
                    <DailyStat
                      label={page.dailyStats.alerts}
                      value={String(daily.aggregate.alertCount)}
                      testId="coach-daily-alerts"
                    />
                  </dl>
                )}
              </CardContent>
            </Card>

            <Card data-testid="coach-weekly-trend">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  {page.weeklyTitle}
                </CardTitle>
                <CardDescription>{page.weeklyDescription}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {weekly.currentWeek.sessionCount === 0 && weekly.previousWeek.sessionCount === 0 ? (
                  <p className="text-sm text-slate-600" data-testid="coach-weekly-empty">
                    {page.weeklyNoData}
                  </p>
                ) : (
                  <WeeklyComparisonTable trend={weekly} />
                )}
                <FourWeekTable trend={weekly} />
              </CardContent>
            </Card>

            <section aria-labelledby="coach-recommendations-title" className="space-y-3">
              <div>
                <h2
                  id="coach-recommendations-title"
                  className="text-lg font-semibold tracking-tight text-slate-950"
                >
                  {page.recommendationsTitle}
                </h2>
                <p className="text-sm text-slate-600">{page.recommendationsDescription}</p>
              </div>
              {recommendations.length === 0 ? (
                <Alert
                  variant="info"
                  title={page.recommendationsEmptyTitle}
                  data-testid="coach-recommendations-empty"
                >
                  {formatTemplate(page.recommendationsEmptyBody, {
                    days: COACH_LOOKBACK_DAYS,
                  })}
                </Alert>
              ) : (
                <div className="space-y-4">
                  {recommendations.map((recommendation) => {
                    const ruleCopy = page.rules[recommendation.ruleId];
                    const params = ruleParams(recommendation);
                    return (
                      <Card
                        key={recommendation.id}
                        data-testid={`coach-recommendation-${recommendation.ruleId}`}
                        data-rule-id={recommendation.ruleId}
                      >
                        <CardHeader>
                          <CardTitle className="flex items-start gap-2 text-base">
                            <Lightbulb
                              className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                              aria-hidden="true"
                            />
                            {ruleCopy.title}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div
                            className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200"
                            data-testid="coach-observation"
                          >
                            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                              {page.observationLabel}
                            </p>
                            <p className="mt-1 text-sm text-slate-800">
                              {formatTemplate(ruleCopy.observation, params)}
                            </p>
                          </div>
                          <div
                            className="rounded-lg bg-blue-50 p-3 ring-1 ring-blue-100"
                            data-testid="coach-suggestion"
                          >
                            <p className="text-xs font-semibold tracking-wide text-blue-800 uppercase">
                              {page.suggestionLabel}
                            </p>
                            <p className="mt-1 text-sm text-blue-950">
                              {formatTemplate(ruleCopy.suggestion, params)}
                            </p>
                          </div>
                          <div data-testid="coach-recommendation-sources">
                            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                              {page.sourcesLabel}
                            </p>
                            <div className="mt-1 space-y-1">
                              {renderSourceLinks(
                                recommendation.evidence.sessionIds,
                                `coach-sources-${recommendation.ruleId}`,
                              )}
                              {recommendation.evidence.eventIds.length > 0 ? (
                                <p className="text-xs text-slate-600">
                                  {formatTemplate(page.sourceEvents, {
                                    count: recommendation.evidence.eventIds.length,
                                  })}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </section>

            <Card data-testid="coach-assistant">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  {page.assistantTitle}
                </CardTitle>
                <CardDescription>{page.assistantDescription}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3" aria-live="polite" data-testid="coach-conversation">
                  {exchanges.length === 0 ? (
                    <p className="text-sm text-slate-600" data-testid="coach-assistant-empty">
                      {page.assistantEmpty}
                    </p>
                  ) : null}
                  {exchanges.map((exchange) => (
                    <div
                      key={exchange.id}
                      className="space-y-2 rounded-lg border border-slate-200 p-3"
                      data-testid="coach-exchange"
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-500">{page.assistantYou}</p>
                        <p className="text-sm font-medium text-slate-900">{exchange.question}</p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
                        <p className="text-xs font-semibold text-slate-500">
                          {page.assistantCoach}
                        </p>
                        <p
                          className="mt-1 text-sm whitespace-pre-line text-slate-800"
                          data-testid="coach-answer"
                        >
                          {formatAssistantAnswer(exchange.answer)}
                        </p>
                        {exchange.answer.intent === 'subject_breakdown' &&
                        exchange.answer.subjects.length > 0 ? (
                          <ul
                            className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-800"
                            data-testid="coach-answer-subjects"
                          >
                            {exchange.answer.subjects.map((subject) => (
                              <li key={subject.subjectKey}>
                                {formatTemplate(page.assistant.subjectLine, {
                                  subject: subject.subject,
                                  sessions: subject.sessionCount,
                                  activeTime: formatClockDuration(subject.trackedActiveMs),
                                  score: scoreText(subject.weightedScore),
                                })}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {exchange.answer.intent === 'recommendations' &&
                        exchange.answer.recommendations.length > 0 ? (
                          <ul
                            className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-800"
                            data-testid="coach-answer-recommendations"
                          >
                            {exchange.answer.recommendations.map((recommendation) => (
                              <li key={recommendation.id}>
                                {page.rules[recommendation.ruleId].title}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {exchange.answer.sources &&
                        (exchange.answer.sources.sessionIds.length > 0 ||
                          exchange.answer.sources.eventIds.length > 0) ? (
                          <div
                            className="mt-3 border-t border-slate-200 pt-2"
                            data-testid="coach-answer-sources"
                          >
                            <p className="text-xs font-semibold text-slate-500">
                              {page.assistantSourcesLabel}
                            </p>
                            <div className="mt-1 space-y-1">
                              {renderSourceLinks(
                                exchange.answer.sources.sessionIds,
                                'coach-answer-source-links',
                              )}
                              {exchange.answer.sources.eventIds.length > 0 ? (
                                <p className="text-xs text-slate-600">
                                  {formatTemplate(page.sourceEvents, {
                                    count: exchange.answer.sources.eventIds.length,
                                  })}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        ) : null}
                        <p className="mt-2 text-xs text-emerald-800">{page.assistantNoExternal}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleSubmit} noValidate className="space-y-2">
                  <label
                    htmlFor="coach-question"
                    className="block text-sm font-medium text-slate-800"
                  >
                    {page.assistantInputLabel}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      id="coach-question"
                      type="text"
                      maxLength={240}
                      value={question}
                      onChange={(event) => setQuestion(event.target.value)}
                      placeholder={page.assistantPlaceholder}
                      className="min-w-[240px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                    />
                    <Button type="submit" data-testid="coach-question-submit">
                      <Send className="h-4 w-4" aria-hidden="true" />
                      {page.assistantSubmit}
                    </Button>
                    {exchanges.length > 0 ? (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setExchanges([]);
                          setAssistantError(null);
                        }}
                        data-testid="coach-assistant-clear"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        {page.assistantClear}
                      </Button>
                    ) : null}
                  </div>
                  {assistantError ? (
                    <Alert variant="error" role="alert" data-testid="coach-assistant-error">
                      {assistantError}
                    </Alert>
                  ) : null}
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-500">
                      {page.assistantExamplesTitle}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {page.assistantExamples.map((example, index) => (
                        <Button
                          key={example}
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => askQuestion(example)}
                          data-testid={`coach-example-${index}`}
                        >
                          {example}
                        </Button>
                      ))}
                    </div>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Alert
              variant="warning"
              title="Prudence des formulations"
              data-testid="coach-disclaimer"
            >
              {page.disclaimer}
            </Alert>
          </>
        ) : null}
      </div>
    </>
  );
}

function DailyStat({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-base font-semibold text-slate-900" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}
