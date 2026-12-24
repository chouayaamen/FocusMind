import { Eye, Smartphone, Users, ScanFace } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DemoBadge } from '../components/DemoBadge';
import { DemoBanner } from '../components/DemoBanner';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { WeeklyStudyChart } from '../components/WeeklyStudyChart';
import { Alert } from '../components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { copy } from '../i18n';
import { DEMO_SESSIONS, DEMO_SUMMARY, DEMO_WEEKLY } from '../lib/demo-data';

const page = copy.pages.analytics;

export default function AnalyticsPage() {
  const phoneEvents = DEMO_SESSIONS.reduce((sum, session) => sum + session.phoneEvents, 0);
  const eyeEvents = DEMO_SESSIONS.reduce((sum, session) => sum + session.eyeClosureEvents, 0);
  const scoreData = DEMO_SESSIONS.map((session) => ({
    name: session.subject.length > 11 ? `${session.subject.slice(0, 10)}…` : session.subject,
    score: session.score,
    subject: session.subject,
  }));

  return (
    <>
      <PageHeader title={page.title} description={page.description} />

      <div className="space-y-5">
        <DemoBanner />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={page.phoneEvents}
            value={String(phoneEvents)}
            icon={Smartphone}
            hint="Somme des événements confirmés de démonstration"
          />
          <StatCard
            label={page.eyeEvents}
            value={String(eyeEvents)}
            icon={Eye}
            hint="Événements confirmés de démonstration"
          />
          <StatCard
            label={page.faceAbsentEvents}
            value={String(DEMO_SUMMARY.faceAbsentPeriods)}
            icon={Users}
            hint="Information seulement — jamais compté comme distraction"
          />
          <StatCard
            label={page.coverageLabel}
            value={`${DEMO_SUMMARY.faceCoveragePct} %`}
            icon={ScanFace}
            hint="Couverture fictive d’observation du visage"
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{page.weeklyChartTitle}</CardTitle>
            <CardDescription>{page.weeklyChartDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <WeeklyStudyChart data={DEMO_WEEKLY} />
          </CardContent>
        </Card>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>{page.sessionScoreChartTitle}</CardTitle>
                <DemoBadge />
              </div>
              <CardDescription>{page.sessionScoreChartDescription}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div
                className="h-64 w-full"
                role="img"
                aria-label={`${copy.demo.chartLabel} : scores comportementaux de cinq sessions fictives.`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scoreData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} interval={0} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} width={44} />
                    <Tooltip
                      formatter={(value) => [`${String(value)} / 100`, 'Score de démonstration']}
                      labelFormatter={(label) => `Session fictive : ${String(label)}`}
                    />
                    <Bar
                      dataKey="score"
                      name="Score de démonstration"
                      fill="#1d4ed8"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <details className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-600">
                <summary className="cursor-pointer font-medium text-slate-700">
                  Afficher les valeurs (démonstration)
                </summary>
                <table className="mt-2 w-full max-w-md text-left">
                  <thead>
                    <tr>
                      <th scope="col" className="py-1 pr-4 font-semibold">
                        Matière
                      </th>
                      <th scope="col" className="py-1 font-semibold">
                        Score
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {DEMO_SESSIONS.map((session) => (
                      <tr key={session.id}>
                        <th scope="row" className="py-1 pr-4 font-medium text-slate-700">
                          {session.subject}
                        </th>
                        <td className="py-1">{session.score} / 100</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{page.interruptionsTitle}</CardTitle>
              <CardDescription>{page.interruptionsDescription}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-3 text-sm">
                <li className="flex items-center justify-between gap-3 rounded-lg bg-blue-50 p-3">
                  <span className="text-blue-950">{page.phoneEvents}</span>
                  <span className="font-semibold text-blue-900">{phoneEvents}</span>
                </li>
                <li className="flex items-center justify-between gap-3 rounded-lg bg-amber-50 p-3">
                  <span className="text-amber-950">{page.eyeEvents}</span>
                  <span className="font-semibold text-amber-900">{eyeEvents}</span>
                </li>
                <li className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-3">
                  <span className="text-slate-700">{page.faceAbsentEvents}</span>
                  <span className="font-semibold text-slate-900">
                    {DEMO_SUMMARY.faceAbsentPeriods}
                  </span>
                </li>
              </ul>
              <p className="text-xs leading-relaxed text-slate-600">
                {copy.common.scoreDisclaimer}
              </p>
            </CardContent>
          </Card>
        </div>

        <Alert variant="info" title="Rappel — données fictives">
          {page.callout}
        </Alert>
      </div>
    </>
  );
}
