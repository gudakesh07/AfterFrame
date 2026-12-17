import type { PercentCrop } from "react-image-crop";
import type { CropRect } from "./editor-state";

export const CROP_RATIOS = [
  { id: "free", label: "Freeform", value: undefined },
  { id: "original", label: "Original", value: "original" as const },
  { id: "1:1", label: "1:1", value: 1 },
  { id: "4:3", label: "4:3", value: 4 / 3 },
  { id: "3:2", label: "3:2", value: 3 / 2 },
  { id: "16:9", label: "16:9", value: 16 / 9 },
  { id: "4:5", label: "4:5", value: 4 / 5 },
  { id: "9:16", label: "9:16", value: 9 / 16 },
] as const;

export type CropRatioId = (typeof CROP_RATIOS)[number]["id"];

export const SOCIAL_CROP_PRESETS = [
  { id: "youtube", name: "YouTube", ratioLabel: "16:9", value: 16 / 9 },
  { id: "x", name: "X", ratioLabel: "16:9", value: 16 / 9 },
  { id: "instagram", name: "Instagram", ratioLabel: "4:5", value: 4 / 5 },
  { id: "linkedin", name: "LinkedIn", ratioLabel: "1.91:1", value: 1200 / 627 },
] as const;

export type SocialCropPresetId = (typeof SOCIAL_CROP_PRESETS)[number]["id"];

/**
 * Converts a percentage crop in oriented preview space (0..100) into
 * original source image pixel coordinates (0..naturalWidth, 0..naturalHeight).
 */
export function orientedPercentToSourceCrop(
  percent: Pick<PercentCrop, "x" | "y" | "width" | "height">,
  naturalWidth: number,
  naturalHeight: number,
  rotation: 0 | 90 | 180 | 270
): CropRect {
  const nx = Math.max(0, Math.min(1, percent.x / 100));
  const ny = Math.max(0, Math.min(1, percent.y / 100));
  const nw = Math.max(0.01, Math.min(1 - nx, percent.width / 100));
  const nh = Math.max(0.01, Math.min(1 - ny, percent.height / 100));

  let sx = nx;
  let sy = ny;
  let sw = nw;
  let sh = nh;

  if (rotation === 90) {
    sx = ny;
    sy = 1 - (nx + nw);
    sw = nh;
    sh = nw;
  } else if (rotation === 180) {
    sx = 1 - (nx + nw);
    sy = 1 - (ny + nh);
  } else if (rotation === 270) {
    sx = 1 - (ny + nh);
    sy = nx;
    sw = nh;
    sh = nw;
  }

  return {
    x: Math.round(sx * naturalWidth),
    y: Math.round(sy * naturalHeight),
    width: Math.max(1, Math.round(sw * naturalWidth)),
    height: Math.max(1, Math.round(sh * naturalHeight)),
  };
}

/**
 * Converts a source-space CropRect back into oriented preview percentage coordinates (0..100).
 */
export function sourceCropToOrientedPercent(
  crop: CropRect | null,
  naturalWidth: number,
  naturalHeight: number,
  rotation: 0 | 90 | 180 | 270
): PercentCrop {
  if (!crop) return { unit: "%", x: 0, y: 0, width: 100, height: 100 };

  const sx = crop.x / naturalWidth;
  const sy = crop.y / naturalHeight;
  const sw = crop.width / naturalWidth;
  const sh = crop.height / naturalHeight;

  let nx = sx;
  let ny = sy;
  let nw = sw;
  let nh = sh;

  if (rotation === 90) {
    nx = 1 - (sy + sh);
    ny = sx;
    nw = sh;
    nh = sw;
  } else if (rotation === 180) {
    nx = 1 - (sx + sw);
    ny = 1 - (sy + sh);
  } else if (rotation === 270) {
    nx = sy;
    ny = 1 - (sx + sw);
    nw = sh;
    nh = sw;
  }

  return {
    unit: "%",
    x: Math.max(0, Math.min(100, nx * 100)),
    y: Math.max(0, Math.min(100, ny * 100)),
    width: Math.max(1, Math.min(100, nw * 100)),
    height: Math.max(1, Math.min(100, nh * 100)),
  };
}

function colorDist(
  data: Uint8ClampedArray,
  idx: number,
  r: number,
  g: number,
  b: number,
  a: number
): number {
  return Math.max(
    Math.abs(data[idx] - r),
    Math.abs(data[idx + 1] - g),
    Math.abs(data[idx + 2] - b),
    Math.abs(data[idx + 3] - a)
  );
}

/**
 * Conservative Smart Trim over an RGBA buffer.
 * Returns normalized CropRect in buffer coordinates, or null if no confident margin exists.
 */
export function computeSmartTrimBounds(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance = 12
): CropRect | null {
  if (width < 16 || height < 16) return null;

  const corners = [
    0,
    (width - 1) * 4,
    (height - 1) * width * 4,
    ((height - 1) * width + (width - 1)) * 4,
  ];

  // Use top-left corner as candidate background, verify at least 3 of 4 corners agree
  const refIdx = corners[0];
  const refR = data[refIdx];
  const refG = data[refIdx + 1];
  const refB = data[refIdx + 2];
  const refA = data[refIdx + 3];
  const isTransparentMargin = refA <= 10;

  let matchingCorners = 0;
  for (const idx of corners) {
    if (isTransparentMargin) {
      if (data[idx + 3] <= 10) matchingCorners += 1;
    } else if (colorDist(data, idx, refR, refG, refB, refA) <= tolerance) {
      matchingCorners += 1;
    }
  }
  if (matchingCorners < 3) return null;

  const isMarginPixel = (idx: number) =>
    isTransparentMargin
      ? data[idx + 3] <= 10
      : colorDist(data, idx, refR, refG, refB, refA) <= tolerance;

  const rowIsMargin = (y: number) => {
    let nonMargin = 0;
    const maxOutliers = Math.floor(width * 0.01);
    const rowStart = y * width * 4;
    for (let x = 0; x < width; x += 1) {
      if (!isMarginPixel(rowStart + x * 4)) {
        nonMargin += 1;
        if (nonMargin > maxOutliers) return false;
      }
    }
    return true;
  };

  const colIsMargin = (x: number, top: number, bottom: number) => {
    let nonMargin = 0;
    const span = bottom - top + 1;
    const maxOutliers = Math.floor(span * 0.01);
    for (let y = top; y <= bottom; y += 1) {
      if (!isMarginPixel((y * width + x) * 4)) {
        nonMargin += 1;
        if (nonMargin > maxOutliers) return false;
      }
    }
    return true;
  };

  let top = 0;
  while (top < height - 1 && rowIsMargin(top)) top += 1;

  let bottom = height - 1;
  while (bottom > top && rowIsMargin(bottom)) bottom -= 1;

  let left = 0;
  while (left < width - 1 && colIsMargin(left, top, bottom)) left += 1;

  let right = width - 1;
  while (right > left && colIsMargin(right, top, bottom)) right -= 1;

  const cropW = right - left + 1;
  const cropH = bottom - top + 1;

  // Conservative guard: skip if blank/over-trimmed (<20% remaining) or negligible (<2% trimmed)
  if (cropW < width * 0.2 || cropH < height * 0.2) return null;
  if (top < height * 0.01 && height - 1 - bottom < height * 0.01 && left < width * 0.01 && width - 1 - right < width * 0.01) {
    return null;
  }

  return { x: left, y: top, width: cropW, height: cropH };
}

export function detectSmartTrim(image: HTMLImageElement, tolerance = 12): CropRect | null {
  const natW = image.naturalWidth;
  const natH = image.naturalHeight;
  if (!natW || !natH) return null;

  const maxSample = 480;
  const scale = Math.min(1, maxSample / Math.max(natW, natH));
  const sampleW = Math.max(1, Math.round(natW * scale));
  const sampleH = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(image, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);
  const bounds = computeSmartTrimBounds(data, sampleW, sampleH, tolerance);
  if (!bounds) return null;

  return {
    x: Math.round(bounds.x / scale),
    y: Math.round(bounds.y / scale),
    width: Math.min(natW, Math.max(1, Math.round(bounds.width / scale))),
    height: Math.min(natH, Math.max(1, Math.round(bounds.height / scale))),
  };
}
