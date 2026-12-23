"use client";

import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import styles from "../features.module.css";
import { FeatureCard } from "./feature-card";
import { useLoopStep } from "./use-loop-step";

const STEP_DURATIONS = [1300, 1450, 1450, 1450, 1450, 2100] as const;

type FramePreset = {
  label: string;
  backdropIndex: number;
  paddingPx: number;
  radiusPx: number;
  showWindow: boolean;
  deepShadow: boolean;
  activeControl: "backdrop" | "padding" | "radius" | "window" | "shadow" | "ready";
};

const STEPS: readonly FramePreset[] = [
  {
    label: "Slate backdrop",
    backdropIndex: 0,
    paddingPx: 14,
    radiusPx: 4,
    showWindow: false,
    deepShadow: false,
    activeControl: "backdrop",
  },
  {
    label: "Warm gradient",
    backdropIndex: 1,
    paddingPx: 14,
    radiusPx: 4,
    showWindow: false,
    deepShadow: false,
    activeControl: "backdrop",
  },
  {
    label: "32 px padding",
    backdropIndex: 1,
    paddingPx: 28,
    radiusPx: 4,
    showWindow: false,
    deepShadow: false,
    activeControl: "padding",
  },
  {
    label: "12 px corners",
    backdropIndex: 1,
    paddingPx: 28,
    radiusPx: 12,
    showWindow: false,
    deepShadow: false,
    activeControl: "radius",
  },
  {
    label: "macOS frame",
    backdropIndex: 1,
    paddingPx: 28,
    radiusPx: 12,
    showWindow: true,
    deepShadow: false,
    activeControl: "window",
  },
  {
    label: "Deep elevation",
    backdropIndex: 1,
    paddingPx: 28,
    radiusPx: 12,
    showWindow: true,
    deepShadow: true,
    activeControl: "shadow",
  },
];

const BACKDROPS = [
  { id: "slate", name: "Slate", background: "#cfd8e2" },
  { id: "peach", name: "Peach", background: "linear-gradient(135deg, #ffd18c 0%, #ff9872 100%)" },
  { id: "sage", name: "Sage", background: "#a7baa1" },
] as const;

export function EditorFrameCard({ index }: { index: number }) {
  const { ref, step, prefersReducedMotion } = useLoopStep({
    durations: STEP_DURATIONS,
    staticStep: STEPS.length - 1,
  });

  const current = STEPS[step];
  const paddingPercent = current.paddingPx === 14 ? 38 : 78;
  const radiusPercent = current.radiusPx === 4 ? 26 : 74;
  const spring = prefersReducedMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 280, damping: 28 };

  return (
    <FeatureCard
      index={index}
      title="Beautiful Screenshot Frames"
      description="Wrap any capture in a macOS-style window with tuned backdrop, padding, corner radius and shadow."
      className={`${styles.cardFraming} ${styles.colSpan2}`}
    >
      <div ref={ref} className={styles.miniStudio}>
        <div className={styles.miniStudioBar}>
          <span className={styles.windowDots}>
            <i />
            <i />
            <i />
          </span>
          <span className={styles.miniStudioTitle}>Afterframe Studio</span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={current.label}
              className={styles.miniStudioStatus}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -3 }}
              transition={{ duration: 0.18 }}
            >
              {current.label}
            </motion.span>
          </AnimatePresence>
        </div>

        <div className={styles.miniStudioBody}>
          {/* Left: Live Animated Canvas */}
          <div className={styles.miniViewport}>
            <motion.div
              className={styles.miniBackdropCanvas}
              animate={{ padding: current.paddingPx }}
              transition={spring}
            >
              {BACKDROPS.map((b, bIdx) => (
                <motion.div
                  key={b.id}
                  className={styles.miniBackdropLayer}
                  style={{ background: b.background }}
                  animate={{ opacity: bIdx === current.backdropIndex ? 1 : 0 }}
                  transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.55 }}
                />
              ))}

              <motion.div
                className={styles.miniWindow}
                animate={{
                  borderRadius: current.radiusPx,
                  boxShadow: current.deepShadow
                    ? "0 18px 34px rgb(34 41 43 / 28%), 0 4px 10px rgb(34 41 43 / 12%)"
                    : "0 4px 10px rgb(34 41 43 / 11%)",
                }}
                transition={spring}
              >
                <motion.div
                  className={styles.miniWindowHeader}
                  initial={false}
                  animate={{
                    height: current.showWindow ? 22 : 0,
                    opacity: current.showWindow ? 1 : 0,
                  }}
                  transition={spring}
                >
                  <span className={styles.miniTrafficDots}>
                    <i />
                    <i />
                    <i />
                  </span>
                  <span>field-notes</span>
                </motion.div>

                <Image
                  src="/images/studio-sample.webp"
                  width={640}
                  height={350}
                  sizes="(max-width: 48rem) 90vw, 520px"
                  loading="lazy"
                  alt=""
                  className={styles.miniWindowImage}
                />
              </motion.div>
            </motion.div>
          </div>

          {/* Right: Synchronized Inspector Controls */}
          <div className={styles.miniInspector}>
            {/* Backdrop */}
            <div
              className={styles.inspectorRow}
              data-active={current.activeControl === "backdrop"}
            >
              <div className={styles.inspectorLabelRow}>
                <span>Backdrop</span>
                <span>{BACKDROPS[current.backdropIndex].name}</span>
              </div>
              <div className={styles.miniSwatchList}>
                {BACKDROPS.map((b, bIdx) => {
                  const selected = bIdx === current.backdropIndex;
                  return (
                    <span
                      key={b.id}
                      className={styles.miniSwatchChip}
                      style={{ background: b.background }}
                    >
                      {selected && (
                        <motion.span
                          layoutId="editor-swatch-ring"
                          className={styles.miniSwatchRing}
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : { type: "spring", stiffness: 380, damping: 28 }
                          }
                        />
                      )}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Padding */}
            <div
              className={styles.inspectorRow}
              data-active={current.activeControl === "padding"}
            >
              <div className={styles.inspectorLabelRow}>
                <span>Padding</span>
                <span className={styles.tabularNum}>
                  {current.paddingPx === 14 ? "16 px" : "32 px"}
                </span>
              </div>
              <div className={styles.sliderTrack}>
                <motion.div
                  className={styles.sliderFill}
                  animate={{ width: `${paddingPercent}%` }}
                  transition={spring}
                />
                <motion.div
                  className={styles.sliderThumb}
                  animate={{ left: `${paddingPercent}%` }}
                  transition={spring}
                />
              </div>
            </div>

            {/* Corner Radius */}
            <div
              className={styles.inspectorRow}
              data-active={current.activeControl === "radius"}
            >
              <div className={styles.inspectorLabelRow}>
                <span>Radius</span>
                <span className={styles.tabularNum}>{current.radiusPx} px</span>
              </div>
              <div className={styles.sliderTrack}>
                <motion.div
                  className={styles.sliderFill}
                  animate={{ width: `${radiusPercent}%` }}
                  transition={spring}
                />
                <motion.div
                  className={styles.sliderThumb}
                  animate={{ left: `${radiusPercent}%` }}
                  transition={spring}
                />
              </div>
            </div>

            {/* macOS Window Frame Toggle */}
            <div
              className={`${styles.inspectorRow} ${styles.inspectorRowInline}`}
              data-active={current.activeControl === "window"}
            >
              <span>macOS frame</span>
              <motion.span
                className={styles.toggleTrack}
                animate={{
                  backgroundColor: current.showWindow ? "#252c36" : "#cfd8e2",
                }}
                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25 }}
              >
                <motion.span
                  className={styles.toggleKnob}
                  animate={{ x: current.showWindow ? 12 : 0 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 460, damping: 30 }
                  }
                />
              </motion.span>
            </div>

            {/* Shadow Intensity */}
            <div
              className={`${styles.inspectorRow} ${styles.inspectorRowShadow}`}
              data-active={current.activeControl === "shadow"}
            >
              <div className={styles.inspectorLabelRow}>
                <span>Shadow</span>
              </div>
              <div className={styles.segmentedControl}>
                {(["Soft", "Deep"] as const).map((level) => {
                  const active =
                    (level === "Deep" && current.deepShadow) ||
                    (level === "Soft" && !current.deepShadow);
                  return (
                    <span
                      key={level}
                      className={styles.segmentedItem}
                      data-selected={active}
                    >
                      {active && (
                        <motion.span
                          layoutId="editor-shadow-pill"
                          className={styles.segmentedBg}
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : { type: "spring", stiffness: 360, damping: 30 }
                          }
                        />
                      )}
                      <span className={styles.segmentedText}>{level}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </FeatureCard>
  );
}
