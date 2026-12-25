import type { TimestampMs } from './vision';

export const FOCUS_SCORE_FORMULA_VERSION = 'focus-score-v1';

export interface FocusScoreConfig {
  formulaVersion: 'focus-score-v1';
  weights: {
    phone: number;
    eyes: number;
  };
  /** Below this active time the session is not scored (`insufficient_data`). */
  minScorableActiveMs: number;
  /** Below this face-observed time the eye component is unavailable (`partial`). */
  minFaceObservedMs: number;
  /** Below this face coverage ratio the eye component is unavailable (`partial`). */
  minFaceCoverageRatio: number;
}

export const FOCUS_SCORE_MIN_ACTIVE_MIN_MS = 5_000;
export const FOCUS_SCORE_MIN_ACTIVE_MAX_MS = 300_000;
export const FOCUS_SCORE_FACE_OBSERVED_MIN_MS = 1_000;
export const FOCUS_SCORE_COVERAGE_MIN = 0;
export const FOCUS_SCORE_COVERAGE_MAX = 1;

/** Experimental initial `focus-score-v1` defaults approved at Gate 3 (ADR-0009). */
export const DEFAULT_FOCUS_SCORE_CONFIG: FocusScoreConfig = {
  formulaVersion: FOCUS_SCORE_FORMULA_VERSION,
  weights: { phone: 60, eyes: 40 },
  minScorableActiveMs: 30_000,
  minFaceObservedMs: 10_000,
  minFaceCoverageRatio: 0.2,
};

export interface FocusScoreConfigInput {
  formulaVersion?: 'focus-score-v1';
  weights?: Partial<{ phone: number; eyes: number }>;
  minScorableActiveMs?: number;
  minFaceObservedMs?: number;
  minFaceCoverageRatio?: number;
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

/** Validates/normalizes weights (sum 100, at least one positive) and coverage thresholds. */
export function normalizeFocusScoreConfig(input?: FocusScoreConfigInput): FocusScoreConfig {
  const fallback = DEFAULT_FOCUS_SCORE_CONFIG;
  const rawPhone = input?.weights?.phone;
  const rawEyes = input?.weights?.eyes;
  let phone = typeof rawPhone === 'number' && Number.isFinite(rawPhone) ? rawPhone : undefined;
  let eyes = typeof rawEyes === 'number' && Number.isFinite(rawEyes) ? rawEyes : undefined;
  if (phone === undefined && eyes === undefined) {
    phone = fallback.weights.phone;
    eyes = fallback.weights.eyes;
  } else if (phone === undefined) {
    phone = 100 - (eyes as number);
  } else if (eyes === undefined) {
    eyes = 100 - phone;
  }
  const phoneClamped = Math.min(100, Math.max(0, phone as number));
  const eyesClamped = Math.min(100, Math.max(0, eyes as number));
  const sum = phoneClamped + eyesClamped;
  let normalizedPhone: number;
  let normalizedEyes: number;
  if (sum <= 0) {
    normalizedPhone = fallback.weights.phone;
    normalizedEyes = fallback.weights.eyes;
  } else {
    normalizedPhone = Math.round((phoneClamped / sum) * 100);
    normalizedPhone = Math.min(100, Math.max(0, normalizedPhone));
    normalizedEyes = 100 - normalizedPhone;
  }

  const minScorableActiveMs = Math.round(
    clampNumber(
      input?.minScorableActiveMs,
      fallback.minScorableActiveMs,
      FOCUS_SCORE_MIN_ACTIVE_MIN_MS,
      FOCUS_SCORE_MIN_ACTIVE_MAX_MS,
    ),
  );
  const minFaceObservedMs = Math.round(
    clampNumber(
      input?.minFaceObservedMs,
      fallback.minFaceObservedMs,
      FOCUS_SCORE_FACE_OBSERVED_MIN_MS,
      minScorableActiveMs,
    ),
  );
  const minFaceCoverageRatio = clampNumber(
    input?.minFaceCoverageRatio,
    fallback.minFaceCoverageRatio,
    FOCUS_SCORE_COVERAGE_MIN,
    FOCUS_SCORE_COVERAGE_MAX,
  );

  return {
    formulaVersion: FOCUS_SCORE_FORMULA_VERSION,
    weights: { phone: normalizedPhone, eyes: normalizedEyes },
    minScorableActiveMs,
    minFaceObservedMs,
    minFaceCoverageRatio,
  };
}

export interface FocusScoreInput {
  activeMs: number;
  faceObservedMs: number;
  phoneDetectedMs: number;
  prolongedEyesClosedMs: number;
}

export interface FocusScoreCoverage {
  activeMs: number;
  faceObservedMs: number;
  faceCoverageRatio: number | null;
  faceComponentAvailable: boolean;
  faceComponentReasons: Array<
    'face_observed_below_min_ms' | 'face_coverage_below_min_ratio' | 'face_component_available'
  >;
}

export interface FocusScoreResult {
  score: number | null;
  status: 'available' | 'partial' | 'insufficient_data';
  formulaVersion: 'focus-score-v1';
  inputs: {
    activeMs: number;
    faceObservedMs: number;
    phoneDetectedMs: number;
    prolongedEyesClosedMs: number;
  };
  faceCoverageRatio: number | null;
  phoneExposure: number | null;
  eyeClosureExposure: number | null;
  effectiveWeights: { phone: number; eyes: number };
  penalty: {
    phonePoints: number;
    eyePoints: number;
    totalPoints: number;
  };
  coverage: FocusScoreCoverage;
  estimatedFocusMs: number | null;
  computedAt: TimestampMs;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteOrZero(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/**
 * Deterministic Focus Score v1 (FOCUS_SCORING_SPEC.md, ADR-0009).
 * Behavioral estimate only: never a measure of attention, fatigue or mental state.
 * Inputs are closed confirmed event durations plus accumulated active/face-observed time.
 */
export function computeFocusScore(
  input: FocusScoreInput,
  config: FocusScoreConfig = DEFAULT_FOCUS_SCORE_CONFIG,
  computedAt: TimestampMs = 0,
): FocusScoreResult {
  const configValidated = normalizeFocusScoreConfig(config);
  const activeMs = Math.max(0, finiteOrZero(input.activeMs));
  const faceObservedMs = clamp(finiteOrZero(input.faceObservedMs), 0, activeMs);
  const phoneDetectedMs = clamp(finiteOrZero(input.phoneDetectedMs), 0, activeMs);
  let prolongedEyesClosedMs = clamp(finiteOrZero(input.prolongedEyesClosedMs), 0, activeMs);
  if (prolongedEyesClosedMs > faceObservedMs) prolongedEyesClosedMs = faceObservedMs;

  const faceCoverageRatio = activeMs > 0 ? clamp(faceObservedMs / activeMs, 0, 1) : null;
  const faceReasons: FocusScoreCoverage['faceComponentReasons'] = [];
  if (faceObservedMs < configValidated.minFaceObservedMs) {
    faceReasons.push('face_observed_below_min_ms');
  }
  if (faceCoverageRatio === null || faceCoverageRatio < configValidated.minFaceCoverageRatio) {
    faceReasons.push('face_coverage_below_min_ratio');
  }
  const faceComponentAvailable = faceReasons.length === 0;
  const coverage: FocusScoreCoverage = {
    activeMs,
    faceObservedMs,
    faceCoverageRatio,
    faceComponentAvailable,
    faceComponentReasons: faceComponentAvailable ? ['face_component_available'] : faceReasons,
  };

  const inputs = { activeMs, faceObservedMs, phoneDetectedMs, prolongedEyesClosedMs };

  if (activeMs < configValidated.minScorableActiveMs) {
    return {
      score: null,
      status: 'insufficient_data',
      formulaVersion: FOCUS_SCORE_FORMULA_VERSION,
      inputs,
      faceCoverageRatio,
      phoneExposure: null,
      eyeClosureExposure: null,
      effectiveWeights: {
        phone: configValidated.weights.phone,
        eyes: configValidated.weights.eyes,
      },
      penalty: { phonePoints: 0, eyePoints: 0, totalPoints: 0 },
      coverage,
      estimatedFocusMs: null,
      computedAt,
    };
  }

  const phoneExposure = clamp(phoneDetectedMs / activeMs, 0, 1);
  let effectiveWeights: { phone: number; eyes: number };
  let eyeClosureExposure: number | null;
  let status: 'available' | 'partial';

  if (faceComponentAvailable && faceObservedMs > 0) {
    effectiveWeights = {
      phone: configValidated.weights.phone,
      eyes: configValidated.weights.eyes,
    };
    eyeClosureExposure = clamp(prolongedEyesClosedMs / faceObservedMs, 0, 1);
    status = 'available';
  } else {
    // Renormalize the available phone component to span 0..100 (partial estimate).
    effectiveWeights = { phone: 100, eyes: 0 };
    eyeClosureExposure = null;
    status = 'partial';
  }

  const phonePoints = effectiveWeights.phone * phoneExposure;
  const eyePoints =
    status === 'available' && eyeClosureExposure !== null
      ? effectiveWeights.eyes * eyeClosureExposure
      : 0;
  const totalPoints = clamp(phonePoints + eyePoints, 0, 100);
  const score = clamp(Math.round(100 - totalPoints), 0, 100);
  const estimatedFocusMs = Math.round(activeMs * (score / 100));

  return {
    score,
    status,
    formulaVersion: FOCUS_SCORE_FORMULA_VERSION,
    inputs,
    faceCoverageRatio,
    phoneExposure,
    eyeClosureExposure,
    effectiveWeights,
    penalty: { phonePoints, eyePoints, totalPoints },
    coverage: {
      activeMs,
      faceObservedMs,
      faceCoverageRatio: coverage.faceCoverageRatio,
      faceComponentAvailable: status === 'available',
      faceComponentReasons: status === 'available' ? ['face_component_available'] : faceReasons,
    },
    estimatedFocusMs,
    computedAt,
  };
}
