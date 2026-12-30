import { describe, expect, it } from "vitest";
import {
  CANVAS_PRESETS,
  clampCanvasDimension,
  MAX_CANVAS_SIDE,
  MIN_CANVAS_SIDE,
} from "../../app/studio/canvas-presets";
import {
  applyFramePreset,
  createDefaultDocument,
  editorHistoryReducer,
  initialHistoryState,
} from "../../app/studio/editor-state";
import { computeCompositionMetrics } from "../../app/studio/renderer";
import { applyStylePreset, STYLE_PRESETS } from "../../app/studio/style-presets";
import type { ImageSource } from "../../app/studio/image-source";

function mockSource(width = 640, height = 350): ImageSource {
  return {
    file: new File(["x"], "sample.png", { type: "image/png" }),
    url: "blob:sample",
    image: { naturalWidth: width, naturalHeight: height } as HTMLImageElement,
  };
}

describe("Studio editor state & composition metrics", () => {
  it("initializes tasteful defaults and tracks undo/redo cleanly", () => {
    const source = mockSource(640, 350);
    const s1 = editorHistoryReducer(initialHistoryState, { type: "SET_SOURCE", source });
    expect(s1.present).not.toBeNull();
    expect(s1.present?.frame.preset).toBe("macos-light");
    expect(s1.present?.composition.padding).toBe(32);

    const metrics = computeCompositionMetrics(s1.present!);
    // 640 + 32*2 = 704, 350 + 36 (macOS bar) + 32*2 = 450
    expect(metrics.outputWidth).toBe(704);
    expect(metrics.outputHeight).toBe(450);

    const s2 = editorHistoryReducer(s1, {
      type: "UPDATE_DOCUMENT",
      patch: { composition: { ...s1.present!.composition, padding: 48 } },
    });
    expect(s2.past).toHaveLength(1);
    expect(s2.present?.composition.padding).toBe(48);

    const undone = editorHistoryReducer(s2, { type: "UNDO" });
    expect(undone.present?.composition.padding).toBe(32);

    const redone = editorHistoryReducer(undone, { type: "REDO" });
    expect(redone.present?.composition.padding).toBe(48);
  });

  it("discards the abandoned redo branch after a new background edit", () => {
    const start = editorHistoryReducer(initialHistoryState, { type: "SET_SOURCE", source: mockSource() });
    const backgroundA = start.present!.background;
    const backgroundB = { ...backgroundA, type: "solid" as const, value: "#123456" };
    const backgroundC = { ...backgroundA, type: "solid" as const, value: "#654321" };

    const edited = editorHistoryReducer(start, { type: "UPDATE_DOCUMENT", patch: { background: backgroundB } });
    const undone = editorHistoryReducer(edited, { type: "UNDO" });
    const branched = editorHistoryReducer(undone, { type: "UPDATE_DOCUMENT", patch: { background: backgroundC } });

    expect(branched.future).toHaveLength(0);
    expect(editorHistoryReducer(branched, { type: "REDO" }).present?.background).toEqual(backgroundC);
    const secondUndo = editorHistoryReducer(branched, { type: "UNDO" });
    expect(secondUndo.present?.background).toEqual(backgroundA);
    expect(editorHistoryReducer(secondUndo, { type: "REDO" }).present?.background).toEqual(backgroundC);
  });

  it("createDefaultDocument preserves source dimensions", () => {
    const doc = createDefaultDocument(mockSource(800, 600));
    expect(doc.dimensions).toEqual({ width: 800, height: 600 });
    expect(doc.canvas).toEqual({ mode: "auto", presetId: "auto", width: 800, height: 600 });
    expect(doc.frame.preset).toBe("macos-light");
  });

  it("applyFramePreset adjusts output height for frameless and browser presets", () => {
    const doc = createDefaultDocument(mockSource(640, 350));
    const framelessDoc = { ...doc, frame: applyFramePreset("frameless", doc.frame) };
    expect(computeCompositionMetrics(framelessDoc).outputHeight).toBe(414);

    const browserDoc = { ...doc, frame: applyFramePreset("browser", doc.frame) };
    expect(computeCompositionMetrics(browserDoc).outputHeight).toBe(456);
  });

  it("computeCompositionMetrics respects unlinked horizontal and vertical padding", () => {
    const doc = createDefaultDocument(mockSource(640, 350));
    const unlinked = {
      ...doc,
      composition: { ...doc.composition, linkPadding: false, paddingX: 40, paddingY: 20 },
    };
    const metrics = computeCompositionMetrics(unlinked);
    expect(metrics.outputWidth).toBe(720);
    expect(metrics.outputHeight).toBe(426);
  });

  it("validates canvas preset dimensions and custom dimension clamping", () => {
    expect(CANVAS_PRESETS.find((p) => p.id === "x-post")).toMatchObject({
      width: 1600,
      height: 900,
    });
    expect(CANVAS_PRESETS.find((p) => p.id === "ig-square")).toMatchObject({
      width: 1080,
      height: 1080,
    });
    expect(clampCanvasDimension(50)).toBe(120);
    expect(clampCanvasDimension(9999)).toBe(4096);
  });

  it("clamps custom canvas height while keeping width fixed", () => {
    const state = editorHistoryReducer(initialHistoryState, {
      type: "SET_SOURCE",
      source: mockSource(800, 600),
    });
    const tooShort = editorHistoryReducer(state, {
      type: "UPDATE_DOCUMENT",
      patch: {
        canvas: {
          mode: "custom",
          presetId: "custom",
          width: clampCanvasDimension(800),
          height: clampCanvasDimension(MIN_CANVAS_SIDE - 1),
        },
      },
    });
    expect(tooShort.present?.canvas.width).toBe(800);
    expect(tooShort.present?.canvas.height).toBe(MIN_CANVAS_SIDE);

    const tooTall = editorHistoryReducer(state, {
      type: "UPDATE_DOCUMENT",
      patch: {
        canvas: {
          mode: "custom",
          presetId: "custom",
          width: clampCanvasDimension(800),
          height: clampCanvasDimension(MAX_CANVAS_SIDE + 1),
        },
      },
    });
    expect(tooTall.present?.canvas.width).toBe(800);
    expect(tooTall.present?.canvas.height).toBe(MAX_CANVAS_SIDE);
  });

  it("groups continuous slider updates into one history transaction and applies style presets safely", () => {
    const source = mockSource(640, 350);
    let state = editorHistoryReducer(initialHistoryState, { type: "SET_SOURCE", source });
    const paddingBeforeDrag = state.present!.composition.padding;

    for (const p of [40, 48, 56, 64]) {
      state = editorHistoryReducer(state, {
        type: "UPDATE_DOCUMENT",
        groupKey: "composition.padding",
        patch: { composition: { ...state.present!.composition, padding: p } },
      });
    }
    expect(state.past).toHaveLength(1);
    expect(state.present?.composition.padding).toBe(64);

    state = editorHistoryReducer(state, { type: "COMMIT_HISTORY" });

    const undone = editorHistoryReducer(state, { type: "UNDO" });
    expect(undone.present?.composition.padding).toBe(paddingBeforeDrag);
    expect(undone.past).toHaveLength(0);

    const redone = editorHistoryReducer(undone, { type: "REDO" });
    expect(redone.present?.composition.padding).toBe(64);
    expect(redone.future).toHaveLength(0);

    const midnight = STYLE_PRESETS.find((p) => p.id === "midnight")!;
    const withCropAndCanvas = editorHistoryReducer(state, {
      type: "UPDATE_DOCUMENT",
      patch: {
        crop: { x: 10, y: 10, width: 300, height: 200 },
        canvas: { mode: "custom", presetId: "x-post", width: 1600, height: 900 },
      },
    });
    const styled = editorHistoryReducer(withCropAndCanvas, {
      type: "UPDATE_DOCUMENT",
      patch: applyStylePreset(withCropAndCanvas.present!, midnight),
    });

    expect(styled.present?.frame.preset).toBe("macos-dark");
    expect(styled.present?.crop).toEqual({ x: 10, y: 10, width: 300, height: 200 });
    expect(styled.present?.canvas.presetId).toBe("x-post");

    const reset = editorHistoryReducer(styled, { type: "RESET_DOCUMENT" });
    expect(reset.present?.frame.preset).toBe("macos-light");
    expect(reset.present?.crop).toBeNull();
  });
});
