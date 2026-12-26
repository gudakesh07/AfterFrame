import { describe, expect, it } from "vitest";
import { createDefaultDocument } from "../../app/studio/editor-state";
import {
  buildDefaultFilename,
  getExportDimensions,
  normalizeExportFilename,
} from "../../app/studio/export-utils";
import type { ImageSource } from "../../app/studio/image-source";

function mockSource(name = "terminal-shot.webp", width = 640, height = 350): ImageSource {
  return {
    file: new File(["x"], name, { type: "image/webp" }),
    url: "blob:sample",
    image: { naturalWidth: width, naturalHeight: height } as HTMLImageElement,
  };
}

describe("Export filename and dimensions helpers", () => {
  it("computes predictable filenames for auto and platform presets", () => {
    const autoDoc = createDefaultDocument(mockSource("My Capture 01.png", 640, 350));
    expect(getExportDimensions(autoDoc, 1)).toEqual({ width: 704, height: 450 });
    expect(getExportDimensions(autoDoc, 2)).toEqual({ width: 1408, height: 900 });
    expect(buildDefaultFilename(autoDoc, "png", 1)).toBe("afterframe-my-capture-01-704x450.png");

    const xDoc = {
      ...autoDoc,
      canvas: { mode: "custom" as const, presetId: "x-post", width: 1600, height: 900 },
    };
    expect(buildDefaultFilename(xDoc, "png", 1)).toBe("afterframe-x-1600x900.png");
    expect(buildDefaultFilename(xDoc, "jpeg", 2)).toBe("afterframe-x-3200x1800.jpeg");
  });

  it("uses the effective raster dimensions in the default filename", () => {
    const doc = createDefaultDocument(mockSource("wide.png", 5000, 128));
    expect(getExportDimensions(doc, 1)).toEqual({ width: 5064, height: 228 });
    expect(getExportDimensions(doc, 2)).toEqual({ width: 8192, height: 369 });
    expect(buildDefaultFilename(doc, "png", 2)).toBe("afterframe-wide-8192x369.png");
  });

  it("normalizes user filenames and keeps target extension", () => {
    expect(normalizeExportFilename("  release/notes.jpg ", "webp")).toBe("release-notes.webp");
    expect(normalizeExportFilename("", "png")).toBe("afterframe-export.png");
    expect(normalizeExportFilename("   ", "png")).toBe("afterframe-export.png");
    expect(normalizeExportFilename("   ", "jpeg")).toBe("afterframe-export.jpeg");
    expect(normalizeExportFilename("   ", "webp")).toBe("afterframe-export.webp");
  });

  it("preserves dots in versioned filenames when changing export format", () => {
    expect(normalizeExportFilename("release.v2.png", "jpeg")).toBe("release.v2.jpeg");
    expect(normalizeExportFilename("release.v2.PNG", "jpeg")).toBe("release.v2.jpeg");
  });
});
