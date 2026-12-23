import type {
  BackgroundConfig,
  CompositionConfig,
  EditorDocumentState,
  FrameConfig,
  FramePreset,
} from "./editor-state";

export interface StylePreset {
  id: string;
  name: string;
  framePreset: FramePreset;
  appearance: "light" | "dark";
  monochromeControls?: boolean;
  background: Pick<BackgroundConfig, "type" | "value" | "secondaryValue" | "angle">;
  padding: number;
  cornerRadius: number;
  shadowEnabled: boolean;
  shadowIntensity: number;
  shadowBlur: number;
  shadowOffsetY: number;
}

export const STYLE_PRESETS: readonly StylePreset[] = [
  {
    id: "afterframe-classic",
    name: "Afterframe Classic",
    framePreset: "macos-light",
    appearance: "light",
    background: { type: "gradient", value: "#e4ebf2", secondaryValue: "#cfd9e5", angle: 135 },
    padding: 32,
    cornerRadius: 12,
    shadowEnabled: true,
    shadowIntensity: 0.18,
    shadowBlur: 24,
    shadowOffsetY: 10,
  },
  {
    id: "slate",
    name: "Slate",
    framePreset: "macos-light",
    appearance: "light",
    background: { type: "solid", value: "#dce4ed", secondaryValue: "#cfd9e5", angle: 135 },
    padding: 36,
    cornerRadius: 12,
    shadowEnabled: true,
    shadowIntensity: 0.18,
    shadowBlur: 24,
    shadowOffsetY: 10,
  },
  {
    id: "sage",
    name: "Sage",
    framePreset: "macos-light",
    appearance: "light",
    background: { type: "gradient", value: "#dce6dc", secondaryValue: "#b9cbbd", angle: 145 },
    padding: 36,
    cornerRadius: 14,
    shadowEnabled: true,
    shadowIntensity: 0.18,
    shadowBlur: 26,
    shadowOffsetY: 10,
  },
  {
    id: "golden-hour",
    name: "Golden Hour",
    framePreset: "macos-light",
    appearance: "light",
    background: { type: "gradient", value: "#f6e5d5", secondaryValue: "#e6c3a8", angle: 135 },
    padding: 40,
    cornerRadius: 14,
    shadowEnabled: true,
    shadowIntensity: 0.2,
    shadowBlur: 28,
    shadowOffsetY: 12,
  },
  {
    id: "midnight",
    name: "Midnight",
    framePreset: "macos-dark",
    appearance: "dark",
    background: { type: "gradient", value: "#2e343d", secondaryValue: "#1c2026", angle: 135 },
    padding: 40,
    cornerRadius: 12,
    shadowEnabled: true,
    shadowIntensity: 0.36,
    shadowBlur: 32,
    shadowOffsetY: 14,
  },
  {
    id: "minimal",
    name: "Minimal",
    framePreset: "frameless",
    appearance: "light",
    background: { type: "solid", value: "#faf7f2", secondaryValue: "#f3eadb", angle: 135 },
    padding: 28,
    cornerRadius: 10,
    shadowEnabled: true,
    shadowIntensity: 0.12,
    shadowBlur: 18,
    shadowOffsetY: 8,
  },
  {
    id: "clean-macos",
    name: "Clean macOS",
    framePreset: "macos-light",
    appearance: "light",
    monochromeControls: true,
    background: { type: "solid", value: "#f3eadb", secondaryValue: "#e8dcc8", angle: 135 },
    padding: 32,
    cornerRadius: 12,
    shadowEnabled: true,
    shadowIntensity: 0.14,
    shadowBlur: 22,
    shadowOffsetY: 10,
  },
  {
    id: "transparent",
    name: "Transparent",
    framePreset: "macos-light",
    appearance: "light",
    background: { type: "transparent", value: "#dce4ed", secondaryValue: "#cfd9e5", angle: 135 },
    padding: 24,
    cornerRadius: 12,
    shadowEnabled: true,
    shadowIntensity: 0.18,
    shadowBlur: 22,
    shadowOffsetY: 10,
  },
];

export function applyStylePreset(
  doc: EditorDocumentState,
  preset: StylePreset
): Partial<EditorDocumentState> {
  const frame: FrameConfig = {
    ...doc.frame,
    preset: preset.framePreset,
    appearance: preset.appearance,
    showTitleBar: preset.framePreset !== "frameless",
    monochromeControls: Boolean(preset.monochromeControls),
    customBarColor: "",
  };

  const background: BackgroundConfig = {
    ...doc.background,
    type: preset.background.type,
    value: preset.background.value,
    secondaryValue: preset.background.secondaryValue,
    angle: preset.background.angle,
    imageUrl: "",
    image: null,
  };

  const composition: CompositionConfig = {
    ...doc.composition,
    padding: preset.padding,
    linkPadding: true,
    paddingX: preset.padding,
    paddingY: preset.padding,
    cornerRadius: preset.cornerRadius,
    shadowEnabled: preset.shadowEnabled,
    shadowIntensity: preset.shadowIntensity,
    shadowBlur: preset.shadowBlur,
    shadowOffsetY: preset.shadowOffsetY,
  };

  return {
    stylePresetId: preset.id,
    frame,
    background,
    composition,
  };
}
