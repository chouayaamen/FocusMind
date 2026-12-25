import type {
  FaceObservation,
  FrameObservation,
  HeadPoseObservation,
  PhoneObservation,
} from '../domain/vision';

export const OPEN_FACE_DEFAULTS: FaceObservation = {
  status: 'detected',
  faceCount: 1,
  eyeBlinkLeft: 0.1,
  eyeBlinkRight: 0.12,
  eyeBlinkAvg: 0.11,
  earAvg: 0.28,
  earA: 0.28,
  earB: 0.28,
  poseMatrixPresent: true,
  headPose: { yawDeg: 3, pitchDeg: -1, rollDeg: 0.5, reliable: true },
  inferenceMs: 16,
};

export const CLOSED_FACE_DEFAULTS: FaceObservation = {
  ...OPEN_FACE_DEFAULTS,
  eyeBlinkLeft: 0.7,
  eyeBlinkRight: 0.68,
  eyeBlinkAvg: 0.69,
  earAvg: 0.05,
  earA: 0.05,
  earB: 0.05,
};

export function openFace(overrides: Partial<FaceObservation> = {}): FaceObservation {
  return { ...OPEN_FACE_DEFAULTS, ...overrides };
}

export function closedFace(overrides: Partial<FaceObservation> = {}): FaceObservation {
  return { ...CLOSED_FACE_DEFAULTS, ...overrides };
}

export function absentFace(overrides: Partial<FaceObservation> = {}): FaceObservation {
  return {
    status: 'absent',
    faceCount: 0,
    eyeBlinkLeft: null,
    eyeBlinkRight: null,
    eyeBlinkAvg: null,
    earAvg: null,
    earA: null,
    earB: null,
    poseMatrixPresent: false,
    headPose: null,
    inferenceMs: 9,
    ...overrides,
  };
}

export function phoneObservation(overrides: Partial<PhoneObservation> = {}): PhoneObservation {
  return {
    detected: false,
    maxScore: 0.05,
    box: null,
    inferenceMs: 48,
    ...overrides,
  };
}

export function poseObservation(overrides: Partial<HeadPoseObservation> = {}): HeadPoseObservation {
  return { yawDeg: 12.5, pitchDeg: -4.2, rollDeg: 1.1, reliable: true, ...overrides };
}

export function makeObservation(
  capturedAt: number,
  overrides: Partial<FrameObservation> = {},
): FrameObservation {
  return {
    protocol: 'fm-vision-v1',
    sessionId: 'test-session',
    generation: 1,
    frameId: Math.round(capturedAt / 250),
    capturedAt,
    processedAt: capturedAt + 70,
    processingMs: 66,
    face: openFace(),
    phone: phoneObservation(),
    issues: [],
    ...overrides,
  };
}
