import type { CropRect } from "./editor-state";

export interface OverlayPercentRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

let maskSeq = 0;

export function createMaskId(): string {
  maskSeq += 1;
  return `mask-${maskSeq}`;
}

/**
 * Converts a rectangle in original source pixel space into 0..100% coordinates
 * inside the visible cropped + rotated + flipped content box.
 * Returns null if the mask lies completely outside the current crop.
 */
export function sourceRectToOverlayPercent(
  rect: CropRect,
  crop: CropRect,
  rotation: 0 | 90 | 180 | 270,
  flipH: boolean,
  flipV: boolean
): OverlayPercentRect | null {
  const x1 = Math.max(crop.x, rect.x);
  const y1 = Math.max(crop.y, rect.y);
  const x2 = Math.min(crop.x + crop.width, rect.x + rect.width);
  const y2 = Math.min(crop.y + crop.height, rect.y + rect.height);
  if (x2 <= x1 || y2 <= y1) return null;

  const rx = (x1 - crop.x) / crop.width;
  const ry = (y1 - crop.y) / crop.height;
  const rw = (x2 - x1) / crop.width;
  const rh = (y2 - y1) / crop.height;

  // Apply flip then rotation around centered box
  const fx1 = flipH ? 1 - (rx + rw) : rx;
  const fy1 = flipV ? 1 - (ry + rh) : ry;

  let ox = fx1;
  let oy = fy1;
  let ow = rw;
  let oh = rh;

  if (rotation === 90) {
    ox = 1 - (fy1 + rh);
    oy = fx1;
    ow = rh;
    oh = rw;
  } else if (rotation === 180) {
    ox = 1 - (fx1 + rw);
    oy = 1 - (fy1 + rh);
  } else if (rotation === 270) {
    ox = fy1;
    oy = 1 - (fx1 + rw);
    ow = rh;
    oh = rw;
  }

  return {
    left: ox * 100,
    top: oy * 100,
    width: ow * 100,
    height: oh * 100,
  };
}

/**
 * Converts 0..100% overlay coordinates back into original source image pixel coordinates,
 * inverting rotation, flip, and active crop.
 */
export function overlayPercentToSourceRect(
  overlay: OverlayPercentRect,
  crop: CropRect,
  rotation: 0 | 90 | 180 | 270,
  flipH: boolean,
  flipV: boolean
): CropRect {
  const ox = Math.max(0, Math.min(1, overlay.left / 100));
  const oy = Math.max(0, Math.min(1, overlay.top / 100));
  const ow = Math.max(0.01, Math.min(1 - ox, overlay.width / 100));
  const oh = Math.max(0.01, Math.min(1 - oy, overlay.height / 100));

  let fx = ox;
  let fy = oy;
  let fw = ow;
  let fh = oh;

  if (rotation === 90) {
    fx = oy;
    fy = 1 - (ox + ow);
    fw = oh;
    fh = ow;
  } else if (rotation === 180) {
    fx = 1 - (ox + ow);
    fy = 1 - (oy + oh);
  } else if (rotation === 270) {
    fx = 1 - (oy + oh);
    fy = ox;
    fw = oh;
    fh = ow;
  }

  const rx = flipH ? 1 - (fx + fw) : fx;
  const ry = flipV ? 1 - (fy + fh) : fy;

  return {
    x: Math.round(crop.x + rx * crop.width),
    y: Math.round(crop.y + ry * crop.height),
    width: Math.max(4, Math.round(fw * crop.width)),
    height: Math.max(4, Math.round(fh * crop.height)),
  };
}
