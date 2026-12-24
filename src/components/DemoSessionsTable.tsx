import type { DemoSession } from '../lib/demo-data';
import { copy } from '../i18n';
import { Badge } from './ui/badge';
import { DemoBadge } from './DemoBadge';

function eventsLabel(session: DemoSession): string {
  return copy.pages.history.eventsSummary
    .replace('{phone}', String(session.phoneEvents))
    .replace('{eyes}', String(session.eyeClosureEvents));
}

export interface DemoSessionsTableProps {
  sessions: readonly DemoSession[];
  showStatusColumn?: boolean;
  showEventsColumn?: boolean;
  onSelectSession?: (sessionId: string) => void;
  selectedSessionId?: string | null;
}

export function DemoSessionsTable({
  sessions,
  showStatusColumn = true,
  showEventsColumn = true,
  onSelectSession,
  selectedSessionId = null,
}: DemoSessionsTableProps) {
  const { columns } = copy.pages.history;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <caption className="sr-only">{copy.pages.history.tableCaption}</caption>
        <thead>
          <tr className="border-b border-slate-200 text-xs font-semibold tracking-wide text-slate-500 uppercase">
            <th scope="col" className="py-2 pr-3">
              {columns.date}
            </th>
            <th scope="col" className="py-2 pr-3">
              {columns.subject}
            </th>
            <th scope="col" className="py-2 pr-3">
              {columns.duration}
            </th>
            <th scope="col" className="py-2 pr-3">
              {columns.score}
            </th>
            {showEventsColumn ? (
              <th scope="col" className="py-2 pr-3">
                {columns.events}
              </th>
            ) : null}
            {showStatusColumn ? (
              <th scope="col" className="py-2 pr-3">
                {columns.status}
              </th>
            ) : null}
            {onSelectSession ? <th scope="col" className="py-2"></th> : null}
          </tr>
        </thead>
        <tbody>
          {sessions.map((session) => {
            const isSelected = selectedSessionId === session.id;
            return (
              <tr
                key={session.id}
                className={
                  isSelected
                    ? 'border-b border-slate-100 bg-blue-50/60 last:border-b-0'
                    : 'border-b border-slate-100 last:border-b-0'
                }
              >
                <td className="py-3 pr-3 whitespace-nowrap text-slate-600">{session.dateLabel}</td>
                <td className="py-3 pr-3">
                  <p className="font-medium text-slate-900">{session.subject}</p>
                  <p className="text-xs text-slate-500">{session.objective}</p>
                </td>
                <td className="py-3 pr-3 whitespace-nowrap text-slate-700">
                  {session.durationMin} {copy.common.minutes}
                </td>
                <td className="py-3 pr-3 whitespace-nowrap">
                  <span className="font-semibold text-slate-900">{session.score}</span>
                  <span className="text-xs text-slate-500"> {copy.common.outOf100}</span>
                  <span className="ml-1.5 inline-flex align-middle">
                    <DemoBadge />
                  </span>
                </td>
                {showEventsColumn ? (
                  <td className="py-3 pr-3 text-xs whitespace-nowrap text-slate-600">
                    {eventsLabel(session)}
                  </td>
                ) : null}
                {showStatusColumn ? (
                  <td className="py-3 pr-3 whitespace-nowrap">
                    <Badge variant="success">{copy.pages.history.statusCompleted}</Badge>
                  </td>
                ) : null}
                {onSelectSession ? (
                  <td className="py-3 pr-0 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSelectSession(session.id)}
                      aria-pressed={isSelected}
                      className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-blue-800 underline decoration-blue-300 underline-offset-2 hover:bg-blue-50"
                    >
                      {copy.pages.history.detailTitle}
                    </button>
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
