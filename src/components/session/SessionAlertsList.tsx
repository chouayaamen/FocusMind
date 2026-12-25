import type { AlertRecord } from '../../domain/alerts';
import { copy } from '../../i18n';
import { formatClock, formatTemplate } from '../../lib/format';

const page = copy.pages.session;

export interface SessionAlertsListProps {
  alerts: readonly AlertRecord[];
  emptyText?: string;
  testId?: string;
  itemTestIdPrefix?: string;
}

/** Alert delivery list shared by the session summary and the persisted session report. */
export function SessionAlertsList({
  alerts,
  emptyText = page.summaryAlertsEmpty,
  testId = 'summary-alerts',
  itemTestIdPrefix = 'summary-alert',
}: SessionAlertsListProps) {
  if (alerts.length === 0) {
    return (
      <p
        className="rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-xs text-slate-600"
        data-testid={testId}
      >
        {emptyText}
      </p>
    );
  }
  return (
    <ul className="space-y-2" data-testid={testId}>
      {alerts.map((alert) => (
        <li
          key={alert.id}
          data-testid={`${itemTestIdPrefix}-${alert.id}`}
          data-alert-type={alert.eventType}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-slate-900">
              {copy.alerts.titles[alert.eventType]}
            </span>
            <span className="text-slate-500">{formatClock(alert.triggeredAt)}</span>
          </div>
          <p className="mt-1 text-slate-600">
            {formatTemplate(page.summaryAlertDetails, {
              visual: copy.alerts.channels[alert.channels.visual],
              sound: copy.alerts.channels[alert.channels.sound],
            })}
          </p>
        </li>
      ))}
    </ul>
  );
}
