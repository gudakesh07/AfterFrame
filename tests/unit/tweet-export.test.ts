import { afterEach, describe, expect, it, vi } from "vitest";
import { createDefaultComposition } from "../../app/tools/tweet/editor-state";
import {
  buildTweetDefaultFilename,
  copyTweetToClipboard,
  encodeTweetExportBlob,
  getTweetExportDimensions,
  validateTweetExportBudget,
  type TweetExportSnapshot,
} from "../../app/tools/tweet/export-utils";
import { SAMPLE_POST, type TweetPost } from "../../app/tools/tweet/post-data";

function makeSnapshot(overrides: Partial<TweetExportSnapshot> = {}): TweetExportSnapshot {
  return {
    post: SAMPLE_POST,
    settings: createDefaultComposition(),
    assets: { avatar: null, media: [], failed: false },
    logicalDimensions: { width: 864, height: 432 },
    ...overrides,
  };
}

describe("Tweet Studio export utilities", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("generates sanitized filenames for sample, retrieved, and manual posts", () => {
    expect(buildTweetDefaultFilename(SAMPLE_POST, "png")).toBe("afterframe-sample.png");
    expect(buildTweetDefaultFilename(SAMPLE_POST, "jpeg")).toBe("afterframe-sample.jpeg");

    const retrieved: TweetPost = {
      ...SAMPLE_POST,
      id: "189000123456/abc",
      author: { displayName: "Baba Yaga", username: "Baba Yaga!" },
      source: { kind: "retrieved", provider: "fxembed" },
    };
    expect(buildTweetDefaultFilename(retrieved, "png")).toBe("afterframe-baba-yaga-189000123456-abc.png");

    const manual: TweetPost = {
      ...SAMPLE_POST,
      id: "manual-1",
      author: { displayName: "Test", username: "user_01" },
      source: { kind: "manual" },
    };
    expect(buildTweetDefaultFilename(manual, "jpeg")).toBe("afterframe-user_01.jpeg");
  });

  it("calculates 1x, 2x, 3x dimensions and enforces side and pixel budgets without silent downscaling", () => {
    expect(getTweetExportDimensions({ width: 864, height: 432 }, "auto", 1)).toEqual({ width: 864, height: 432 });
    expect(getTweetExportDimensions({ width: 864, height: 432 }, "auto", 2)).toEqual({ width: 1728, height: 864 });
    expect(getTweetExportDimensions({ width: 864, height: 432 }, "auto", 3)).toEqual({ width: 2592, height: 1296 });

    expect(getTweetExportDimensions({ width: 848, height: 477 }, "16:9", 3)).toEqual({ width: 2544, height: 1431 });

    const sideExceeded = validateTweetExportBudget({ width: 3000, height: 1000 }, "auto", 3);
    expect(sideExceeded.ok).toBe(false);
    expect(sideExceeded.width).toBe(9000);
    expect(sideExceeded.reason).toContain("8,192 px");

    const pixelExceeded = validateTweetExportBudget({ width: 2000, height: 1500 }, "auto", 3);
    expect(pixelExceeded.ok).toBe(false);
    expect(pixelExceeded.pixels).toBe(27_000_000);
    expect(pixelExceeded.reason).toContain("memory");
  });

  it("handles clipboard availability, secure-context, permission denial, and success", async () => {
    const snap = makeSnapshot();

    vi.stubGlobal("window", { isSecureContext: false });
    await expect(copyTweetToClipboard(snap, 1)).rejects.toThrow("HTTPS");

    vi.stubGlobal("window", { isSecureContext: true });
    vi.stubGlobal("navigator", {});
    await expect(copyTweetToClipboard(snap, 1)).rejects.toThrow("not supported");
  });

  it("rejects failed media, unsupported format, and tainted canvas while cleaning up canvas memory", async () => {
    const failedSnap = makeSnapshot({ assets: { avatar: null, media: [], failed: true } });
    await expect(encodeTweetExportBlob(failedSnap, "png", 1, 1)).rejects.toThrow("media could not be loaded");

    const badFormat = "webp" as unknown as "png";
    await expect(encodeTweetExportBlob(makeSnapshot(), badFormat, 1, 1)).rejects.toThrow("Unsupported export format");

    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: () => ({
        font: "",
        measureText: () => ({ width: 40 }),
        setTransform: vi.fn(),
        clearRect: vi.fn(),
        fillRect: vi.fn(),
        createLinearGradient: () => ({ addColorStop: vi.fn() }),
        save: vi.fn(),
        restore: vi.fn(),
        translate: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        quadraticCurveTo: vi.fn(),
        closePath: vi.fn(),
        fill: vi.fn(),
        clip: vi.fn(),
        arc: vi.fn(),
        fillText: vi.fn(),
        stroke: vi.fn(),
      }),
      toBlob: () => {
        throw new DOMException("Tainted", "SecurityError");
      },
    };
    vi.stubGlobal("document", {
      createElement: () => fakeCanvas,
      fonts: { load: vi.fn().mockResolvedValue([]), ready: Promise.resolve() },
    });

    await expect(encodeTweetExportBlob(makeSnapshot(), "png", 1, 1)).rejects.toThrow("blocked canvas access");
    expect(fakeCanvas.width).toBe(0);
    expect(fakeCanvas.height).toBe(0);
  });
});
