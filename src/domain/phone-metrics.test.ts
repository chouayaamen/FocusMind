import { describe, expect, it } from 'vitest';
import { summarizePhoneDetections } from './phone-metrics';

const phone = (score: number | undefined) => ({ categoryName: 'cell phone', score });
const other = (name: string, score: number) => ({ categoryName: name, score });

describe('summarizePhoneDetections', () => {
  it('returns a negative observation when no phone category is present', () => {
    expect(summarizePhoneDetections(undefined, 0.2)).toEqual({
      detected: false,
      maxScore: 0,
      box: null,
      inferenceMs: 0,
    });
    expect(
      summarizePhoneDetections([{ categories: [other('book', 0.99), other('laptop', 0.8)] }], 0.2),
    ).toMatchObject({ detected: false, maxScore: 0, box: null });
  });

  it('keeps only the cell phone score and applies the threshold', () => {
    const above = summarizePhoneDetections(
      [{ categories: [phone(0.54), other('person', 0.91)] }],
      0.2,
    );
    expect(above.detected).toBe(true);
    expect(above.maxScore).toBe(0.54);
    expect(above.box).toBeNull();

    const below = summarizePhoneDetections([{ categories: [phone(0.19)] }], 0.2);
    expect(below.detected).toBe(false);
    expect(below.maxScore).toBe(0.19);
  });

  it('uses the highest cell phone score across detections and its bounding box', () => {
    const result = summarizePhoneDetections(
      [
        {
          categories: [phone(0.31)],
          boundingBox: { originX: 0, originY: 0, width: 100, height: 100 },
        },
        {
          categories: [phone(0.78)],
          boundingBox: { originX: 320, originY: 240, width: 160, height: 120 },
        },
      ],
      0.2,
      { width: 640, height: 480 },
    );
    expect(result.detected).toBe(true);
    expect(result.maxScore).toBe(0.78);
    expect(result.box).toEqual({ xMin: 0.5, yMin: 0.5, xMax: 0.75, yMax: 0.75 });
  });

  it('clamps out-of-frame boxes into normalized coordinates', () => {
    const result = summarizePhoneDetections(
      [
        {
          categories: [phone(0.5)],
          boundingBox: { originX: -20, originY: 400, width: 900, height: 300 },
        },
      ],
      0.2,
      { width: 640, height: 480 },
    );
    expect(result.box).toEqual({ xMin: 0, yMin: 0.8333, xMax: 1, yMax: 1 });
  });

  it('ignores non-finite or missing scores', () => {
    const result = summarizePhoneDetections(
      [{ categories: [phone(Number.NaN), phone(undefined)] }],
      0.2,
    );
    expect(result.detected).toBe(false);
    expect(result.maxScore).toBe(0);
  });
});
