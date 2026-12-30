import { describe, expect, it } from "vitest";
import {
  computeSmartTrimBounds,
  orientedPercentToSourceCrop,
  sourceCropToOrientedPercent,
} from "../../app/studio/crop-utils";

function makeSolidBuffer(width: number, height: number, rgba: [number, number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = rgba[0];
    data[i + 1] = rgba[1];
    data[i + 2] = rgba[2];
    data[i + 3] = rgba[3];
  }
  return data;
}

describe("Crop utils & conservative Smart Trim", () => {
  it("trims uniform outer margins around inner content", () => {
    const w = 100;
    const h = 80;
    const data = makeSolidBuffer(w, h, [255, 255, 255, 255]);
    // Inner dark rectangle at x: 20..79, y: 15..64 (60×50)
    for (let y = 15; y < 65; y += 1) {
      for (let x = 20; x < 80; x += 1) {
        const idx = (y * w + x) * 4;
        data[idx] = 30;
        data[idx + 1] = 36;
        data[idx + 2] = 44;
      }
    }
    expect(computeSmartTrimBounds(data, w, h, 12)).toEqual({
      x: 20,
      y: 15,
      width: 60,
      height: 50,
    });
  });

  it("preserves original when image is blank or corners disagree", () => {
    const blank = makeSolidBuffer(60, 60, [255, 255, 255, 255]);
    expect(computeSmartTrimBounds(blank, 60, 60, 12)).toBeNull();

    const mixed = makeSolidBuffer(60, 60, [255, 255, 255, 255]);
    // Make two corners dark so corners disagree
    mixed[0] = 10;
    mixed[1] = 10;
    mixed[2] = 10;
    mixed[(60 - 1) * 4] = 10;
    mixed[(60 - 1) * 4 + 1] = 10;
    mixed[(60 - 1) * 4 + 2] = 10;
    expect(computeSmartTrimBounds(mixed, 60, 60, 12)).toBeNull();
  });

  it("treats more shades as margin when tolerance increases", () => {
    const size = 40;
    const data = makeSolidBuffer(size, size, [200, 200, 200, 255]);
    const fill = (inset: number, [r, g, b]: [number, number, number]) => {
      for (let y = inset; y < size - inset; y += 1) {
        for (let x = inset; x < size - inset; x += 1) {
          data.set([r, g, b], (y * size + x) * 4);
        }
      }
    };
    // Reference border, then a slightly different border shade, then the subject
    fill(4, [210, 200, 200]);
    fill(10, [30, 36, 44]);

    expect(computeSmartTrimBounds(data, size, size, 5)).toEqual({ x: 4, y: 4, width: 32, height: 32 });
    expect(computeSmartTrimBounds(data, size, size, 12)).toEqual({ x: 10, y: 10, width: 20, height: 20 });
  });

  it("treats the exact tolerance as margin but preserves pixels just above it", () => {
    const size = 20;
    const tolerance = 12;
    const data = makeSolidBuffer(size, size, [200, 200, 200, 255]);

    // Only the red channel differs from the uniform outer border.
    const fillCenter = (difference: number) => {
      for (let y = 5; y < 15; y += 1) {
        for (let x = 5; x < 15; x += 1) {
          data[(y * size + x) * 4] = 200 + difference;
        }
      }
    };

    fillCenter(12);
    expect(computeSmartTrimBounds(data, size, size, tolerance)).toBeNull();

    fillCenter(13);
    expect(computeSmartTrimBounds(data, size, size, tolerance)).toEqual({
      x: 5,
      y: 5,
      width: 10,
      height: 10,
    });
  });

  it("preserves a one-pixel subject but accepts a crop at the 20% minimum", () => {
    const size = 20;
    const data = makeSolidBuffer(size, size, [255, 255, 255, 255]);
    data.set([0, 0, 0, 255], (9 * size + 7) * 4);
    expect(computeSmartTrimBounds(data, size, size, 12)).toBeNull();

    for (let y = 9; y < 13; y += 1) {
      for (let x = 7; x < 11; x += 1) {
        data.set([0, 0, 0, 255], (y * size + x) * 4);
      }
    }
    expect(computeSmartTrimBounds(data, size, size, 12)).toEqual({
      x: 7,
      y: 9,
      width: 4,
      height: 4,
    });
  });

  it("maps crop coordinates accurately before and after 90° rotation", () => {
    const crop = orientedPercentToSourceCrop({ x: 10, y: 20, width: 50, height: 40 }, 1000, 500, 0);
    expect(crop).toEqual({ x: 100, y: 100, width: 500, height: 200 });

    const rotated = orientedPercentToSourceCrop({ x: 20, y: 10, width: 40, height: 50 }, 1000, 500, 90);
    const roundTrip = sourceCropToOrientedPercent(rotated, 1000, 500, 90);
    expect(Math.round(roundTrip.x)).toBe(20);
    expect(Math.round(roundTrip.y)).toBe(10);
    expect(Math.round(roundTrip.width)).toBe(40);
    expect(Math.round(roundTrip.height)).toBe(50);
  });

  it("maps a half-turn crop to the expected coordinates and back", () => {
    const source = { x: 20, y: 10, width: 60, height: 30 };
    const oriented = sourceCropToOrientedPercent(source, 200, 100, 180);

    expect(oriented.x).toBeCloseTo(60);
    expect(oriented.y).toBeCloseTo(60);
    expect(oriented.width).toBeCloseTo(30);
    expect(oriented.height).toBeCloseTo(30);
    expect(orientedPercentToSourceCrop(oriented, 200, 100, 180)).toEqual(source);
  });

  it("maps an edge-aligned crop after a left turn and back", () => {
    const source = { x: 0, y: 10, width: 40, height: 30 };
    const oriented = sourceCropToOrientedPercent(source, 200, 100, 270);

    expect(oriented.x).toBeCloseTo(10);
    expect(oriented.y).toBeCloseTo(80);
    expect(oriented.width).toBeCloseTo(30);
    expect(oriented.height).toBeCloseTo(20);
    expect(orientedPercentToSourceCrop(oriented, 200, 100, 270)).toEqual(source);
  });
});
