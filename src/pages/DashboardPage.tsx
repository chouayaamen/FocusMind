import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Bell, CheckCircle2, Clock, History, Play, Sparkles } from 'lucide-react';
import {
  aggregatePeriod,
  buildDailySeries,
  currentIsoWeekRange,
  type PeriodAggregate,
  type PeriodBucket,
} from '../application/analytics-service';
import { useDataRevision, usePersistence } from '../app/providers/persistence-context';
import { PeriodActivityChart } from '../components/analytics/PeriodActivityChart';
import { EmptyState } from '../components/EmptyState';
import { SessionsTable } from '../components/history/SessionsTable';
import { LumiBuddy } from '../components/landing/LumiBuddy';
import { NatureBackdrop } from '../components/landing/NatureBackdrop';
import { UserAvatar } from '../components/Avatar';
import { greetingName } from '../lib/profile';
import { StatCard } from '../components/StatCard';
import { StorageStatusAlert } from '../components/StorageStatusAlert';
import { Alert } from '../components/ui/alert';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { buttonClasses } from '../components/ui/button-variants';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { toAppError, type AppError } from '../domain/errors';
import type { SessionRecord } from '../domain/persistence';
import { copy } from '../i18n';
import { useAuth } from '../app/providers/auth-context';
import { storageErrorMessage } from '../i18n/errors';
import {
  formatClockDuration,
  formatLocalDayLabel,
  formatPercent,
  formatTemplate,
} from '../lib/format';
import './public/landing.css';
import './dashboard.css';
import { loadSessionsInRange } from '../lib/repository-queries';

const page = copy.pages.dashboard;

interface DashboardData {
  range: ReturnType<typeof currentIsoWeekRange>;
  aggregate: PeriodAggregate;
  buckets: PeriodBucket[];
  recent: SessionRecord[];
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { repository, now, status, recoveredSessions } = usePersistence();
  const revision = useDataRevision();
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AppError | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    if (status !== 'ready') return;
    let cancelled = false;
    const range = currentIsoWeekRange(now());
    void (async () => {
      // Defer state updates out of the synchronous effect body (avoids cascading renders).
      await Promise.resolve();
      if (cancelled) return;
      setLoading(true);
      setError(null);
      try {
        const [weekSessions, recent] = await Promise.all([
          loadSessionsInRange(repository, range),
          repository.listSessions({
            states: ['completed', 'error'],
            limit: 3,
            sort: 'createdAt_desc',
          }),
        ]);
        if (cancelled) return;
        setData({
          range,
          aggregate: aggregatePeriod(weekSessions, range),
          buckets: buildDailySeries(weekSessions, range),
          recent,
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
  }, [repository, now, status, revision, reloadKey]);

  const aggregate = data?.aggregate ?? null;
  const scoreHint = aggregate
    ? [
        formatTemplate(page.periodScoreHint, { count: aggregate.scoredSessionCount }),
        aggregate.partialSessionCount > 0
          ? formatTemplate(page.partialHint, { count: aggregate.partialSessionCount })
          : null,
        aggregate.unscoredSessionCount > 0
          ? formatTemplate(page.unscoredHint, { count: aggregate.unscoredSessionCount })
          : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : page.statsHint.focusScore;
  const scoreLabel =
    aggregate === null || aggregate.periodScore === null
      ? page.scoreStatusInsufficient
      : aggregate.partialSessionCount > 0 &&
          aggregate.partialSessionCount === aggregate.scoredSessionCount
        ? page.scoreStatusPartial
        : page.scoreStatusAvailable;

  const chartPoints =
    data?.buckets.map((bucket) => ({
      key: bucket.key,
      label: formatLocalDayLabel(bucket.startMs),
      trackedMs: bucket.aggregate.trackedActiveMs,
      estimatedFocusMs: bucket.aggregate.estimatedFocusMs,
      score: bucket.aggregate.periodScore,
    })) ?? [];

  const phoneExposure =
    aggregate && aggregate.trackedActiveMs > 0
      ? Math.min(1, Math.max(0, aggregate.phoneDetectedMs / aggregate.trackedActiveMs))
      : null;
  const eyeExposure =
    aggregate && aggregate.faceObservedMs > 0
      ? Math.min(1, Math.max(0, aggregate.prolongedEyesClosedMs / aggregate.faceObservedMs))
      : null;

  return (
    <>
      <section className="dash-hero" aria-labelledby="dashboard-title">
        <NatureBackdrop className="dash-hero-nature" />
        <div className="dash-hero-copy">
          <div className="dash-hero-eyebrow">
            <UserAvatar user={user} size="md" />
            <div>
              <p className="dash-hero-greeting">{greeting(user)}</p>
              <p className="dash-hero-date">
                {new Date(now()).toLocaleDateString(undefined, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })}
              </p>
            </div>
          </div>
          <h1 id="dashboard-title" className="dash-hero-title">
            {page.title}
          </h1>
          <p className="dash-hero-description">{page.description}</p>
          <div className="dash-hero-actions">
            <Link to="/focus" className="landing-pill landing-primary">
              <Play className="h-4 w-4" aria-hidden="true" />
              {page.startSession}
            </Link>
          </div>
        </div>
        <div className="dash-hero-mascot" aria-hidden="false">
          <div className="dash-hero-bubble" aria-hidden="true">
            {copy.landing.bubbleIdle}
          </div>
          <LumiBuddy />
        </div>
      </section>

      <div className="space-y-5 dash-content">
        <StorageStatusAlert />

        {recoveredSessions.length > 0 ? (
          <Alert
            variant="info"
            title={copy.storage.recoveredNoticeTitle}
            data-testid="recovered-sessions-notice"
          >
            {formatTemplate(copy.storage.recoveredNotice, { count: recoveredSessions.length })}
          </Alert>
        ) : null}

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
            data-testid="dashboard-error"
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
            <div className="dash-stats grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                className="dash-card dash-stat"
                label={page.stats.studyTime}
                value={formatClockDuration(aggregate.trackedActiveMs)}
                hint={page.statsHint.studyTime}
                icon={Clock}
                demo={false}
              />
              <StatCard
                className="dash-card dash-stat"
                label={page.stats.focusScore}
                value={
                  aggregate.periodScore === null
                    ? copy.common.scoreInsufficient
                    : `${aggregate.periodScore} / 100`
                }
                hint={scoreHint}
                icon={Sparkles}
                demo={false}
              />
              <StatCard
                className="dash-card dash-stat"
                label={page.stats.sessions}
                value={String(aggregate.sessionCount)}
                hint={page.statsHint.sessions}
                icon={CheckCircle2}
                demo={false}
              />
              <StatCard
                className="dash-card dash-stat"
                label={page.stats.alerts}
                value={String(aggregate.alertCount)}
                hint={page.statsHint.alerts}
                icon={Bell}
                demo={false}
              />
            </div>

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
              <Card className="dash-card">
                <CardHeader>
                  <CardTitle>{page.weeklyOverviewTitle}</CardTitle>
                  <CardDescription>{page.weeklyOverviewDescription}</CardDescription>
                </CardHeader>
                <CardContent>
                  {aggregate.sessionCount > 0 ? (
                    <PeriodActivityChart points={chartPoints} />
                  ) : (
                    <EmptyState
                      icon={BarChart3}
                      title={page.weeklyEmptyTitle}
                      description={page.weeklyEmptyBody}
                    />
                  )}
                </CardContent>
              </Card>

              <Card className="dash-card" data-testid="dashboard-score-breakdown">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle>{page.scoreBreakdownTitle}</CardTitle>
                    <Badge variant={aggregate.periodScore === null ? 'default' : 'info'}>
                      {scoreLabel}
                    </Badge>
                  </div>
                  <CardDescription>{page.scoreBreakdownDescription}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="flex items-baseline gap-2">
                    <span className="dash-score-value" data-testid="dashboard-period-score">
                      {aggregate.periodScore === null
                        ? copy.score.notAvailable
                        : aggregate.periodScore}
                    </span>
                    <span className="text-sm text-[var(--text-muted)]">{copy.common.outOf100}</span>
                  </div>
                  {aggregate.scoredSessionCount === 0 ? (
                    <p className="text-sm text-[var(--text-muted)]">{page.scoreBreakdownEmpty}</p>
                  ) : (
                    <>
                      <ScoreBar
                        label={page.phoneComponent}
                        value={phoneExposure}
                        colorClass="dash-bar-fill--blue"
                      />
                      <ScoreBar
                        label={page.eyesComponent}
                        value={eyeExposure}
                        colorClass="dash-bar-fill--amber"
                      />
                      <ScoreBar
                        label={page.coverageComponent}
                        value={aggregate.faceCoverageRatio}
                        colorClass="dash-bar-fill--green"
                      />
                    </>
                  )}
                  <div className="dash-disclaimer">
                    <p className="font-semibold text-[var(--text)]">
                      {copy.common.scoreDisclaimer}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">{page.seeAlgorithm}</p>
                  </div>
                </CardContent>
                <CardFooter>
                  <Link
                    to="/analytics"
                    className={buttonClasses('secondary', 'sm')}
                    aria-label={page.viewAnalytics}
                  >
                    <BarChart3 className="h-4 w-4" aria-hidden="true" />
                    {page.viewAnalytics}
                  </Link>
                </CardFooter>
              </Card>
            </div>

            <Card className="dash-card dash-coach" data-testid="dashboard-coach-recommendation">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <Sparkles className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <CardTitle>A note from your coach</CardTitle>
                  </div>
                  <Badge variant="info">Local · rules-based</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                  {coachRecommendation(aggregate)}
                </p>
              </CardContent>
              <CardFooter>
                <Link to="/coach" className={buttonClasses('secondary', 'sm')}>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Open AI Coach
                </Link>
              </CardFooter>
            </Card>

            <Card className="dash-card">
              <CardHeader>
                <CardTitle>{page.recentSessionsTitle}</CardTitle>
                <CardDescription>{page.recentSessionsDescription}</CardDescription>
              </CardHeader>
              <CardContent>
                {data.recent.length > 0 ? (
                  <SessionsTable
                    sessions={data.recent}
                    showEventsColumn={false}
                    showSelectAction={false}
                    testId="dashboard-recent-table"
                  />
                ) : (
                  <EmptyState
                    icon={History}
                    title={page.recentSessionsEmptyTitle}
                    description={page.recentSessionsEmptyBody}
                  />
                )}
              </CardContent>
              <CardFooter>
                <Link to="/history" className={buttonClasses('secondary', 'sm')}>
                  <History className="h-4 w-4" aria-hidden="true" />
                  {page.viewHistory}
                </Link>
              </CardFooter>
            </Card>
          </>
        ) : null}
      </div>
    </>
  );
}

function ScoreBar({
  label,
  value,
  colorClass,
}: {
  label: string;
  value: number | null;
  colorClass: string;
}) {
  const safeValue = value === null ? 0 : Math.max(0, Math.min(100, value * 100));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-medium text-[var(--text-muted)]">{label}</span>
        <span className="font-semibold text-[var(--text)]">
          {value === null ? copy.score.notAvailable : formatPercent(value)}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(safeValue)}
        aria-valuetext={value === null ? copy.score.notAvailable : formatPercent(value)}
        className="dash-bar-track h-2 w-full overflow-hidden rounded-full"
      >
        <div
          className={`dash-bar-fill h-full rounded-full ${colorClass}`}
          style={{ width: `${safeValue}%` }}
        />
      </div>
    </div>
  );
}

function greeting(user: { pseudo?: string; fullName?: string; email?: string } | null): string {
  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return `${part}, ${greetingName(user)}`;
}

function coachRecommendation(aggregate: PeriodAggregate): string {
  if (aggregate.sessionCount === 0) {
    return 'Start your first focus session to unlock personalised insights. Your coach uses only your local session data.';
  }
  if (
    aggregate.trackedActiveMs > 0 &&
    aggregate.phoneDetectedMs / aggregate.trackedActiveMs > 0.05
  ) {
    return 'A phone was visible in the camera field during your sessions this week. Try placing it out of view before your next session.';
  }
  if (
    aggregate.faceObservedMs > 0 &&
    aggregate.prolongedEyesClosedMs / aggregate.faceObservedMs > 0.05
  ) {
    return 'Prolonged eye closure was observed this week. Make sure your face is well lit and visible — and consider a short break between sessions.';
  }
  if (aggregate.periodScore !== null && aggregate.periodScore >= 85) {
    return 'Your routine is working well this week. Keep your current session length and protect the time of day that works best for you.';
  }
  if (aggregate.periodScore !== null) {
    return 'You have a steady base this week. Review your session reports and aim for one more focused session to build momentum.';
  }
  return 'Keep going — complete a session with enough observation time to receive a behavioural focus score and tailored suggestions.';
}
