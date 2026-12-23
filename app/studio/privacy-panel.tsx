"use client";

import { ColorControl } from "./color-control";
import type {
  EditorDocumentState,
  PrivacyMask,
  PrivacyMaskMode,
} from "./editor-state";
import { SegmentedControl } from "./panel-motion";
import { computeCompositionMetrics } from "./renderer";
import { createMaskId, overlayPercentToSourceRect } from "./privacy-utils";
import styles from "./workspace.module.css";

interface PrivacyPanelProps {
  doc: EditorDocumentState;
  activeMode: PrivacyMaskMode;
  selectedId: string | null;
  onChangeMode: (mode: PrivacyMaskMode) => void;
  onSelectMask: (id: string | null) => void;
  onUpdate: (patch: Partial<EditorDocumentState>, groupKey?: string) => void;
}

const MODES: Array<{ id: PrivacyMaskMode; label: string }> = [
  { id: "solid", label: "Solid" },
  { id: "blur", label: "Blur" },
  { id: "pixelate", label: "Pixelate" },
];

export function PrivacyPanel({
  doc,
  activeMode,
  selectedId,
  onChangeMode,
  onSelectMask,
  onUpdate,
}: PrivacyPanelProps) {
  const { crop } = computeCompositionMetrics(doc);
  const selectedMask = doc.privacyMasks.find((m) => m.id === selectedId) ?? null;
  const effectiveMode = selectedMask?.mode ?? activeMode;

  const updateSelected = (patch: Partial<PrivacyMask>, groupKey?: string) => {
    if (!selectedMask) return;
    onUpdate(
      {
        privacyMasks: doc.privacyMasks.map((m) =>
          m.id === selectedMask.id ? { ...m, ...patch } : m
        ),
      },
      groupKey
    );
  };

  const addCenteredMask = () => {
    const rect = overlayPercentToSourceRect(
      { left: 28, top: 38, width: 44, height: 20 },
      crop,
      doc.transform.rotation,
      doc.transform.flipHorizontal,
      doc.transform.flipVertical
    );
    const id = createMaskId();
    const mask: PrivacyMask = {
      id,
      ...rect,
      mode: activeMode,
      intensity: activeMode === "pixelate" ? 16 : 14,
      color: "#1c2026",
    };
    onUpdate({ privacyMasks: [...doc.privacyMasks, mask] });
    onSelectMask(id);
  };

  const deleteMask = (id: string) => {
    onUpdate({ privacyMasks: doc.privacyMasks.filter((m) => m.id !== id) });
    if (selectedId === id) onSelectMask(null);
  };

  return (
    <div className={styles.panelStack}>
      <p className={styles.hintText}>
        Drag directly on the screenshot to redact a region, or add a region below. For passwords, API keys, and secrets, use Solid redaction.
      </p>

      <div className={styles.controlGroup}>
        <span className={styles.controlLabel}>Redaction style</span>
        <SegmentedControl
          className={styles.segmentedThree}
          ariaLabel="Privacy redaction mode"
          value={effectiveMode}
          options={MODES.map((m) => ({ value: m.id, label: m.label }))}
          onChange={(mode) => {
            onChangeMode(mode);
            if (selectedMask) updateSelected({ mode });
          }}
        />
      </div>

      <div className={styles.cropActions}>
        <button type="button" className={styles.primaryAction} onClick={addCenteredMask}>
          Add region
        </button>
        <button
          type="button"
          className={styles.secondaryAction}
          disabled={doc.privacyMasks.length === 0}
          onClick={() => {
            onUpdate({ privacyMasks: [] });
            onSelectMask(null);
          }}
        >
          Clear all
        </button>
      </div>

      {selectedMask && (
        <>
          <div className={styles.sectionDivider} />
          {selectedMask.mode === "solid" ? (
            <div className={styles.colorRow}>
              <span>Redaction color</span>
              <ColorControl
                ariaLabel="Redaction fill color"
                value={selectedMask.color || "#1c2026"}
                onChange={(hex) => updateSelected({ color: hex })}
              />
            </div>
          ) : (
            <label className={styles.fieldRow}>
              <span className={styles.rangeHeader}>
                <span className={styles.controlLabel}>
                  {selectedMask.mode === "blur" ? "Blur intensity" : "Pixel size"}
                </span>
                <span className={styles.rangeValue}>{selectedMask.intensity} px</span>
              </span>
              <input
                type="range"
                aria-label="Privacy mask intensity"
                min={4}
                max={40}
                value={selectedMask.intensity}
                onChange={(e) =>
                  updateSelected(
                    { intensity: Number(e.target.value) },
                    `privacy.${selectedMask.id}.intensity`
                  )
                }
              />
            </label>
          )}
          <button
            type="button"
            className={styles.secondaryAction}
            onClick={() => deleteMask(selectedMask.id)}
          >
            Delete selected region
          </button>
        </>
      )}

      {doc.privacyMasks.length > 0 && (
        <div className={styles.maskList} aria-label="Redaction regions">
          {doc.privacyMasks.map((mask, idx) => (
            <div
              key={mask.id}
              className={styles.maskListItem}
              data-selected={mask.id === selectedId}
            >
              <button
                type="button"
                className={styles.maskSelectButton}
                onClick={() => onSelectMask(mask.id)}
              >
                Region {idx + 1} · {mask.mode}
              </button>
              <button
                type="button"
                className={styles.resetChip}
                aria-label={`Delete Region ${idx + 1}`}
                onClick={() => deleteMask(mask.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
