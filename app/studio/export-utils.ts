import type { EditorDocumentState } from "./editor-state";
import { computeCompositionMetrics, getCompositionRasterSize, renderComposition } from "./renderer";

export const MAX_EXPORT_SIDE = 8192;

export type ExportFormat = "png" | "jpeg" | "webp";

const FORMAT_MIME: Record<ExportFormat, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

const PRESET_SLUGS: Record<string, string> = {
  "x-post": "x",
  "ig-square": "ig-square",
  "ig-portrait": "ig-portrait",
  "ig-story": "ig-story",
  "yt-thumb": "youtube",
  "li-post": "linkedin",
};

export function getExportDimensions(doc: EditorDocumentState, scale: 1 | 2) {
  const { outputWidth, outputHeight } = computeCompositionMetrics(doc);
  const { width, height } = getCompositionRasterSize(outputWidth, outputHeight, scale, MAX_EXPORT_SIDE);
  return { width, height };
}

export function buildDefaultFilename(
  doc: EditorDocumentState,
  format: ExportFormat,
  scale: 1 | 2
): string {
  const { width, height } = getExportDimensions(doc, scale);
  const presetSlug = PRESET_SLUGS[doc.canvas.presetId];
  const fileStem = doc.source.file.name
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "");
  const label = presetSlug || fileStem || "screenshot";
  return `afterframe-${label}-${width}x${height}.${format}`;
}

export function normalizeExportFilename(raw: string, format: ExportFormat): string {
  const clean = raw.trim().replace(/[\\/]/g, "-");
  const base = clean.replace(/\.(png|jpe?g|webp)$/i, "") || "afterframe-export";
  return `${base}.${format}`;
}

export function getSupportedExportFormats(): ExportFormat[] {
  const formats: ExportFormat[] = ["png", "jpeg"];
  if (typeof document === "undefined") return ["png", "jpeg", "webp"];
  try {
    const probe = document.createElement("canvas");
    probe.width = 1;
    probe.height = 1;
    if (probe.toDataURL("image/webp").startsWith("data:image/webp")) {
      formats.push("webp");
    }
  } catch {
    // WebP unavailable; keep PNG and JPEG
  }
  return formats;
}

export async function encodeCompositionBlob(
  doc: EditorDocumentState,
  format: ExportFormat,
  scale: 1 | 2,
  quality: number
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  try {
    renderComposition(canvas, doc, {
      exportScale: scale,
      maxPreviewSide: MAX_EXPORT_SIDE,
      fillTransparentWith: format === "jpeg" ? "#ffffff" : undefined,
    });

    const mime = FORMAT_MIME[format];
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, mime, format === "png" ? undefined : quality);
    });
    if (!blob || blob.type !== mime) {
      throw new Error(`Could not encode ${format.toUpperCase()} image in this browser.`);
    }
    return blob;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyCompositionToClipboard(
  doc: EditorDocumentState,
  scale: 1 | 2
): Promise<void> {
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    throw new Error("Clipboard image copy is not supported in this browser. Use Download instead.");
  }
  const pngBlob = encodeCompositionBlob(doc, "png", scale, 1);
  // Start the write within the click's user activation, while the PNG is encoding.
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
  } catch {
    throw new Error("Couldn’t copy the image to the clipboard. Use Download instead.");
  } finally {
    await pngBlob.catch(() => {});
  }
}
