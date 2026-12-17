import { createAdjustedSourceCanvas, hasNonNeutralPixelAdjustments } from "./adjustments";
import type { EditorDocumentState, FrameConfig } from "./editor-state";

/**
 * Shared Canvas 2D rendering pipeline for live preview and export.
 *
 * Coordinate systems & rendering order:
 * 1. Source coordinates (0..naturalWidth, 0..naturalHeight): original decoded HTMLImageElement.
 * 2. Cropped & oriented coordinates (0..contentW, 0..contentH): crop rectangle + rotation/flip.
 * 3. Image adjustments + privacy masks applied in cropped-content space.
 * 4. Frame chrome (e.g. macOS titlebar height) wraps contentW × contentH -> framedW × framedH.
 * 5. Output canvas coordinates (0..outW, 0..outH):
 *    - Auto mode: framedW + padding * 2, framedH + padding * 2.
 *    - Custom mode: doc.canvas.width × doc.canvas.height with framed image centered.
 * 6. Background fills (0..outW, 0..outH), then framed card is drawn with shadow + rounded clip.
 */

const DEFAULT_BAR_HEIGHT = 36;
const BROWSER_BAR_HEIGHT = 42;

export function getFrameBarHeight(frame: FrameConfig): number {
  if (frame.preset === "frameless" || !frame.showTitleBar) return 0;
  if (frame.preset === "browser" && frame.showAddressBar) return BROWSER_BAR_HEIGHT;
  return DEFAULT_BAR_HEIGHT;
}

export function computeCompositionMetrics(doc: EditorDocumentState) {
  const crop = doc.crop ?? {
    x: 0,
    y: 0,
    width: doc.dimensions.width,
    height: doc.dimensions.height,
  };

  const swapped = doc.transform.rotation === 90 || doc.transform.rotation === 270;
  const contentWidth = Math.max(1, swapped ? crop.height : crop.width);
  const contentHeight = Math.max(1, swapped ? crop.width : crop.height);
  const barHeight = getFrameBarHeight(doc.frame);
  const framedWidth = contentWidth;
  const framedHeight = contentHeight + barHeight;
  const padX = Math.max(0, doc.composition.linkPadding ? doc.composition.padding : doc.composition.paddingX);
  const padY = Math.max(0, doc.composition.linkPadding ? doc.composition.padding : doc.composition.paddingY);

  const outputWidth =
    doc.canvas.mode === "custom" ? Math.max(1, doc.canvas.width) : framedWidth + padX * 2;
  const outputHeight =
    doc.canvas.mode === "custom" ? Math.max(1, doc.canvas.height) : framedHeight + padY * 2;

  const availableW = Math.max(1, outputWidth - padX * 2);
  const availableH = Math.max(1, outputHeight - padY * 2);
  const baseFit =
    doc.canvas.mode === "custom" ? Math.min(availableW / framedWidth, availableH / framedHeight) : 1;
  const fitScale = baseFit * Math.max(0.5, Math.min(1.2, doc.composition.scale));

  const drawW = framedWidth * fitScale;
  const drawH = framedHeight * fitScale;
  const freeW = Math.max(0, outputWidth - padX * 2 - drawW);
  const freeH = Math.max(0, outputHeight - padY * 2 - drawH);
  const alignFactorX = doc.composition.alignX === "left" ? 0 : doc.composition.alignX === "right" ? 1 : 0.5;
  const alignFactorY = doc.composition.alignY === "top" ? 0 : doc.composition.alignY === "bottom" ? 1 : 0.5;
  const cardX = padX + freeW * alignFactorX;
  const cardY = padY + freeH * alignFactorY;
  const scaledBarH = barHeight * fitScale;
  const scaledContentW = contentWidth * fitScale;
  const scaledContentH = contentHeight * fitScale;

  return {
    crop,
    contentWidth,
    contentHeight,
    barHeight,
    framedWidth,
    framedHeight,
    padX,
    padY,
    outputWidth,
    outputHeight,
    fitScale,
    drawW,
    drawH,
    cardX,
    cardY,
    scaledBarH,
    scaledContentW,
    scaledContentH,
  };
}

function safeCanvasColor(value: string, fallback: string): string {
  if (!value) return fallback;
  if (typeof CSS !== "undefined" && typeof CSS.supports === "function") {
    return CSS.supports("color", value) ? value : fallback;
  }
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(value) ? value : fallback;
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  doc: EditorDocumentState,
  outputWidth: number,
  outputHeight: number
) {
  const bg = doc.background;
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

function drawRoundedRect(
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

export function renderComposition(
  canvas: HTMLCanvasElement,
  doc: EditorDocumentState,
  options: {
    maxPreviewSide?: number;
    bypassAdjustments?: boolean;
    exportScale?: number;
    fillTransparentWith?: string;
  } = {}
): { outputWidth: number; outputHeight: number; previewScale: number } {
  const metrics = computeCompositionMetrics(doc);
  const {
    outputWidth,
    outputHeight,
    crop,
    fitScale,
    drawW,
    drawH,
    cardX,
    cardY,
    scaledBarH,
    scaledContentW,
    scaledContentH,
  } = metrics;

  const { width: targetWidth, height: targetHeight, scale: previewScale } = getCompositionRasterSize(
    outputWidth,
    outputHeight,
    options.exportScale ?? 1,
    options.maxPreviewSide ?? Infinity,
  );

  if (canvas.width !== targetWidth) canvas.width = targetWidth;
  if (canvas.height !== targetHeight) canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    if (options.exportScale !== undefined) throw new Error("Could not render the export in this browser.");
    return { outputWidth, outputHeight, previewScale };
  }

  ctx.save();
  ctx.scale(previewScale, previewScale);

  // 1. Background rendering (in full output canvas coordinates)
  drawBackground(ctx, doc, outputWidth, outputHeight);
  if (doc.background.type === "transparent" && options.fillTransparentWith) {
    ctx.fillStyle = options.fillTransparentWith;
    ctx.fillRect(0, 0, outputWidth, outputHeight);
  }

  // 2. Placement radius from shared metrics
  const radius = doc.composition.cornerRadius * fitScale;

  // 3. Drop shadow pass
  if (doc.composition.shadowEnabled && doc.composition.shadowIntensity > 0) {
    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, drawW, drawH, radius);
    ctx.shadowColor = `rgba(25, 31, 40, ${doc.composition.shadowIntensity})`;
    ctx.shadowBlur = doc.composition.shadowBlur;
    ctx.shadowOffsetY = doc.composition.shadowOffsetY;
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();
  }

  // 4. Rounded frame + image clip
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, drawW, drawH, radius);
  ctx.clip();

  const contentY = cardY + scaledBarH;

  // 5. Frame chrome
  const { frame } = doc;
  const isDark = frame.appearance === "dark";
  if (frame.preset !== "frameless" && frame.showTitleBar && scaledBarH > 0) {
    const defaultBarBg =
      frame.preset === "terminal"
        ? isDark
          ? "#1d2128"
          : "#f2efe9"
        : isDark
          ? "#23262d"
          : "#fbf8f3";
    ctx.fillStyle = frame.customBarColor || defaultBarBg;
    ctx.fillRect(cardX, cardY, drawW, scaledBarH);

    ctx.fillStyle = isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(37, 44, 54, 0.08)";
    ctx.fillRect(cardX, cardY + scaledBarH - 1, drawW, 1);

    const midY = cardY + scaledBarH / 2;
    const textColor = isDark ? "rgba(255, 250, 242, 0.78)" : "rgba(37, 44, 54, 0.72)";
    const mutedColor = isDark ? "rgba(255, 250, 242, 0.48)" : "rgba(37, 44, 54, 0.48)";

    if (frame.preset === "macos-light" || frame.preset === "macos-dark" || frame.preset === "terminal") {
      if (frame.showControls) {
        const dotR = Math.max(3, 4.5 * fitScale);
        const startX = cardX + 16 * fitScale;
        const mono = isDark ? "rgba(255, 255, 255, 0.28)" : "rgba(37, 44, 54, 0.25)";
        const dotColors = frame.monochromeControls ? [mono, mono, mono] : ["#e06c60", "#dfb154", "#6ea877"];
        dotColors.forEach((color, idx) => {
          ctx.beginPath();
          ctx.arc(startX + idx * 14 * fitScale, midY, dotR, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
        });
      }

      const label = frame.preset === "terminal" ? `>_ ${frame.title || "terminal"}` : frame.title;
      if (label) {
        ctx.fillStyle = textColor;
        ctx.font =
          frame.preset === "terminal"
            ? `500 ${Math.max(10, Math.round(11.5 * fitScale))}px ui-monospace, monospace`
            : `500 ${Math.max(10, Math.round(12 * fitScale))}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, cardX + drawW / 2, midY, Math.max(40, drawW - 120 * fitScale));
      }
    } else if (frame.preset === "windows-light" || frame.preset === "windows-dark") {
      if (frame.title) {
        ctx.fillStyle = textColor;
        ctx.font = `500 ${Math.max(10, Math.round(12 * fitScale))}px system-ui, sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(frame.title, cardX + 14 * fitScale, midY, Math.max(40, drawW - 110 * fitScale));
      }

      if (frame.showControls) {
        ctx.strokeStyle = textColor;
        ctx.lineWidth = Math.max(1, 1.3 * fitScale);
        const s = 4 * fitScale;
        const closeX = cardX + drawW - 18 * fitScale;
        const maxX = closeX - 24 * fitScale;
        const minX = maxX - 24 * fitScale;

        // Minimize
        ctx.beginPath();
        ctx.moveTo(minX - s, midY);
        ctx.lineTo(minX + s, midY);
        ctx.stroke();

        // Maximize
        ctx.strokeRect(maxX - s, midY - s, s * 2, s * 2);

        // Close
        ctx.beginPath();
        ctx.moveTo(closeX - s, midY - s);
        ctx.lineTo(closeX + s, midY + s);
        ctx.moveTo(closeX + s, midY - s);
        ctx.lineTo(closeX - s, midY + s);
        ctx.stroke();
      }
    } else if (frame.preset === "browser") {
      let leftOffset = 16 * fitScale;
      if (frame.showControls) {
        const dotR = Math.max(3, 4 * fitScale);
        const mono = isDark ? "rgba(255, 255, 255, 0.28)" : "rgba(37, 44, 54, 0.25)";
        const dotColors = frame.monochromeControls ? [mono, mono, mono] : ["#e06c60", "#dfb154", "#6ea877"];
        dotColors.forEach((color, idx) => {
          ctx.beginPath();
          ctx.arc(cardX + leftOffset + idx * 12 * fitScale, midY, dotR, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
        });
        leftOffset += 46 * fitScale;
      }

      if (frame.showNavControls) {
        ctx.strokeStyle = mutedColor;
        ctx.lineWidth = Math.max(1, 1.4 * fitScale);
        const chev = 3.5 * fitScale;
        const backX = cardX + leftOffset;
        const fwdX = backX + 14 * fitScale;
        ctx.beginPath();
        ctx.moveTo(backX + chev, midY - chev);
        ctx.lineTo(backX, midY);
        ctx.lineTo(backX + chev, midY + chev);
        ctx.moveTo(fwdX - chev, midY - chev);
        ctx.lineTo(fwdX, midY);
        ctx.lineTo(fwdX - chev, midY + chev);
        ctx.stroke();
        leftOffset += 30 * fitScale;
      }

      if (frame.showAddressBar) {
        const barW = Math.min(drawW * 0.56, Math.max(80, drawW - leftOffset - 24 * fitScale));
        const barH = Math.max(16, scaledBarH * 0.58);
        const barX = Math.max(cardX + leftOffset, cardX + (drawW - barW) / 2);
        const barY = midY - barH / 2;

        ctx.save();
        drawRoundedRect(ctx, barX, barY, barW, barH, barH / 2);
        ctx.fillStyle = isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(37, 44, 54, 0.06)";
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = textColor;
        ctx.font = `500 ${Math.max(9, Math.round(11 * fitScale))}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(frame.browserUrl || "afterframe.app", barX + barW / 2, midY, Math.max(24, barW - 18 * fitScale));
      }
    }
  }

  // 6. Oriented & cropped original image with adjustments
  ctx.save();
  const centerX = cardX + scaledContentW / 2;
  const centerY = contentY + scaledContentH / 2;
  ctx.translate(centerX, centerY);
  ctx.rotate((doc.transform.rotation * Math.PI) / 180);
  ctx.scale(doc.transform.flipHorizontal ? -1 : 1, doc.transform.flipVertical ? -1 : 1);

  const destW = (doc.transform.rotation === 90 || doc.transform.rotation === 270 ? scaledContentH : scaledContentW);
  const destH = (doc.transform.rotation === 90 || doc.transform.rotation === 270 ? scaledContentW : scaledContentH);

  if (!options.bypassAdjustments && doc.adjustments.blur > 0) {
    ctx.filter = `blur(${doc.adjustments.blur * fitScale}px)`;
  }

  let drawSource: CanvasImageSource = doc.source.image;
  let drawSrcX = crop.x;
  let drawSrcY = crop.y;
  let drawSrcW = crop.width;
  let drawSrcH = crop.height;

  if (!options.bypassAdjustments && hasNonNeutralPixelAdjustments(doc.adjustments)) {
    const adjusted = createAdjustedSourceCanvas(
      doc.source.image,
      crop,
      doc.adjustments,
      destW * previewScale,
      destH * previewScale
    );
    drawSource = adjusted;
    drawSrcX = 0;
    drawSrcY = 0;
    drawSrcW = adjusted.width;
    drawSrcH = adjusted.height;
  }

  ctx.drawImage(drawSource, drawSrcX, drawSrcY, drawSrcW, drawSrcH, -destW / 2, -destH / 2, destW, destH);

  // 7. Privacy masks inside the cropped/rotated/flipped screenshot coordinate space
  if (doc.privacyMasks.length > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-destW / 2, -destH / 2, destW, destH);
    ctx.clip();

    for (const mask of doc.privacyMasks) {
      const mx = -destW / 2 + ((mask.x - crop.x) / crop.width) * destW;
      const my = -destH / 2 + ((mask.y - crop.y) / crop.height) * destH;
      const mw = (mask.width / crop.width) * destW;
      const mh = (mask.height / crop.height) * destH;
      if (mw <= 0 || mh <= 0) continue;

      if (mask.mode === "solid") {
        ctx.fillStyle = mask.color || "#1c2026";
        ctx.fillRect(mx, my, mw, mh);
      } else if (mask.mode === "blur") {
        ctx.save();
        ctx.beginPath();
        ctx.rect(mx, my, mw, mh);
        ctx.clip();
        ctx.filter = `blur(${Math.max(2, mask.intensity * fitScale)}px)`;
        ctx.drawImage(drawSource, drawSrcX, drawSrcY, drawSrcW, drawSrcH, -destW / 2, -destH / 2, destW, destH);
        ctx.restore();
      } else {
        // Pixelate via downscaled intermediate canvas in cropped coordinates
        const sx = drawSrcX + ((mask.x - crop.x) / crop.width) * drawSrcW;
        const sy = drawSrcY + ((mask.y - crop.y) / crop.height) * drawSrcH;
        const sw = Math.max(1, (mask.width / crop.width) * drawSrcW);
        const sh = Math.max(1, (mask.height / crop.height) * drawSrcH);
        const block = Math.max(4, mask.intensity * fitScale);
        const tiny = document.createElement("canvas");
        tiny.width = Math.max(1, Math.round(mw / block));
        tiny.height = Math.max(1, Math.round(mh / block));
        const tctx = tiny.getContext("2d");
        if (tctx) {
          tctx.drawImage(drawSource, sx, sy, sw, sh, 0, 0, tiny.width, tiny.height);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(tiny, 0, 0, tiny.width, tiny.height, mx, my, mw, mh);
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }

  ctx.restore();

  ctx.restore();

  // 8. Optional outer frame border
  if (frame.showBorder) {
    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, drawW, drawH, radius);
    ctx.strokeStyle =
      frame.borderColor || (isDark ? "rgba(255, 255, 255, 0.14)" : "rgba(37, 44, 54, 0.14)");
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  return { outputWidth, outputHeight, previewScale };
}
