import { useMemo, useState } from 'react';
import { History, Search } from 'lucide-react';
import { DemoBadge } from '../components/DemoBadge';
import { DemoBanner } from '../components/DemoBanner';
import { DemoSessionsTable } from '../components/DemoSessionsTable';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { Alert } from '../components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { copy } from '../i18n';
import { DEMO_SESSIONS } from '../lib/demo-data';

const page = copy.pages.history;

export default function SessionHistoryPage() {
  const [filter, setFilter] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(DEMO_SESSIONS[0]?.id ?? null);

  const filteredSessions = useMemo(() => {
    const needle = filter.trim().toLocaleLowerCase('fr');
    if (!needle) return DEMO_SESSIONS;
    return DEMO_SESSIONS.filter(
      (session) =>
        session.subject.toLocaleLowerCase('fr').includes(needle) ||
        session.objective.toLocaleLowerCase('fr').includes(needle),
    );
  }, [filter]);

  const selectedSession =
    filteredSessions.find((session) => session.id === selectedId) ?? filteredSessions[0] ?? null;

  return (
    <>
      <PageHeader title={page.title} description={page.description} />

      <div className="space-y-5">
        <DemoBanner />

        <Card>
          <CardHeader>
            <CardTitle>Filtrer les sessions</CardTitle>
            <CardDescription id="history-filter-hint">{page.filterHint}</CardDescription>
          </CardHeader>
          <CardContent>
            <label
              htmlFor="history-filter"
              className="mb-1.5 block text-sm font-medium text-slate-800"
            >
              {page.filterLabel}
            </label>
            <div className="relative max-w-md">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="history-filter"
                type="search"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder={page.filterPlaceholder}
                aria-describedby="history-filter-hint"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>{page.title}</CardTitle>
              <DemoBadge />
            </div>
            <CardDescription>{copy.demo.bannerBody}</CardDescription>
          </CardHeader>
          <CardContent>
            {filteredSessions.length > 0 ? (
              <DemoSessionsTable
                sessions={filteredSessions}
                onSelectSession={setSelectedId}
                selectedSessionId={selectedSession?.id ?? null}
              />
            ) : (
              <EmptyState
                icon={History}
                title={page.noResultsTitle}
                description={page.noResultsBody}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>{page.detailTitle}</CardTitle>
              <DemoBadge />
            </div>
            <CardDescription>{page.detailDescription}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {selectedSession ? (
              <>
                <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                      {page.detailScoreLabel}
                    </p>
                    <p className="mt-1 text-3xl font-bold text-slate-950">
                      {selectedSession.score}
                      <span className="text-base font-medium text-slate-500"> / 100</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                      Matière / objectif
                    </p>
                    <p className="mt-1 font-medium text-slate-900">
                      {selectedSession.subject} — {selectedSession.objective}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                      Événements de démonstration
                    </p>
                    <p className="mt-1 text-sm text-slate-700">
                      {page.eventsSummary
                        .replace('{phone}', String(selectedSession.phoneEvents))
                        .replace('{eyes}', String(selectedSession.eyeClosureEvents))}
                    </p>
                  </div>
                </div>
                <p className="text-sm text-slate-700">{copy.common.scoreDisclaimer}</p>
                <Alert variant="info">{page.mockReportNote}</Alert>
              </>
            ) : (
              <p className="text-sm text-slate-600">{page.detailEmptyHint}</p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
