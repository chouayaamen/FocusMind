import type { EventRecord } from '../../domain/events';
import { copy } from '../../i18n';
import { formatDurationSeconds, formatLocalDateTime } from '../../lib/format';

export interface TimelineEventItem {
  event: EventRecord;
  subject: string;
}

const page = copy.pages.analytics;
const sessionPage = copy.pages.session;

/** Cautious real-data timeline of confirmed events across sessions (observation wording only). */
export function EventTimeline({ items }: { items: readonly TimelineEventItem[] }) {
  if (items.length === 0) {
    return (
      <p
        className="rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-xs text-slate-600"
        data-testid="analytics-timeline-empty"
      >
        {page.timelineEmpty}
      </p>
    );
  }
  return (
    <ul className="space-y-2" data-testid="analytics-timeline">
      {items.map(({ event, subject }) => (
        <li
          key={event.id}
          data-testid="analytics-timeline-item"
          data-event-type={event.type}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-slate-900">
              {sessionPage.eventTypes[event.type]}
            </span>
            <span className="text-slate-500">{formatLocalDateTime(event.startedAt)}</span>
          </div>
          <p className="mt-1 text-slate-600">
            {subject}
            {event.durationMs !== null
              ? ` · ${copy.vision.events.durationLabel} : ${formatDurationSeconds(event.durationMs)}`
              : ''}
          </p>
        </li>
      ))}
    </ul>
  );
}
