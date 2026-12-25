import type { SessionRecord } from '../../domain/persistence';
import { copy } from '../../i18n';
import { formatClockDuration, formatLocalDate, formatTemplate } from '../../lib/format';
import { sessionStatusLabel, sessionStatusVariant } from '../../lib/session-status';
import { Badge } from '../ui/badge';

const page = copy.pages.history;

export interface SessionsTableProps {
  sessions: readonly SessionRecord[];
  selectedSessionId?: string | null;
  onSelect?: (sessionId: string) => void;
  showStatusColumn?: boolean;
  showEventsColumn?: boolean;
  showSelectAction?: boolean;
  testId?: string;
}

/** Real persisted-session table shared by the Dashboard (recent sessions) and History. */
export function SessionsTable({
  sessions,
  selectedSessionId = null,
  onSelect,
  showStatusColumn = true,
  showEventsColumn = true,
  showSelectAction = true,
  testId = 'sessions-table',
}: SessionsTableProps) {
  const { columns } = page;
  return (
    <div className="overflow-x-auto">
      <table
        className="w-full min-w-[640px] border-collapse text-left text-sm"
        data-testid={testId}
      >
        <caption className="sr-only">{page.tableCaption}</caption>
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
            {onSelect && showSelectAction ? (
              <th scope="col" className="py-2">
                {columns.actions}
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {sessions.map((session) => {
            const isSelected = selectedSessionId === session.id;
            const score = session.metrics.score;
            return (
              <tr
                key={session.id}
                data-testid={`session-row-${session.id}`}
                data-session-id={session.id}
                className={
                  isSelected
                    ? 'border-b border-slate-100 bg-blue-50/60 last:border-b-0'
                    : 'border-b border-slate-100 last:border-b-0'
                }
              >
                <td className="py-3 pr-3 whitespace-nowrap text-slate-600">
                  {formatLocalDate(session.createdAt)}
                </td>
                <td className="py-3 pr-3">
                  <p className="font-medium text-slate-900">{session.draft.subject}</p>
                  {session.draft.objective ? (
                    <p className="text-xs text-slate-500">{session.draft.objective}</p>
                  ) : null}
                </td>
                <td className="py-3 pr-3 font-mono text-xs whitespace-nowrap text-slate-700">
                  {formatClockDuration(session.metrics.activeMs)}
                </td>
                <td className="py-3 pr-3 whitespace-nowrap">
                  {score.score === null ? (
                    <span className="text-xs text-slate-600">{page.scoreInsufficientShort}</span>
                  ) : (
                    <>
                      <span className="font-semibold text-slate-900">{score.score}</span>
                      <span className="text-xs text-slate-500"> {copy.common.outOf100}</span>
                      {score.status === 'partial' ? (
                        <span className="ml-1.5 inline-flex align-middle">
                          <Badge variant="warning">{copy.common.scorePartial}</Badge>
                        </span>
                      ) : null}
                    </>
                  )}
                </td>
                {showEventsColumn ? (
                  <td className="py-3 pr-3 text-xs whitespace-nowrap text-slate-600">
                    {formatTemplate(page.eventsSummary, {
                      phone: session.metrics.eventCounts.phone_detected,
                      eyes: session.metrics.eventCounts.eyes_closed_prolonged,
                    })}
                  </td>
                ) : null}
                {showStatusColumn ? (
                  <td className="py-3 pr-3 whitespace-nowrap">
                    <Badge variant={sessionStatusVariant(session)}>
                      {sessionStatusLabel(session)}
                    </Badge>
                  </td>
                ) : null}
                {onSelect && showSelectAction ? (
                  <td className="py-3 pr-0 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSelect(session.id)}
                      aria-pressed={isSelected}
                      className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-blue-800 underline decoration-blue-300 underline-offset-2 hover:bg-blue-50"
                    >
                      {page.detailAction}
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
