import { describe, expect, it } from "vitest";
import { applyPixelAdjustments, hasAnyAdjustment } from "../../app/studio/adjustments";
import { DEFAULT_ADJUSTMENTS } from "../../app/studio/editor-state";

describe("Photo adjustments pixel pipeline", () => {
  it("preserves pixels when all adjustments are neutral", () => {
    const src = new Uint8ClampedArray([120, 80, 40, 255, 220, 200, 180, 255]);
    const copy = new Uint8ClampedArray(src);
    applyPixelAdjustments(copy, 2, 1, DEFAULT_ADJUSTMENTS);
    expect(copy).toEqual(src);
    expect(hasAnyAdjustment(DEFAULT_ADJUSTMENTS)).toBe(false);
  });

  it("applies exposure, temperature, grayscale, and sharpness", () => {
    const pixel = new Uint8ClampedArray([100, 100, 100, 255]);
    applyPixelAdjustments(pixel, 1, 1, { ...DEFAULT_ADJUSTMENTS, exposure: 50 });
    expect(pixel[0]).toBe(200);

    const warm = new Uint8ClampedArray([100, 100, 100, 255]);
    applyPixelAdjustments(warm, 1, 1, { ...DEFAULT_ADJUSTMENTS, temperature: 50 });
    expect(warm[0]).toBeGreaterThan(warm[2]);

    const gray = new Uint8ClampedArray([200, 50, 50, 255]);
    applyPixelAdjustments(gray, 1, 1, { ...DEFAULT_ADJUSTMENTS, grayscale: 100 });
    expect(gray[0]).toBe(gray[1]);
    expect(gray[1]).toBe(gray[2]);

    // 3x3 sharpness enhances center pixel over uniform surround
    const sharp = new Uint8ClampedArray(9 * 4).fill(100);
    for (let i = 3; i < sharp.length; i += 4) sharp[i] = 255;
    sharp[4 * 4] = 140;
    sharp[4 * 4 + 1] = 140;
    sharp[4 * 4 + 2] = 140;
    applyPixelAdjustments(sharp, 3, 3, { ...DEFAULT_ADJUSTMENTS, sharpness: 100 });
    expect(sharp[4 * 4]).toBeGreaterThan(140);
  });
});
