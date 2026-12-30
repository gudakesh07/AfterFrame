import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyPixelAdjustments,
  createAdjustedSourceCanvas,
  hasAnyAdjustment,
  resetAdjustedSourceCache,
} from "../../app/studio/adjustments";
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

  afterEach(() => {
    resetAdjustedSourceCache();
    vi.unstubAllGlobals();
  });

  it("caches and reuses the adjusted source canvas across unrelated state changes", () => {
    const getImageData = vi.fn((_x: number, _y: number, w: number, h: number) => ({
      data: new Uint8ClampedArray(w * h * 4).fill(128),
    }));
    const putImageData = vi.fn();
    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: () => ({
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        getImageData,
        putImageData,
      }),
    };
    const createElement = vi.fn(() => fakeCanvas);
    vi.stubGlobal("document", { createElement });

    const img = { naturalWidth: 100, naturalHeight: 100 } as HTMLImageElement;
    const crop = { x: 0, y: 0, width: 100, height: 100 };
    const adj1 = { ...DEFAULT_ADJUSTMENTS, brightness: 20 };

    const c1 = createAdjustedSourceCanvas(img, crop, adj1, 50, 50);
    const c2 = createAdjustedSourceCanvas(img, crop, adj1, 50, 50);
    expect(c1).toBe(c2);
    expect(createElement).toHaveBeenCalledTimes(1);
    expect(getImageData).toHaveBeenCalledTimes(1);

    // Changing brightness recomputes pixels on the same reused canvas
    createAdjustedSourceCanvas(img, crop, { ...DEFAULT_ADJUSTMENTS, brightness: 40 }, 50, 50);
    expect(createElement).toHaveBeenCalledTimes(1);
    expect(getImageData).toHaveBeenCalledTimes(2);

    resetAdjustedSourceCache();
    expect(fakeCanvas.width).toBe(0);
    expect(fakeCanvas.height).toBe(0);

    // Subsequent render after cache reset allocates a fresh canvas cleanly
    createAdjustedSourceCanvas(img, crop, adj1, 50, 50);
    expect(createElement).toHaveBeenCalledTimes(2);
    expect(getImageData).toHaveBeenCalledTimes(3);
  });

  it("invalidates cached pixels when exposure changes", () => {
    const getImageData = vi.fn(() => ({
      data: new Uint8ClampedArray([100, 100, 100, 255]),
    }));
    const renderedPixels: Uint8ClampedArray[] = [];
    const putImageData = vi.fn((imageData: { data: Uint8ClampedArray }) => {
      renderedPixels.push(new Uint8ClampedArray(imageData.data));
    });
    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: () => ({
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        getImageData,
        putImageData,
      }),
    };
    vi.stubGlobal("document", { createElement: vi.fn(() => fakeCanvas) });

    const img = { naturalWidth: 100, naturalHeight: 100 } as HTMLImageElement;
    const crop = { x: 0, y: 0, width: 100, height: 100 };
    const firstCanvas = createAdjustedSourceCanvas(
      img,
      crop,
      { ...DEFAULT_ADJUSTMENTS, exposure: 10 },
      1,
      1,
    );
    const secondCanvas = createAdjustedSourceCanvas(
      img,
      crop,
      { ...DEFAULT_ADJUSTMENTS, exposure: 50 },
      1,
      1,
    );

    expect(renderedPixels[0].slice(0, 3)).not.toEqual(renderedPixels[1].slice(0, 3));

    const cachedCanvas = createAdjustedSourceCanvas(
      img,
      crop,
      { ...DEFAULT_ADJUSTMENTS, exposure: 50 },
      1,
      1,
    );
    expect(cachedCanvas).toBe(secondCanvas);
    expect(cachedCanvas).toBe(firstCanvas);
    expect(getImageData).toHaveBeenCalledTimes(2);
    expect(putImageData).toHaveBeenCalledTimes(2);
  });
});
