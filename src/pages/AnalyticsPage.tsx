import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CalendarRange,
  Eye,
  Play,
  ScanFace,
  Smartphone,
  Users,
  type LucideIcon,
} from 'lucide-react';
import {
  aggregatePeriod,
  buildDailySeries,
  buildWeeklySeries,
  lastIsoWeeksRange,
  lastLocalDaysRange,
  selectClosedSessions,
  type LocalDateRange,
  type PeriodAggregate,
  type PeriodBucket,
} from '../application/analytics-service';
import { useDataRevision, usePersistence } from '../app/providers/persistence-context';
import { EventTimeline, type TimelineEventItem } from '../components/analytics/EventTimeline';
import { PeriodActivityChart } from '../components/analytics/PeriodActivityChart';
import { PeriodScoreChart } from '../components/analytics/PeriodScoreChart';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { StorageStatusAlert } from '../components/StorageStatusAlert';
import { Alert } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { buttonClasses } from '../components/ui/button-variants';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { toAppError, type AppError } from '../domain/errors';
import type { EventRecord } from '../domain/events';
import type { SubjectSummary } from '../domain/persistence';
import { copy } from '../i18n';
import { storageErrorMessage } from '../i18n/errors';
import {
  formatClockDuration,
  formatLocalDateShort,
  formatLocalDayLabel,
  formatPercent,
  formatTemplate,
} from '../lib/format';
import { loadSessionsInRange } from '../lib/repository-queries';

const page = copy.pages.analytics;

type PeriodChoice = '7d' | '30d' | '12w';

interface AnalyticsData {
  subjects: SubjectSummary[];
  aggregate: PeriodAggregate;
  buckets: PeriodBucket[];
  timeline: TimelineEventItem[];
  totalEvents: number;
}

const TIMELINE_LIMIT = 25;

function rangeFor(period: PeriodChoice, nowMs: number): LocalDateRange {
  if (period === '7d') return lastLocalDaysRange(nowMs, 7);
  if (period === '30d') return lastLocalDaysRange(nowMs, 30);
  return lastIsoWeeksRange(nowMs, 12);
}

export default function AnalyticsPage() {
  const { repository, now, status } = usePersistence();
  const revision = useDataRevision();
  const [period, setPeriod] = useState<PeriodChoice>('7d');
  const [subjectKey, setSubjectKey] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AppError | null>(null);
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    if (status !== 'ready') return;
    let cancelled = false;
    const range = rangeFor(period, now());
    const subject = subjectKey || null;
    void (async () => {
      // Defer state updates out of the synchronous effect body (avoids cascading renders).
      await Promise.resolve();
      if (cancelled) return;
      setLoading(true);
      setError(null);
      try {
        const [subjects, sessions] = await Promise.all([
          repository.listSubjects(),
          loadSessionsInRange(repository, range, subject),
        ]);
        const closed = selectClosedSessions(sessions, range, { subjectKey: subject });
        const eventLists = await Promise.all(
          closed.map(async (session) => ({
            session,
            events: await repository.listConfirmedEvents(session.id),
          })),
        );
        if (cancelled) return;
        const aggregate = aggregatePeriod(sessions, range, { subjectKey: subject });
        const buckets =
          period === '12w'
            ? buildWeeklySeries(sessions, range, { subjectKey: subject })
            : buildDailySeries(sessions, range, { subjectKey: subject });
        const allEvents: Array<{ event: EventRecord; subject: string }> = [];
        for (const { session, events } of eventLists) {
          for (const event of events) {
            allEvents.push({ event, subject: session.draft.subject });
          }
        }
        allEvents.sort(
          (a, b) => b.event.startedAt - a.event.startedAt || b.event.id.localeCompare(a.event.id),
        );
        setData({
          subjects,
          aggregate,
          buckets,
          timeline: allEvents.slice(0, TIMELINE_LIMIT),
          totalEvents: allEvents.length,
        });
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
  }, [repository, now, status, revision, reloadKey, period, subjectKey]);

  const chartPoints = useMemo(
    () =>
      (data?.buckets ?? []).map((bucket) => ({
        key: bucket.key,
        label:
          period === '12w'
            ? `${page.weekPrefix} ${formatLocalDateShort(bucket.startMs)}`
            : period === '7d'
              ? formatLocalDayLabel(bucket.startMs)
              : formatLocalDateShort(bucket.startMs),
        trackedMs: bucket.aggregate.trackedActiveMs,
        estimatedFocusMs: bucket.aggregate.estimatedFocusMs,
        score: bucket.aggregate.periodScore,
      })),
    [data, period],
  );

  const scoreChartPoints = chartPoints.map((point) => ({
    key: point.key,
    label: point.label,
    score: point.score,
  }));
  const hasScorePoints = scoreChartPoints.some((point) => point.score !== null);
  const aggregate = data?.aggregate;
  const subjectOptions = data?.subjects ?? [];

  return (
    <>
      <PageHeader title={page.title} description={page.description} />

      <div className="space-y-5">
        <StorageStatusAlert />

        <Card>
          <CardHeader>
            <CardTitle>{page.filtersTitle}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-4">
            <div className="w-full max-w-xs space-y-1.5">
              <label
                htmlFor="analytics-period"
                className="block text-sm font-medium text-slate-800"
              >
                {page.periodLabel}
              </label>
              <select
                id="analytics-period"
                value={period}
                onChange={(event) => setPeriod(event.target.value as PeriodChoice)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm"
              >
                <option value="7d">{page.period7d}</option>
                <option value="30d">{page.period30d}</option>
                <option value="12w">{page.period12w}</option>
              </select>
            </div>
            <div className="w-full max-w-xs space-y-1.5">
              <label
                htmlFor="analytics-subject"
                className="block text-sm font-medium text-slate-800"
              >
                {page.subjectLabel}
              </label>
              <select
                id="analytics-subject"
                value={subjectKey}
                onChange={(event) => setSubjectKey(event.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm"
              >
                <option value="">{page.allSubjects}</option>
                {subjectOptions.map((subject) => (
                  <option key={subject.subjectKey} value={subject.subjectKey}>
                    {subject.subject} ({subject.sessionCount})
                  </option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>

        {status === 'initializing' || (status === 'ready' && loading) ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-slate-600" role="status">
              {copy.storage.loadingData}
            </CardContent>
          </Card>
        ) : null}

        {error ? (
          <Alert
            variant="error"
            role="alert"
            title={copy.storage.loadError}
            data-testid="analytics-error"
          >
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

        {status === 'ready' && !loading && !error && data && aggregate ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label={page.periodScore}
                value={
                  aggregate.periodScore === null
                    ? copy.common.scoreInsufficient
                    : `${aggregate.periodScore} / 100`
                }
                hint={formatTemplate(page.periodScoreHint, {
                  count: aggregate.scoredSessionCount,
                  partial: aggregate.partialSessionCount,
                })}
                icon={BarChart3}
                demo={false}
              />
              <StatCard
                label={page.trackedTime}
                value={formatClockDuration(aggregate.trackedActiveMs)}
                hint={page.trackedTimeHint}
                icon={CalendarRange}
                demo={false}
              />
              <StatCard
                label={page.estimatedFocusTime}
                value={formatClockDuration(aggregate.estimatedFocusMs)}
                hint={page.estimatedFocusHint}
                icon={Eye}
                demo={false}
              />
              <StatCard
                label={page.sessionsSummary}
                value={String(aggregate.sessionCount)}
                hint={formatTemplate(page.sessionsSummaryHint, {
                  unscored: aggregate.unscoredSessionCount,
                  recovered: aggregate.recoveredSessionCount,
                })}
                icon={ScanFace}
                demo={false}
              />
            </div>

            <Card>
              <CardHeader>
                <CardTitle>{page.chartTitle}</CardTitle>
                <CardDescription>{page.chartDescription}</CardDescription>
              </CardHeader>
              <CardContent>
                {aggregate.sessionCount > 0 ? (
                  <PeriodActivityChart points={chartPoints} />
                ) : (
                  <EmptyState
                    icon={BarChart3}
                    title={page.emptyTitle}
                    description={page.emptyBody}
                    action={
                      <Link to="/session" className={buttonClasses('primary', 'sm')}>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        {copy.pages.dashboard.startSession}
                      </Link>
                    }
                  />
                )}
              </CardContent>
            </Card>

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
              <Card>
                <CardHeader>
                  <CardTitle>{page.scoreChartTitle}</CardTitle>
                  <CardDescription>{page.scoreChartDescription}</CardDescription>
                </CardHeader>
                <CardContent>
                  {hasScorePoints ? (
                    <PeriodScoreChart points={scoreChartPoints} />
                  ) : (
                    <p className="text-sm text-slate-600" data-testid="analytics-score-empty">
                      {page.scoreChartEmpty}
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{page.interruptionsTitle}</CardTitle>
                  <CardDescription>{page.interruptionsDescription}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <ul className="space-y-2 text-sm">
                    <BreakdownRow
                      icon={Smartphone}
                      label={page.phoneEvents}
                      value={String(aggregate.eventCounts.phone_detected)}
                      detail={`${page.phoneDetectedTime} : ${formatClockDuration(
                        aggregate.phoneDetectedMs,
                      )}`}
                      testId="analytics-phone-events"
                    />
                    <BreakdownRow
                      icon={Eye}
                      label={page.eyeEvents}
                      value={String(aggregate.eventCounts.eyes_closed_prolonged)}
                      detail={`${page.eyesClosedTime} : ${formatClockDuration(
                        aggregate.prolongedEyesClosedMs,
                      )}`}
                      testId="analytics-eye-events"
                    />
                    <BreakdownRow
                      icon={Users}
                      label={page.faceAbsentEvents}
                      value={String(aggregate.eventCounts.face_absent)}
                      detail={page.faceAbsentHint}
                      testId="analytics-face-absent-events"
                    />
                    <BreakdownRow
                      icon={ScanFace}
                      label={page.coverageLabel}
                      value={formatPercent(aggregate.faceCoverageRatio)}
                      detail={`${page.alertsIssued} : ${aggregate.alertCount}`}
                      testId="analytics-coverage"
                    />
                  </ul>
                  <p className="text-xs leading-relaxed text-slate-600">
                    {copy.common.scoreDisclaimer}
                  </p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>{page.timelineTitle}</CardTitle>
                <CardDescription>{page.timelineDescription}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.totalEvents > data.timeline.length ? (
                  <p className="text-xs text-slate-600" data-testid="analytics-timeline-count">
                    {formatTemplate(page.timelineMore, {
                      shown: data.timeline.length,
                      total: data.totalEvents,
                    })}
                  </p>
                ) : null}
                <EventTimeline items={data.timeline} />
              </CardContent>
            </Card>

            <Alert variant="info" title={page.notesTitle} data-testid="analytics-definitions">
              <p>{page.notesBody}</p>
            </Alert>
          </>
        ) : null}
      </div>
    </>
  );
}

function BreakdownRow({
  icon: Icon,
  label,
  value,
  detail,
  testId,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
  testId: string;
}) {
  return (
    <li className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200" data-testid={testId}>
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-slate-800">
          <Icon className="h-4 w-4 text-slate-500" aria-hidden="true" />
          {label}
        </span>
        <span className="font-semibold text-slate-900">{value}</span>
      </div>
      <p className="mt-1 text-xs text-slate-600">{detail}</p>
    </li>
  );
}
