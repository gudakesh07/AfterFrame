"use client";

import { useEffect, useRef, useState } from "react";
import { ColorControl } from "./color-control";
import type { BackgroundConfig, BackgroundType, EditorDocumentState } from "./editor-state";
import { imageTypes, openImage } from "./image-source";
import { CalmSection, SegmentedControl } from "./panel-motion";
import styles from "./workspace.module.css";

const SOLID_SWATCHES = [
  { name: "Slate", hex: "#dce4ed" },
  { name: "Sage", hex: "#cad8cc" },
  { name: "Peach", hex: "#efd7c0" },
  { name: "Cream", hex: "#f3eadb" },
  { name: "Ivory", hex: "#faf7f2" },
  { name: "Muted rose", hex: "#e8d2d5" },
  { name: "Charcoal", hex: "#252c36" },
] as const;

const GRADIENT_PRESETS = [
  { name: "Soft Slate", a: "#e4ebf2", b: "#cfd9e5", angle: 135 },
  { name: "Warm Peach", a: "#f6e5d5", b: "#e6c3a8", angle: 135 },
  { name: "Forest Mist", a: "#dce6dc", b: "#b9cbbd", angle: 145 },
  { name: "Sunset Dusk", a: "#3e4866", b: "#c88a78", angle: 150 },
  { name: "Charcoal", a: "#2e343d", b: "#1c2026", angle: 135 },
] as const;

export const CURATED_ARTWORK = [
  { id: "horizon", name: "Horizon", src: "/images/image.png" },
  { id: "forest", name: "Golden Forest", src: "/images/forest-4k.webp" },
  { id: "sunset", name: "Warm Sunset", src: "/images/hero-sunset.webp" },
] as const;

const CATEGORIES: Array<{ id: BackgroundType; label: string }> = [
  { id: "solid", label: "Solid" },
  { id: "gradient", label: "Gradient" },
  { id: "artwork", label: "Artwork" },
  { id: "custom", label: "Custom" },
  { id: "transparent", label: "Transparent" },
];

function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

interface BackgroundPanelProps {
  doc: EditorDocumentState;
  onUpdate: (patch: Partial<EditorDocumentState>, groupKey?: string) => void;
}

export function BackgroundPanel({ doc, onUpdate }: BackgroundPanelProps) {
  const { background } = doc;
  const [recentColors, setRecentColors] = useState<string[]>([]);
  const [hexDraft, setHexDraft] = useState<string | null>(null);
  const [bgError, setBgError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const customUrlRef = useRef<string>("");
  const bgAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      bgAbortRef.current?.abort();
      if (customUrlRef.current) URL.revokeObjectURL(customUrlRef.current);
    };
  }, []);

  const updateBg = (patch: Partial<BackgroundConfig>, groupKey?: string) =>
    onUpdate({ background: { ...background, ...patch } }, groupKey);

  const selectSolidColor = (hex: string) => {
    const normalized = hex.toLowerCase();
    setRecentColors((prev) => [normalized, ...prev.filter((c) => c !== normalized)].slice(0, 4));
    updateBg({ type: "solid", value: normalized });
  };

  const selectArtwork = (src: string) => {
    setBgError("");
    const img = new window.Image();
    img.onload = () => {
      updateBg({ type: "artwork", value: src, imageUrl: src, image: img });
    };
    img.onerror = () => setBgError("Could not load artwork.");
    img.src = src;
  };

  const uploadCustomBackground = async (file: File | undefined) => {
    if (!file) return;
    bgAbortRef.current?.abort();
    const controller = new AbortController();
    bgAbortRef.current = controller;
    setBgError("");

    try {
      const source = await openImage(file, controller.signal);
      if (controller.signal.aborted) {
        URL.revokeObjectURL(source.url);
        return;
      }
      if (customUrlRef.current) URL.revokeObjectURL(customUrlRef.current);
      customUrlRef.current = source.url;
      updateBg({
        type: "custom",
        value: source.file.name,
        imageUrl: source.url,
        image: source.image,
      });
    } catch (err) {
      if (!controller.signal.aborted) {
        setBgError(err instanceof Error ? err.message : "Could not load background image.");
      }
    }
  };

  return (
    <div className={styles.panelStack}>
      <SegmentedControl
        className={styles.categoryTabs}
        itemClassName={styles.categoryTab}
        groupRole="tablist"
        ariaLabel="Background category"
        value={background.type}
        options={CATEGORIES.map((cat) => ({ value: cat.id, label: cat.label }))}
        onChange={(type) => {
          if (type === "solid") updateBg({ type: "solid", value: isHexColor(background.value) ? background.value : "#dce4ed" });
          else if (type === "gradient")
            updateBg({
              type: "gradient",
              value: isHexColor(background.value) ? background.value : "#e4ebf2",
              secondaryValue: isHexColor(background.secondaryValue) ? background.secondaryValue : "#cfd9e5",
            });
          else if (type === "artwork") {
            if (background.type !== "artwork") selectArtwork(CURATED_ARTWORK[0].src);
          } else if (type === "custom") {
            updateBg({ type: "custom" });
          } else {
            updateBg({ type: "transparent" });
          }
        }}
      />

      <CalmSection sectionKey={background.type} className={styles.panelSubStack}>
      {background.type === "solid" && (
        <>
          <div className={styles.swatchGrid} role="radiogroup" aria-label="Preset solid colors">
            {SOLID_SWATCHES.map((swatch) => {
              const selected = background.value.toLowerCase() === swatch.hex;
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={swatch.name}
                  title={swatch.name}
                  className={styles.colorSwatch}
                  data-selected={selected}
                  style={{ background: swatch.hex }}
                  onClick={() => selectSolidColor(swatch.hex)}
                />
              );
            })}
          </div>

          <div className={styles.colorRow}>
            <span>Custom color</span>
            <span className={styles.colorActions}>
              <input
                type="text"
                aria-label="Hexadecimal color"
                className={styles.hexInput}
                value={hexDraft ?? background.value}
                maxLength={7}
                onChange={(e) => {
                  const next = e.target.value;
                  if (/^#[0-9a-fA-F]{6}$/.test(next)) {
                    setHexDraft(null);
                    selectSolidColor(next);
                  } else {
                    setHexDraft(next);
                  }
                }}
                onBlur={() => setHexDraft(null)}
              />
              <ColorControl
                ariaLabel="Solid background color picker"
                value={isHexColor(background.value) ? background.value : "#dce4ed"}
                onChange={(hex) => selectSolidColor(hex)}
              />
            </span>
          </div>

          {recentColors.length > 0 && (
            <div className={styles.controlGroup}>
              <span className={styles.controlLabel}>Recent</span>
              <div className={styles.swatchGrid}>
                {recentColors.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Recent color ${hex}`}
                    title={hex}
                    className={styles.colorSwatch}
                    data-selected={background.value.toLowerCase() === hex}
                    style={{ background: hex }}
                    onClick={() => selectSolidColor(hex)}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {background.type === "gradient" && (
        <>
          <div className={styles.swatchGrid} role="radiogroup" aria-label="Preset gradients">
            {GRADIENT_PRESETS.map((preset) => {
              const selected =
                background.value.toLowerCase() === preset.a &&
                background.secondaryValue.toLowerCase() === preset.b;
              return (
                <button
                  key={preset.name}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={preset.name}
                  title={preset.name}
                  className={styles.colorSwatch}
                  data-selected={selected}
                  style={{ background: `linear-gradient(${preset.angle}deg, ${preset.a}, ${preset.b})` }}
                  onClick={() =>
                    updateBg({
                      type: "gradient",
                      value: preset.a,
                      secondaryValue: preset.b,
                      angle: preset.angle,
                    })
                  }
                />
              );
            })}
          </div>

          <div className={styles.colorRow}>
            <span>Gradient colors</span>
            <span className={styles.colorActions}>
              <ColorControl
                ariaLabel="Gradient start color"
                value={isHexColor(background.value) ? background.value : "#e4ebf2"}
                onChange={(hex) => updateBg({ value: hex }, "background.gradientStart")}
              />
              <ColorControl
                ariaLabel="Gradient end color"
                value={isHexColor(background.secondaryValue) ? background.secondaryValue : "#cfd9e5"}
                onChange={(hex) => updateBg({ secondaryValue: hex }, "background.gradientEnd")}
              />
            </span>
          </div>

          <label className={styles.fieldRow}>
            <span className={styles.rangeHeader}>
              <span className={styles.controlLabel}>Angle</span>
              <span className={styles.rangeValue}>{background.angle}°</span>
            </span>
            <input
              type="range"
              min={0}
              max={360}
              value={background.angle}
              onChange={(e) => updateBg({ angle: Number(e.target.value) }, "background.angle")}
            />
          </label>
        </>
      )}

      {background.type === "artwork" && (
        <div className={styles.artworkGrid} role="radiogroup" aria-label="Curated artwork backgrounds">
          {CURATED_ARTWORK.map((art) => {
            const selected = background.imageUrl === art.src;
            return (
              <button
                key={art.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className={styles.artworkCard}
                data-selected={selected}
                onClick={() => selectArtwork(art.src)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={art.src} alt="" className={styles.artworkThumb} />
                <span className={styles.presetLabel}>{art.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {background.type === "custom" && (
        <div className={styles.controlGroup}>
          <input
            ref={fileInput}
            type="file"
            accept={imageTypes.join(",")}
            hidden
            onChange={(e) => {
              void uploadCustomBackground(e.currentTarget.files?.[0]);
              e.currentTarget.value = "";
            }}
          />
          <button
            type="button"
            className={styles.uploadButton}
            onClick={() => fileInput.current?.click()}
          >
            {background.image ? "Replace background image" : "Upload background image"}
          </button>
        </div>
      )}

      {(background.type === "artwork" || background.type === "custom") && background.image && (
        <>
          <div className={styles.controlGroup}>
            <span className={styles.controlLabel}>Image fit</span>
            <SegmentedControl
              className={styles.segmented}
              ariaLabel="Background image fit"
              value={background.fit}
              options={[
                { value: "cover", label: "Cover" },
                { value: "contain", label: "Contain" },
              ]}
              onChange={(fit) => updateBg({ fit })}
            />
          </div>

          <label className={styles.fieldRow}>
            <span className={styles.rangeHeader}>
              <span className={styles.controlLabel}>Position X</span>
              <span className={styles.rangeValue}>{background.positionX}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={background.positionX}
              onChange={(e) => updateBg({ positionX: Number(e.target.value) }, "background.positionX")}
            />
          </label>

          <label className={styles.fieldRow}>
            <span className={styles.rangeHeader}>
              <span className={styles.controlLabel}>Position Y</span>
              <span className={styles.rangeValue}>{background.positionY}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={background.positionY}
              onChange={(e) => updateBg({ positionY: Number(e.target.value) }, "background.positionY")}
            />
          </label>

          <label className={styles.fieldRow}>
            <span className={styles.rangeHeader}>
              <span className={styles.controlLabel}>Background blur</span>
              <span className={styles.rangeValue}>{background.blur} px</span>
            </span>
            <input
              type="range"
              min={0}
              max={40}
              value={background.blur}
              onChange={(e) => updateBg({ blur: Number(e.target.value) }, "background.blur")}
            />
          </label>
        </>
      )}

      {background.type === "transparent" && (
        <p className={styles.hintText}>
          Transparent background. The checkerboard is only a workspace guide and will not appear in exports.
        </p>
      )}
      </CalmSection>

      {bgError && <p className={styles.error}>{bgError}</p>}
    </div>
  );
}
