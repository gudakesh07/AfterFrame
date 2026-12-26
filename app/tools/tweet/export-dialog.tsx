"use client";

import { MascotDecoration, reactMascot } from "../../../components/mascot-companion";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import studioStyles from "../../studio/workspace.module.css";
import {
  buildTweetDefaultFilename,
  copyTweetToClipboard,
  DEFAULT_JPEG_QUALITY,
  encodeTweetExportBlob,
  MAX_TWEET_EXPORT_SIDE,
  normalizeExportFilename,
  triggerBlobDownload,
  TWEET_EXPORT_FORMATS,
  TWEET_EXPORT_SCALES,
  validateTweetExportBudget,
  type TweetExportFormat,
  type TweetExportScale,
  type TweetExportSnapshot,
} from "./export-utils";
import { renderTweetComposition } from "./renderer";

interface TweetExportDialogProps {
  snapshot: TweetExportSnapshot;
  loadArtwork?: (src: string) => Promise<HTMLImageElement>;
  onClose: () => void;
}

export function TweetExportDialog({ snapshot, loadArtwork, onClose }: TweetExportDialogProps) {
  const [format, setFormat] = useState<TweetExportFormat>("png");
  const [scale, setScale] = useState<TweetExportScale>(1);
  const [quality, setQuality] = useState(DEFAULT_JPEG_QUALITY);
  const [customFilename, setCustomFilename] = useState<string | null>(null);
  const [busy, setBusy] = useState<"download" | "clipboard" | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const budget = validateTweetExportBudget(snapshot.logicalDimensions, snapshot.settings.ratio, scale);
  const filename = customFilename ?? buildTweetDefaultFilename(snapshot.post, format);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    try {
      renderTweetComposition(canvas, snapshot.post, snapshot.settings, snapshot.assets, {
        scale: 1,
        maxSide: 960,
        fillTransparentWith: format === "jpeg" ? "#ffffff" : undefined,
      });
    } catch {
      // Errors on missing/failed assets are surfaced on export action.
    }
    return () => {
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [snapshot, format]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    const trigger = document.activeElement;
    dialog.showModal();
    closeRef.current?.focus();
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, []);

  async function runExport(action: "download" | "clipboard") {
    if (busy || !budget.ok) return;
    reactMascot("working", { exporting: true });
    setBusy(action);
    setStatus("");
    setError("");
    try {
      if (action === "download") {
        const targetName = normalizeExportFilename(filename, format);
        const blob = await encodeTweetExportBlob(snapshot, format, scale, quality, loadArtwork);
        triggerBlobDownload(blob, targetName);
        reactMascot("excited", { message: "Yayyy!" });
        setStatus(`Download started: ${targetName} (${budget.width} × ${budget.height} px).`);
      } else {
        await copyTweetToClipboard(snapshot, scale, loadArtwork);
        reactMascot("happy", { message: "Yayyy!" });
        setStatus(`Copied ${budget.width} × ${budget.height} px PNG to clipboard.`);
      }
    } catch (err) {
      reactMascot("error", { message: "Oops! Try again?" });
      setError(err instanceof Error ? err.message : "Export failed. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={`${studioStyles.dialogCard} ${studioStyles.exportDialog}`}
      aria-labelledby="tweet-export-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = event.currentTarget.querySelectorAll<HTMLElement>("button:enabled, input:enabled");
        const first = controls[0];
        const last = controls[controls.length - 1];
        const active = document.activeElement;
        if (active === first && event.shiftKey) {
          event.preventDefault();
          last?.focus();
        } else if (active === last && !event.shiftKey) {
          event.preventDefault();
          first?.focus();
        }
      }}
    >
      <div className={studioStyles.exportDialogContent}>
        <div className={studioStyles.exportHeader}>
          <h3 id="tweet-export-dialog-title">Export image</h3>
          <MascotDecoration />
          <button
            type="button"
            ref={closeRef}
            className={studioStyles.dialogCloseButton}
            aria-label="Close export dialog"
            onClick={onClose}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className={studioStyles.exportPreviewPane}>
          <div
            className={studioStyles.exportPreviewStage}
            data-transparent={snapshot.settings.background.type === "transparent" && format !== "jpeg"}
          >
            <canvas ref={previewCanvasRef} className={studioStyles.exportPreviewCanvas} aria-hidden="true" />
          </div>
        </div>

        <div className={studioStyles.exportSettings}>
          <div className={studioStyles.controlGroup}>
            <span className={studioStyles.controlLabel}>Format</span>
            <div className={studioStyles.segmented} role="group" aria-label="Export format">
              {TWEET_EXPORT_FORMATS.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  aria-pressed={format === fmt}
                  onClick={() => {
                    setFormat(fmt);
                    setError("");
                    setStatus("");
                  }}
                >
                  {fmt.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className={studioStyles.controlGroup}>
            <span className={studioStyles.rangeHeader}>
              <span className={studioStyles.controlLabel}>Resolution</span>
              <span className={studioStyles.rangeValue}>{budget.width} × {budget.height} px</span>
            </span>
            <div className={studioStyles.segmentedThree} role="group" aria-label="Resolution scale">
              {TWEET_EXPORT_SCALES.map((s) => {
                const candidate = validateTweetExportBudget(snapshot.logicalDimensions, snapshot.settings.ratio, s);
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={scale === s}
                    onClick={() => {
                      setScale(s);
                      setError("");
                      setStatus("");
                    }}
                  >
                    {s}× ({candidate.width} × {candidate.height})
                  </button>
                );
              })}
            </div>
            <p className={studioStyles.hintText}>
              Exports are limited to {MAX_TWEET_EXPORT_SIDE.toLocaleString("en")} px per side and 24 MP total.
            </p>
            {!budget.ok && (
              <p className={studioStyles.error} role="alert">{budget.reason}</p>
            )}
          </div>

          {format === "jpeg" && (
            <label className={studioStyles.fieldRow}>
              <span className={studioStyles.rangeHeader}>
                <span className={studioStyles.controlLabel}>Quality</span>
                <span className={studioStyles.rangeValue}>{Math.round(quality * 100)}%</span>
              </span>
              <input
                type="range"
                aria-label="Export quality"
                min={50}
                max={100}
                value={Math.round(quality * 100)}
                onChange={(e) => setQuality(Number(e.target.value) / 100)}
              />
            </label>
          )}

          {snapshot.settings.background.type === "transparent" && format === "jpeg" && (
            <p className={studioStyles.hintText}>
              JPEG does not support transparency; transparent areas export filled with white.
            </p>
          )}

          <label className={studioStyles.fieldRow}>
            <span className={studioStyles.controlLabel}>Filename</span>
            <input
              type="text"
              aria-label="Export filename"
              className={studioStyles.textInput}
              value={filename}
              onFocus={(e) =>
                e.currentTarget.scrollIntoView({
                  block: "nearest",
                  behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
                })
              }
              onChange={(e) => setCustomFilename(e.target.value)}
            />
          </label>
        </div>

        <div className={studioStyles.exportActions}>
          <div className={studioStyles.cropActions}>
            <button
              type="button"
              className={studioStyles.primaryAction}
              disabled={!budget.ok}
              aria-disabled={busy !== null || !budget.ok}
              onClick={() => void runExport("download")}
            >
              {busy === "download" ? "Preparing…" : `Download ${format.toUpperCase()}`}
            </button>
            <button
              type="button"
              className={studioStyles.secondaryAction}
              disabled={!budget.ok}
              aria-disabled={busy !== null || !budget.ok}
              onClick={() => void runExport("clipboard")}
            >
              {busy === "clipboard" ? "Copying…" : "Copy PNG"}
            </button>
          </div>
          <p className={studioStyles.exportStatus} role="status">{status}</p>
          {error && <p className={studioStyles.error} role="alert">{error}</p>}
        </div>
      </div>
    </dialog>
  );
}
