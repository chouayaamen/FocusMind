import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FOCUS_SCORE_CONFIG,
  computeFocusScore,
  normalizeFocusScoreConfig,
  type FocusScoreConfig,
  type FocusScoreInput,
} from './focus-score';

const T = 1_767_225_600_000; // fixed computedAt timestamp for deterministic results

function input(partial: Partial<FocusScoreInput>): FocusScoreInput {
  return {
    activeMs: 0,
    faceObservedMs: 0,
    phoneDetectedMs: 0,
    prolongedEyesClosedMs: 0,
    ...partial,
  };
}

const cfg: FocusScoreConfig = DEFAULT_FOCUS_SCORE_CONFIG;

describe('computeFocusScore — worked examples from FOCUS_SCORING_SPEC §5', () => {
  it('Example A: typical complete coverage -> 96 / available', () => {
    const result = computeFocusScore(
      input({
        activeMs: 600_000,
        faceObservedMs: 540_000,
        phoneDetectedMs: 30_000,
        prolongedEyesClosedMs: 12_000,
      }),
      cfg,
      T,
    );
    expect(result.status).toBe('available');
    expect(result.score).toBe(96);
    expect(result.estimatedFocusMs).toBe(576_000);
    expect(result.formulaVersion).toBe('focus-score-v1');
    expect(result.computedAt).toBe(T);
    expect(result.phoneExposure).toBeCloseTo(0.05, 10);
    expect(result.eyeClosureExposure).toBeCloseTo(12_000 / 540_000, 10);
    expect(result.effectiveWeights).toEqual({ phone: 60, eyes: 40 });
    expect(result.penalty.phonePoints).toBeCloseTo(3, 10);
    expect(result.penalty.eyePoints).toBeCloseTo((40 * 12_000) / 540_000, 10);
    expect(result.penalty.totalPoints).toBeCloseTo(3 + (40 * 12_000) / 540_000, 10);
    expect(result.faceCoverageRatio).toBeCloseTo(0.9, 10);
    expect(result.coverage.faceComponentAvailable).toBe(true);
    expect(result.coverage.faceComponentReasons).toEqual(['face_component_available']);
    expect(result.inputs).toEqual({
      activeMs: 600_000,
      faceObservedMs: 540_000,
      phoneDetectedMs: 30_000,
      prolongedEyesClosedMs: 12_000,
    });
  });

  it('Example B: sustained phone exposure -> 92 / available', () => {
    const result = computeFocusScore(
      input({
        activeMs: 900_000,
        faceObservedMs: 810_000,
        phoneDetectedMs: 90_000,
        prolongedEyesClosedMs: 40_500,
      }),
      cfg,
      T,
    );
    expect(result.status).toBe('available');
    expect(result.score).toBe(92);
    expect(result.estimatedFocusMs).toBe(828_000);
    expect(result.penalty.phonePoints).toBeCloseTo(6, 10);
    expect(result.penalty.eyePoints).toBeCloseTo(2, 10);
    expect(result.penalty.totalPoints).toBeCloseTo(8, 10);
  });

  it('Example C: face largely unobserved -> 90 / partial with phone weight renormalized to 100', () => {
    const result = computeFocusScore(
      input({
        activeMs: 600_000,
        faceObservedMs: 60_000,
        phoneDetectedMs: 60_000,
        prolongedEyesClosedMs: 20_000,
      }),
      cfg,
      T,
    );
    expect(result.status).toBe('partial');
    expect(result.score).toBe(90);
    expect(result.estimatedFocusMs).toBe(540_000);
    expect(result.phoneExposure).toBeCloseTo(0.1, 10);
    expect(result.eyeClosureExposure).toBeNull();
    expect(result.effectiveWeights).toEqual({ phone: 100, eyes: 0 });
    expect(result.penalty.phonePoints).toBeCloseTo(10, 10);
    expect(result.penalty.eyePoints).toBe(0);
    expect(result.penalty.totalPoints).toBeCloseTo(10, 10);
    expect(result.coverage.faceComponentAvailable).toBe(false);
    expect(result.coverage.faceComponentReasons).toEqual(['face_coverage_below_min_ratio']);
    // The eye input is clamped to face-observed time but contributes nothing.
    expect(result.inputs.prolongedEyesClosedMs).toBe(20_000);
  });

  it('Example D: too short -> null / insufficient_data', () => {
    const result = computeFocusScore(
      input({
        activeMs: 20_000,
        faceObservedMs: 15_000,
        phoneDetectedMs: 1_000,
        prolongedEyesClosedMs: 500,
      }),
      cfg,
      T,
    );
    expect(result.status).toBe('insufficient_data');
    expect(result.score).toBeNull();
    expect(result.estimatedFocusMs).toBeNull();
    expect(result.phoneExposure).toBeNull();
    expect(result.eyeClosureExposure).toBeNull();
    expect(result.effectiveWeights).toEqual({ phone: 60, eyes: 40 });
    expect(result.penalty).toEqual({ phonePoints: 0, eyePoints: 0, totalPoints: 0 });
    expect(result.faceCoverageRatio).toBeCloseTo(0.75, 10);
    expect(result.coverage.faceComponentAvailable).toBe(true);
    expect(result.coverage.faceComponentReasons).toEqual(['face_component_available']);
  });

  it('Example E: no penalized events with full coverage -> 100 / available (still an estimate)', () => {
    const result = computeFocusScore(input({ activeMs: 600_000, faceObservedMs: 540_000 }), cfg, T);
    expect(result.status).toBe('available');
    expect(result.score).toBe(100);
    expect(result.estimatedFocusMs).toBe(600_000);
    expect(result.penalty.totalPoints).toBe(0);
  });
});

describe('computeFocusScore — boundaries, clamping and configuration', () => {
  it('treats exactly 30 s active time as scorable and 29,999 ms as insufficient', () => {
    const exact = computeFocusScore(
      input({ activeMs: 30_000, faceObservedMs: 0, phoneDetectedMs: 0 }),
      cfg,
      T,
    );
    expect(exact.status).toBe('partial');
    expect(exact.score).toBe(100);

    const short = computeFocusScore(input({ activeMs: 29_999, faceObservedMs: 29_999 }), cfg, T);
    expect(short.status).toBe('insufficient_data');
    expect(short.score).toBeNull();
  });

  it('clamps inputs into valid ranges and never produces out-of-bounds values', () => {
    const result = computeFocusScore(
      input({
        activeMs: 600_000,
        faceObservedMs: 900_000,
        phoneDetectedMs: 900_000,
        prolongedEyesClosedMs: 900_000,
      }),
      cfg,
      T,
    );
    expect(result.inputs.faceObservedMs).toBe(600_000);
    expect(result.inputs.phoneDetectedMs).toBe(600_000);
    expect(result.inputs.prolongedEyesClosedMs).toBe(600_000);
    expect(result.phoneExposure).toBe(1);
    expect(result.eyeClosureExposure).toBe(1);
    expect(result.penalty.totalPoints).toBe(100);
    expect(result.score).toBe(0);
    expect(result.estimatedFocusMs).toBe(0);
  });

  it('caps prolonged eye closure at face-observed time and returns 0..100', () => {
    const result = computeFocusScore(
      input({
        activeMs: 600_000,
        faceObservedMs: 300_000,
        phoneDetectedMs: 0,
        prolongedEyesClosedMs: 900_000,
      }),
      cfg,
      T,
    );
    expect(result.status).toBe('available');
    expect(result.inputs.prolongedEyesClosedMs).toBe(300_000);
    expect(result.eyeClosureExposure).toBe(1);
    expect(result.penalty.eyePoints).toBe(40);
    expect(result.score).toBe(60);
    expect(result.estimatedFocusMs).toBe(360_000);
  });

  it('reports both face-component reasons when face observed time and coverage are both low', () => {
    const result = computeFocusScore(
      input({
        activeMs: 600_000,
        faceObservedMs: 5_000,
        phoneDetectedMs: 60_000,
      }),
      cfg,
      T,
    );
    expect(result.status).toBe('partial');
    expect(result.coverage.faceComponentReasons).toEqual([
      'face_observed_below_min_ms',
      'face_coverage_below_min_ratio',
    ]);
    expect(result.coverage.faceComponentAvailable).toBe(false);
    expect(result.score).toBe(90);
  });

  it('rounds the score with standard JS Math.round and rounds estimated focus ms', () => {
    // 510 ms of phone on 60 s active: penalty = 60 * (510 / 60000) = 0.51 -> 99.49 -> 99.
    const result = computeFocusScore(
      input({ activeMs: 60_000, faceObservedMs: 60_000, phoneDetectedMs: 510 }),
      cfg,
      T,
    );
    expect(result.penalty.totalPoints).toBeCloseTo(0.51, 10);
    expect(result.score).toBe(99);
    expect(result.estimatedFocusMs).toBe(Math.round(60_000 * 0.99));
  });

  it('handles non-finite or negative inputs defensively', () => {
    const result = computeFocusScore(
      {
        activeMs: Number.NaN,
        faceObservedMs: -100,
        phoneDetectedMs: Number.POSITIVE_INFINITY,
        prolongedEyesClosedMs: -5,
      },
      cfg,
      T,
    );
    expect(result.status).toBe('insufficient_data');
    expect(result.score).toBeNull();
    expect(result.inputs).toEqual({
      activeMs: 0,
      faceObservedMs: 0,
      phoneDetectedMs: 0,
      prolongedEyesClosedMs: 0,
    });
  });

  it('uses configured weights and availability thresholds deterministically', () => {
    const custom = normalizeFocusScoreConfig({
      weights: { phone: 50, eyes: 50 },
      minScorableActiveMs: 10_000,
      minFaceObservedMs: 5_000,
      minFaceCoverageRatio: 0.5,
    });
    expect(custom.weights).toEqual({ phone: 50, eyes: 50 });
    const result = computeFocusScore(
      input({
        activeMs: 20_000,
        faceObservedMs: 9_000,
        phoneDetectedMs: 2_000,
        prolongedEyesClosedMs: 900,
      }),
      custom,
      T,
    );
    // Coverage 45% < 50% -> partial, phone weight renormalized to 100.
    expect(result.status).toBe('partial');
    expect(result.effectiveWeights).toEqual({ phone: 100, eyes: 0 });
    expect(result.score).toBe(90);
    expect(result.computedAt).toBe(T);
  });
});

describe('normalizeFocusScoreConfig', () => {
  it('returns the approved defaults when no input is given', () => {
    expect(normalizeFocusScoreConfig()).toEqual(DEFAULT_FOCUS_SCORE_CONFIG);
    expect(DEFAULT_FOCUS_SCORE_CONFIG).toEqual({
      formulaVersion: 'focus-score-v1',
      weights: { phone: 60, eyes: 40 },
      minScorableActiveMs: 30_000,
      minFaceObservedMs: 10_000,
      minFaceCoverageRatio: 0.2,
    });
  });

  it('normalizes weights to sum 100 and falls back when both are zero', () => {
    expect(normalizeFocusScoreConfig({ weights: { phone: 70, eyes: 70 } }).weights).toEqual({
      phone: 50,
      eyes: 50,
    });
    expect(normalizeFocusScoreConfig({ weights: { phone: 0, eyes: 0 } }).weights).toEqual({
      phone: 60,
      eyes: 40,
    });
    expect(normalizeFocusScoreConfig({ weights: { phone: 80 } }).weights).toEqual({
      phone: 80,
      eyes: 20,
    });
    expect(normalizeFocusScoreConfig({ weights: { eyes: 25 } }).weights).toEqual({
      phone: 75,
      eyes: 25,
    });
    expect(normalizeFocusScoreConfig({ weights: { phone: -10, eyes: 150 } }).weights).toEqual({
      phone: 0,
      eyes: 100,
    });
  });

  it('clamps thresholds to allowed ranges and keeps minFaceObservedMs at least 1000 ms', () => {
    const low = normalizeFocusScoreConfig({
      minScorableActiveMs: 100,
      minFaceObservedMs: 0,
      minFaceCoverageRatio: -1,
      formulaVersion: 'focus-score-v1',
    });
    expect(low.minScorableActiveMs).toBe(5_000);
    expect(low.minFaceObservedMs).toBe(1_000);
    expect(low.minFaceCoverageRatio).toBe(0);

    const high = normalizeFocusScoreConfig({
      minScorableActiveMs: 999_999,
      minFaceObservedMs: 999_999,
      minFaceCoverageRatio: 5,
    });
    expect(high.minScorableActiveMs).toBe(300_000);
    expect(high.minFaceObservedMs).toBe(300_000);
    expect(high.minFaceCoverageRatio).toBe(1);
  });
});
