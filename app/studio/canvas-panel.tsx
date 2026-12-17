"use client";

import { useState } from "react";
import {
  CANVAS_PRESETS,
  clampCanvasDimension,
  MAX_CANVAS_SIDE,
  MIN_CANVAS_SIDE,
} from "./canvas-presets";
import type { EditorDocumentState } from "./editor-state";
import { computeCompositionMetrics } from "./renderer";
import styles from "./workspace.module.css";

interface CanvasPanelProps {
  doc: EditorDocumentState;
  onUpdate: (patch: Partial<EditorDocumentState>, groupKey?: string) => void;
}

export function CanvasPanel({ doc, onUpdate }: CanvasPanelProps) {
  const [lockRatio, setLockRatio] = useState(true);
  const metrics = computeCompositionMetrics(doc);
  const currentW = doc.canvas.mode === "custom" ? doc.canvas.width : metrics.outputWidth;
  const currentH = doc.canvas.mode === "custom" ? doc.canvas.height : metrics.outputHeight;

  const setCustomSize = (width: number, height: number, presetId = "custom") => {
    onUpdate({
      canvas: {
        mode: "custom",
        presetId,
        width: clampCanvasDimension(width),
        height: clampCanvasDimension(height),
      },
    });
  };

  return (
    <div className={styles.panelStack}>
      <div className={styles.canvasPresetGrid} role="radiogroup" aria-label="Canvas presets">
        {CANVAS_PRESETS.map((preset) => {
          const selected = doc.canvas.presetId === preset.id;
          const previewRatio =
            preset.width && preset.height
              ? `${preset.width} / ${preset.height}`
              : `${doc.dimensions.width} / ${doc.dimensions.height}`;

          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={selected}
              className={styles.canvasPresetCard}
              data-selected={selected}
              onClick={() => {
                if (preset.id === "auto") {
                  onUpdate({
                    canvas: {
                      mode: "auto",
                      presetId: "auto",
                      width: doc.dimensions.width,
                      height: doc.dimensions.height,
                    },
                  });
                } else {
                  setCustomSize(preset.width, preset.height, preset.id);
                }
              }}
            >
              <span className={styles.canvasMiniStage} aria-hidden="true">
                <span className={styles.canvasMiniBox} style={{ aspectRatio: previewRatio }} />
              </span>
              <span className={styles.canvasPresetMeta}>
                <span className={styles.presetLabel}>{preset.name}</span>
                <span className={styles.canvasPresetSub}>
                  {preset.ratioLabel}
                  {" · "}
                  {preset.width ? `${preset.width} × ${preset.height}` : "Auto"}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className={styles.sectionDivider} />

      <div className={styles.controlGroup}>
        <span className={styles.controlLabel}>Custom dimensions</span>
        <div className={styles.dimensionInputs}>
          <label className={styles.fieldRow}>
            <span className={styles.controlLabel}>Width</span>
            <input
              type="number"
              aria-label="Canvas width"
              className={styles.textInput}
              min={MIN_CANVAS_SIDE}
              max={MAX_CANVAS_SIDE}
              value={currentW}
              onChange={(e) => {
                const nextW = clampCanvasDimension(Number(e.target.value));
                const nextH = lockRatio ? clampCanvasDimension((nextW * currentH) / currentW) : currentH;
                setCustomSize(nextW, nextH);
              }}
            />
          </label>
          <label className={styles.fieldRow}>
            <span className={styles.controlLabel}>Height</span>
            <input
              type="number"
              aria-label="Canvas height"
              className={styles.textInput}
              min={MIN_CANVAS_SIDE}
              max={MAX_CANVAS_SIDE}
              value={currentH}
              onChange={(e) => {
                const nextH = clampCanvasDimension(Number(e.target.value));
                const nextW = lockRatio ? clampCanvasDimension((nextH * currentW) / currentH) : currentW;
                setCustomSize(nextW, nextH);
              }}
            />
          </label>
        </div>

        <label className={styles.toggleRow}>
          <span>Lock aspect ratio</span>
          <input
            type="checkbox"
            className={styles.switchInput}
            checked={lockRatio}
            onChange={(e) => setLockRatio(e.target.checked)}
          />
        </label>

        <div className={styles.cropActions}>
          <button
            type="button"
            className={styles.secondaryAction}
            onClick={() => setCustomSize(currentH, currentW)}
          >
            Swap orientation
          </button>
          <button
            type="button"
            className={styles.secondaryAction}
            disabled={doc.canvas.mode === "auto"}
            onClick={() =>
              onUpdate({
                canvas: {
                  mode: "auto",
                  presetId: "auto",
                  width: doc.dimensions.width,
                  height: doc.dimensions.height,
                },
              })
            }
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
