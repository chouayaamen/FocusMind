import type { EntityId, EventType } from './events';
import type { TimestampMs } from './vision';

export type AlertableEventType = EventType;

export interface EventAlertRule {
  eventType: AlertableEventType;
  /** Master switch for this event type. */
  enabledForAlerts: boolean;
  visual: boolean;
  sound: boolean;
  /** Minimum interval between issued alerts for this event type in the session. */
  cooldownMs: number;
}

export interface AlertsConfig {
  configVersion: string;
  /** User preference; actual playback also requires an explicit user-gesture audio unlock. */
  audioEnabledByPreference: boolean;
  volume: number;
  visualAlertDurationMs: number;
  rules: Record<AlertableEventType, EventAlertRule>;
  treatNewOccurrenceAfterClearOnly: true;
}

export const ALERTS_CONFIG_VERSION = 'alerts-config-v1';
export const ALERT_COOLDOWN_MIN_MS = 15_000;
export const ALERT_COOLDOWN_MAX_MS = 600_000;
export const ALERT_VISUAL_DURATION_MIN_MS = 2_000;
export const ALERT_VISUAL_DURATION_MAX_MS = 30_000;

/** Experimental approved defaults (EVENT_TAXONOMY §6, ADR-0012, OQ-08/OQ-23). */
export const DEFAULT_ALERTS_CONFIG: AlertsConfig = {
  configVersion: ALERTS_CONFIG_VERSION,
  audioEnabledByPreference: false,
  volume: 0.7,
  visualAlertDurationMs: 6_000,
  rules: {
    phone_detected: {
      eventType: 'phone_detected',
      enabledForAlerts: true,
      visual: true,
      sound: true,
      cooldownMs: 60_000,
    },
    eyes_closed_prolonged: {
      eventType: 'eyes_closed_prolonged',
      enabledForAlerts: true,
      visual: true,
      sound: true,
      cooldownMs: 60_000,
    },
    face_absent: {
      eventType: 'face_absent',
      enabledForAlerts: false,
      visual: false,
      sound: false,
      cooldownMs: 120_000,
    },
    head_orientation_changed: {
      eventType: 'head_orientation_changed',
      enabledForAlerts: false,
      visual: false,
      sound: false,
      cooldownMs: 120_000,
    },
  },
  treatNewOccurrenceAfterClearOnly: true,
};

export const ALERTABLE_EVENT_TYPES: readonly AlertableEventType[] = [
  'phone_detected',
  'eyes_closed_prolonged',
  'face_absent',
  'head_orientation_changed',
];

export interface EventAlertRuleInput {
  eventType?: AlertableEventType;
  enabledForAlerts?: boolean;
  visual?: boolean;
  sound?: boolean;
  cooldownMs?: number;
}

export interface AlertsConfigInput {
  configVersion?: string;
  audioEnabledByPreference?: boolean;
  volume?: number;
  visualAlertDurationMs?: number;
  rules?: Partial<Record<AlertableEventType, EventAlertRuleInput>>;
  treatNewOccurrenceAfterClearOnly?: true;
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

function normalizeRule(
  type: AlertableEventType,
  rule: EventAlertRuleInput | undefined,
  fallback: EventAlertRule,
): EventAlertRule {
  const enabledForAlerts =
    typeof rule?.enabledForAlerts === 'boolean' ? rule.enabledForAlerts : fallback.enabledForAlerts;
  const visual = typeof rule?.visual === 'boolean' ? rule.visual : fallback.visual;
  const sound = typeof rule?.sound === 'boolean' ? rule.sound : fallback.sound;
  const cooldownMs = Math.round(
    clampNumber(
      rule?.cooldownMs,
      fallback.cooldownMs,
      ALERT_COOLDOWN_MIN_MS,
      ALERT_COOLDOWN_MAX_MS,
    ),
  );
  return { eventType: type, enabledForAlerts, visual, sound, cooldownMs };
}

/** Validates/clamps alert preferences and fills defaults for every event type. */
export function normalizeAlertsConfig(input?: AlertsConfigInput): AlertsConfig {
  const fallback = DEFAULT_ALERTS_CONFIG;
  return {
    configVersion: ALERTS_CONFIG_VERSION,
    audioEnabledByPreference:
      typeof input?.audioEnabledByPreference === 'boolean'
        ? input.audioEnabledByPreference
        : fallback.audioEnabledByPreference,
    volume: clampNumber(input?.volume, fallback.volume, 0, 1),
    visualAlertDurationMs: Math.round(
      clampNumber(
        input?.visualAlertDurationMs,
        fallback.visualAlertDurationMs,
        ALERT_VISUAL_DURATION_MIN_MS,
        ALERT_VISUAL_DURATION_MAX_MS,
      ),
    ),
    rules: {
      phone_detected: normalizeRule(
        'phone_detected',
        input?.rules?.phone_detected,
        fallback.rules.phone_detected,
      ),
      eyes_closed_prolonged: normalizeRule(
        'eyes_closed_prolonged',
        input?.rules?.eyes_closed_prolonged,
        fallback.rules.eyes_closed_prolonged,
      ),
      face_absent: normalizeRule(
        'face_absent',
        input?.rules?.face_absent,
        fallback.rules.face_absent,
      ),
      head_orientation_changed: normalizeRule(
        'head_orientation_changed',
        input?.rules?.head_orientation_changed,
        fallback.rules.head_orientation_changed,
      ),
    },
    treatNewOccurrenceAfterClearOnly: true,
  };
}

export const CHANNEL_NOT_ATTEMPTED = 'not_configured' as const;

export type AlertDeliveryStatus =
  | 'shown'
  | 'played'
  | 'suppressed_cooldown'
  | 'suppressed_duplicate'
  | 'failed_not_unlocked'
  | 'failed_other'
  | 'not_configured';

export interface AlertDelivery {
  visual: AlertDeliveryStatus;
  sound: AlertDeliveryStatus;
}

/** Canonical persisted alert delivery record (EVENT_TAXONOMY §6). */
export interface AlertRecord {
  id: EntityId;
  sessionId: EntityId;
  eventId: EntityId;
  eventType: AlertableEventType;
  triggeredAt: TimestampMs;
  channels: AlertDelivery;
  cooldownMs: number;
  configVersion: string;
  createdAt: TimestampMs;
}

/** Transient UI directive for one issued visual alert. */
export interface VisualAlertDirective {
  id: EntityId;
  alertId: EntityId;
  sessionId: EntityId;
  eventId: EntityId;
  eventType: AlertableEventType;
  triggeredAt: TimestampMs;
  expiresAt: TimestampMs;
  /** Sound delivery outcome for this alert (for accessible UI feedback). */
  sound: AlertDeliveryStatus;
  dismissible: true;
}

export interface SynthToneNote {
  frequencyHz: number;
  startMs: number;
  durationMs: number;
  wave: OscillatorType;
}

export interface AlertTone {
  eventType: AlertableEventType;
  notes: readonly SynthToneNote[];
}

/** Locally synthesized alert tones — no third-party audio assets (ADR-0012). */
export const ALERT_TONES: Record<AlertableEventType, AlertTone> = {
  phone_detected: {
    eventType: 'phone_detected',
    notes: [
      { frequencyHz: 880, startMs: 0, durationMs: 140, wave: 'triangle' },
      { frequencyHz: 880, startMs: 200, durationMs: 140, wave: 'triangle' },
    ],
  },
  eyes_closed_prolonged: {
    eventType: 'eyes_closed_prolonged',
    notes: [
      { frequencyHz: 520, startMs: 0, durationMs: 200, wave: 'sine' },
      { frequencyHz: 660, startMs: 240, durationMs: 220, wave: 'sine' },
    ],
  },
  face_absent: {
    eventType: 'face_absent',
    notes: [{ frequencyHz: 440, startMs: 0, durationMs: 200, wave: 'sine' }],
  },
  head_orientation_changed: {
    eventType: 'head_orientation_changed',
    notes: [{ frequencyHz: 600, startMs: 0, durationMs: 180, wave: 'sine' }],
  },
};
