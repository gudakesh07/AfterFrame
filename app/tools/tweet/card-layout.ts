import { TWEET_RATIOS, type TweetCompositionSettings } from "./editor-state";
import { postAttribution, postMetadata, type TweetPost } from "./post-data";

export interface Dimensions { width: number; height: number }
export interface MediaRect extends Dimensions { x: number; y: number }

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
export const TWEET_FONTS = {
  author: '600 23px Geist, sans-serif',
  username: '400 19px Geist, sans-serif',
  attribution: '400 16px Geist, sans-serif',
  body: '400 25px Geist, sans-serif',
  metadata: '400 18px Geist, sans-serif',
} as const;

export const TWEET_AVATAR_SIZE = 54;
export const TWEET_LINE_HEIGHTS = { author: 28, username: 24, body: 35, paragraph: 20 } as const;

export function wrapText(text: string, maxWidth: number, measure: (text: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.replace(/\r\n?/g, "\n").split("\n")) {
    let line = "";
    for (let word of paragraph.split(/(\s+)/u).filter(Boolean)) {
      if (measure(line + word) <= maxWidth) {
        line += word;
        continue;
      }
      if (line) lines.push(line.trimEnd());
      line = "";
      word = word.trimStart();
      if (measure(word) <= maxWidth) {
        line = word;
        continue;
      }
      for (const { segment } of graphemes.segment(word)) {
        if (line && measure(line + segment) > maxWidth) {
          lines.push(line);
          line = "";
        }
        line += segment;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

export function layoutTweetCard(
  ctx: Pick<CanvasRenderingContext2D, "font" | "measureText">,
  post: TweetPost,
  settings: TweetCompositionSettings,
  media: readonly Dimensions[] = [],
) {
  const inset = 32;
  const cardWidth = settings.cardWidth;
  const contentWidth = cardWidth - inset * 2;
  const measure = (font: string, text: string, width = contentWidth) => {
    ctx.font = font;
    return wrapText(text, width, value => ctx.measureText(value).width);
  };
  const attribution = postAttribution(post);
  ctx.font = TWEET_FONTS.attribution;
  const attributionWidth = ctx.measureText(attribution).width;
  const authorX = inset + TWEET_AVATAR_SIZE + 14;
  const nameWidth = cardWidth - authorX - inset - attributionWidth - 18;
  const verifiedWidth = post.source.kind === "retrieved" && post.author.verification?.verified ? 22 : 0;
  const name = measure(TWEET_FONTS.author, post.author.displayName, nameWidth - verifiedWidth);
  const username = measure(TWEET_FONTS.username, `@${post.author.username}`, nameWidth);
  const headerHeight = Math.max(TWEET_AVATAR_SIZE, name.length * TWEET_LINE_HEIGHTS.author + username.length * TWEET_LINE_HEIGHTS.username);
  const bodyY = inset + headerHeight + 22;
  const body = measure(TWEET_FONTS.body, post.text);
  let y = bodyY;
  const bodyPositions = body.map(line => {
    const position = y;
    y += line ? TWEET_LINE_HEIGHTS.body : TWEET_LINE_HEIGHTS.paragraph;
    return position;
  });
  const bodyEnd = y;
  const images: MediaRect[] = [];
  const visibleMedia = settings.showMedia ? media : [];
  if (visibleMedia.length) {
    y += 18;
    for (let index = 0; index < visibleMedia.length; index += 2) {
      const row = visibleMedia.slice(index, index + 2);
      const slotWidth = row.length === 1 ? contentWidth : (contentWidth - 12) / 2;
      const rowHeight = Math.min(360, ...row.map(image => slotWidth * image.height / image.width));
      row.forEach((image, col) => {
        const scale = Math.min(slotWidth / image.width, rowHeight / image.height);
        const width = image.width * scale;
        const height = image.height * scale;
        images.push({ x: inset + col * (slotWidth + 12) + (slotWidth - width) / 2, y: y + (rowHeight - height) / 2, width, height });
      });
      y += rowHeight + 12;
    }
    y -= 12;
  }
  const metadata = postMetadata(post, settings);
  const footer = metadata.length ? measure(TWEET_FONTS.metadata, metadata.join("   ·   ")) : [];
  const footerY = y + 26;
  if (footer.length) y = footerY + footer.length * 25;
  const cardHeight = Math.ceil(y + inset);
  let width = cardWidth + settings.padding * 2;
  let height = cardHeight + settings.padding * 2;
  if (settings.ratio !== "auto") {
    const [w, h] = TWEET_RATIOS[settings.ratio];
    const units = Math.ceil(Math.max(width / w, height / h));
    width = units * w;
    height = units * h;
  }
  return {
    inset, authorX, name, username, attribution, body, bodyY, bodyPositions, bodyEnd, images, footer, footerY,
    cardWidth, cardHeight,
    width, height,
    cardX: (width - cardWidth) / 2,
    cardY: (height - cardHeight) / 2,
  };
}

export function getPreviewScale(dimensions: Dimensions, available: Dimensions, preferScrollable = false): number {
  const widthScale = Math.min(1, available.width / dimensions.width);
  const heightScale = available.height / dimensions.height;
  // Tall posts keep their width and scroll when fitting their height would make text too small.
  const tallPost = (preferScrollable || dimensions.height > dimensions.width) && heightScale < widthScale * 0.75;
  return Math.max(0, tallPost ? widthScale : Math.min(widthScale, heightScale));
}
