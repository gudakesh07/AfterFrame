"use client";

import type { CompositionConfig, EditorDocumentState } from "./editor-state";
import { CalmCollapse, CalmSection, SegmentedControl } from "./panel-motion";
import styles from "./workspace.module.css";

interface CompositionPanelProps {
  doc: EditorDocumentState;
  onUpdate: (patch: Partial<EditorDocumentState>, groupKey?: string) => void;
}

export function CompositionPanel({ doc, onUpdate }: CompositionPanelProps) {
  const { composition } = doc;
  const updateComp = (patch: Partial<CompositionConfig>, groupKey?: string) =>
    onUpdate({ composition: { ...composition, ...patch } }, groupKey);

  return (
    <div className={styles.panelStack}>
      <label className={styles.toggleRow}>
        <span>Link horizontal &amp; vertical padding</span>
        <input
          type="checkbox"
          className={styles.switchInput}
          checked={composition.linkPadding}
          onChange={(e) =>
            updateComp({
              linkPadding: e.target.checked,
              paddingX: composition.padding,
              paddingY: composition.padding,
            })
          }
        />
      </label>

      <CalmSection sectionKey={composition.linkPadding ? "linked" : "split"}>
      {composition.linkPadding ? (
        <label className={styles.fieldRow}>
          <span className={styles.rangeHeader}>
            <span className={styles.controlLabel}>Padding</span>
            <span className={styles.rangeValue}>
              {composition.padding} px
              {composition.padding !== 32 && (
                <button
                  type="button"
                  className={styles.inlineReset}
                  onClick={() => updateComp({ padding: 32, paddingX: 32, paddingY: 32 })}
                >
                  Reset
                </button>
              )}
            </span>
          </span>
          <input
            type="range"
            aria-label="Padding"
            min={0}
            max={160}
            value={composition.padding}
            onChange={(e) => {
              const v = Number(e.target.value);
              updateComp({ padding: v, paddingX: v, paddingY: v }, "composition.padding");
            }}
          />
        </label>
      ) : (
        <div className={styles.panelSubStack}>
          <label className={styles.fieldRow}>
            <span className={styles.rangeHeader}>
              <span className={styles.controlLabel}>Horizontal padding</span>
              <span className={styles.rangeValue}>{composition.paddingX} px</span>
            </span>
            <input
              type="range"
              aria-label="Horizontal padding"
              min={0}
              max={160}
              value={composition.paddingX}
              onChange={(e) => updateComp({ paddingX: Number(e.target.value) }, "composition.paddingX")}
            />
          </label>
          <label className={styles.fieldRow}>
            <span className={styles.rangeHeader}>
              <span className={styles.controlLabel}>Vertical padding</span>
              <span className={styles.rangeValue}>{composition.paddingY} px</span>
            </span>
            <input
              type="range"
              aria-label="Vertical padding"
              min={0}
              max={160}
              value={composition.paddingY}
              onChange={(e) => updateComp({ paddingY: Number(e.target.value) }, "composition.paddingY")}
            />
          </label>
        </div>
      )}
      </CalmSection>

      <label className={styles.fieldRow}>
        <span className={styles.rangeHeader}>
          <span className={styles.controlLabel}>Screenshot scale</span>
          <span className={styles.rangeValue}>
            {Math.round(composition.scale * 100)}%
            {composition.scale !== 1 && (
              <button type="button" className={styles.inlineReset} onClick={() => updateComp({ scale: 1 })}>
                Reset
              </button>
            )}
          </span>
        </span>
        <input
          type="range"
          aria-label="Screenshot scale"
          min={50}
          max={120}
          value={Math.round(composition.scale * 100)}
          onChange={(e) => updateComp({ scale: Number(e.target.value) / 100 }, "composition.scale")}
        />
      </label>

      <div className={styles.controlGroup}>
        <span className={styles.controlLabel}>Horizontal alignment</span>
        <SegmentedControl
          className={styles.segmentedThree}
          ariaLabel="Horizontal alignment"
          value={composition.alignX}
          options={[
            { value: "left", label: "Left" },
            { value: "center", label: "Center" },
            { value: "right", label: "Right" },
          ]}
          onChange={(alignX) => updateComp({ alignX })}
        />
      </div>

      <div className={styles.controlGroup}>
        <span className={styles.controlLabel}>Vertical alignment</span>
        <SegmentedControl
          className={styles.segmentedThree}
          ariaLabel="Vertical alignment"
          value={composition.alignY}
          options={[
            { value: "top", label: "Top" },
            { value: "center", label: "Center" },
            { value: "bottom", label: "Bottom" },
          ]}
          onChange={(alignY) => updateComp({ alignY })}
        />
      </div>

      <label className={styles.fieldRow}>
        <span className={styles.rangeHeader}>
          <span className={styles.controlLabel}>Corner radius</span>
          <span className={styles.rangeValue}>
            {composition.cornerRadius} px
            {composition.cornerRadius !== 12 && (
              <button
                type="button"
                className={styles.inlineReset}
                onClick={() => updateComp({ cornerRadius: 12 })}
              >
                Reset
              </button>
            )}
          </span>
        </span>
        <input
          type="range"
          aria-label="Corner radius"
          min={0}
          max={32}
          value={composition.cornerRadius}
          onChange={(e) => updateComp({ cornerRadius: Number(e.target.value) }, "composition.cornerRadius")}
        />
      </label>

      <label className={styles.toggleRow}>
        <span>Drop shadow</span>
        <input
          type="checkbox"
          className={styles.switchInput}
          checked={composition.shadowEnabled}
          onChange={(e) => updateComp({ shadowEnabled: e.target.checked })}
        />
      </label>

      <CalmCollapse open={composition.shadowEnabled}>
        <div className={styles.panelSubStack}>
          <label className={styles.fieldRow}>
            <span className={styles.rangeHeader}>
              <span className={styles.controlLabel}>Shadow intensity</span>
              <span className={styles.rangeValue}>{Math.round(composition.shadowIntensity * 100)}%</span>
            </span>
            <input
              type="range"
              aria-label="Shadow intensity"
              min={0}
              max={60}
              value={Math.round(composition.shadowIntensity * 100)}
              onChange={(e) =>
                updateComp({ shadowIntensity: Number(e.target.value) / 100 }, "composition.shadowIntensity")
              }
            />
          </label>
          <label className={styles.fieldRow}>
            <span className={styles.rangeHeader}>
              <span className={styles.controlLabel}>Shadow blur</span>
              <span className={styles.rangeValue}>{composition.shadowBlur} px</span>
            </span>
            <input
              type="range"
              aria-label="Shadow blur"
              min={0}
              max={80}
              value={composition.shadowBlur}
              onChange={(e) => updateComp({ shadowBlur: Number(e.target.value) }, "composition.shadowBlur")}
            />
          </label>
          <label className={styles.fieldRow}>
            <span className={styles.rangeHeader}>
              <span className={styles.controlLabel}>Shadow offset</span>
              <span className={styles.rangeValue}>{composition.shadowOffsetY} px</span>
            </span>
            <input
              type="range"
              aria-label="Shadow offset"
              min={-20}
              max={40}
              value={composition.shadowOffsetY}
              onChange={(e) => updateComp({ shadowOffsetY: Number(e.target.value) }, "composition.shadowOffsetY")}
            />
          </label>
        </div>
      </CalmCollapse>
    </div>
  );
}
