import { Link } from 'react-router-dom';
import { BarChart3, Bell, CheckCircle2, Clock, History, Play, Sparkles } from 'lucide-react';
import { DemoBanner } from '../components/DemoBanner';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { DemoSessionsTable } from '../components/DemoSessionsTable';
import { WeeklyStudyChart } from '../components/WeeklyStudyChart';
import { Badge } from '../components/ui/badge';
import { buttonClasses } from '../components/ui/button-variants';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { copy } from '../i18n';
import { DEMO_SESSIONS, DEMO_SUMMARY, DEMO_WEEKLY } from '../lib/demo-data';

const page = copy.pages.dashboard;

export default function DashboardPage() {
  const recentSessions = DEMO_SESSIONS.slice(0, 3);

  return (
    <>
      <PageHeader
        title={page.title}
        description={page.description}
        actions={
          <Link to="/session" className={buttonClasses('primary')}>
            <Play className="h-4 w-4" aria-hidden="true" />
            {page.startSession}
          </Link>
        }
      />

      <div className="space-y-5">
        <DemoBanner />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={page.stats.studyTime}
            value={DEMO_SUMMARY.studyTimeLabel}
            hint={page.statsHint.studyTime}
            icon={Clock}
          />
          <StatCard
            label={page.stats.focusScore}
            value={`${DEMO_SUMMARY.focusScore} / 100`}
            hint={page.statsHint.focusScore}
            icon={Sparkles}
          />
          <StatCard
            label={page.stats.sessions}
            value={String(DEMO_SUMMARY.completedSessions)}
            hint={page.statsHint.sessions}
            icon={CheckCircle2}
          />
          <StatCard
            label={page.stats.alerts}
            value={String(DEMO_SUMMARY.alertsTriggered)}
            hint={page.statsHint.alerts}
            icon={Bell}
          />
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <Card>
            <CardHeader>
              <CardTitle>{page.weeklyOverviewTitle}</CardTitle>
              <CardDescription>{page.weeklyOverviewDescription}</CardDescription>
            </CardHeader>
            <CardContent>
              <WeeklyStudyChart data={DEMO_WEEKLY} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>{page.scoreBreakdownTitle}</CardTitle>
                <Badge variant="demo">{copy.demo.badge}</Badge>
              </div>
              <CardDescription>{page.scoreBreakdownDescription}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <ScoreBar
                label={page.phoneComponent}
                value={DEMO_SUMMARY.phoneExposurePct}
                colorClass="bg-blue-700"
              />
              <ScoreBar
                label={page.eyesComponent}
                value={DEMO_SUMMARY.eyeClosureExposurePct}
                colorClass="bg-amber-600"
              />
              <ScoreBar
                label={page.coverageComponent}
                value={DEMO_SUMMARY.faceCoveragePct}
                colorClass="bg-emerald-700"
              />
              <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700 ring-1 ring-slate-200">
                <p className="font-semibold text-slate-900">{copy.common.scoreDisclaimer}</p>
                <p className="mt-1 text-xs text-slate-600">{page.seeAlgorithm}</p>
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

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>{page.recentSessionsTitle}</CardTitle>
              <Badge variant="demo">{copy.demo.badge}</Badge>
            </div>
            <CardDescription>{page.recentSessionsDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <DemoSessionsTable sessions={recentSessions} showEventsColumn={false} />
          </CardContent>
          <CardFooter>
            <Link to="/history" className={buttonClasses('secondary', 'sm')}>
              <History className="h-4 w-4" aria-hidden="true" />
              {page.viewHistory}
            </Link>
          </CardFooter>
        </Card>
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
  value: number;
  colorClass: string;
}) {
  const safeValue = Math.max(0, Math.min(100, value));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-semibold text-slate-900">
          {safeValue} % <span className="text-xs font-normal text-amber-800">(démo)</span>
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={`${label} — valeur de démonstration`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={safeValue}
        className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
      >
        <div className={`h-full rounded-full ${colorClass}`} style={{ width: `${safeValue}%` }} />
      </div>
    </div>
  );
}
