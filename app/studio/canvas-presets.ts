export interface CanvasPreset {
  id: string;
  name: string;
  ratioLabel: string;
  width: number;
  height: number;
}

export const MIN_CANVAS_SIDE = 120;
export const MAX_CANVAS_SIDE = 4096;

export const CANVAS_PRESETS: readonly CanvasPreset[] = [
  { id: "auto", name: "Original / Auto", ratioLabel: "Auto", width: 0, height: 0 },
  { id: "x-post", name: "X Post", ratioLabel: "16:9", width: 1600, height: 900 },
  { id: "ig-square", name: "Instagram Square", ratioLabel: "1:1", width: 1080, height: 1080 },
  { id: "ig-portrait", name: "Instagram Portrait", ratioLabel: "4:5", width: 1080, height: 1350 },
  { id: "ig-story", name: "Instagram Story", ratioLabel: "9:16", width: 1080, height: 1920 },
  { id: "yt-thumb", name: "YouTube Thumbnail", ratioLabel: "16:9", width: 1280, height: 720 },
  { id: "li-post", name: "LinkedIn Post", ratioLabel: "1.91:1", width: 1200, height: 627 },
];

export function clampCanvasDimension(value: number): number {
  if (!Number.isFinite(value)) return MIN_CANVAS_SIDE;
  return Math.max(MIN_CANVAS_SIDE, Math.min(MAX_CANVAS_SIDE, Math.round(value)));
}
