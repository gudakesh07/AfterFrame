import { describe, expect, it } from "vitest";
import { getPreviewScale, layoutTweetCard, TWEET_LINE_HEIGHTS, wrapText } from "../../app/tools/tweet/card-layout";
import { createTweetEditorState } from "../../app/tools/tweet/editor-state";
import { postAttribution, postMetadata, SAMPLE_POST } from "../../app/tools/tweet/post-data";
import { LONG_POST, MEDIA_POST } from "../fixtures/tweet-posts";

const segments = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const measure = (text: string) => [...segments.segment(text)].length * 12;
const ctx = { font: "", measureText: (text: string) => ({ width: measure(text) }) as TextMetrics };

describe("Tweet Studio model and layout", () => {
  it("uses independent sample state, a string identity, and an explicit source", () => {
    const state = createTweetEditorState();
    expect(state.post.id).toBe("afterframe-sample");
    expect(state.post.source.kind).toBe("sample");
    expect(state.post.author.verification).toBeUndefined();
    expect(postAttribution(state.post)).toBe("Sample post");
    expect(postMetadata(state.post)).toEqual([]);
    expect(createTweetEditorState().composition).not.toBe(state.composition);
  });

  it("preserves genuine zero metrics, date precision, and missing fields", () => {
    expect(postMetadata(LONG_POST)).toEqual(["Jan 1, 2026", "0 Replies", "1 Like"]);
    expect(postMetadata({ ...SAMPLE_POST, createdAt: "invalid", metrics: { likes: null, views: 0 } })).toEqual(["0 Views"]);
  });

  it("preserves paragraph breaks and grapheme clusters when wrapping long words", () => {
    const emoji = "👩🏽‍💻";
    expect(wrapText(`one\n\n${emoji}${emoji}${emoji}`, 24, measure)).toEqual(["on", "e", "", emoji + emoji, emoji]);
    const url = "https://example.com/" + "longpath".repeat(30);
    const lines = wrapText(url, 120, measure);
    expect(lines.join("")).toBe(url);
    expect(lines.every(line => measure(line) <= 120)).toBe(true);
    expect(wrapText("hello world", 60, measure)).toEqual(["hello", "world"]);
  });

  it("keeps skin-tone modifiers attached to their emoji when wrapping", () => {
    const thumbs = "👍🏽".repeat(12);
    const lines = wrapText(thumbs, 40, measure);
    expect(lines.length).toBeGreaterThan(1);
    lines.forEach(line => {
      expect([...segments.segment(line)].every(({ segment }) => segment === "👍🏽")).toBe(true);
    });
    expect(lines.join("")).toBe(thumbs);
  });

  it("grows composition dimensions with text and retains all lines", () => {
    const settings = createTweetEditorState().composition;
    const sample = layoutTweetCard(ctx, SAMPLE_POST, settings);
    const long = layoutTweetCard(ctx, LONG_POST, settings);
    expect(long.width).toBe(sample.width);
    expect(long.height).toBeGreaterThan(sample.height);
    expect(long.body.join("").replace(/\s/g, "")).toBe(LONG_POST.text.replace(/\s/g, ""));
    expect(long.bodyEnd).toBeLessThan(long.cardHeight);
    expect(long.bodyPositions).toHaveLength(long.body.length);
    expect(long.body.filter(line => line === "")).toHaveLength(LONG_POST.text.split("\n").filter(line => line === "").length);
    long.body.slice(0, -1).forEach((line, index) => {
      expect(long.bodyPositions[index + 1] - long.bodyPositions[index]).toBe(line ? TWEET_LINE_HEIGHTS.body : TWEET_LINE_HEIGHTS.paragraph);
    });
    expect(long.footerY + long.footer.length * 25).toBeLessThan(long.cardHeight);
    expect(layoutTweetCard(ctx, LONG_POST, { ...settings, showMetrics: false, showTimestamp: false }).footer).toEqual([]);
  });

  it("preserves attachment aspect ratios, fits multiple images, and grows dynamically", () => {
    const settings = createTweetEditorState().composition;
    const assets = [{ width: 1600, height: 900 }, { width: 800, height: 1200 }];
    const layout = layoutTweetCard(ctx, MEDIA_POST, settings, assets);
    expect(layout.images).toHaveLength(2);
    layout.images.forEach((image, index) => {
      expect(image.width / image.height).toBeCloseTo(assets[index].width / assets[index].height);
      expect(image.x + image.width).toBeLessThanOrEqual(layout.cardWidth - layout.inset + 0.001);
      expect(image.y + image.height).toBeLessThan(layout.cardHeight);
    });
    expect(layout.images[0].x + layout.images[0].width).toBeLessThan(layout.images[1].x);
    expect(layout.height).toBeGreaterThan(layoutTweetCard(ctx, MEDIA_POST, { ...settings, showMedia: false }, assets).height);
  });

  it("fits the preview without changing logical dimensions and allows long posts to scroll", () => {
    expect(getPreviewScale({ width: 864, height: 432 }, { width: 432, height: 500 })).toBe(0.5);
    expect(getPreviewScale({ width: 864, height: 432 }, { width: 900, height: 390 })).toBeCloseTo(390 / 432);
    expect(getPreviewScale({ width: 864, height: 1600 }, { width: 432, height: 300 })).toBe(0.5);
    expect(getPreviewScale({ width: 864, height: 432 }, { width: 1200, height: 700 })).toBe(1);
    expect(getPreviewScale({ width: 864, height: 432 }, { width: 844, height: 180 })).toBeCloseTo(180 / 432);
    expect(getPreviewScale({ width: 912, height: 909 }, { width: 844, height: 180 }, true)).toBeCloseTo(844 / 912);
  });
});

it("fits the complete card at every ratio and padding without changing the post", () => {
  const state = createTweetEditorState(LONG_POST);
  const original = JSON.stringify(state.post);
  const auto = layoutTweetCard(ctx, state.post, state.composition);
  for (const padding of [16, 32, 64, 96, 128]) {
    const automatic = layoutTweetCard(ctx, state.post, { ...state.composition, padding });
    expect(automatic.width).toBe(auto.cardWidth + 2 * padding);
    expect(automatic.height).toBe(auto.cardHeight + 2 * padding);
    for (const ratio of ["1:1", "4:5", "16:9", "9:16"] as const) {
      const layout = layoutTweetCard(ctx, state.post, { ...state.composition, padding, ratio });
      const [w, h] = ratio.split(":").map(Number);
      expect(layout.width * h).toBe(layout.height * w);
      expect(layout.cardX).toBeGreaterThanOrEqual(padding);
      expect(layout.cardY).toBeGreaterThanOrEqual(padding);
      expect(layout.body).toEqual(auto.body);
    }
  }
  expect(postMetadata(state.post, { showTimestamp: false })).toEqual(["0 Replies", "1 Like"]);
  expect(postMetadata(state.post, { showMetrics: false })).toEqual(["Jan 1, 2026"]);
  expect(JSON.stringify(state.post)).toBe(original);
});
