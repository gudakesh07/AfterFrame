import { describe, expect, it } from "vitest";
import { overlayPercentToSourceRect, sourceRectToOverlayPercent } from "../../app/studio/privacy-utils";

describe("Privacy mask coordinate mapping", () => {
  const fullCrop = { x: 0, y: 0, width: 1000, height: 500 };

  it("round-trips overlay percentages to source coordinates across rotation and flip", () => {
    const src = overlayPercentToSourceRect(
      { left: 10, top: 20, width: 30, height: 40 },
      fullCrop,
      90,
      true,
      false
    );
    const back = sourceRectToOverlayPercent(src, fullCrop, 90, true, false);
    expect(back).not.toBeNull();
    expect(Math.round(back!.left)).toBe(10);
    expect(Math.round(back!.top)).toBe(20);
    expect(Math.round(back!.width)).toBe(30);
    expect(Math.round(back!.height)).toBe(40);
  });

  it("clips masks against an active crop and returns null if outside crop", () => {
    const insideCrop = { x: 200, y: 100, width: 400, height: 200 };
    expect(
      sourceRectToOverlayPercent({ x: 0, y: 0, width: 100, height: 100 }, insideCrop, 0, false, false)
    ).toBeNull();

    const overlapping = sourceRectToOverlayPercent(
      { x: 100, y: 100, width: 300, height: 100 },
      insideCrop,
      0,
      false,
      false
    );
    expect(overlapping).toEqual({ left: 0, top: 0, width: 50, height: 50 });
  });

  it("covers the entire crop when the mask extends beyond every crop edge", () => {
    const insetCrop = { x: 200, y: 100, width: 400, height: 200 };
    const mask = { x: 100, y: 50, width: 700, height: 400 };

    expect(sourceRectToOverlayPercent(mask, insetCrop, 0, false, false)).toEqual({
      left: 0,
      top: 0,
      width: 100,
      height: 100,
    });
    expect(mask).toEqual({ x: 100, y: 50, width: 700, height: 400 });
  });
});
