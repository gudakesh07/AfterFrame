"use client";

import { useId, useState } from "react";
import type { PercentCrop } from "react-image-crop";
import {
  CROP_RATIOS,
  detectSmartTrim,
  SOCIAL_CROP_PRESETS,
  type CropRatioId,
  type SocialCropPresetId,
} from "./crop-utils";
import type { CropRect, EditorDocumentState } from "./editor-state";
import styles from "./workspace.module.css";

interface CropPanelProps {
  doc: EditorDocumentState;
  isCropping: boolean;
  ratioId: CropRatioId | null;
  socialId: SocialCropPresetId | null;
  onSelectRatio: (id: CropRatioId) => void;
  onSelectSocial: (id: SocialCropPresetId) => void;
  onStartCrop: () => void;
  onApplyCrop: () => void;
  onCancelCrop: () => void;
  onResetCrop: () => void;
  onApplySmartTrim: (crop: CropRect | null, tolerance: number) => void;
}

function SocialLogo({ id }: { id: SocialCropPresetId }) {
  switch (id) {
    case "youtube":
      return (
        <svg className={styles.socialLogo} viewBox="0 0 24 17" aria-hidden="true">
          <rect width="24" height="17" rx="4.2" fill="#FF0000" />
          <path d="M9.8 4.9 16 8.5l-6.2 3.6V4.9Z" fill="#FFFFFF" />
        </svg>
      );
    case "x":
      return (
        <svg className={styles.socialLogoSquare} viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z"
            fill="currentColor"
          />
        </svg>
      );
    case "instagram":
      return (
        <svg className={styles.socialLogoSquare} viewBox="0 0 24 24" aria-hidden="true">
          <defs>
            <linearGradient id="ig-crop-grad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F58529" />
              <stop offset="45%" stopColor="#DD2A7B" />
              <stop offset="80%" stopColor="#8134AF" />
              <stop offset="100%" stopColor="#515BD4" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="20" height="20" rx="6" fill="url(#ig-crop-grad)" />
          <rect x="5.5" y="5.5" width="13" height="13" rx="3.8" fill="none" stroke="#FFFFFF" strokeWidth="1.7" />
          <circle cx="12" cy="12" r="3.1" fill="none" stroke="#FFFFFF" strokeWidth="1.7" />
          <circle cx="16.1" cy="7.9" r="1" fill="#FFFFFF" />
        </svg>
      );
    case "linkedin":
      return (
        <svg className={styles.socialLogoSquare} viewBox="0 0 24 24" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="4.5" fill="#0A66C2" />
          <circle cx="7.6" cy="8.1" r="1.3" fill="#FFFFFF" />
          <rect x="6.5" y="10.4" width="2.2" height="7.1" rx="0.4" fill="#FFFFFF" />
          <path
            d="M11.2 10.4h2.1v1c.4-.7 1.3-1.2 2.4-1.2 1.9 0 3 1.2 3 3.4v3.9h-2.2v-3.5c0-1.1-.4-1.8-1.4-1.8-.9 0-1.7.7-1.7 1.9v3.4h-2.2v-7.1Z"
            fill="#FFFFFF"
          />
        </svg>
      );
  }
}

export function buildAspectPercentCrop(
  aspect: number | undefined,
  orientedWidth: number,
  orientedHeight: number
): PercentCrop {
  if (!aspect) return { unit: "%", x: 10, y: 10, width: 80, height: 80 };

  const currentRatio = orientedWidth / orientedHeight;
  let width = 88;
  let height = 88;

  if (currentRatio > aspect) {
    // Wider than target aspect: constrain width
    width = (height * aspect) / currentRatio;
  } else {
    // Taller than target aspect: constrain height
    height = (width * currentRatio) / aspect;
  }

  return {
    unit: "%",
    x: (100 - width) / 2,
    y: (100 - height) / 2,
    width,
    height,
  };
}

export function CropPanel({
  doc,
  isCropping,
  ratioId,
  socialId,
  onSelectRatio,
  onSelectSocial,
  onStartCrop,
  onApplyCrop,
  onCancelCrop,
  onResetCrop,
  onApplySmartTrim,
}: CropPanelProps) {
  const [tolerance, setTolerance] = useState(doc.smartTrim.tolerance);
  const [trimMessage, setTrimMessage] = useState("");
  const toleranceHintId = useId();

  const handleSmartTrim = (nextTolerance = tolerance) => {
    const trimmed = detectSmartTrim(doc.source.image, nextTolerance);
    if (!trimmed) {
      setTrimMessage("No uniform outer margin detected; original preserved.");
      return;
    }
    setTrimMessage(
      `Trimmed to ${trimmed.width} × ${trimmed.height} px (from ${doc.dimensions.width} × ${doc.dimensions.height}).`
    );
    onApplySmartTrim(trimmed, nextTolerance);
  };

  return (
    <div className={styles.panelStack}>
      <div className={styles.controlGroup}>
        <span className={styles.controlLabel}>Crop aspect ratio</span>
        <div className={styles.ratioGrid} role="radiogroup" aria-label="Crop aspect ratio">
          {CROP_RATIOS.map((ratio) => {
            const selected = ratioId === ratio.id;
            return (
              <button
                key={ratio.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className={styles.ratioChip}
                data-selected={selected}
                onClick={() => onSelectRatio(ratio.id)}
              >
                {ratio.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.controlGroup}>
        <span className={styles.controlLabel}>Social media</span>
        <div className={styles.socialRatioGrid} role="radiogroup" aria-label="Social media crop presets">
          {SOCIAL_CROP_PRESETS.map((preset) => {
            const selected = socialId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className={styles.socialPresetCard}
                data-selected={selected}
                onClick={() => onSelectSocial(preset.id)}
              >
                <span className={styles.socialPresetBrand}>
                  <SocialLogo id={preset.id} />
                  <span className={styles.socialPresetName}>{preset.name}</span>
                </span>
                <span className={styles.socialPresetSize}>{preset.ratioLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.cropActions}>
        {isCropping ? (
          <>
            <button type="button" className={styles.primaryAction} onClick={onApplyCrop}>
              Apply
            </button>
            <button type="button" className={styles.secondaryAction} onClick={onCancelCrop}>
              Cancel
            </button>
          </>
        ) : (
          <button type="button" className={styles.primaryAction} onClick={onStartCrop}>
            Edit crop
          </button>
        )}
        <button
          type="button"
          className={styles.secondaryAction}
          disabled={!doc.crop && !isCropping}
          onClick={() => {
            setTrimMessage("");
            onResetCrop();
          }}
        >
          Reset
        </button>
      </div>

      <div className={styles.sectionDivider} />

      <div className={styles.controlGroup}>
        <span className={styles.controlLabel}>Smart Trim</span>
        <button
          type="button"
          className={styles.secondaryAction}
          onClick={() => handleSmartTrim(tolerance)}
        >
          Auto-trim margins
        </button>
        <label className={styles.fieldRow}>
          <span className={styles.rangeHeader}>
            <span className={styles.controlLabel}>Tolerance</span>
            <span className={styles.rangeValue}>{tolerance}</span>
          </span>
          <input
            type="range"
            aria-label="Smart Trim tolerance"
            aria-describedby={toleranceHintId}
            min={4}
            max={48}
            value={tolerance}
            onChange={(e) => {
              const next = Number(e.target.value);
              setTolerance(next);
              if (doc.smartTrim.enabled) handleSmartTrim(next);
            }}
          />
        </label>
        <p id={toleranceHintId} className={styles.hintText}>
          Higher tolerance lets Smart Trim treat more shades similar to the border color as part of the margin.
        </p>
        {trimMessage && <p className={styles.hintText}>{trimMessage}</p>}
      </div>
    </div>
  );
}
