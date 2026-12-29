"use client";

import { Companion, reactMascot } from "../../components/mascot-companion";

import { motion, MotionConfig } from "framer-motion";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { PercentCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { BrandMark } from "../../components/brand-mark";
import { Button } from "../../components/ui";
import { brand } from "../../lib/brand";
import { getStudioTheme, studioThemeRoot } from "../../lib/theme";
import { AdjustmentsPanel } from "./adjustments-panel";
import { resetAdjustedSourceCache } from "./adjustments";
import { BackgroundPanel } from "./background-panel";
import { CanvasPanel } from "./canvas-panel";
import { CompositionPanel } from "./composition-panel";
import { buildAspectPercentCrop, CropPanel } from "./crop-panel";
import {
  CROP_RATIOS,
  orientedPercentToSourceCrop,
  SOCIAL_CROP_PRESETS,
  sourceCropToOrientedPercent,
  type CropRatioId,
  type SocialCropPresetId,
} from "./crop-utils";
import { editorHistoryReducer, initialHistoryState, type EditorDocumentState, type PrivacyMaskMode } from "./editor-state";
import { ExportActions } from "./export-actions";
import { FramePanel } from "./frame-panel";
import { getExportDimensions } from "./export-utils";
import { imageTypes, openImage, type ImageSource } from "./image-source";
import { CalmSection } from "./panel-motion";
import { PrivacyOverlay } from "./privacy-overlay";
import { PrivacyPanel } from "./privacy-panel";
import { computeCompositionMetrics, renderComposition } from "./renderer";
import { StudioDock } from "./studio-dock";
import { ThemeToggle, useStudioDark } from "./theme-toggle";
import styles from "./workspace.module.css";

const loadReactCrop = () => import("react-image-crop");
const loadExportDialog = () => import("./export-dialog").then((m) => m.ExportDialog);

let cropPreload: Promise<unknown> | null = null;
let exportPreload: Promise<unknown> | null = null;

function canIdlePreload(): boolean {
  if (typeof navigator === "undefined") return false;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (conn?.saveData) return false;
  if (conn?.effectiveType === "slow-2g" || conn?.effectiveType === "2g") return false;
  return true;
}

function preloadCrop() {
  if (!cropPreload) cropPreload = loadReactCrop().catch(() => { cropPreload = null; });
}

function preloadExport() {
  if (!exportPreload) exportPreload = loadExportDialog().catch(() => { exportPreload = null; });
}

const ReactCrop = dynamic(loadReactCrop, {
  ssr: false,
  loading: () => <p className={styles.formats} role="status">Loading crop…</p>,
});
const ExportDialog = dynamic(loadExportDialog, {
  ssr: false,
  loading: () => <p className={styles.formats} role="status">Opening export…</p>,
});
const WaveGridBackground = dynamic(() => import("../../components/ui/wave-grid-background"), { ssr: false });

const tools = [
  { id: "frame", label: "Frame", inlineDesktop: true, inlineMobile: true, description: "Give your screenshot a window frame or let it stand on its own." },
  { id: "background", label: "Background", inlineDesktop: true, inlineMobile: true, description: "Set the surface behind your screenshot." },
  { id: "layout", label: "Layout", inlineDesktop: true, inlineMobile: true, description: "Adjust the spacing, corner radius and shadow around your screenshot." },
  { id: "crop", label: "Crop image", inlineDesktop: true, inlineMobile: false, description: "Choose which part of the source image to keep. Export size is set separately." },
  { id: "adjustments", label: "Adjust image", inlineDesktop: false, inlineMobile: false, description: "Fine-tune the image inside the frame." },
  { id: "output", label: "Output size", inlineDesktop: false, inlineMobile: false, description: "Set the exported image size. The crop stays as you set it." },
  { id: "privacy", label: "Redact", inlineDesktop: false, inlineMobile: false, description: "Cover sensitive areas before sharing." },
] as const;

type StudioTool = (typeof tools)[number];

const downloadPath = "M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4";
const studioSample = "/images/studio-sample.webp";

const uploadPath = "M12 16V4m-4 4 4-4 4 4M5 16v4h14v-4";

function ToolIcon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function initializeWorkspace(node: HTMLDivElement | null) {
  if (!node) return;
  node.dataset.theme = getStudioTheme();
}

export function StudioWorkspace() {
  const [tool, setTool] = useState<StudioTool>(tools[0]);
  const [history, dispatch] = useReducer(editorHistoryReducer, initialHistoryState);
  const [zoom, setZoom] = useState<number | "fit">("fit");
  const [comparing, setComparing] = useState(false);
  const [scrubbingAdjustments, setScrubbingAdjustments] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);
  const [privacyMode, setPrivacyMode] = useState<PrivacyMaskMode>("solid");
  const [selectedMaskId, setSelectedMaskId] = useState<string | null>(null);
  const [isCropping, setIsCropping] = useState(false);
  const [cropRatioId, setCropRatioId] = useState<CropRatioId | null>("free");
  const [socialCropId, setSocialCropId] = useState<SocialCropPresetId | null>(null);
  const [draftCrop, setDraftCrop] = useState<PercentCrop>({
    unit: "%",
    x: 0,
    y: 0,
    width: 100,
    height: 100,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasRegion = useRef<HTMLElement>(null);
  const resetTrigger = useRef<HTMLButtonElement>(null);
  const inspector = useRef<HTMLElement>(null);
  const activeSource = useRef<ImageSource>(null);
  const recoveredUrlRef = useRef<string | null>(null);
  const pending = useRef<AbortController>(null);
  const dragDepth = useRef(0);
  const [recoveredSource, setRecoveredSource] = useState<{ file: File; url: string } | null>(null);
  const [enableWaveBg, setEnableWaveBg] = useState(false);
  const [isCompactLayout, setIsCompactLayout] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const isCompactRef = useRef(false);
  const isDark = useStudioDark();

  useEffect(() => {
    const compactMq = window.matchMedia("(max-width: 760px), (max-width: 900px) and (max-height: 500px)");
    const syncCompact = () => {
      const compact = compactMq.matches;
      const wasCompact = isCompactRef.current;
      isCompactRef.current = compact;
      setIsCompactLayout(compact);
      if (!compact) setInspectorOpen(true);
      else if (!wasCompact) setInspectorOpen(false);
    };
    syncCompact();
    compactMq.addEventListener("change", syncCompact);
    return () => compactMq.removeEventListener("change", syncCompact);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 768px), (pointer: coarse)");
    const update = () => {
      const lowCores = typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 2;
      setEnableWaveBg(!mq.matches && !lowCores);
    };
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const documentState = history.present;
  const preview = documentState?.source;
  const previewUrl = preview && recoveredSource?.file === preview.file ? recoveredSource.url : (preview?.url ?? "");
  const hasImage = Boolean(preview);
  const outputMetrics = useMemo(
    () => (documentState ? computeCompositionMetrics(documentState) : null),
    [documentState]
  );
  const defaultExportSize = useMemo(
    () => (documentState ? getExportDimensions(documentState, 1) : null),
    [documentState]
  );

  const orientedWidth = documentState
    ? documentState.transform.rotation === 90 || documentState.transform.rotation === 270
      ? documentState.dimensions.height
      : documentState.dimensions.width
    : 1;
  const orientedHeight = documentState
    ? documentState.transform.rotation === 90 || documentState.transform.rotation === 270
      ? documentState.dimensions.width
      : documentState.dimensions.height
    : 1;

  const selectedRatio = CROP_RATIOS.find((r) => r.id === cropRatioId);
  const selectedSocial = SOCIAL_CROP_PRESETS.find((p) => p.id === socialCropId);
  const activeCropAspect = selectedSocial
    ? selectedSocial.value
    : selectedRatio?.value === "original"
      ? orientedWidth / orientedHeight
      : selectedRatio?.value;

  const enterCropMode = useCallback(
    (doc = documentState) => {
      if (!doc) return;
      setCropRatioId("free");
      setSocialCropId(null);
      setDraftCrop(
        sourceCropToOrientedPercent(
          doc.crop,
          doc.dimensions.width,
          doc.dimensions.height,
          doc.transform.rotation
        )
      );
      setIsCropping(true);
    },
    [documentState]
  );

  function applyAspectPreset(aspect: number | undefined) {
    setDraftCrop(buildAspectPercentCrop(aspect, orientedWidth, orientedHeight));
    if (!isCropping) setIsCropping(true);
  }

  const updateDocument = useCallback(
    (patch: Partial<EditorDocumentState>, groupKey?: string) => {
      reactMascot("working", { thought: tool.id });
      dispatch({ type: "UPDATE_DOCUMENT", patch, groupKey });
    },
    [tool.id]
  );

  const selectImage = useCallback(async (file: File | "sample" | undefined) => {
    if (!file) return;
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setLoading(true);
    setError("");

    try {
      if (file === "sample") {
        const response = await fetch(studioSample, { signal: request.signal });
        if (!response.ok) throw new Error("The sample couldn’t be opened. Choose an image to continue.");
        const blob = await response.blob();
        file = new File([blob], "studio-sample.webp", { type: blob.type });
      }
      const source = await openImage(file, request.signal);
      if (request.signal.aborted) {
        URL.revokeObjectURL(source.url);
        return;
      }
      if (activeSource.current) URL.revokeObjectURL(activeSource.current.url);
      if (recoveredUrlRef.current) {
        URL.revokeObjectURL(recoveredUrlRef.current);
        recoveredUrlRef.current = null;
      }
      setRecoveredSource(null);
      activeSource.current = source;

      reactMascot("excited", { message: "Yayyy! Image ready!" });
      dispatch({ type: "SET_SOURCE", source });
      setTool(tools[0]);
      setInspectorOpen(!isCompactRef.current);
      setZoom("fit");
      setIsCropping(false);
      setComparing(false);
      if (window.location.pathname !== "/studio/screenshotstudio") {
        window.history.pushState(null, "", "/studio/screenshotstudio");
      }
    } catch (error) {
      if (!request.signal.aborted) {
        reactMascot("error");
        setError(error instanceof Error ? error.message : "This image couldn’t be opened.");
      }
    } finally {
      if (!request.signal.aborted) {
        pending.current = null;
        setLoading(false);
      }
    }
  }, []);

  const recoverPreviewUrl = useCallback(() => {
    if (!preview?.file) return;
    if (recoveredUrlRef.current) URL.revokeObjectURL(recoveredUrlRef.current);
    const nextUrl = URL.createObjectURL(preview.file);
    recoveredUrlRef.current = nextUrl;
    setRecoveredSource({ file: preview.file, url: nextUrl });
  }, [preview]);

  useEffect(() => {
    function handlePopState() {
      if (window.location.pathname === "/studio" && activeSource.current) {
        URL.revokeObjectURL(activeSource.current.url);
        activeSource.current = null;
        if (recoveredUrlRef.current) {
          URL.revokeObjectURL(recoveredUrlRef.current);
          recoveredUrlRef.current = null;
        }
        setRecoveredSource(null);
        setIsCropping(false);
        setExportOpen(false);
        setConfirmResetOpen(false);
        setDockOpen(false);
        reactMascot("idle");
        dispatch({ type: "CLEAR_SOURCE" });
        resetAdjustedSourceCache();
      } else if (window.location.pathname === "/studio/screenshotstudio" && !activeSource.current) {
        window.history.replaceState(null, "", "/studio");
      }
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    function pasteImage(event: ClipboardEvent) {
      if (event.defaultPrevented || (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.closest("input, textarea")))) return;
      const file = Array.from(event.clipboardData?.files ?? []).find((item) => imageTypes.includes(item.type));
      if (!file) return;
      event.preventDefault();
      void selectImage(file);
    }

    const region = canvasRegion.current;
    document.addEventListener("paste", pasteImage);
    return () => {
      document.removeEventListener("paste", pasteImage);
      pending.current?.abort();
      const sourceToRevoke = activeSource.current;
      queueMicrotask(() => {
        // Keep active blob URLs across Fast Refresh / StrictMode while workspace stays mounted.
        if (!region?.isConnected) {
          if (sourceToRevoke && activeSource.current === sourceToRevoke) {
            URL.revokeObjectURL(sourceToRevoke.url);
            activeSource.current = null;
          }
          if (recoveredUrlRef.current) {
            URL.revokeObjectURL(recoveredUrlRef.current);
            recoveredUrlRef.current = null;
          }
          resetAdjustedSourceCache();
        }
      });
    };
  }, [selectImage]);

  function openResetDialog(trigger: HTMLButtonElement | null) {
    resetTrigger.current = trigger;
    setConfirmResetOpen(true);
  }

  const cancelReset = useCallback(() => {
    setConfirmResetOpen(false);
    resetTrigger.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || exportOpen) return;
      // The dock reports that it closed in an effect, after the dialog has taken focus.
      if (event.key === "Escape" && confirmResetOpen) {
        cancelReset();
        return;
      }
      if (dockOpen) return;
      if (event.key === "Escape" && isCropping) {
        setIsCropping(false);
        return;
      }

      const target = event.target;
      const isTextInput =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.tagName === "TEXTAREA" ||
          (target instanceof HTMLInputElement &&
            target.type !== "range" &&
            target.type !== "checkbox" &&
            target.type !== "radio" &&
            target.type !== "button"));
      if (isTextInput) return;

      const mod = event.metaKey || event.ctrlKey;
      if (!mod) return;

      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        dispatch({ type: "UNDO" });
      } else if ((key === "z" && event.shiftKey) || (event.ctrlKey && !event.metaKey && key === "y")) {
        event.preventDefault();
        dispatch({ type: "REDO" });
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [exportOpen, confirmResetOpen, isCropping, dockOpen, cancelReset]);

  useEffect(() => {
    if (hasImage) canvasRegion.current?.focus({ preventScroll: true });
  }, [hasImage]);

  useEffect(() => {
    if (!hasImage || !canIdlePreload()) return;
    let idleId: number | undefined;
    let timerId: number | undefined;
    const rafId = requestAnimationFrame(() => {
      if (typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(
          () => {
            preloadCrop();
            preloadExport();
          },
          { timeout: 1200 }
        );
      } else {
        timerId = window.setTimeout(() => {
          preloadCrop();
          preloadExport();
        }, 250);
      }
    });
    return () => {
      cancelAnimationFrame(rafId);
      if (idleId !== undefined && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) clearTimeout(timerId);
    };
  }, [hasImage]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !documentState || isCropping) return;
    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      if (cancelled) return;
      renderComposition(canvas, documentState, {
        maxPreviewSide: scrubbingAdjustments ? 900 : 1800,
        bypassAdjustments: comparing,
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [documentState, isCropping, comparing, scrubbingAdjustments]);

  function selectTool(item: StudioTool) {
    setScrubbingAdjustments(false);
    if (isCompactRef.current && inspectorOpen && tool.id === item.id && item.id !== "crop") {
      setInspectorOpen(false);
      return;
    }
    reactMascot("curious");
    setTool(item);
    setInspectorOpen(true);
    if (item.id === "crop" && documentState) enterCropMode(documentState);
    else setIsCropping(false);
    if (inspector.current) inspector.current.scrollTop = 0;
  }

  function handleResetFrame() {
    if (!documentState) return;
    updateDocument({
      frame: {
        preset: "macos-light",
        appearance: "light",
        showTitleBar: true,
        showControls: true,
        monochromeControls: false,
        title: documentState.source.file.name,
        customBarColor: "",
        showBorder: true,
        borderColor: "",
        browserUrl: "afterframe.app",
        showAddressBar: true,
        showNavControls: true,
      },
      composition: {
        ...documentState.composition,
        cornerRadius: 12,
      },
    });
  }

  return (
    <MotionConfig reducedMotion="user">
    <div
      className={styles.workspace}
      id={studioThemeRoot}
      data-has-image={hasImage}
      suppressHydrationWarning
      ref={initializeWorkspace}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
      }}
      onDrop={(event) => {
        if (event.dataTransfer.files.length) event.preventDefault();
      }}
    >
      <a className={styles.skipLink} href="#studio-canvas">Skip to canvas</a>
      <header className={styles.toolbar}>
        <div className={styles.identity}>
          <Link href="/" className={styles.wordmark} aria-label="Back to Afterframe">
            <BrandMark />
            <span>{brand.wordmark}</span>
          </Link>
          <span className={styles.identityDivider} aria-hidden="true">/</span>
          <Link href="/tools" prefetch={false} className={styles.toolsLink}>Tools</Link>
          <span className={styles.identityDivider} aria-hidden="true">/</span>
          <span className={styles.identityLabel}>Studio</span>
        </div>
        <div className={styles.actions}>
          <ThemeToggle />
          <Button
            className={styles.export}
            disabled={!documentState}
            aria-haspopup="dialog"
            title={documentState ? "Advanced export settings" : "Upload an image to export"}
            onPointerEnter={() => { if (documentState) preloadExport(); }}
            onFocus={() => { if (documentState) preloadExport(); }}
            onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
              event.currentTarget.focus();
              reactMascot("happy");
              setExportOpen(true);
            }}
          >
            <ToolIcon path={downloadPath} />
            Export
          </Button>
        </div>
      </header>

      <div className={styles.editor}>
        <div className={styles.previewColumn}>
          <main ref={canvasRegion} id="studio-canvas" className={styles.canvas} aria-label={brand.studio} tabIndex={-1}>
          {hasImage && (enableWaveBg ? (
            <WaveGridBackground
              className={styles.canvasWaveBg}
              gridSize={28}
              colorBase={isDark ? "#232830" : "#dcd8cf"}
              colorHigh={isDark ? "#4d6d8f" : "#6c92ba"}
              vignette={false}
            />
          ) : (
            <div className={`${styles.canvasWaveBg} ${styles.canvasWaveFallback}`} aria-hidden="true" />
          ))}
          <div className={styles.canvasHeader}>
            <span className={styles.canvasTitle}>Canvas</span>
            <span className={styles.documentName}>{preview?.file.name ?? "Untitled"}</span>
            {preview && documentState && (
              <button
                type="button"
                className={`${styles.canvasResetButton} ${styles.canvasResetLeft}`}
                onClick={handleResetFrame}
              >
                Reset frame
              </button>
            )}
            {preview && defaultExportSize && (
              <span className={styles.dimensions}>
                {preview.image.naturalWidth} × {preview.image.naturalHeight} px
                {" · "}
                Output {defaultExportSize.width} × {defaultExportSize.height} px
              </span>
            )}
            {preview && documentState && (
              <button
                type="button"
                className={`${styles.canvasResetButton} ${styles.canvasResetRight}`}
                disabled={history.past.length === 0}
                onClick={(event) => openResetDialog(event.currentTarget)}
              >
                Reset all edits
              </button>
            )}
          </div>
          <div
            className={styles.stage}
            role="region"
            aria-label="Image preview"
            tabIndex={zoom !== "fit" && !isCropping ? 0 : undefined}
            data-dragging={dragging}
            onDragEnter={(event) => {
              if (!event.dataTransfer.types.includes("Files")) return;
              event.preventDefault();
              dragDepth.current += 1;
              setDragging(true);
            }}
            onDragLeave={() => {
              dragDepth.current = Math.max(0, dragDepth.current - 1);
              if (!dragDepth.current) setDragging(false);
            }}
            onDrop={(event) => {
              dragDepth.current = 0;
              setDragging(false);
              if (!event.dataTransfer.files.length) return;
              event.preventDefault();
              void selectImage(event.dataTransfer.files[0]);
            }}
          >
            <input
              ref={input}
              type="file"
              accept={imageTypes.join(",")}
              hidden
              onChange={(event) => {
                void selectImage(event.currentTarget.files?.[0]);
                event.currentTarget.value = "";
              }}
            />
            {preview && documentState ? (
              isCropping ? (
                <div className={styles.preview}>
                  <ReactCrop
                    crop={draftCrop}
                    onChange={(_px, percentCrop) => setDraftCrop(percentCrop)}
                    aspect={activeCropAspect}
                    ruleOfThirds
                    className={styles.cropStage}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt={preview.file.name}
                      className={styles.cropSourceImage}
                      onError={recoverPreviewUrl}
                    />
                  </ReactCrop>
                </div>
              ) : (
                <div className={styles.preview} data-zoomed={zoom !== "fit"}>
                  <div
                    className={styles.previewFrame}
                    data-transparent={documentState.background.type === "transparent"}
                    style={outputMetrics ? {
                      width: zoom === "fit"
                        ? `min(100cqw, ${outputMetrics.outputWidth}px, calc(100cqh * ${outputMetrics.outputWidth / outputMetrics.outputHeight}))`
                        : `${Math.round(outputMetrics.outputWidth * zoom)}px`,
                    } : undefined}
                  >
                    <Image
                      key={previewUrl}
                      src={previewUrl}
                      alt={preview.file.name}
                      width={preview.image.naturalWidth}
                      height={preview.image.naturalHeight}
                      unoptimized
                      className={styles.sourceBridge}
                      onError={recoverPreviewUrl}
                    />
                    <canvas
                      ref={canvasRef}
                      className={styles.previewCanvas}
                      data-testid="studio-render-canvas"
                    />
                    {tool.id === "privacy" && (
                      <PrivacyOverlay
                        doc={documentState}
                        activeMode={privacyMode}
                        selectedId={selectedMaskId}
                        onSelectMask={setSelectedMaskId}
                        onUpdate={updateDocument}
                        onCommitHistory={() => dispatch({ type: "COMMIT_HISTORY" })}
                      />
                    )}
                  </div>
                </div>
              )
            ) : (
              <section className={styles.empty} aria-labelledby="studio-start-title" data-enter>
                <div className={styles.emptyIntro}>
                  <h1 id="studio-start-title">Style your screenshot.</h1>
                  <p>Add a frame and backdrop, then export at up to 2×. Your images stay on this device.</p>
                  <div className={styles.emptyActions}>
                    <Button className={styles.choose} onClick={() => input.current?.click()}>
                      <ToolIcon path={uploadPath} />
                      Choose image
                    </Button>
                    <Button className={styles.sampleButton} onClick={() => void selectImage("sample")}>
                      Try a sample
                    </Button>
                  </div>
                  <p className={styles.formats}>
                    <motion.span
                      className={styles.formatsText}
                      style={{
                        WebkitMaskImage:
                          "linear-gradient(-75deg, white calc(var(--mask-x) + 15%), rgb(255 255 255 / 58%) calc(var(--mask-x) + 30%), white calc(var(--mask-x) + 45%))",
                        maskImage:
                          "linear-gradient(-75deg, white calc(var(--mask-x) + 15%), rgb(255 255 255 / 58%) calc(var(--mask-x) + 30%), white calc(var(--mask-x) + 45%))",
                      }}
                      initial={{ ["--mask-x" as string]: "100%" }}
                      animate={{ ["--mask-x" as string]: "-100%" }}
                      transition={{ repeat: Infinity, duration: 2.2, ease: "linear", repeatDelay: 2.2 }}
                    >
                      Drop or paste a PNG, JPEG or WebP.
                    </motion.span>
                    <motion.span
                      aria-hidden="true"
                      className={styles.formatsGlow}
                      initial={{ backgroundPosition: "100% 0", opacity: 0 }}
                      animate={{ backgroundPosition: ["100% 0", "0% 0"], opacity: [0, 0.9, 0] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: "linear", repeatDelay: 2.2 }}
                    />
                  </p>
                  {loading && <p className={styles.formats} role="status">Opening image…</p>}
                  {error && <p className={styles.error} role="alert">{error}</p>}
                </div>
                <div className={styles.example}>
                  <Image
                    className={styles.exampleArtwork}
                    src="/images/cloudy-meadow.webp"
                    alt=""
                    width={1774}
                    height={887}
                    sizes="(max-width: 64rem) 90vw, 520px"
                    preload
                  />
                  <div className={styles.exampleFrame}>
                    <div className={styles.exampleBar}>
                      <span aria-hidden="true"><i /><i /><i /></span>
                      <span>field-notes</span>
                    </div>
                    <Image src={studioSample} alt="A fictional terminal screenshot" width={640} height={350} sizes="(max-width: 64rem) 80vw, 440px" />
                  </div>
                </div>
              </section>
            )}
            {hasImage && loading && <p role="status">Opening image…</p>}
            {hasImage && error && <p className={styles.error} role="alert">{error}</p>}
          </div>
          {preview && documentState && !isCropping && (
            <div className={styles.canvasFooter}>
              <div className={styles.history} aria-label="Editing history">
                <button
                  type="button"
                  aria-label="Undo"
                  className={styles.historyButton}
                  disabled={history.past.length === 0}
                  onClick={() => dispatch({ type: "UNDO" })}
                >
                  <ToolIcon path="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3" />
                  <span className={styles.historyLabel}>Undo</span>
                </button>
                <button
                  type="button"
                  aria-label="Redo"
                  className={styles.historyButton}
                  disabled={history.future.length === 0}
                  onClick={() => dispatch({ type: "REDO" })}
                >
                  <ToolIcon path="m16 5 4 4-4 4m4-4H10a5 5 0 0 0 0 10h3" />
                  <span className={styles.historyLabel}>Redo</span>
                </button>
              </div>
              <div className={styles.zoomControls} aria-label="Preview zoom">
                <button
                  type="button"
                  className={styles.zoomButton}
                  aria-label="Zoom out"
                  onClick={() => setZoom((z) => Math.max(0.25, Number(((z === "fit" ? 1 : z) - 0.25).toFixed(2))))}
                >
                  −
                </button>
                <button
                  type="button"
                  className={styles.zoomReadout}
                  aria-label="Reset zoom"
                  onClick={() => setZoom("fit")}
                >
                  {zoom === "fit" ? "Fit" : `${Math.round(zoom * 100)}%`}
                </button>
                <button
                  type="button"
                  className={styles.zoomButton}
                  aria-label="Zoom in"
                  onClick={() => setZoom((z) => Math.min(2, Number(((z === "fit" ? 1 : z) + 0.25).toFixed(2))))}
                >
                  +
                </button>
              </div>
              <div className={styles.canvasActions}>
                <ExportActions key={preview.url} doc={documentState} showDownload={false} />
                <Button className={styles.choose} onClick={() => input.current?.click()}>Replace image</Button>
              </div>
            </div>
          )}
        </main>
          <div className={styles.dockSlot}>
            <StudioDock
              items={tools}
              activeId={isCompactLayout && !inspectorOpen ? "" : tool.id}
              onOpenChange={setDockOpen}
              onCropIntent={preloadCrop}
              onResetFrame={documentState ? handleResetFrame : undefined}
              onResetAll={documentState ? openResetDialog : undefined}
              canResetAll={history.past.length > 0}
              onSelect={(id) => {
                const next = tools.find((item) => item.id === id);
                if (next) selectTool(next);
              }}
            />
          </div>
        </div>

        <aside
          className={styles.properties}
          ref={inspector}
          id="studio-properties"
          data-open={inspectorOpen}
          aria-labelledby="studio-tool-title"
          aria-hidden={isCompactLayout && !inspectorOpen}
          onPointerUpCapture={() => dispatch({ type: "COMMIT_HISTORY" })}
          onBlurCapture={() => dispatch({ type: "COMMIT_HISTORY" })}
        >
          <div className={styles.propertiesHeader}>
            <h2 id="studio-tool-title">{tool.label}</h2>
            <button
              type="button"
              className={styles.propertiesCloseButton}
              aria-label="Close panel"
              onClick={() => setInspectorOpen(false)}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className={styles.propertiesBody}>
              <CalmSection sectionKey={tool.id}>
                <p>{tool.description}</p>
                {tool.id === "frame" && documentState && (
                  <FramePanel doc={documentState} onUpdate={updateDocument} />
                )}
                {tool.id === "background" && documentState && (
                  <BackgroundPanel doc={documentState} onUpdate={updateDocument} />
                )}
                {tool.id === "layout" && documentState && (
                  <CompositionPanel doc={documentState} onUpdate={updateDocument} />
                )}
                {tool.id === "crop" && documentState && (
                  <CropPanel
                    doc={documentState}
                    isCropping={isCropping}
                    ratioId={cropRatioId}
                    socialId={socialCropId}
                    onSelectRatio={(id) => {
                      setCropRatioId(id);
                      setSocialCropId(null);
                      const ratio = CROP_RATIOS.find((r) => r.id === id);
                      const aspect =
                        ratio?.value === "original" ? orientedWidth / orientedHeight : ratio?.value;
                      applyAspectPreset(aspect);
                    }}
                    onSelectSocial={(id) => {
                      setSocialCropId(id);
                      setCropRatioId(null);
                      const preset = SOCIAL_CROP_PRESETS.find((p) => p.id === id);
                      applyAspectPreset(preset?.value);
                    }}
                    onStartCrop={() => enterCropMode(documentState)}
                    onApplyCrop={() => {
                      const crop = orientedPercentToSourceCrop(
                        draftCrop,
                        documentState.dimensions.width,
                        documentState.dimensions.height,
                        documentState.transform.rotation
                      );
                      reactMascot("working", { thought: "crop" });
                      dispatch({
                        type: "UPDATE_DOCUMENT",
                        patch: { crop, smartTrim: { ...documentState.smartTrim, enabled: false } },
                      });
                      setIsCropping(false);
                      if (isCompactRef.current) setInspectorOpen(false);
                    }}
                    onCancelCrop={() => {
                      setIsCropping(false);
                      if (isCompactRef.current) setInspectorOpen(false);
                    }}
                    onResetCrop={() => {
                      reactMascot("working", { thought: "crop" });
                      dispatch({
                        type: "UPDATE_DOCUMENT",
                        patch: { crop: null, smartTrim: { ...documentState.smartTrim, enabled: false } },
                      });
                      setIsCropping(false);
                    }}
                    onApplySmartTrim={(crop, tolerance) => {
                      reactMascot("working", { thought: "privacy" });
                      dispatch({
                        type: "UPDATE_DOCUMENT",
                        patch: { crop, smartTrim: { enabled: Boolean(crop), tolerance } },
                      });
                      setIsCropping(false);
                    }}
                  />
                )}
                {tool.id === "adjustments" && documentState && (
                  <AdjustmentsPanel
                    doc={documentState}
                    comparing={comparing}
                    onToggleCompare={() => setComparing((prev) => !prev)}
                    onScrubChange={setScrubbingAdjustments}
                    onUpdate={updateDocument}
                  />
                )}
                {tool.id === "output" && documentState && (
                  <CanvasPanel doc={documentState} onUpdate={updateDocument} />
                )}
                {tool.id === "privacy" && documentState && (
                  <PrivacyPanel
                    doc={documentState}
                    activeMode={privacyMode}
                    selectedId={selectedMaskId}
                    onChangeMode={setPrivacyMode}
                    onSelectMask={setSelectedMaskId}
                    onUpdate={updateDocument}
                  />
                )}
              </CalmSection>
            </div>
        </aside>
      </div>

      <Companion />
      {exportOpen && documentState && (
        <ExportDialog
          doc={documentState}
          onUpdateSettings={(exportSettings) => updateDocument({ exportSettings })}
          onClose={() => setExportOpen(false)}
        />
      )}

      {confirmResetOpen && (
        <div className={styles.dialogBackdrop} role="presentation" onClick={cancelReset}>
          <div
            className={styles.dialogCard}
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-dialog-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="reset-dialog-title">Reset entire composition?</h3>
            <p>This reverts frame, background, crop, adjustments, and canvas settings back to defaults. You can still Undo.</p>
            <div className={styles.cropActions}>
              <button
                type="button"
                autoFocus
                className={styles.secondaryAction}
                onClick={cancelReset}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.primaryAction}
                onClick={() => {
                  reactMascot("idle");
                  dispatch({ type: "RESET_DOCUMENT" });
                  try {
                    localStorage.removeItem("afterframe-style-preset");
                  } catch {}
                  setComparing(false);
                  setIsCropping(false);
                  setConfirmResetOpen(false);
                }}
              >
                Reset edits
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </MotionConfig>
  );
}
