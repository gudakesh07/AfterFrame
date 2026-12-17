import type { ImageSource } from "./image-source";

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type PrivacyMaskMode = "solid" | "blur" | "pixelate";

export interface PrivacyMask {
  id: string;
  /** Coordinates in original source image pixels */
  x: number;
  y: number;
  width: number;
  height: number;
  mode: PrivacyMaskMode;
  intensity: number;
  color: string;
}

export type FramePreset =
  | "macos-light"
  | "macos-dark"
  | "windows-light"
  | "windows-dark"
  | "browser"
  | "terminal"
  | "frameless";

export interface FrameConfig {
  preset: FramePreset;
  appearance: "light" | "dark";
  showTitleBar: boolean;
  showControls: boolean;
  monochromeControls: boolean;
  title: string;
  customBarColor: string;
  showBorder: boolean;
  borderColor: string;
  browserUrl: string;
  showAddressBar: boolean;
  showNavControls: boolean;
}

export type BackgroundType = "solid" | "gradient" | "artwork" | "custom" | "transparent";

export interface BackgroundConfig {
  type: BackgroundType;
  value: string;
  secondaryValue: string;
  angle: number;
  imageUrl: string;
  image: HTMLImageElement | null;
  fit: "cover" | "contain";
  positionX: number;
  positionY: number;
  blur: number;
}

export interface CompositionConfig {
  padding: number;
  linkPadding: boolean;
  paddingX: number;
  paddingY: number;
  scale: number;
  alignX: "left" | "center" | "right";
  alignY: "top" | "center" | "bottom";
  cornerRadius: number;
  shadowEnabled: boolean;
  shadowIntensity: number;
  shadowBlur: number;
  shadowOffsetY: number;
}

export interface AdjustmentsConfig {
  brightness: number;
  contrast: number;
  saturation: number;
  exposure: number;
  temperature: number;
  highlights: number;
  shadows: number;
  sharpness: number;
  grayscale: number;
  blur: number;
}

export const DEFAULT_ADJUSTMENTS: AdjustmentsConfig = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  exposure: 0,
  temperature: 0,
  highlights: 0,
  shadows: 0,
  sharpness: 0,
  grayscale: 0,
  blur: 0,
};

export interface EditorDocumentState {
  source: ImageSource;
  dimensions: { width: number; height: number };
  crop: CropRect | null;
  smartTrim: { enabled: boolean; tolerance: number };
  adjustments: AdjustmentsConfig;
  transform: {
    rotation: 0 | 90 | 180 | 270;
    flipHorizontal: boolean;
    flipVertical: boolean;
  };
  frame: FrameConfig;
  background: BackgroundConfig;
  composition: CompositionConfig;
  stylePresetId?: string;
  canvas: {
    mode: "auto" | "custom";
    presetId: string;
    width: number;
    height: number;
  };
  privacyMasks: PrivacyMask[];
  exportSettings: {
    format: "png" | "jpeg" | "webp";
    scale: 1 | 2;
    quality: number;
  };
}

export interface EditorHistoryState {
  past: EditorDocumentState[];
  present: EditorDocumentState | null;
  future: EditorDocumentState[];
  activeGroup?: string;
}

export type EditorAction =
  | { type: "SET_SOURCE"; source: ImageSource; initialPatch?: Partial<EditorDocumentState> }
  | {
      type: "UPDATE_DOCUMENT";
      patch: Partial<EditorDocumentState>;
      recordHistory?: boolean;
      groupKey?: string;
    }
  | { type: "COMMIT_HISTORY" }
  | { type: "RESET_DOCUMENT" }
  | { type: "CLEAR_SOURCE" }
  | { type: "UNDO" }
  | { type: "REDO" };

export function applyFramePreset(preset: FramePreset, current: FrameConfig): FrameConfig {
  const appearance: "light" | "dark" =
    preset === "macos-dark" || preset === "windows-dark" || preset === "terminal" ? "dark" : "light";
  return {
    ...current,
    preset,
    appearance,
    showTitleBar: preset !== "frameless",
    customBarColor: "",
  };
}

export function createDefaultDocument(source: ImageSource): EditorDocumentState {
  const width = source.image.naturalWidth;
  const height = source.image.naturalHeight;

  return {
    source,
    dimensions: { width, height },
    crop: null,
    smartTrim: { enabled: false, tolerance: 12 },
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    transform: { rotation: 0, flipHorizontal: false, flipVertical: false },
    frame: {
      preset: "macos-light",
      appearance: "light",
      showTitleBar: true,
      showControls: true,
      monochromeControls: false,
      title: source.file.name,
      customBarColor: "",
      showBorder: true,
      borderColor: "",
      browserUrl: "afterframe.app",
      showAddressBar: true,
      showNavControls: true,
    },
    stylePresetId: "afterframe-classic",
    background: {
      type: "gradient",
      value: "#e4ebf2",
      secondaryValue: "#cfd9e5",
      angle: 135,
      imageUrl: "",
      image: null,
      fit: "cover",
      positionX: 50,
      positionY: 50,
      blur: 0,
    },
    composition: {
      padding: 32,
      linkPadding: true,
      paddingX: 32,
      paddingY: 32,
      scale: 1,
      alignX: "center",
      alignY: "center",
      cornerRadius: 12,
      shadowEnabled: true,
      shadowIntensity: 0.18,
      shadowBlur: 24,
      shadowOffsetY: 10,
    },
    canvas: { mode: "auto", presetId: "auto", width, height },
    privacyMasks: [],
    exportSettings: { format: "png", scale: 1, quality: 0.92 },
  };
}

export const initialHistoryState: EditorHistoryState = {
  past: [],
  present: null,
  future: [],
};

export function editorHistoryReducer(
  state: EditorHistoryState,
  action: EditorAction
): EditorHistoryState {
  switch (action.type) {
    case "SET_SOURCE": {
      const base = createDefaultDocument(action.source);
      return {
        past: [],
        present: action.initialPatch ? { ...base, ...action.initialPatch } : base,
        future: [],
        activeGroup: undefined,
      };
    }
    case "UPDATE_DOCUMENT": {
      if (!state.present) return state;
      const next: EditorDocumentState = { ...state.present, ...action.patch };
      if (action.recordHistory === false) {
        return { ...state, present: next };
      }
      if (action.groupKey && state.activeGroup === action.groupKey) {
        return { ...state, present: next, future: [] };
      }
      return {
        past: [...state.past.slice(-29), state.present],
        present: next,
        future: [],
        activeGroup: action.groupKey,
      };
    }
    case "COMMIT_HISTORY":
      return state.activeGroup ? { ...state, activeGroup: undefined } : state;
    case "RESET_DOCUMENT": {
      if (!state.present) return state;
      return {
        past: [...state.past.slice(-29), state.present],
        present: createDefaultDocument(state.present.source),
        future: [],
        activeGroup: undefined,
      };
    }
    case "CLEAR_SOURCE":
      return initialHistoryState;
    case "UNDO": {
      if (!state.present || state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future],
        activeGroup: undefined,
      };
    }
    case "REDO": {
      if (!state.present || state.future.length === 0) return state;
      const [next, ...rest] = state.future;
      return {
        past: [...state.past, state.present],
        present: next,
        future: rest,
        activeGroup: undefined,
      };
    }
  }
}
