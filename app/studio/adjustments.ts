import type { AdjustmentsConfig, CropRect } from "./editor-state";

function clampByte(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

export function hasNonNeutralPixelAdjustments(adj: AdjustmentsConfig): boolean {
  return (
    adj.brightness !== 0 ||
    adj.contrast !== 0 ||
    adj.saturation !== 0 ||
    adj.exposure !== 0 ||
    adj.temperature !== 0 ||
    adj.highlights !== 0 ||
    adj.shadows !== 0 ||
    adj.sharpness !== 0 ||
    adj.grayscale !== 0
  );
}

export function hasAnyAdjustment(adj: AdjustmentsConfig): boolean {
  return hasNonNeutralPixelAdjustments(adj) || adj.blur !== 0;
}

/**
 * Pure RGBA pixel processing for unit tests, preview, and full-resolution export.
 */
export function applyPixelAdjustments(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  adj: AdjustmentsConfig
): void {
  const exposureMul = Math.pow(2, adj.exposure / 50);
  const brightnessOffset = (adj.brightness / 100) * 128;
  const contrastFactor = 1 + adj.contrast / 100;
  const satFactor = 1 + adj.saturation / 100;
  const tempShift = (adj.temperature / 100) * 42;
  const highlightsAmt = adj.highlights / 100;
  const shadowsAmt = adj.shadows / 100;
  const grayBlend = adj.grayscale / 100;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    if (adj.exposure !== 0) {
      r *= exposureMul;
      g *= exposureMul;
      b *= exposureMul;
    }

    if (adj.brightness !== 0) {
      r += brightnessOffset;
      g += brightnessOffset;
      b += brightnessOffset;
    }

    if (adj.contrast !== 0) {
      r = (r - 128) * contrastFactor + 128;
      g = (g - 128) * contrastFactor + 128;
      b = (b - 128) * contrastFactor + 128;
    }

    if (adj.highlights !== 0 || adj.shadows !== 0) {
      const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      const clampedLuma = Math.max(0, Math.min(1, luma));
      const delta =
        highlightsAmt * (clampedLuma * clampedLuma) * 70 +
        shadowsAmt * ((1 - clampedLuma) * (1 - clampedLuma)) * 70;
      r += delta;
      g += delta;
      b += delta;
    }

    if (adj.temperature !== 0) {
      r += tempShift;
      b -= tempShift;
    }

    if (adj.saturation !== 0 || adj.grayscale !== 0) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (adj.saturation !== 0) {
        r = lum + (r - lum) * satFactor;
        g = lum + (g - lum) * satFactor;
        b = lum + (b - lum) * satFactor;
      }
      if (adj.grayscale !== 0) {
        const grayLum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = r + (grayLum - r) * grayBlend;
        g = g + (grayLum - g) * grayBlend;
        b = b + (grayLum - b) * grayBlend;
      }
    }

    data[i] = clampByte(r);
    data[i + 1] = clampByte(g);
    data[i + 2] = clampByte(b);
  }

  if (adj.sharpness > 0 && width >= 3 && height >= 3) {
    const copy = new Uint8ClampedArray(data);
    const k = (adj.sharpness / 100) * 0.75;
    const stride = width * 4;

    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const idx = y * stride + x * 4;
        for (let c = 0; c < 3; c += 1) {
          const center = copy[idx + c];
          const neighbors =
            copy[idx - 4 + c] +
            copy[idx + 4 + c] +
            copy[idx - stride + c] +
            copy[idx + stride + c];
          data[idx + c] = clampByte(center * (1 + 4 * k) - neighbors * k);
        }
      }
    }
  }
}

let cachedWorkCanvas: HTMLCanvasElement | null = null;
let cachedWorkImage: CanvasImageSource | null = null;
let cachedWorkKey: string | null = null;

export function resetAdjustedSourceCache(): void {
  if (cachedWorkCanvas) {
    cachedWorkCanvas.width = 0;
    cachedWorkCanvas.height = 0;
    cachedWorkCanvas = null;
  }
  cachedWorkImage = null;
  cachedWorkKey = null;
}

export function createAdjustedSourceCanvas(
  image: CanvasImageSource,
  crop: CropRect,
  adjustments: AdjustmentsConfig,
  destW: number,
  destH: number
): HTMLCanvasElement {
  const targetW = Math.max(1, Math.round(destW));
  const targetH = Math.max(1, Math.round(destH));
  const key = [
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    targetW,
    targetH,
    adjustments.brightness,
    adjustments.contrast,
    adjustments.saturation,
    adjustments.exposure,
    adjustments.temperature,
    adjustments.highlights,
    adjustments.shadows,
    adjustments.sharpness,
    adjustments.grayscale,
  ].join("|");

  if (cachedWorkCanvas && cachedWorkImage === image && cachedWorkKey === key) {
    return cachedWorkCanvas;
  }

  const work = cachedWorkCanvas ?? document.createElement("canvas");
  if (work.width !== targetW) work.width = targetW;
  if (work.height !== targetH) work.height = targetH;

  const wctx = work.getContext("2d");
  if (!wctx) return work;

  wctx.clearRect(0, 0, targetW, targetH);
  wctx.drawImage(
    image,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    targetW,
    targetH
  );

  const imgData = wctx.getImageData(0, 0, targetW, targetH);
  applyPixelAdjustments(imgData.data, targetW, targetH, adjustments);
  wctx.putImageData(imgData, 0, 0);

  cachedWorkCanvas = work;
  cachedWorkImage = image;
  cachedWorkKey = key;
  return work;
}
