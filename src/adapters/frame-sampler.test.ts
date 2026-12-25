import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FrameSampler,
  computeSampleSize,
  type CapturedFrame,
  type CapturedImage,
} from './frame-sampler';
import { deferred } from '../test/fake-media';

const video = {} as HTMLVideoElement;

function fakeBitmap() {
  return { close: vi.fn(), width: 640, height: 360 } as unknown as ImageBitmap;
}

function image(): CapturedImage {
  return { bitmap: fakeBitmap(), width: 640, height: 360 };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('computeSampleSize', () => {
  it('downscales the longest side to the max dimension without upscaling', () => {
    expect(computeSampleSize(1280, 720, 640)).toEqual({ width: 640, height: 360 });
    expect(computeSampleSize(640, 480, 640)).toEqual({ width: 640, height: 480 });
    expect(computeSampleSize(400, 300, 640)).toEqual({ width: 400, height: 300 });
    expect(computeSampleSize(480, 960, 640)).toEqual({ width: 320, height: 640 });
  });

  it('returns null for invalid dimensions', () => {
    expect(computeSampleSize(0, 480, 640)).toBeNull();
    expect(computeSampleSize(640, Number.NaN, 640)).toBeNull();
    expect(computeSampleSize(640, 480, 0)).toBeNull();
  });
});

describe('FrameSampler', () => {
  it('samples at the configured interval with drift-corrected timing (default 250 ms / 4 Hz)', async () => {
    const capture = vi.fn(async () => image());
    const frames: CapturedFrame[] = [];
    const sampler = new FrameSampler({
      video,
      config: { analysisIntervalMs: 250, sampleMaxDimension: 640 },
      capture,
      onFrame: (frame) => {
        frames.push(frame);
      },
    });

    sampler.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(frames.map((frame) => frame.capturedAt)).toEqual([0]);

    await vi.advanceTimersByTimeAsync(1000);
    expect(frames.map((frame) => frame.capturedAt)).toEqual([0, 250, 500, 750, 1000]);
    expect(frames.map((frame) => frame.frameId)).toEqual([1, 2, 3, 4, 5]);
    expect(capture).toHaveBeenCalledTimes(5);
    expect(capture).toHaveBeenCalledWith(video, 640);
    expect(sampler.getStats()).toEqual({
      framesCaptured: 5,
      framesSkippedBackpressure: 0,
      framesSkippedUnavailable: 0,
      framesCaptureFailed: 0,
    });

    sampler.stop();
    await vi.advanceTimersByTimeAsync(1000);
    expect(capture).toHaveBeenCalledTimes(5);
  });

  it('keeps at most one frame in flight, skips ticks while busy and never queues', async () => {
    const captures: Array<ReturnType<typeof deferred<CapturedImage>>> = [];
    const capture = vi.fn(() => {
      const pending = deferred<CapturedImage>();
      captures.push(pending);
      return pending.promise;
    });
    const frameResolvers: Array<() => void> = [];
    const onFrame = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          frameResolvers.push(resolve);
        }),
    );
    const sampler = new FrameSampler({
      video,
      config: { analysisIntervalMs: 250 },
      capture,
      onFrame,
    });

    sampler.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(sampler.isInFlight()).toBe(true);
    captures[0]!.resolve(image());
    await vi.advanceTimersByTimeAsync(0);
    expect(onFrame).toHaveBeenCalledTimes(1);

    // Frame 1 is still awaiting its result: the next two ticks are skipped, not queued.
    await vi.advanceTimersByTimeAsync(500);
    expect(capture).toHaveBeenCalledTimes(1);
    expect(sampler.getStats().framesSkippedBackpressure).toBe(2);

    frameResolvers[0]!();
    await vi.advanceTimersByTimeAsync(0);
    expect(sampler.isInFlight()).toBe(false);

    await vi.advanceTimersByTimeAsync(250);
    expect(capture).toHaveBeenCalledTimes(2);
    captures[1]!.resolve(image());
    await vi.advanceTimersByTimeAsync(0);
    expect(sampler.getStats()).toMatchObject({
      framesCaptured: 2,
      framesSkippedBackpressure: 2,
    });
    expect(frameResolvers).toHaveLength(2);

    sampler.stop();
    // Resolve the second frame after stop: it must not cause new work.
    frameResolvers[1]!();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(capture).toHaveBeenCalledTimes(2);
  });

  it('does not replay missed ticks in a burst after timer throttling', async () => {
    const frames: CapturedFrame[] = [];
    const capture = vi.fn(async () => image());
    const sampler = new FrameSampler({
      video,
      config: { analysisIntervalMs: 250 },
      capture,
      onFrame: (frame) => {
        frames.push(frame);
      },
    });

    sampler.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(frames.map((frame) => frame.capturedAt)).toEqual([0]);

    // Simulate a 2 s throttling gap: advancing one interval fires the overdue timer once.
    vi.setSystemTime(2000);
    await vi.advanceTimersByTimeAsync(250);
    expect(frames.map((frame) => frame.capturedAt)).toEqual([0, 2250]);
    expect(capture).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(250);
    expect(frames.map((frame) => frame.capturedAt)).toEqual([0, 2250, 2500]);
    sampler.stop();
  });

  it('closes a bitmap produced after stop and never delivers it', async () => {
    const pending = deferred<CapturedImage>();
    const capture = vi.fn(() => pending.promise);
    const onFrame = vi.fn();
    const sampler = new FrameSampler({
      video,
      config: { analysisIntervalMs: 250 },
      capture,
      onFrame,
    });

    sampler.start();
    expect(sampler.isInFlight()).toBe(true);
    sampler.stop();
    const late = image();
    pending.resolve(late);
    await vi.advanceTimersByTimeAsync(0);

    expect(onFrame).not.toHaveBeenCalled();
    expect(late.bitmap.close).toHaveBeenCalledTimes(1);
    expect(sampler.getStats().framesCaptured).toBe(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(capture).toHaveBeenCalledTimes(1);
  });

  it('counts unavailable frames and capture failures, then continues sampling', async () => {
    let call = 0;
    const capture = vi.fn(async (): Promise<CapturedImage | null> => {
      call += 1;
      if (call === 1) throw new Error('2D context unavailable');
      if (call === 2) return null; // video not ready yet
      return image();
    });
    const frames: CapturedFrame[] = [];
    const sampler = new FrameSampler({
      video,
      config: { analysisIntervalMs: 250 },
      capture,
      onFrame: (frame) => {
        frames.push(frame);
      },
    });

    sampler.start();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(250);
    await vi.advanceTimersByTimeAsync(250);
    expect(frames).toHaveLength(1);
    expect(sampler.getStats()).toEqual({
      framesCaptured: 1,
      framesSkippedBackpressure: 0,
      framesSkippedUnavailable: 1,
      framesCaptureFailed: 1,
    });
    sampler.stop();
  });
});
