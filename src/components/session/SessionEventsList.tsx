import type { EventRecord } from '../../domain/events';
import { copy } from '../../i18n';
import {
  formatClock,
  formatDecimal,
  formatDurationSeconds,
  formatTemplate,
} from '../../lib/format';
import { Badge } from '../ui/badge';

const page = copy.pages.session;

/** Cautious, observation-only description for a confirmed domain event. */
function describeEvent(event: EventRecord): string {
  const details = event.details;
  switch (details.kind) {
    case 'eyes_closed_prolonged':
      return formatTemplate(page.eventDetails.eyes_closed_prolonged, {
        duration: formatDurationSeconds(
          details.observedDurationAtEndMs ?? details.observedDurationAtConfirmMs,
        ),
        threshold: formatDurationSeconds(details.thresholds.prolongedClosureMs),
      });
    case 'phone_detected':
      return formatTemplate(page.eventDetails.phone_detected, {
        maxScore: formatDecimal(details.maxScore, 3),
        samples: details.supportingSamples,
        window: details.thresholds.phoneWindowSamples,
      });
    case 'face_absent':
      return formatTemplate(page.eventDetails.face_absent, {
        threshold: formatDurationSeconds(details.confirmationThresholdMs),
      });
    case 'head_orientation_changed':
      return formatTemplate(page.eventDetails.head_orientation_changed, {
        yaw: formatDecimal(details.yawDeg ?? null, 1),
        pitch: formatDecimal(details.pitchDeg ?? null, 1),
        roll: formatDecimal(details.rollDeg ?? null, 1),
        reliability: details.reliable
          ? page.eventReliability.reliable
          : page.eventReliability.unreliable,
      });
  }
}

interface SessionEventsListProps {
  events: readonly EventRecord[];
  title?: string;
  description?: string;
  emptyText?: string;
  testId?: string;
}

/**
 * Confirmed domain events timeline (presentation only). Events are observations, never
 * diagnoses or proof of phone use/distraction; wording lives in the i18n copy.
 */
export function SessionEventsList({
  events,
  title = page.eventsTitle,
  description = page.eventsDescription,
  emptyText = page.eventsEmpty,
  testId = 'session-events',
}: SessionEventsListProps) {
  return (
    <section aria-label={title} className="space-y-2" data-testid={testId}>
      <div>
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-600">{description}</p>
      </div>
      {events.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-xs text-slate-600">
          {emptyText}
        </p>
      ) : (
        <ul className="space-y-2">
          {events.map((event) => (
            <li
              key={event.id}
              data-testid={`session-event-${event.id}`}
              data-event-type={event.type}
              data-event-lifecycle={event.lifecycle}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{page.eventTypes[event.type]}</span>
                <Badge variant={event.lifecycle === 'active' ? 'warning' : 'default'}>
                  {event.lifecycle === 'active' ? page.eventActive : page.eventEnded}
                </Badge>
              </div>
              <p className="mt-1 text-slate-600">{describeEvent(event)}</p>
              <p className="mt-1 text-slate-500">
                {copy.vision.events.confirmedAtLabel} {formatClock(event.confirmedAt)}
                {event.durationMs !== null
                  ? ` · ${copy.vision.events.durationLabel} : ${formatDurationSeconds(event.durationMs)}`
                  : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
