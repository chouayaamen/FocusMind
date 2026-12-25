import { describe, expect, it } from 'vitest';
import { FocusEngine } from './focus-engine';
import type { TemporalConfigInput } from './settings';
import type { FaceObservation, FrameObservation, HeadPoseObservation } from './vision';
import {
  absentFace,
  closedFace,
  makeObservation,
  openFace,
  phoneObservation,
  poseObservation,
} from '../test/vision-fixtures';

const WALL = 1_700_000_000_000;

function setup(config?: TemporalConfigInput) {
  let nextId = 0;
  const engine = new FocusEngine({
    sessionId: 'test-session',
    config,
    idFactory: () => `evt-${++nextId}`,
    now: () => WALL,
  });
  return { engine };
}

function updateEvents(outputs: ReturnType<FocusEngine['applyObservation']>[]) {
  return outputs.flatMap((output) => output.updates);
}

const open = (t: number, overrides: Partial<FrameObservation> = {}) =>
  makeObservation(t, { face: openFace(), ...overrides });
const closed = (t: number, overrides: Partial<FrameObservation> = {}) =>
  makeObservation(t, { face: closedFace(), ...overrides });
const absent = (t: number, overrides: Partial<FrameObservation> = {}) =>
  makeObservation(t, { face: absentFace(), ...overrides });

describe('FocusEngine — eye closure (T-EYE-01..04)', () => {
  it('does not confirm a normal short blink (no events, no updates)', () => {
    const { engine } = setup();
    const outputs = [0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000, 2250].map((t) => {
      // Closed samples at 750 and 1000 only; open before and after.
      return engine.applyObservation(t === 750 || t === 1000 ? closed(t) : open(t));
    });
    expect(updateEvents(outputs)).toEqual([]);
    expect(engine.getConfirmedEvents()).toEqual([]);
    const final = outputs.at(-1)!;
    expect(final.uncertain).toEqual([]);
    expect(engine.getState().eyeClosure.phase).toBe('open');
  });

  it('confirms prolonged closure after median smoothing + 1500 ms, then ends at the first open-evidence timestamp after 250 ms release', () => {
    const { engine } = setup();
    const warmup = [0, 250, 500].map((t) => engine.applyObservation(open(t)));
    expect(updateEvents(warmup)).toEqual([]);

    const closedTimes = [750, 1000, 1250, 1500, 1750, 2000, 2250];
    const during = closedTimes.map((t) => engine.applyObservation(closed(t)));
    expect(updateEvents(during)).toEqual([]);

    // At t=1750 the candidate is halfway: visible only as an in-memory uncertain candidate.
    const at1750 = during[4]!;
    expect(at1750.uncertain).toEqual([
      {
        type: 'eyes_closed_prolonged',
        startedAt: 1000,
        observedMs: 750,
        samples: 4,
        reason: 'below_duration_threshold',
      },
    ]);
    expect(engine.getState().eyeClosure).toMatchObject({
      phase: 'candidate',
      closedSince: 1000,
      // `during` has already processed up to t=2250 at this point (2250 - 1000 = 1250).
      observedMs: 1250,
      smoothedBlinkAvg: 0.69,
      smoothedEarAvg: 0.05,
    });

    const confirming = engine.applyObservation(closed(2500));
    expect(confirming.uncertain).toEqual([]);
    expect(confirming.updates).toHaveLength(1);
    const confirmedUpdate = confirming.updates[0]!;
    expect(confirmedUpdate.action).toBe('confirmed');
    const event = confirmedUpdate.event;
    expect(event).toMatchObject({
      id: 'evt-1',
      sessionId: 'test-session',
      type: 'eyes_closed_prolonged',
      certainty: 'confirmed',
      lifecycle: 'active',
      startedAt: 1000,
      confirmedAt: 2500,
      endedAt: null,
      durationMs: null,
      createdAt: WALL,
      updatedAt: WALL,
      configVersion: 'event-config-v1',
      details: {
        kind: 'eyes_closed_prolonged',
        closedSince: 1000,
        observedDurationAtConfirmMs: 1500,
        observedDurationAtEndMs: null,
        peakEyeBlinkAvg: 0.69,
        minEarAvg: 0.05,
        meanEyeBlinkAvg: 0.69,
        sampleCount: 7,
        thresholds: {
          eyeBlinkClosedThreshold: 0.55,
          eyeClosureEarThreshold: 0.12,
          eyeSmoothingWindow: 3,
          prolongedClosureMs: 1500,
          eyeReleaseMs: 250,
        },
      },
    });
    expect(engine.getState().eyeClosure.phase).toBe('confirmed');

    // Extra closed samples after confirmation do not emit or mutate the confirmed snapshot.
    expect(engine.applyObservation(closed(2750)).updates).toEqual([]);

    // Open evidence first appears at 3250 (the 3-sample median still contains closed samples
    // at 3000) and must persist for eyeReleaseMs (250 ms); at 3500 the event ends with
    // endedAt = 3250 (first open-evidence timestamp), duration = 3250 - 1000 = 2250 ms.
    expect(engine.applyObservation(open(3000)).updates).toEqual([]);
    expect(engine.applyObservation(open(3250)).updates).toEqual([]);
    const ending = engine.applyObservation(open(3500));
    expect(ending.updates).toHaveLength(1);
    const endedUpdate = ending.updates[0]!;
    expect(endedUpdate.action).toBe('ended');
    expect(endedUpdate.reason).toBe('condition_resolved');
    expect(endedUpdate.event).toMatchObject({
      id: 'evt-1',
      lifecycle: 'ended',
      endedAt: 3250,
      durationMs: 2250,
      details: {
        kind: 'eyes_closed_prolonged',
        observedDurationAtConfirmMs: 1500,
        observedDurationAtEndMs: 2250,
        sampleCount: 7,
      },
    });
    expect(engine.getState().eyeClosure.phase).toBe('open');
    expect(engine.getConfirmedEvents()).toHaveLength(1);
    expect(engine.getConfirmedEvents()[0]).toMatchObject({
      id: 'evt-1',
      lifecycle: 'ended',
      endedAt: 3250,
    });
  });

  it('does not confirm intermittent closure that releases before the duration threshold', () => {
    const { engine } = setup();
    const outputs = [
      ...[0, 250, 500].map((t) => engine.applyObservation(open(t))),
      ...[750, 1000, 1250].map((t) => engine.applyObservation(closed(t))),
      ...[1500, 1750, 2000, 2250, 2500].map((t) => engine.applyObservation(open(t))),
    ];
    expect(updateEvents(outputs)).toEqual([]);
    expect(engine.getConfirmedEvents()).toEqual([]);
    expect(engine.getState().eyeClosure.phase).toBe('open');
  });

  it('supports blink-only evidence (no EAR), exposes candidate state, and never confirms early', () => {
    const { engine } = setup();
    const openBlinkOnly = openFace({ earAvg: null, earA: null, earB: null });
    const closedBlinkOnly = closedFace({ earAvg: null, earA: null, earB: null });
    for (const t of [0, 250, 500]) {
      engine.applyObservation(makeObservation(t, { face: openBlinkOnly }));
    }
    engine.applyObservation(makeObservation(750, { face: closedBlinkOnly }));
    const candidate = engine.applyObservation(makeObservation(1000, { face: closedBlinkOnly }));
    expect(candidate.updates).toEqual([]);
    expect(engine.getState().eyeClosure).toMatchObject({
      phase: 'candidate',
      closedSince: 1000,
      observedMs: 0,
      smoothedBlinkAvg: 0.69,
      smoothedEarAvg: null,
    });
    let at2000 = candidate;
    for (const t of [1250, 1500, 1750, 2000]) {
      at2000 = engine.applyObservation(makeObservation(t, { face: closedBlinkOnly }));
    }
    expect(at2000.updates).toEqual([]);
    expect(engine.getState().eyeClosure.observedMs).toBe(1000);
    expect(at2000.uncertain).toEqual([
      {
        type: 'eyes_closed_prolonged',
        startedAt: 1000,
        observedMs: 1000,
        samples: 5,
        reason: 'below_duration_threshold',
      },
    ]);
    engine.applyObservation(makeObservation(2250, { face: closedBlinkOnly }));
    const confirmed = engine.applyObservation(makeObservation(2500, { face: closedBlinkOnly }));
    expect(confirmed.updates).toHaveLength(1);
    expect(confirmed.updates[0]!.event.details).toMatchObject({
      kind: 'eyes_closed_prolonged',
      minEarAvg: null,
      peakEyeBlinkAvg: 0.69,
      sampleCount: 7,
    });
  });

  it('treats a face-present observation with neither eye signal as missing (no update)', () => {
    const { engine } = setup();
    for (const t of [0, 250, 500]) engine.applyObservation(open(t));
    const before = engine.getState();
    const output = engine.applyObservation(
      makeObservation(750, {
        face: openFace({
          eyeBlinkAvg: null,
          earAvg: null,
          eyeBlinkLeft: null,
          eyeBlinkRight: null,
        }),
      }),
    );
    expect(output.updates).toEqual([]);
    expect(output.uncertain).toEqual([]);
    expect(engine.getState().eyeClosure).toEqual(before.eyeClosure);
  });

  it('does not confirm closure-based events when the face is absent (indicators suspended)', () => {
    const { engine } = setup();
    for (const t of [0, 250, 500]) engine.applyObservation(open(t));
    const outputs = [750, 1000, 1250, 1500, 1750, 2000, 2250, 2500, 2750].map((t) =>
      engine.applyObservation(absent(t)),
    );
    const events = updateEvents(outputs);
    expect(
      events.filter((update) => update.action === 'confirmed').map((update) => update.event.type),
    ).toEqual(['face_absent']);
    const confirmed = events.find((update) => update.action === 'confirmed')!;
    expect(confirmed.event.confirmedAt).toBe(2250); // absent since 750 + 1500 ms
    expect(events.filter((update) => update.action === 'updated').length).toBeGreaterThan(0);
    expect(engine.getState().eyeClosure.phase).toBe('open');
  });
});

describe('FocusEngine — phone persistence (T-PHONE-01/02)', () => {
  const positive = (score = 0.6) => phoneObservation({ maxScore: score, detected: true });
  const negative = (score = 0.05) => phoneObservation({ maxScore: score, detected: false });
  const at = (t: number, phone: ReturnType<typeof phoneObservation>) =>
    makeObservation(t, { face: openFace(), phone });

  it('treats isolated and two-frame phone detections as uncertain only', () => {
    const { engine } = setup();
    const single = engine.applyObservation(at(0, positive(0.7)));
    expect(single.updates).toEqual([]);
    expect(single.uncertain).toEqual([
      {
        type: 'phone_detected',
        startedAt: 0,
        observedMs: 0,
        samples: 1,
        reason: 'below_persistence',
      },
    ]);
    for (const t of [250, 500, 750, 1000, 1250]) {
      const output = engine.applyObservation(at(t, negative()));
      expect(output.updates).toEqual([]);
    }
    expect(engine.getConfirmedEvents()).toEqual([]);

    const { engine: engine2 } = setup();
    expect(engine2.applyObservation(at(0, positive())).updates).toEqual([]);
    const second = engine2.applyObservation(at(250, positive()));
    expect(second.updates).toEqual([]);
    expect(second.uncertain[0]).toMatchObject({ type: 'phone_detected', samples: 2 });
    for (const t of [500, 750, 1000, 1250, 1500]) {
      expect(engine2.applyObservation(at(t, negative())).updates).toEqual([]);
    }
    expect(engine2.getConfirmedEvents()).toEqual([]);
  });

  it('ignores repeated scores below the experimental threshold', () => {
    const { engine } = setup();
    const outputs = [0, 250, 500, 750, 1000].map((t) =>
      engine.applyObservation(at(t, negative(0.19))),
    );
    expect(updateEvents(outputs)).toEqual([]);
    expect(outputs.every((output) => output.uncertain.length === 0)).toBe(true);
    expect(engine.getState().phone.latestScore).toBe(0.19);
  });

  it('confirms on the third positive sample in the 5-sample window, updates aggregates, and ends after 3 clear samples', () => {
    const { engine } = setup();
    expect(engine.applyObservation(at(0, positive(0.6))).updates).toEqual([]);
    expect(engine.applyObservation(at(250, positive(0.6))).updates).toEqual([]);
    const confirming = engine.applyObservation(at(500, positive(0.6)));
    expect(confirming.updates).toHaveLength(1);
    expect(confirming.uncertain).toEqual([]);
    const confirmed = confirming.updates[0]!;
    expect(confirmed.action).toBe('confirmed');
    expect(confirmed.event).toMatchObject({
      id: 'evt-1',
      sessionId: 'test-session',
      type: 'phone_detected',
      certainty: 'confirmed',
      lifecycle: 'active',
      startedAt: 0,
      confirmedAt: 500,
      endedAt: null,
      durationMs: null,
      createdAt: WALL,
      updatedAt: WALL,
      configVersion: 'event-config-v1',
      details: {
        kind: 'phone_detected',
        maxScore: 0.6,
        meanScore: 0.6,
        supportingSamples: 3,
        windowSamples: 5,
        positiveScores: [0.6, 0.6, 0.6],
        thresholds: {
          phoneScoreThreshold: 0.2,
          phoneMinPositiveSamples: 3,
          phoneWindowSamples: 5,
          phoneClearSamples: 3,
        },
      },
    });

    // A stronger positive updates the active event aggregates.
    const stronger = engine.applyObservation(at(750, positive(0.9)));
    expect(stronger.updates).toHaveLength(1);
    expect(stronger.updates[0]).toMatchObject({
      action: 'updated',
      event: {
        id: 'evt-1',
        lifecycle: 'active',
        endedAt: null,
        durationMs: null,
        details: {
          kind: 'phone_detected',
          maxScore: 0.9,
          meanScore: 0.675,
          supportingSamples: 4,
          positiveScores: [0.6, 0.6, 0.6, 0.9],
        },
      },
    });

    // Two negatives are not enough to clear the event.
    expect(engine.applyObservation(at(1000, negative())).updates).toEqual([]);
    expect(engine.getState().phone).toMatchObject({ confirmed: true, positivesInWindow: 4 });
    expect(engine.applyObservation(at(1250, negative())).updates).toEqual([]);
    expect(engine.getState().phone).toMatchObject({ confirmed: true, positivesInWindow: 3 });

    // Third consecutive negative ends the event at the first clear sample (1000).
    const ending = engine.applyObservation(at(1500, negative()));
    expect(ending.updates).toHaveLength(1);
    expect(ending.updates[0]).toMatchObject({
      action: 'ended',
      reason: 'condition_resolved',
      event: {
        id: 'evt-1',
        lifecycle: 'ended',
        endedAt: 1000,
        durationMs: 1000,
        details: { supportingSamples: 4, maxScore: 0.9 },
      },
    });
    expect(ending.uncertain).toEqual([]);
    expect(engine.getState().phone).toMatchObject({
      confirmed: false,
      positivesInWindow: 0,
      windowSize: 0,
    });
  });

  it('requires 3 fresh positives after a clear and never overlaps a new event with the previous one', () => {
    const { engine } = setup();
    for (const t of [0, 250, 500]) engine.applyObservation(at(t, positive(0.6)));
    for (const t of [750, 1000, 1250]) engine.applyObservation(at(t, negative()));

    // Single positive after the clear does not confirm immediately.
    expect(engine.applyObservation(at(1500, positive(0.6))).updates).toEqual([]);
    expect(engine.applyObservation(at(1750, positive(0.6))).updates).toEqual([]);
    const second = engine.applyObservation(at(2000, positive(0.6)));
    expect(second.updates).toHaveLength(1);
    expect(second.updates[0]).toMatchObject({
      action: 'confirmed',
      event: {
        id: 'evt-2',
        type: 'phone_detected',
        lifecycle: 'active',
        startedAt: 1500,
        confirmedAt: 2000,
      },
    });
    const first = engine.getConfirmedEvents()[0]!;
    expect(first).toMatchObject({ id: 'evt-1', lifecycle: 'ended', endedAt: 750 });
    expect(second.updates[0]!.event.startedAt).toBeGreaterThan(first.endedAt as number);
  });

  it('continues phone detection while the face is absent and closes phone events at pause boundaries', () => {
    const { engine } = setup();
    for (const t of [0, 250, 500]) {
      const output = engine.applyObservation(
        makeObservation(t, { face: absentFace(), phone: positive(0.6) }),
      );
      if (t < 500) expect(output.updates).toEqual([]);
    }
    expect(engine.getConfirmedEvents()).toHaveLength(1);
    expect(engine.getConfirmedEvents()[0]).toMatchObject({
      type: 'phone_detected',
      lifecycle: 'active',
      startedAt: 0,
      confirmedAt: 500,
    });

    const closedAtPause = engine.closeOpenEvents(1100, 'paused');
    expect(closedAtPause).toHaveLength(1);
    expect(closedAtPause[0]).toMatchObject({
      action: 'ended',
      reason: 'paused',
      event: { id: 'evt-1', lifecycle: 'ended', endedAt: 1100, durationMs: 1100 },
    });
    expect(closedAtPause[0]!.event.details.kind).toBe('phone_detected');
    expect(engine.closeOpenEvents(1500, 'paused')).toEqual([]);
    expect(engine.getState().lastObservationAt).toBeNull();

    // Windows were cleared: one positive after resume is not enough to confirm.
    const afterPause = engine.applyObservation(at(1200, positive(0.6)));
    expect(afterPause.updates).toEqual([]);
    expect(afterPause.uncertain[0]).toMatchObject({
      type: 'phone_detected',
      samples: 1,
      reason: 'below_persistence',
    });
  });
});

describe('FocusEngine — face absence, gaps, ordering and accumulators', () => {
  it('confirms face absence after 1500 ms, updates absentSamples while active, and ends when the face returns', () => {
    const { engine } = setup();
    expect(engine.applyObservation(open(0)).updates).toEqual([]);
    const absentTimes = [250, 500, 750, 1000, 1250, 1500, 1750];
    const outputs = absentTimes.map((t) => engine.applyObservation(absent(t)));
    expect(updateEvents(outputs.slice(0, -1))).toEqual([]);

    // At 1500 ms absence (t=1500), the pending run is already an uncertain candidate.
    expect(outputs[5]!.uncertain).toContainEqual({
      type: 'face_absent',
      startedAt: 250,
      observedMs: 1250,
      samples: 6,
      reason: 'absence_pending',
    });

    const confirming = outputs[6]!;
    expect(confirming.uncertain).toEqual([]);
    expect(confirming.updates).toHaveLength(1);
    expect(confirming.updates[0]).toMatchObject({
      action: 'confirmed',
      event: {
        id: 'evt-1',
        type: 'face_absent',
        certainty: 'confirmed',
        lifecycle: 'active',
        startedAt: 250,
        confirmedAt: 1750,
        endedAt: null,
        durationMs: null,
        configVersion: 'event-config-v1',
        details: {
          kind: 'face_absent',
          lastFaceSeenAt: 0,
          absentSamples: 7,
          confirmationThresholdMs: 1500,
          note: 'suspended_face_indicators',
        },
      },
    });
    expect(engine.getState()).toMatchObject({
      faceDetected: false,
      faceAbsentConfirmed: true,
      lastFaceSeenAt: 0,
    });

    const stillAbsent = engine.applyObservation(absent(2000));
    expect(stillAbsent.updates).toHaveLength(1);
    expect(stillAbsent.updates[0]).toMatchObject({
      action: 'updated',
      event: {
        id: 'evt-1',
        lifecycle: 'active',
        details: { absentSamples: 8 },
      },
    });

    const returning = engine.applyObservation(open(2250));
    expect(returning.updates).toHaveLength(1);
    expect(returning.updates[0]).toMatchObject({
      action: 'ended',
      reason: 'face_returned',
      event: {
        id: 'evt-1',
        lifecycle: 'ended',
        endedAt: 2250,
        durationMs: 2000,
        details: { absentSamples: 8 },
      },
    });
    expect(engine.getState().faceAbsentConfirmed).toBe(false);
    expect(engine.getState().faceDetected).toBe(true);
  });

  it('closes an active eyes_closed_prolonged event at the first absent sample and resets eye windows', () => {
    const { engine } = setup();
    for (const t of [0, 250, 500]) engine.applyObservation(open(t));
    for (const t of [750, 1000, 1250, 1500, 1750, 2000, 2250, 2500]) {
      engine.applyObservation(closed(t));
    }
    expect(engine.getState().eyeClosure.phase).toBe('confirmed');
    expect(engine.getConfirmedEvents()).toHaveLength(1);

    const faceGone = engine.applyObservation(absent(2750));
    expect(faceGone.updates).toHaveLength(1);
    expect(faceGone.updates[0]).toMatchObject({
      action: 'ended',
      reason: 'face_absent',
      event: {
        id: 'evt-1',
        type: 'eyes_closed_prolonged',
        endedAt: 2750,
        durationMs: 1750,
        details: { observedDurationAtEndMs: 1750 },
      },
    });
    expect(engine.getState().eyeClosure).toMatchObject({
      phase: 'open',
      closedSince: null,
      smoothedBlinkAvg: null,
      smoothedEarAvg: null,
    });

    // Returning quickly (before 1500 ms absence) emits no face_absent event; windows start fresh.
    const returnQuick = engine.applyObservation(open(3000));
    expect(returnQuick.updates).toEqual([]);
    expect(engine.getConfirmedEvents()).toHaveLength(1);
    expect(engine.getState().eyeClosure.phase).toBe('open');
  });

  it('closes active events at the last accepted observation on a >1000 ms gap and resets windows', () => {
    const { engine } = setup();
    const positive = phoneObservation({ maxScore: 0.6, detected: true });
    for (const t of [0, 250, 500]) {
      engine.applyObservation(makeObservation(t, { face: openFace(), phone: positive }));
    }
    expect(engine.getConfirmedEvents()).toHaveLength(1);

    const gapOutput = engine.applyObservation(
      makeObservation(2500, { face: openFace(), phone: positive }),
    );
    expect(gapOutput.accepted).toBe(true);
    expect(gapOutput.updates).toHaveLength(1);
    expect(gapOutput.updates[0]).toMatchObject({
      action: 'ended',
      reason: 'gap_reset',
      event: {
        id: 'evt-1',
        lifecycle: 'ended',
        endedAt: 500,
        durationMs: 500,
      },
    });
    expect(engine.getState().phone).toMatchObject({
      confirmed: false,
      positivesInWindow: 1,
      windowSize: 1,
    });
    expect(gapOutput.uncertain).toContainEqual({
      type: 'phone_detected',
      startedAt: 2500,
      observedMs: 0,
      samples: 1,
      reason: 'below_persistence',
    });
  });

  it('ignores duplicate, out-of-order and foreign-session observations without mutating state', () => {
    const { engine } = setup();
    const first = engine.applyObservation(
      makeObservation(250, { face: openFace(), phone: phoneObservation({ maxScore: 0.3 }) }),
    );
    expect(first.accepted).toBe(true);
    const before = engine.getState();

    const duplicate = engine.applyObservation(
      makeObservation(250, { face: closedFace(), phone: phoneObservation({ maxScore: 0.99 }) }),
    );
    expect(duplicate).toMatchObject({
      accepted: false,
      ignoredReason: 'out_of_order',
      updates: [],
    });
    expect(engine.getState()).toEqual(before);

    const older = engine.applyObservation(makeObservation(0, { face: closedFace() }));
    expect(older).toMatchObject({ accepted: false, ignoredReason: 'out_of_order', updates: [] });
    expect(engine.getState()).toEqual(before);

    const foreign = engine.applyObservation({
      ...makeObservation(500, { face: absentFace(), phone: phoneObservation({ maxScore: 0.99 }) }),
      sessionId: 'another-session',
    });
    expect(foreign).toEqual({
      accepted: false,
      ignoredReason: 'invalid_session',
      updates: [],
      uncertain: [],
    });
    expect(engine.getState()).toEqual(before);
    expect(engine.getFaceObservedMs()).toBe(0);
  });

  it('credits faceObservedMs only for gaps <= gap-reset when the current sample has a detected face', () => {
    const { engine } = setup();
    engine.applyObservation(open(0)); // first sample: 0 credit
    engine.applyObservation(open(250)); // +250 = 250
    engine.applyObservation(makeObservation(500, { face: null, phone: phoneObservation() })); // missing face: +0
    engine.applyObservation(open(750)); // +250 = 500
    engine.applyObservation(open(1000)); // +250 = 750
    expect(engine.getFaceObservedMs()).toBe(750);
    expect(engine.getState().faceObservedMs).toBe(750);

    engine.applyObservation(open(1250)); // +250 = 1000
    // Gap of 1250 ms > 1000 resets windows; the current detected frame adds 0 credit.
    engine.applyObservation(open(2500));
    expect(engine.getFaceObservedMs()).toBe(1000);
    engine.applyObservation(open(2750)); // +250 = 1250
    expect(engine.getFaceObservedMs()).toBe(1250);

    // closeOpenEvents resets temporal windows but preserves the accumulated face-observed time.
    engine.closeOpenEvents(3000, 'paused');
    expect(engine.getFaceObservedMs()).toBe(1250);
    engine.applyObservation(open(3250)); // first after reset: +0
    engine.applyObservation(open(3500)); // +250 = 1500
    expect(engine.getFaceObservedMs()).toBe(1500);
  });

  it('reset() clears event history, face coverage and temporal state', () => {
    const { engine } = setup();
    for (const t of [0, 250, 500]) {
      engine.applyObservation(
        makeObservation(t, {
          face: openFace(),
          phone: phoneObservation({ maxScore: 0.6, detected: true }),
        }),
      );
    }
    expect(engine.getConfirmedEvents()).toHaveLength(1);
    engine.reset();
    expect(engine.getConfirmedEvents()).toEqual([]);
    expect(engine.getFaceObservedMs()).toBe(0);
    expect(engine.getState()).toMatchObject({
      lastObservationAt: null,
      acceptedObservations: 0,
      faceDetected: false,
      faceAbsentConfirmed: false,
      lastFaceSeenAt: null,
    });
  });
});

describe('FocusEngine — optional head orientation (default disabled, indicator only)', () => {
  const pose = (overrides: Partial<HeadPoseObservation> = {}) =>
    openFace({ headPose: poseObservation(overrides) });

  it('is disabled by default: large pose angles produce no events and no candidates', () => {
    const { engine } = setup();
    const strongPose = pose({ yawDeg: 60, pitchDeg: -50, rollDeg: 45, reliable: true });
    const outputs = [0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000].map((t) =>
      engine.applyObservation(makeObservation(t, { face: strongPose })),
    );
    expect(updateEvents(outputs)).toEqual([]);
    expect(
      outputs.every((output) =>
        output.uncertain.every((c) => c.type !== 'head_orientation_changed'),
      ),
    ).toBe(true);
    expect(engine.getState().headOrientation).toMatchObject({
      enabled: false,
      phase: 'idle',
      since: null,
    });
    expect(engine.getConfirmedEvents()).toEqual([]);
  });

  it('when explicitly enabled, confirms after sustained reliable deviation and ends after release hysteresis', () => {
    const { engine } = setup({ headOrientation: { enabled: true } });
    const deviated = pose({ yawDeg: 35, pitchDeg: 0, rollDeg: 0, reliable: true });
    for (const t of [0, 250, 500]) {
      expect(engine.applyObservation(makeObservation(t, { face: deviated })).updates).toEqual([]);
    }
    const at750 = engine.applyObservation(makeObservation(750, { face: deviated }));
    expect(at750.updates).toEqual([]);
    expect(at750.uncertain).toEqual([
      {
        type: 'head_orientation_changed',
        startedAt: 0,
        observedMs: 750,
        samples: 4,
        reason: 'below_duration_threshold',
      },
    ]);
    for (const t of [1000, 1250]) {
      expect(engine.applyObservation(makeObservation(t, { face: deviated })).updates).toEqual([]);
    }
    const confirming = engine.applyObservation(makeObservation(1500, { face: deviated }));
    expect(confirming.updates).toHaveLength(1);
    expect(confirming.updates[0]).toMatchObject({
      action: 'confirmed',
      event: {
        id: 'evt-1',
        type: 'head_orientation_changed',
        certainty: 'confirmed',
        lifecycle: 'active',
        startedAt: 0,
        confirmedAt: 1500,
        endedAt: null,
        durationMs: null,
        configVersion: 'event-config-v1',
        details: {
          kind: 'head_orientation_changed',
          indicatorOnly: true,
          poseAvailable: true,
          yawDeg: 35,
          pitchDeg: 0,
          rollDeg: 0,
          reliable: true,
          note: 'optional_cautious_indicator',
        },
      },
    });

    // Neutral pose: release needs 250 ms; endedAt is the first neutral sample.
    const neutral = pose({ yawDeg: 5, pitchDeg: 0, rollDeg: 0, reliable: true });
    expect(engine.applyObservation(makeObservation(1750, { face: neutral })).updates).toEqual([]);
    const released = engine.applyObservation(makeObservation(2000, { face: neutral }));
    expect(released.updates).toHaveLength(1);
    expect(released.updates[0]).toMatchObject({
      action: 'ended',
      reason: 'condition_resolved',
      event: {
        id: 'evt-1',
        lifecycle: 'ended',
        endedAt: 1750,
        durationMs: 1750,
        details: { indicatorOnly: true, yawDeg: 35 },
      },
    });
    expect(engine.getState().headOrientation.phase).toBe('idle');
  });

  it('does not accumulate a candidate from unreliable poses', () => {
    const { engine } = setup({ headOrientation: { enabled: true } });
    const unreliable = pose({ yawDeg: 60, pitchDeg: 0, rollDeg: 0, reliable: false });
    for (const t of [0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000]) {
      const output = engine.applyObservation(makeObservation(t, { face: unreliable }));
      expect(output.updates).toEqual([]);
      expect(output.uncertain).toEqual([]);
    }
    expect(engine.getState().headOrientation.phase).toBe('idle');
    expect(engine.getConfirmedEvents()).toEqual([]);
  });

  it('closes an active head-orientation event when the face becomes absent', () => {
    const { engine } = setup({ headOrientation: { enabled: true } });
    const deviated = pose({ yawDeg: 40, pitchDeg: 0, rollDeg: 0, reliable: true });
    for (const t of [0, 250, 500, 750, 1000, 1250, 1500]) {
      engine.applyObservation(makeObservation(t, { face: deviated }));
    }
    expect(engine.getConfirmedEvents()).toHaveLength(1);
    const gone = engine.applyObservation(absent(1750));
    expect(gone.updates).toHaveLength(1);
    expect(gone.updates[0]).toMatchObject({
      action: 'ended',
      reason: 'face_absent',
      event: {
        type: 'head_orientation_changed',
        lifecycle: 'ended',
        endedAt: 1750,
        durationMs: 1750,
      },
    });
  });

  it('exposes the remaining canonical fields with non-finite inputs treated defensively', () => {
    const { engine } = setup();
    const face: FaceObservation = {
      ...openFace(),
      headPose: null,
    };
    expect(engine.applyObservation(makeObservation(0, { face })).accepted).toBe(true);
    expect(engine.getState().headOrientation.yawDeg).toBeNull();
  });
});
