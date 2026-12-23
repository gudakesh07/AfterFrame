import { drawBackground, drawRoundedRect, getCompositionRasterSize } from "../../studio/canvas-primitives";
import { TWEET_RATIOS, type TweetCompositionSettings } from "./editor-state";
import { layoutTweetCard, TWEET_AVATAR_SIZE, TWEET_FONTS, TWEET_LINE_HEIGHTS } from "./card-layout";
import type { TweetAssets } from "./media";
import type { TweetPost } from "./post-data";

export async function loadTweetFonts() {
  await Promise.all([document.fonts.load(TWEET_FONTS.author), document.fonts.load(TWEET_FONTS.body)]);
  await document.fonts.ready;
}

export function renderTweetComposition(
  canvas: HTMLCanvasElement,
  post: TweetPost,
  settings: TweetCompositionSettings,
  assets: TweetAssets,
  { scale = 1, maxSide = 1800, fillTransparentWith }: { scale?: number; maxSide?: number; fillTransparentWith?: string } = {},
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas rendering is unavailable in this browser.");
  const layout = layoutTweetCard(ctx, post, settings, assets.media.map(image => ({ width: image.naturalWidth, height: image.naturalHeight })));
  let raster = getCompositionRasterSize(layout.width, layout.height, scale, maxSide);
  if (settings.ratio !== "auto") {
    const [w, h] = TWEET_RATIOS[settings.ratio];
    const units = Math.max(1, Math.floor(Math.min(layout.width / w * scale, maxSide / Math.max(w, h))));
    raster = { width: units * w, height: units * h, scale: units * w / layout.width };
  }
  canvas.width = raster.width;
  canvas.height = raster.height;
  if (canvas.width !== raster.width || canvas.height !== raster.height) {
    throw new Error("Could not allocate an export canvas at this resolution. Try a lower resolution.");
  }
  ctx.setTransform(raster.scale, 0, 0, raster.scale, 0, 0);
  ctx.imageSmoothingQuality = "high";
  drawBackground(ctx, settings.background, layout.width, layout.height);
  if (settings.background.type === "transparent" && fillTransparentWith) {
    ctx.fillStyle = fillTransparentWith;
    ctx.fillRect(0, 0, layout.width, layout.height);
  }

  const dark = settings.appearance === "dark";
  const ink = dark ? "#f3ebe3" : "#22292b";
  const muted = dark ? "#bbb0a9" : "#596c7d";
  const surface = dark ? "#282624" : "#fffefa";
  ctx.save();
  ctx.translate(layout.cardX, layout.cardY);
  drawRoundedRect(ctx, 0, 0, layout.cardWidth, layout.cardHeight, settings.cornerRadius);
  if (settings.shadow.enabled) {
    ctx.shadowColor = `rgba(25, 31, 40, ${settings.shadow.opacity})`;
    // Keep the shadow inside even the smallest padding preset.
    const offset = Math.min(settings.shadow.offsetY, settings.padding / 3);
    const blur = Math.min(settings.shadow.blur, (settings.padding - offset) / 2);
    ctx.shadowBlur = blur * raster.scale;
    ctx.shadowOffsetY = offset * raster.scale;
  }
  ctx.fillStyle = surface;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.clip();

  const { inset } = layout;
  ctx.save();
  ctx.beginPath();
  const avatarRadius = TWEET_AVATAR_SIZE / 2;
  ctx.arc(inset + avatarRadius, inset + avatarRadius, avatarRadius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = dark ? "#494143" : "#e4ebf2";
  ctx.fillRect(inset, inset, TWEET_AVATAR_SIZE, TWEET_AVATAR_SIZE);
  if (assets.avatar) {
    const avatar = assets.avatar;
    const size = Math.min(avatar.naturalWidth, avatar.naturalHeight);
    ctx.drawImage(avatar, (avatar.naturalWidth - size) / 2, (avatar.naturalHeight - size) / 2, size, size, inset, inset, TWEET_AVATAR_SIZE, TWEET_AVATAR_SIZE);
  }
  ctx.restore();

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const writeLines = (lines: string[], font: string, color: string, x: number, y: number, lineHeight: number) => {
    ctx.font = font;
    ctx.fillStyle = color;
    lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  };
  writeLines(layout.name, TWEET_FONTS.author, ink, layout.authorX, inset + 1, TWEET_LINE_HEIGHTS.author);
  if (post.source.kind === "retrieved" && post.author.verification?.verified) {
    const lastNameLine = layout.name[layout.name.length - 1];
    const x = layout.authorX + ctx.measureText(lastNameLine).width + 11;
    const y = inset + (layout.name.length - 1) * TWEET_LINE_HEIGHTS.author + 13;
    ctx.fillStyle = "#3979a8";
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.8; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x - 1, y + 3); ctx.lineTo(x + 4, y - 3); ctx.stroke();
  }
  writeLines(layout.username, TWEET_FONTS.username, muted, layout.authorX, inset + 1 + layout.name.length * TWEET_LINE_HEIGHTS.author, TWEET_LINE_HEIGHTS.username);
  ctx.font = TWEET_FONTS.attribution;
  ctx.fillStyle = muted;
  ctx.textAlign = "right";
  ctx.fillText(layout.attribution, layout.cardWidth - inset, inset + 4);
  ctx.textAlign = "left";
  ctx.font = TWEET_FONTS.body;
  ctx.fillStyle = ink;
  layout.body.forEach((line, index) => ctx.fillText(line, inset, layout.bodyPositions[index]));

  layout.images.forEach((rect, index) => {
    ctx.save();
    drawRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 12);
    ctx.clip();
    ctx.drawImage(assets.media[index], rect.x, rect.y, rect.width, rect.height);
    ctx.restore();
  });
  if (layout.footer.length) {
    ctx.strokeStyle = dark ? "#494143" : "#e6dfd7";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(inset, layout.footerY - 12); ctx.lineTo(layout.cardWidth - inset, layout.footerY - 12); ctx.stroke();
    writeLines(layout.footer, TWEET_FONTS.metadata, muted, inset, layout.footerY, 25);
  }
  ctx.restore();
  return { width: layout.width, height: layout.height, rasterScale: raster.scale, cardHeight: layout.cardHeight };
}
