"use client";

import { useRef, useState } from "react";
import { ColorControl } from "./color-control";
import {
  applyFramePreset,
  type EditorDocumentState,
  type FrameConfig,
  type FramePreset,
} from "./editor-state";
import { CalmCollapse, SegmentedControl } from "./panel-motion";
import styles from "./workspace.module.css";

const PRESETS: Array<{ id: FramePreset; label: string; dark?: boolean }> = [
  { id: "macos-light", label: "macOS Light" },
  { id: "macos-dark", label: "macOS Dark", dark: true },
  { id: "windows-light", label: "Windows Light" },
  { id: "windows-dark", label: "Windows Dark", dark: true },
  { id: "browser", label: "Browser" },
  { id: "terminal", label: "Terminal", dark: true },
  { id: "frameless", label: "Frameless" },
];

interface FramePanelProps {
  doc: EditorDocumentState;
  onUpdate: (patch: Partial<EditorDocumentState>, groupKey?: string) => void;
}

export function FramePanel({ doc, onUpdate }: FramePanelProps) {
  const { frame, composition } = doc;
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const advancedRef = useRef<HTMLDivElement>(null);
  const updateFrame = (patch: Partial<FrameConfig>, groupKey?: string) =>
    onUpdate({ frame: { ...frame, ...patch } }, groupKey);

  const isMacOrTerm =
    frame.preset === "macos-light" || frame.preset === "macos-dark" || frame.preset === "terminal";
  const isFrameless = frame.preset === "frameless";

  const scrollAdvancedIntoView = () => {
    const el = advancedRef.current;
    const scroller = el?.closest("aside");
    if (!el || !scroller) return;
    const headerHeight = scroller.querySelector("summary")?.getBoundingClientRect().height ?? 48;
    const top = Math.min(el.offsetTop - headerHeight, scroller.scrollHeight - scroller.clientHeight);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollTo({ top: Math.max(0, top), behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <div className={styles.panelStack}>
      <div className={styles.presetGrid} role="radiogroup" aria-label="Window frame presets">
        {PRESETS.map((preset) => {
          const selected = frame.preset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={selected}
              className={styles.presetCard}
              data-selected={selected}
              onClick={() => onUpdate({ frame: applyFramePreset(preset.id, frame) })}
            >
              <span className={styles.miniFrame} data-preset={preset.id} data-dark={Boolean(preset.dark)} aria-hidden="true">
                {preset.id !== "frameless" && (
                  <span className={styles.miniBar}>
                    {(preset.id === "macos-light" ||
                      preset.id === "macos-dark" ||
                      preset.id === "browser" ||
                      preset.id === "terminal") && (
                      <span className={styles.miniDots}>
                        <i />
                        <i />
                        <i />
                      </span>
                    )}
                    {preset.id === "browser" && <span className={styles.miniUrl} />}
                    {preset.id === "terminal" && <span className={styles.miniPrompt}>&gt;_</span>}
                    {(preset.id === "windows-light" || preset.id === "windows-dark") && (
                      <span className={styles.miniWin}>— □ ×</span>
                    )}
                  </span>
                )}
                <span className={styles.miniBody} />
              </span>
              <span className={styles.presetLabel}>{preset.label}</span>
            </button>
          );
        })}
      </div>

      {!isFrameless && frame.showTitleBar && (
        <div className={styles.panelSection}>
          <label className={styles.toggleRow}>
            <span>Window controls</span>
            <input
              type="checkbox"
              className={styles.switchInput}
              checked={frame.showControls}
              onChange={(e) => updateFrame({ showControls: e.target.checked })}
            />
          </label>

          {frame.preset !== "browser" ? (
            <label className={styles.fieldRow}>
              <span className={styles.controlLabel}>Window title</span>
              <input
                type="text"
                className={styles.textInput}
                value={frame.title}
                placeholder="Window title"
                onFocus={(e) =>
                  e.currentTarget.scrollIntoView({
                    block: "nearest",
                    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
                  })
                }
                onChange={(e) => updateFrame({ title: e.target.value })}
              />
            </label>
          ) : (
            frame.showAddressBar && (
              <label className={styles.fieldRow}>
                <span className={styles.controlLabel}>Address bar text</span>
                <input
                  type="text"
                  className={styles.textInput}
                  value={frame.browserUrl}
                  placeholder="afterframe.app"
                  onChange={(e) => updateFrame({ browserUrl: e.target.value })}
                />
              </label>
            )
          )}
        </div>
      )}

      <div ref={advancedRef} className={styles.advancedSection} data-open={advancedOpen}>
        <button
          type="button"
          className={styles.advancedSummary}
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((prev) => !prev)}
        >
          <span>Advanced settings</span>
          <span className={styles.advancedChevron} aria-hidden="true">⌄</span>
        </button>
        <CalmCollapse open={advancedOpen} onExpanded={scrollAdvancedIntoView}>
        <div className={styles.advancedBody}>
          {!isFrameless && (
            <div className={styles.controlGroup}>
              <span className={styles.controlLabel}>Appearance</span>
              <SegmentedControl
                className={styles.segmented}
                ariaLabel="Frame appearance"
                value={frame.appearance}
                options={[
                  { value: "light", label: "Light" },
                  { value: "dark", label: "Dark" },
                ]}
                onChange={(appearance) => updateFrame({ appearance })}
              />
            </div>
          )}

          {!isFrameless && (
            <label className={styles.toggleRow}>
              <span>Show title bar</span>
              <input
                type="checkbox"
                className={styles.switchInput}
                checked={frame.showTitleBar}
                onChange={(e) => updateFrame({ showTitleBar: e.target.checked })}
              />
            </label>
          )}

          {(isMacOrTerm || frame.preset === "browser") && frame.showTitleBar && frame.showControls && (
            <label className={styles.toggleRow}>
              <span>Monochrome controls</span>
              <input
                type="checkbox"
                className={styles.switchInput}
                checked={frame.monochromeControls}
                onChange={(e) => updateFrame({ monochromeControls: e.target.checked })}
              />
            </label>
          )}

          {frame.preset === "browser" && frame.showTitleBar && (
            <>
              <label className={styles.toggleRow}>
                <span>Show address bar</span>
                <input
                  type="checkbox"
                  className={styles.switchInput}
                  checked={frame.showAddressBar}
                  onChange={(e) => updateFrame({ showAddressBar: e.target.checked })}
                />
              </label>
              <label className={styles.toggleRow}>
                <span>Navigation controls</span>
                <input
                  type="checkbox"
                  className={styles.switchInput}
                  checked={frame.showNavControls}
                  onChange={(e) => updateFrame({ showNavControls: e.target.checked })}
                />
              </label>
            </>
          )}

          {!isFrameless && frame.showTitleBar && (
            <div className={styles.colorRow}>
              <span>Bar color</span>
              <span className={styles.colorActions}>
                {frame.customBarColor && (
                  <button
                    type="button"
                    className={styles.resetChip}
                    onClick={() => updateFrame({ customBarColor: "" })}
                  >
                    Reset
                  </button>
                )}
                <ColorControl
                  ariaLabel="Custom title bar color"
                  value={frame.customBarColor || (frame.appearance === "dark" ? "#23262d" : "#fbf8f3")}
                  onChange={(hex) => updateFrame({ customBarColor: hex }, "frame.barColor")}
                />
              </span>
            </div>
          )}

          <label className={styles.toggleRow}>
            <span>Frame border</span>
            <input
              type="checkbox"
              className={styles.switchInput}
              checked={frame.showBorder}
              onChange={(e) => updateFrame({ showBorder: e.target.checked })}
            />
          </label>

          {frame.showBorder && (
            <div className={styles.colorRow}>
              <span>Border color</span>
              <span className={styles.colorActions}>
                {frame.borderColor && (
                  <button
                    type="button"
                    className={styles.resetChip}
                    onClick={() => updateFrame({ borderColor: "" })}
                  >
                    Reset
                  </button>
                )}
                <ColorControl
                  ariaLabel="Frame border color"
                  value={frame.borderColor || "#252c36"}
                  onChange={(hex) => updateFrame({ borderColor: hex }, "frame.borderColor")}
                />
              </span>
            </div>
          )}

          <label className={styles.fieldRow}>
            <span className={styles.rangeHeader}>
              <span className={styles.controlLabel}>Corner radius</span>
              <span className={styles.rangeValue}>{composition.cornerRadius} px</span>
            </span>
            <input
              type="range"
              min={0}
              max={32}
              value={composition.cornerRadius}
              onChange={(e) =>
                onUpdate(
                  { composition: { ...composition, cornerRadius: Number(e.target.value) } },
                  "frame.cornerRadius"
                )
              }
            />
          </label>
        </div>
        </CalmCollapse>
      </div>
    </div>
  );
}
