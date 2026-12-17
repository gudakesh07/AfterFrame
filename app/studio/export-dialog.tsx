"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { EditorDocumentState } from "./editor-state";
import {
  buildDefaultFilename,
  copyCompositionToClipboard,
  encodeCompositionBlob,
  getExportDimensions,
  getSupportedExportFormats,
  MAX_EXPORT_SIDE,
  normalizeExportFilename,
  triggerBlobDownload,
  type ExportFormat,
} from "./export-utils";
import { renderComposition } from "./renderer";
import styles from "./workspace.module.css";

interface ExportDialogProps {
  doc: EditorDocumentState;
  onUpdateSettings: (settings: EditorDocumentState["exportSettings"]) => void;
  onClose: () => void;
}

export function ExportDialog({ doc, onUpdateSettings, onClose }: ExportDialogProps) {
  const { format, scale, quality } = doc.exportSettings;
  const supportedFormats = useMemo(() => getSupportedExportFormats(), []);
  const activeFormat: ExportFormat = supportedFormats.includes(format) ? format : "png";

  const [customFilename, setCustomFilename] = useState<string | null>(null);

  const { width, height } = getExportDimensions(doc, scale);
  const filename = customFilename ?? buildDefaultFilename(doc, activeFormat, scale);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    renderComposition(canvas, doc, {
      maxPreviewSide: 960,
      fillTransparentWith: activeFormat === "jpeg" ? "#ffffff" : undefined,
    });
  }, [doc, activeFormat]);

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

  return (
    <dialog
      ref={dialogRef}
      className={`${styles.dialogCard} ${styles.exportDialog}`}
      aria-labelledby="export-dialog-title"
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
          last.focus();
        } else if (active === last && !event.shiftKey) {
          event.preventDefault();
          first.focus();
        }
      }}
    >
      <div className={styles.exportDialogContent}>
        <div className={styles.exportHeader}>
          <h3 id="export-dialog-title">Export image</h3>
          <button
            type="button"
            ref={closeRef}
            className={styles.dialogCloseButton}
            aria-label="Close export dialog"
            onClick={onClose}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className={styles.exportPreviewPane}>
          <div
            className={styles.exportPreviewStage}
            data-transparent={doc.background.type === "transparent" && activeFormat !== "jpeg"}
          >
            <canvas ref={previewCanvasRef} className={styles.exportPreviewCanvas} aria-hidden="true" />
          </div>
        </div>

        <div className={styles.exportSettings}>
          <div className={styles.controlGroup}>
            <span className={styles.controlLabel}>Format</span>
            <div className={styles.segmentedThree} role="group" aria-label="Export format">
              {supportedFormats.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  aria-pressed={activeFormat === fmt}
                  onClick={() => onUpdateSettings({ ...doc.exportSettings, format: fmt })}
                >
                  {fmt.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.controlGroup}>
            <span className={styles.rangeHeader}>
              <span className={styles.controlLabel}>Resolution</span>
              <span className={styles.rangeValue}>{width} × {height} px</span>
            </span>
            <div className={styles.segmented} role="group" aria-label="Resolution scale">
              {([1, 2] as const).map((s) => {
                const size = getExportDimensions(doc, s);
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={scale === s}
                    onClick={() => onUpdateSettings({ ...doc.exportSettings, scale: s })}
                  >
                    {s}× ({size.width} × {size.height})
                  </button>
                );
              })}
            </div>
            <p className={styles.hintText}>Exports are limited to {MAX_EXPORT_SIDE.toLocaleString("en")} px per side.</p>
          </div>

          {activeFormat !== "png" && (
            <label className={styles.fieldRow}>
              <span className={styles.rangeHeader}>
                <span className={styles.controlLabel}>Quality</span>
                <span className={styles.rangeValue}>{Math.round(quality * 100)}%</span>
              </span>
              <input
                type="range"
                aria-label="Export quality"
                min={50}
                max={100}
                value={Math.round(quality * 100)}
                onChange={(e) =>
                  onUpdateSettings({ ...doc.exportSettings, quality: Number(e.target.value) / 100 })
                }
              />
            </label>
          )}

          {doc.background.type === "transparent" && activeFormat === "jpeg" && (
            <p className={styles.hintText}>
              JPEG does not support transparency; transparent areas export filled with white.
            </p>
          )}

          <label className={styles.fieldRow}>
            <span className={styles.controlLabel}>Filename</span>
            <input
              type="text"
              aria-label="Export filename"
              className={styles.textInput}
              value={filename}
              onChange={(e) => setCustomFilename(e.target.value)}
            />
          </label>
        </div>

        <ExportActions doc={doc} format={activeFormat} scale={scale} quality={quality} filename={filename} />
      </div>
    </dialog>
  );
}

export function ExportActions({
  doc,
  format = "png",
  scale = 1,
  quality = 1,
  filename = buildDefaultFilename(doc, format, scale),
  showDownload = true,
}: {
  doc: EditorDocumentState;
  format?: ExportFormat;
  scale?: 1 | 2;
  quality?: number;
  filename?: string;
  showDownload?: boolean;
}) {
  const [busy, setBusy] = useState<"download" | "clipboard" | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function runExport(action: "download" | "clipboard") {
    if (busy) return;
    setBusy(action);
    setStatus("");
    setError("");
    const { width, height } = getExportDimensions(doc, scale);
    try {
      if (action === "download") {
        const targetName = normalizeExportFilename(filename, format);
        const blob = await encodeCompositionBlob(doc, format, scale, quality);
        triggerBlobDownload(blob, targetName);
        setStatus(`Download started: ${targetName} (${width} × ${height} px).`);
      } else {
        await copyCompositionToClipboard(doc, scale);
        setStatus(`Copied ${width} × ${height} px PNG to clipboard.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={styles.exportActions}>
      <div className={styles.cropActions}>
        {showDownload && (
          <button
            type="button"
            className={styles.primaryAction}
            aria-disabled={busy !== null}
            onClick={() => void runExport("download")}
          >
            {busy === "download" ? "Preparing image…" : `Download ${format.toUpperCase()}`}
          </button>
        )}
        <button
          type="button"
          className={styles.secondaryAction}
          aria-disabled={busy !== null}
          onClick={() => void runExport("clipboard")}
        >
          {busy === "clipboard" ? "Copying…" : "Copy PNG"}
        </button>
      </div>
      <p className={styles.exportStatus} role="status">{status}</p>
      {error && <p className={styles.error} role="alert">{error}</p>}
    </div>
  );
}
