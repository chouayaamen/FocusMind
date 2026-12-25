import { BellRing, X } from 'lucide-react';
import type { AlertDeliveryStatus } from '../../domain/alerts';
import { copy } from '../../i18n';
import { useAlertManager, useAlertManagerState } from '../../app/providers/session-context';

function soundNote(status: AlertDeliveryStatus): string {
  switch (status) {
    case 'played':
      return copy.alerts.sound.played;
    case 'failed_not_unlocked':
      return copy.alerts.sound.failed_not_unlocked;
    case 'failed_other':
      return copy.alerts.sound.failed_other;
    default:
      return copy.alerts.sound.not_configured;
  }
}

/**
 * Global visual alert host (ADR-0012). Renders dismissible, non-color-only, assertive
 * alerts for issued visual directives, with accessible names and reduced-motion-safe UI.
 * Alerts are issued by AlertManager only for confirmed events; they persist across page
 * navigation while the session remains active.
 */
export function AlertHost() {
  const alertManager = useAlertManager();
  const state = useAlertManagerState();
  if (state.activeVisualAlerts.length === 0) return null;

  return (
    <section
      aria-label={copy.alerts.regionLabel}
      data-testid="alert-host"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6"
    >
      {state.activeVisualAlerts.map((alert) => (
        <div
          key={alert.id}
          role="alert"
          data-testid="visual-alert"
          data-alert-type={alert.eventType}
          className="pointer-events-auto w-full max-w-sm rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-lg"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold">{copy.alerts.titles[alert.eventType]}</p>
                <p className="text-sm leading-relaxed">{copy.alerts.messages[alert.eventType]}</p>
                <p className="text-xs opacity-85">{soundNote(alert.sound)}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => alertManager.dismissAlert(alert.id)}
              aria-label={copy.alerts.closeLabel}
              className="shrink-0 rounded-md p-1 text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}
