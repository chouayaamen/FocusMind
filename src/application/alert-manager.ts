import {
  ALERT_TONES,
  normalizeAlertsConfig,
  type AlertRecord,
  type AlertsConfig,
  type AlertDeliveryStatus,
  type VisualAlertDirective,
} from '../domain/alerts';
import type { EventRecord } from '../domain/events';
import type { TimestampMs } from '../domain/vision';
import type { AudioService } from './audio-service';

type TimerHandle = ReturnType<typeof setTimeout>;

export interface AlertManagerCounters {
  confirmedEventsEvaluated: number;
  alertsIssued: number;
  visualShown: number;
  soundPlayed: number;
  soundFailedNotUnlocked: number;
  soundFailedOther: number;
  suppressedCooldown: number;
  suppressedDuplicate: number;
  ignoredUncertain: number;
  ignoredDisabledRule: number;
  noChannelConfigured: number;
}

export interface AlertManagerState {
  sessionId: string | null;
  activeVisualAlerts: readonly VisualAlertDirective[];
  counters: Readonly<AlertManagerCounters>;
}

export type AlertSuppressionReason =
  | 'not_confirmed'
  | 'rule_disabled'
  | 'no_channel_configured'
  | 'suppressed_cooldown'
  | 'suppressed_duplicate';

export interface SuppressedAlertAttempt {
  eventId: string;
  eventType: string;
  reason: AlertSuppressionReason;
}

export interface AlertManagerOutput {
  /** Alert records issued during this call (suppressed attempts are never recorded). */
  records: AlertRecord[];
  /** Newly issued visual directives during this call. */
  visualAlerts: VisualAlertDirective[];
  /** In-memory diagnostics for suppressed attempts (not persisted). */
  suppressed: SuppressedAlertAttempt[];
}

export interface AlertManagerOptions {
  audio: AudioService;
  now?: () => TimestampMs;
  idFactory?: () => string;
  setTimeoutFn?: (handler: () => void, delayMs: number) => TimerHandle;
  clearTimeoutFn?: (handle: TimerHandle) => void;
}

type AlertListener = (state: AlertManagerState) => void;

function emptyCounters(): AlertManagerCounters {
  return {
    confirmedEventsEvaluated: 0,
    alertsIssued: 0,
    visualShown: 0,
    soundPlayed: 0,
    soundFailedNotUnlocked: 0,
    soundFailedOther: 0,
    suppressedCooldown: 0,
    suppressedDuplicate: 0,
    ignoredUncertain: 0,
    ignoredDisabledRule: 0,
    noChannelConfigured: 0,
  };
}

function defaultIdFactory(): string {
  return globalThis.crypto.randomUUID();
}

/**
 * AlertManager (ARCHITECTURE §4.6, EVENT_TAXONOMY §6, ADR-0012).
 *
 * Evaluates alert rules only for confirmed events, at most once per event occurrence:
 * - uncertain events never alert;
 * - a rule disabled for alerts, or one with no deliverable channel, issues nothing;
 * - the same event occurrence is guarded against duplicate evaluation;
 * - per-event-type cooldown suppresses repeats within the configured window;
 * - visual alerts are dismissible directives with auto-expiry and accessible state;
 * - sound is synthesized locally and only attempted when the user preference is enabled;
 *   playback failures are non-fatal and recorded on the AlertRecord.
 */
export class AlertManager {
  private readonly audio: AudioService;
  private readonly now: () => TimestampMs;
  private readonly idFactory: () => string;
  private readonly setTimeoutFn: (handler: () => void, delayMs: number) => TimerHandle;
  private readonly clearTimeoutFn: (handle: TimerHandle) => void;

  private sessionId: string | null = null;
  private config: AlertsConfig | null = null;
  private evaluatedEventIds = new Set<string>();
  private lastAlertAtByType: Partial<Record<EventRecord['type'], TimestampMs>> = {};

  private activeVisualAlerts: VisualAlertDirective[] = [];
  private visualTimers = new Map<string, TimerHandle>();
  private counters: AlertManagerCounters = emptyCounters();
  private readonly listeners = new Set<AlertListener>();
  private state: AlertManagerState = {
    sessionId: null,
    activeVisualAlerts: [],
    counters: emptyCounters(),
  };

  constructor(options: AlertManagerOptions) {
    this.audio = options.audio;
    this.now = options.now ?? (() => Date.now());
    this.idFactory = options.idFactory ?? defaultIdFactory;
    // Wrapped so browser timer functions are never invoked with the manager as `this`
    // (Chrome throws "Illegal invocation" for unbound window.setTimeout calls).
    this.setTimeoutFn =
      options.setTimeoutFn ??
      ((handler, delayMs) => globalThis.setTimeout(handler, delayMs) as TimerHandle);
    this.clearTimeoutFn =
      options.clearTimeoutFn ??
      ((handle) => {
        (globalThis.clearTimeout as (id: TimerHandle) => void)(handle);
      });
  }

  /** Snapshots alert preferences for a new session and resets cooldown/duplicate state. */
  beginSession(sessionId: string, alertsConfig: AlertsConfig): void {
    this.clearAllVisualTimers();
    this.sessionId = sessionId;
    this.config = normalizeAlertsConfig({ ...alertsConfig });
    this.evaluatedEventIds = new Set<string>();
    this.lastAlertAtByType = {};
    this.activeVisualAlerts = [];
    this.counters = emptyCounters();
    this.emit();
  }

  /** Clears visual alerts (e.g. on pause) while preserving cooldowns/dedupe for the session. */
  clearVisualAlerts(): void {
    if (this.activeVisualAlerts.length === 0 && this.visualTimers.size === 0) return;
    this.clearAllVisualTimers();
    this.activeVisualAlerts = [];
    this.emit();
  }

  /** Dismisses one visual alert by directive id (keyboard/button action). */
  dismissAlert(visualAlertId: string): void {
    const timer = this.visualTimers.get(visualAlertId);
    if (timer !== undefined) {
      this.clearTimeoutFn(timer);
      this.visualTimers.delete(visualAlertId);
    }
    const next = this.activeVisualAlerts.filter((alert) => alert.id !== visualAlertId);
    if (next.length === this.activeVisualAlerts.length) return;
    this.activeVisualAlerts = next;
    this.emit();
  }

  /** Ends the alert session: clears visual alerts and stops evaluating further events. */
  endSession(): void {
    this.clearAllVisualTimers();
    this.activeVisualAlerts = [];
    this.sessionId = null;
    this.config = null;
    this.evaluatedEventIds = new Set<string>();
    this.lastAlertAtByType = {};
    this.emit();
  }

  getState(): AlertManagerState {
    return this.state;
  }

  subscribe(listener: AlertListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Evaluate rules for events. Only confirmed events are eligible; `now` is the evaluation
   * time used for cooldown and delivery timestamps. `AlertRecord.triggeredAt` is the event's
   * `confirmedAt` (per taxonomy), falling back to `now` if malformed.
   */
  async onEvents(
    events: readonly EventRecord[],
    now: TimestampMs = this.now(),
  ): Promise<AlertManagerOutput> {
    const records: AlertRecord[] = [];
    const visualAlerts: VisualAlertDirective[] = [];
    const suppressed: SuppressedAlertAttempt[] = [];

    if (!this.sessionId || !this.config) {
      return { records, visualAlerts, suppressed };
    }
    const config = this.config;
    const sessionId = this.sessionId;
    let stateChanged = false;

    for (const event of events) {
      if (event.certainty !== 'confirmed') {
        this.counters.ignoredUncertain += 1;
        suppressed.push({ eventId: event.id, eventType: event.type, reason: 'not_confirmed' });
        stateChanged = true;
        continue;
      }
      this.counters.confirmedEventsEvaluated += 1;
      stateChanged = true;

      if (this.evaluatedEventIds.has(event.id)) {
        this.counters.suppressedDuplicate += 1;
        suppressed.push({
          eventId: event.id,
          eventType: event.type,
          reason: 'suppressed_duplicate',
        });
        continue;
      }
      // Mark evaluated even if suppressed below: one rule evaluation per event occurrence.
      this.evaluatedEventIds.add(event.id);

      const rule = config.rules[event.type];
      if (!rule || !rule.enabledForAlerts || (!rule.visual && !rule.sound)) {
        this.counters.ignoredDisabledRule += 1;
        suppressed.push({ eventId: event.id, eventType: event.type, reason: 'rule_disabled' });
        continue;
      }

      const lastAlertAt = this.lastAlertAtByType[event.type];
      if (lastAlertAt !== undefined && now - lastAlertAt < rule.cooldownMs) {
        this.counters.suppressedCooldown += 1;
        suppressed.push({
          eventId: event.id,
          eventType: event.type,
          reason: 'suppressed_cooldown',
        });
        continue;
      }

      const visualStatus: AlertDeliveryStatus = rule.visual ? 'shown' : 'not_configured';
      let soundStatus: AlertDeliveryStatus = 'not_configured';
      if (rule.sound && config.audioEnabledByPreference) {
        const outcome = await this.audio.playAlertTone(ALERT_TONES[event.type], config.volume);
        soundStatus = outcome;
        if (outcome === 'played') this.counters.soundPlayed += 1;
        else if (outcome === 'failed_not_unlocked') this.counters.soundFailedNotUnlocked += 1;
        else this.counters.soundFailedOther += 1;
      } else if (rule.sound) {
        // Preference OFF: sound intentionally not attempted.
        soundStatus = 'not_configured';
      }

      const channelAttempted =
        visualStatus !== 'not_configured' || soundStatus !== 'not_configured';
      if (!channelAttempted) {
        this.counters.noChannelConfigured += 1;
        suppressed.push({
          eventId: event.id,
          eventType: event.type,
          reason: 'no_channel_configured',
        });
        continue;
      }

      const alertId = this.idFactory();
      const triggeredAt =
        typeof event.confirmedAt === 'number' && Number.isFinite(event.confirmedAt)
          ? event.confirmedAt
          : now;
      const record: AlertRecord = {
        id: alertId,
        sessionId,
        eventId: event.id,
        eventType: event.type,
        triggeredAt,
        channels: { visual: visualStatus, sound: soundStatus },
        cooldownMs: rule.cooldownMs,
        configVersion: config.configVersion,
        createdAt: now,
      };
      records.push(record);
      this.counters.alertsIssued += 1;
      this.lastAlertAtByType[event.type] = now;

      if (visualStatus === 'shown') {
        const directive: VisualAlertDirective = {
          id: this.idFactory(),
          alertId,
          sessionId,
          eventId: event.id,
          eventType: event.type,
          triggeredAt,
          expiresAt: now + config.visualAlertDurationMs,
          sound: soundStatus,
          dismissible: true,
        };
        visualAlerts.push(directive);
        this.activeVisualAlerts = [...this.activeVisualAlerts, directive];
        this.counters.visualShown += 1;
        this.scheduleExpiry(directive.id, config.visualAlertDurationMs);
      }
    }

    if (stateChanged) this.emit();
    return { records, visualAlerts, suppressed };
  }

  private scheduleExpiry(visualAlertId: string, delayMs: number): void {
    const handle = this.setTimeoutFn(() => {
      this.expireAlert(visualAlertId);
    }, delayMs);
    this.visualTimers.set(visualAlertId, handle);
  }

  private expireAlert(visualAlertId: string): void {
    this.visualTimers.delete(visualAlertId);
    const next = this.activeVisualAlerts.filter((alert) => alert.id !== visualAlertId);
    if (next.length === this.activeVisualAlerts.length) return;
    this.activeVisualAlerts = next;
    this.emit();
  }

  private clearAllVisualTimers(): void {
    for (const timer of this.visualTimers.values()) {
      this.clearTimeoutFn(timer);
    }
    this.visualTimers.clear();
  }

  private emit(): void {
    this.state = {
      sessionId: this.sessionId,
      activeVisualAlerts: [...this.activeVisualAlerts],
      counters: { ...this.counters },
    };
    for (const listener of [...this.listeners]) {
      listener(this.state);
    }
  }
}
