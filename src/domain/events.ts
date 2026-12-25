import type { TimestampMs } from './vision';

export type EntityId = string;

export type EventType =
  'face_absent' | 'eyes_closed_prolonged' | 'phone_detected' | 'head_orientation_changed';

export type EventCertainty = 'confirmed' | 'uncertain';
export type EventLifecycle = 'active' | 'ended';

export interface EventRecordBase {
  id: EntityId;
  sessionId: EntityId;
  type: EventType;
  certainty: EventCertainty;
  /** 'active' while the observed condition continues; 'ended' after endedAt. */
  lifecycle: EventLifecycle;
  /** Onset of the observed condition. */
  startedAt: TimestampMs;
  /** When the temporal rule was satisfied (alert eligibility time). */
  confirmedAt: TimestampMs;
  /** null while active; closed at condition end or pause/stop boundary. */
  endedAt: TimestampMs | null;
  /** endedAt - startedAt when ended, otherwise null. */
  durationMs: number | null;
  createdAt: TimestampMs;
  updatedAt: TimestampMs;
  configVersion: string;
  details: EventDetails;
}

export interface FaceAbsentDetails {
  kind: 'face_absent';
  lastFaceSeenAt: TimestampMs | null;
  absentSamples: number;
  confirmationThresholdMs: number;
  note: 'suspended_face_indicators';
}

export interface EyesClosedProlongedDetails {
  kind: 'eyes_closed_prolonged';
  closedSince: TimestampMs;
  observedDurationAtConfirmMs: number;
  observedDurationAtEndMs: number | null;
  peakEyeBlinkAvg: number;
  minEarAvg: number | null;
  meanEyeBlinkAvg: number;
  sampleCount: number;
  thresholds: {
    eyeBlinkClosedThreshold: number;
    eyeClosureEarThreshold: number;
    eyeSmoothingWindow: number;
    prolongedClosureMs: number;
    eyeReleaseMs: number;
  };
  uncertaintyReason?: string;
}

export interface PhoneDetectedDetails {
  kind: 'phone_detected';
  maxScore: number;
  meanScore: number;
  supportingSamples: number;
  windowSamples: number;
  positiveScores: number[];
  thresholds: {
    phoneScoreThreshold: number;
    phoneMinPositiveSamples: number;
    phoneWindowSamples: number;
    phoneClearSamples: number;
  };
  uncertaintyReason?: string;
}

export interface HeadOrientationChangedDetails {
  kind: 'head_orientation_changed';
  indicatorOnly: true;
  poseAvailable: boolean;
  yawDeg?: number;
  pitchDeg?: number;
  rollDeg?: number;
  reliable: boolean;
  note: 'optional_cautious_indicator';
}

export type EventDetails =
  | FaceAbsentDetails
  | EyesClosedProlongedDetails
  | PhoneDetectedDetails
  | HeadOrientationChangedDetails;

export interface FaceAbsentEvent extends EventRecordBase {
  type: 'face_absent';
  details: FaceAbsentDetails;
}

export interface EyesClosedProlongedEvent extends EventRecordBase {
  type: 'eyes_closed_prolonged';
  details: EyesClosedProlongedDetails;
}

export interface PhoneDetectedEvent extends EventRecordBase {
  type: 'phone_detected';
  details: PhoneDetectedDetails;
}

export interface HeadOrientationChangedEvent extends EventRecordBase {
  type: 'head_orientation_changed';
  details: HeadOrientationChangedDetails;
}

export type EventRecord =
  FaceAbsentEvent | EyesClosedProlongedEvent | PhoneDetectedEvent | HeadOrientationChangedEvent;

export interface EventCounts {
  face_absent: number;
  eyes_closed_prolonged: number;
  phone_detected: number;
  head_orientation_changed: number;
}

export function emptyEventCounts(): EventCounts {
  return {
    face_absent: 0,
    eyes_closed_prolonged: 0,
    phone_detected: 0,
    head_orientation_changed: 0,
  };
}

export type EventUpdateAction = 'confirmed' | 'updated' | 'ended';

export type EventUpdateReason =
  | 'condition_resolved'
  | 'face_returned'
  | 'face_absent'
  | 'gap_reset'
  | 'paused'
  | 'session_ended'
  | 'error';

export interface EngineEventUpdate {
  action: EventUpdateAction;
  event: EventRecord;
  reason?: EventUpdateReason;
}

export const EVENT_CONFIG_VERSION = 'event-config-v1';

export function isConfirmedEvent(event: Pick<EventRecord, 'certainty'>): boolean {
  return event.certainty === 'confirmed';
}
