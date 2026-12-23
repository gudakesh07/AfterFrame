import type { BackgroundConfig } from "../../studio/editor-state";
import { STYLE_PRESETS } from "../../studio/style-presets";
import { SAMPLE_POST, type TweetPost } from "./post-data";

export const TWEET_RATIOS = {
  "1:1": [1, 1],
  "4:5": [4, 5],
  "16:9": [16, 9],
  "9:16": [9, 16],
} as const;

export type TweetRatio = "auto" | keyof typeof TWEET_RATIOS;

export interface TweetCompositionSettings {
  appearance: "light" | "dark";
  background: BackgroundConfig;
  padding: number;
  cornerRadius: number;
  shadow: { enabled: boolean; opacity: number; blur: number; offsetY: number };
  showMetrics: boolean;
  showTimestamp: boolean;
  ratio: TweetRatio;
  showMedia: boolean;
  cardWidth: number;
}

export interface TweetEditorState {
  post: TweetPost;
  urlInput: string;
  composition: TweetCompositionSettings;
}

const sage = STYLE_PRESETS.find(preset => preset.id === "sage")!;

export function createDefaultComposition(): TweetCompositionSettings {
  return {
    appearance: "light",
    background: {
        ...sage.background,
        imageUrl: "",
        image: null,
        fit: "cover",
        positionX: 50,
        positionY: 50,
        blur: 0,
      },
    padding: 64,
    cornerRadius: 20,
    shadow: { enabled: true, opacity: sage.shadowIntensity, blur: sage.shadowBlur, offsetY: sage.shadowOffsetY },
    showMetrics: true,
    showTimestamp: true,
    ratio: "auto",
    showMedia: true,
    cardWidth: 720,
  };
}

export function createTweetEditorState(post: TweetPost = SAMPLE_POST): TweetEditorState {
  return { post, urlInput: "", composition: createDefaultComposition() };
}
