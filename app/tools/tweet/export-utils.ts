import { normalizeExportFilename, triggerBlobDownload, type ExportFormat } from "../../studio/export-utils";
import type { Dimensions } from "./card-layout";
import { TWEET_RATIOS, type TweetCompositionSettings } from "./editor-state";
import type { TweetAssets } from "./media";
import type { TweetPost } from "./post-data";
import { loadTweetFonts, renderTweetComposition } from "./renderer";

export type TweetExportFormat = Extract<ExportFormat, "png" | "jpeg">;
export type TweetExportScale = 1 | 2 | 3;

export const TWEET_EXPORT_FORMATS: readonly TweetExportFormat[] = ["png", "jpeg"];
export const TWEET_EXPORT_SCALES: readonly TweetExportScale[] = [1, 2, 3];
export const DEFAULT_JPEG_QUALITY = 0.9;
export const MAX_TWEET_EXPORT_SIDE = 8192;
export const MAX_TWEET_EXPORT_PIXELS = 24_000_000;

const FORMAT_MIME: Record<TweetExportFormat, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
};

export interface TweetExportBudget {
  ok: boolean;
  width: number;
  height: number;
  pixels: number;
  estimatedBytes: number;
  reason?: string;
}

function sanitizeSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function buildTweetDefaultFilename(post: TweetPost, format: TweetExportFormat): string {
  if (post.source.kind === "sample") {
    return `afterframe-sample.${format}`;
  }
  const username = sanitizeSlug(post.author.username) || "post";
  const postId = sanitizeSlug(post.id);
  if (post.source.kind === "retrieved" && postId) {
    return `afterframe-${username}-${postId}.${format}`;
  }
  return `afterframe-${username}.${format}`;
}

export function getTweetExportDimensions(
  logical: Dimensions,
  ratio: TweetCompositionSettings["ratio"],
  scale: TweetExportScale,
): Dimensions {
  if (ratio !== "auto") {
    const [w, h] = TWEET_RATIOS[ratio];
    const units = Math.max(1, Math.floor((logical.width / w) * scale));
    return { width: units * w, height: units * h };
  }
  return {
    width: Math.max(1, Math.round(logical.width * scale)),
    height: Math.max(1, Math.round(logical.height * scale)),
  };
}

export function validateTweetExportBudget(
  logical: Dimensions,
  ratio: TweetCompositionSettings["ratio"],
  scale: TweetExportScale,
): TweetExportBudget {
  const { width, height } = getTweetExportDimensions(logical, ratio, scale);
  const pixels = width * height;
  const estimatedBytes = pixels * 4;
  if (width > MAX_TWEET_EXPORT_SIDE || height > MAX_TWEET_EXPORT_SIDE) {
    return {
      ok: false,
      width,
      height,
      pixels,
      estimatedBytes,
      reason: `${width} × ${height} px exceeds the ${MAX_TWEET_EXPORT_SIDE.toLocaleString("en")} px side limit. Choose a lower resolution.`,
    };
  }
  if (pixels > MAX_TWEET_EXPORT_PIXELS) {
    const mb = Math.round(estimatedBytes / (1024 * 1024));
    return {
      ok: false,
      width,
      height,
      pixels,
      estimatedBytes,
      reason: `${width} × ${height} px (~${mb} MB raw canvas) exceeds safe browser memory limits. Choose a lower resolution.`,
    };
  }
  return { ok: true, width, height, pixels, estimatedBytes };
}

export interface TweetExportSnapshot {
  post: TweetPost;
  settings: TweetCompositionSettings;
  assets: TweetAssets;
  logicalDimensions: Dimensions;
}

export async function encodeTweetExportBlob(
  snapshot: TweetExportSnapshot,
  format: TweetExportFormat,
  scale: TweetExportScale,
  quality: number,
  loadArtwork?: (src: string) => Promise<HTMLImageElement>,
): Promise<Blob> {
  if (!TWEET_EXPORT_FORMATS.includes(format)) {
    throw new Error(`Unsupported export format: ${String(format).toUpperCase()}.`);
  }
  if (snapshot.assets.failed) {
    throw new Error("Some post media could not be loaded for export. Reload the sample and try again.");
  }
  const budget = validateTweetExportBudget(snapshot.logicalDimensions, snapshot.settings.ratio, scale);
  if (!budget.ok) {
    throw new Error(budget.reason);
  }

  let resolvedSettings = snapshot.settings;
  if (resolvedSettings.background.type === "artwork" && !resolvedSettings.background.image) {
    if (!loadArtwork || !resolvedSettings.background.imageUrl) {
      throw new Error("The selected background artwork is missing. Reselect a background and try again.");
    }
    const image = await loadArtwork(resolvedSettings.background.imageUrl).catch(() => {
      throw new Error("The selected background artwork could not be loaded for export.");
    });
    resolvedSettings = {
      ...resolvedSettings,
      background: { ...resolvedSettings.background, image },
    };
  }

  await loadTweetFonts();

  const canvas = document.createElement("canvas");
  try {
    renderTweetComposition(canvas, snapshot.post, resolvedSettings, snapshot.assets, {
      scale,
      maxSide: MAX_TWEET_EXPORT_SIDE,
      fillTransparentWith: format === "jpeg" ? "#ffffff" : undefined,
    });

    const mime = FORMAT_MIME[format];
    let blob: Blob | null = null;
    try {
      blob = await new Promise<Blob | null>((resolve, reject) => {
        try {
          canvas.toBlob(resolve, mime, format === "png" ? undefined : quality);
        } catch (error) {
          reject(error);
        }
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "SecurityError") {
        throw new Error("Export failed because a media asset blocked canvas access.");
      }
      throw new Error(`Could not encode ${format.toUpperCase()} image in this browser.`);
    }

    if (!blob || blob.type !== mime) {
      throw new Error(`Could not encode ${format.toUpperCase()} image in this browser.`);
    }
    return blob;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function copyTweetToClipboard(
  snapshot: TweetExportSnapshot,
  scale: TweetExportScale,
  loadArtwork?: (src: string) => Promise<HTMLImageElement>,
): Promise<void> {
  if (typeof window !== "undefined" && !window.isSecureContext) {
    throw new Error("Clipboard image copy requires a secure (HTTPS) connection. Use Download instead.");
  }
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    throw new Error("Clipboard image copy is not supported in this browser. Use Download instead.");
  }

  const pngPromise = encodeTweetExportBlob(snapshot, "png", scale, 1, loadArtwork);
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": pngPromise })]);
  } catch (error) {
    void pngPromise.catch(() => {});
    if (error instanceof DOMException && error.name === "NotAllowedError") {
      throw new Error("Clipboard permission was denied. Allow clipboard access or use Download instead.");
    }
    if (error instanceof Error && error.message && !error.message.includes("ClipboardItem")) {
      throw error;
    }
    throw new Error("Couldn’t copy the image to the clipboard. Use Download instead.");
  }
}

export { normalizeExportFilename, triggerBlobDownload };
