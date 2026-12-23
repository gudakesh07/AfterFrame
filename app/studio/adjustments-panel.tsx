"use client";

import { hasAnyAdjustment } from "./adjustments";
import {
  DEFAULT_ADJUSTMENTS,
  type AdjustmentsConfig,
  type EditorDocumentState,
} from "./editor-state";
import styles from "./workspace.module.css";

interface AdjustmentField {
  key: keyof AdjustmentsConfig;
  label: string;
  min: number;
  max: number;
  unit: string;
}

const ADJUSTMENT_FIELDS: readonly AdjustmentField[] = [
  { key: "brightness", label: "Brightness", min: -100, max: 100, unit: "" },
  { key: "contrast", label: "Contrast", min: -100, max: 100, unit: "" },
  { key: "saturation", label: "Saturation", min: -100, max: 100, unit: "" },
  { key: "exposure", label: "Exposure", min: -100, max: 100, unit: "" },
  { key: "temperature", label: "Temperature", min: -100, max: 100, unit: "" },
  { key: "highlights", label: "Highlights", min: -100, max: 100, unit: "" },
  { key: "shadows", label: "Shadows", min: -100, max: 100, unit: "" },
  { key: "sharpness", label: "Sharpness", min: 0, max: 100, unit: "%" },
  { key: "grayscale", label: "Grayscale", min: 0, max: 100, unit: "%" },
  { key: "blur", label: "Blur", min: 0, max: 20, unit: " px" },
];

interface AdjustmentsPanelProps {
  doc: EditorDocumentState;
  comparing: boolean;
  onToggleCompare: () => void;
  onScrubChange?: (scrubbing: boolean) => void;
  onUpdate: (patch: Partial<EditorDocumentState>, groupKey?: string) => void;
}

export function AdjustmentsPanel({
  doc,
  comparing,
  onToggleCompare,
  onScrubChange,
  onUpdate,
}: AdjustmentsPanelProps) {
  const { adjustments, transform } = doc;
  const anyAdjusted = hasAnyAdjustment(adjustments);

  const rotateBy = (delta: -90 | 90) => {
    const next = (((transform.rotation + delta) % 360) + 360) % 360 as 0 | 90 | 180 | 270;
    onUpdate({ transform: { ...transform, rotation: next } });
  };

  return (
    <div className={styles.panelStack}>
      <div className={styles.controlGroup}>
        <span className={styles.controlLabel}>Orientation</span>
        <div className={styles.transformGrid}>
          <button
            type="button"
            className={styles.ratioChip}
            onClick={() => rotateBy(-90)}
          >
            Rotate -90°
          </button>
          <button
            type="button"
            className={styles.ratioChip}
            onClick={() => rotateBy(90)}
          >
            Rotate +90°
          </button>
          <button
            type="button"
            className={styles.ratioChip}
            data-selected={transform.flipHorizontal}
            aria-pressed={transform.flipHorizontal}
            onClick={() =>
              onUpdate({ transform: { ...transform, flipHorizontal: !transform.flipHorizontal } })
            }
          >
            Flip H
          </button>
          <button
            type="button"
            className={styles.ratioChip}
            data-selected={transform.flipVertical}
            aria-pressed={transform.flipVertical}
            onClick={() =>
              onUpdate({ transform: { ...transform, flipVertical: !transform.flipVertical } })
            }
          >
            Flip V
          </button>
        </div>
      </div>

      <div className={styles.cropActions}>
        <button
          type="button"
          className={styles.secondaryAction}
          aria-pressed={comparing}
          disabled={!anyAdjusted}
          onClick={onToggleCompare}
        >
          {comparing ? "Show edited" : "Compare original"}
        </button>
        <button
          type="button"
          className={styles.secondaryAction}
          disabled={!anyAdjusted}
          onClick={() => onUpdate({ adjustments: { ...DEFAULT_ADJUSTMENTS } })}
        >
          Reset all
        </button>
      </div>

      <div className={styles.sectionDivider} />

      {ADJUSTMENT_FIELDS.map((field) => {
        const value = adjustments[field.key];
        const display = value > 0 && field.min < 0 ? `+${value}${field.unit}` : `${value}${field.unit}`;
        return (
          <label key={field.key} className={styles.fieldRow}>
            <span className={styles.rangeHeader}>
              <span className={styles.controlLabel}>{field.label}</span>
              <span className={styles.rangeValue}>
                {display}
                {value !== 0 && (
                  <button
                    type="button"
                    className={styles.inlineReset}
                    aria-label={`Reset ${field.label}`}
                    onClick={() =>
                      onUpdate({ adjustments: { ...adjustments, [field.key]: 0 } })
                    }
                  >
                    Reset
                  </button>
                )}
              </span>
            </span>
            <input
              type="range"
              aria-label={field.label}
              min={field.min}
              max={field.max}
              value={value}
              onPointerDown={() => onScrubChange?.(true)}
              onPointerUp={() => onScrubChange?.(false)}
              onPointerCancel={() => onScrubChange?.(false)}
              onTouchStart={() => onScrubChange?.(true)}
              onTouchEnd={() => onScrubChange?.(false)}
              onKeyDown={(e) => {
                if (
                  e.key.startsWith("Arrow") ||
                  e.key === "PageUp" ||
                  e.key === "PageDown" ||
                  e.key === "Home" ||
                  e.key === "End"
                ) {
                  onScrubChange?.(true);
                }
              }}
              onKeyUp={() => onScrubChange?.(false)}
              onBlur={() => onScrubChange?.(false)}
              onChange={(e) =>
                onUpdate(
                  { adjustments: { ...adjustments, [field.key]: Number(e.target.value) } },
                  `adjustments.${field.key}`
                )
              }
            />
          </label>
        );
      })}
    </div>
  );
}
