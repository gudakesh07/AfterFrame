import type { BackgroundConfig } from "./editor-state";

function safeCanvasColor(value: string, fallback: string): string {
  if (!value) return fallback;
  if (typeof CSS !== "undefined" && typeof CSS.supports === "function") {
    return CSS.supports("color", value) ? value : fallback;
  }
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(value) ? value : fallback;
}

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  bg: BackgroundConfig,
  outputWidth: number,
  outputHeight: number
) {
  ctx.clearRect(0, 0, outputWidth, outputHeight);
  if (bg.type === "transparent") return;

  if (bg.type === "gradient") {
    const rad = ((bg.angle - 90) * Math.PI) / 180;
    const cx = outputWidth / 2;
    const cy = outputHeight / 2;
    const halfSpan = (Math.abs(outputWidth * Math.cos(rad)) + Math.abs(outputHeight * Math.sin(rad))) / 2;
    const dx = Math.cos(rad) * halfSpan;
    const dy = Math.sin(rad) * halfSpan;
    const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    grad.addColorStop(0, safeCanvasColor(bg.value, "#e4ebf2"));
    grad.addColorStop(1, safeCanvasColor(bg.secondaryValue || bg.value, "#cfd9e5"));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, outputWidth, outputHeight);
    return;
  }

  if ((bg.type === "artwork" || bg.type === "custom") && bg.image) {
    const imgW = bg.image.naturalWidth || 1;
    const imgH = bg.image.naturalHeight || 1;
    const scale =
      bg.fit === "contain"
        ? Math.min(outputWidth / imgW, outputHeight / imgH)
        : Math.max(outputWidth / imgW, outputHeight / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;
    const drawX = (outputWidth - drawW) * (bg.positionX / 100);
    const drawY = (outputHeight - drawH) * (bg.positionY / 100);

    ctx.save();
    ctx.fillStyle = "#e4ebf2";
    ctx.fillRect(0, 0, outputWidth, outputHeight);
    if (bg.blur > 0) ctx.filter = `blur(${bg.blur}px)`;
    const bleed = bg.blur > 0 ? bg.blur * 2 : 0;
    ctx.drawImage(bg.image, drawX - bleed, drawY - bleed, drawW + bleed * 2, drawH + bleed * 2);
    ctx.restore();
    return;
  }

  ctx.fillStyle = safeCanvasColor(bg.value, "#dce4ed");
  ctx.fillRect(0, 0, outputWidth, outputHeight);
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function getCompositionRasterSize(
  outputWidth: number,
  outputHeight: number,
  scale: number,
  maxSide: number,
) {
  const rasterScale = Math.min(scale, maxSide / Math.max(outputWidth, outputHeight));
  return {
    width: Math.max(1, Math.round(outputWidth * rasterScale)),
    height: Math.max(1, Math.round(outputHeight * rasterScale)),
    scale: rasterScale,
  };
}
