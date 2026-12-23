"use client";

import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import styles from "../features.module.css";
import { FeatureCard } from "./feature-card";
import { useLoopStep } from "./use-loop-step";

const STEP_DURATIONS = [1550, 1550, 1550, 1550, 1850] as const;

const SWATCHES = [
  {
    id: "slate",
    label: "Slate",
    kind: "Solid",
    style: { backgroundColor: "#91a8c2" },
  },
  {
    id: "cream",
    label: "Warm Cream",
    kind: "Solid",
    style: { backgroundColor: "#f5e8cc" },
  },
  {
    id: "sage",
    label: "Sage",
    kind: "Solid",
    style: { backgroundColor: "#a2b79c" },
  },
  {
    id: "coral-peach",
    label: "Coral Peach",
    kind: "Gradient",
    style: { backgroundImage: "linear-gradient(135deg, #ff8059 0%, #ffd18c 100%)" },
  },
  {
    id: "horizon",
    label: "Horizon",
    kind: "Artwork",
    style: {
      backgroundColor: "#8dbdee",
      backgroundImage: 'url("/images/horizon-preview.webp")',
      backgroundPosition: "center 65%",
      backgroundSize: "cover",
    },
  },
] as const;

export function BackgroundsCard({ index }: { index: number }) {
  const { ref, step, prefersReducedMotion } = useLoopStep({
    durations: STEP_DURATIONS,
    staticStep: 3,
  });

  const activeSwatch = SWATCHES[step];

  return (
    <FeatureCard
      index={index}
      title="Make It Yours"
      description="Switch between solid colours, smooth gradients and custom artwork backdrops."
      className={styles.cardBackgrounds}
    >
      <div ref={ref} className={styles.bgStage}>
        <div className={styles.bgPreview}>
          {SWATCHES.map((swatch, idx) => (
            <motion.div
              key={swatch.id}
              className={styles.bgPreviewLayer}
              style={swatch.style}
              animate={{ opacity: idx === step ? 1 : 0 }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.5 }}
            />
          ))}

          <div className={styles.bgPreviewWindow}>
            <div className={styles.bgPreviewChrome}>
              <i />
              <i />
              <i />
            </div>
            <Image
              src="/images/studio-sample.webp"
              width={640}
              height={350}
              sizes="(max-width: 48rem) 80vw, 320px"
              loading="lazy"
              alt=""
              className={styles.bgPreviewImg}
            />
          </div>
        </div>

        <div className={styles.bgControls}>
          <div className={styles.bgSwatchRow}>
            {SWATCHES.map((swatch, idx) => {
              const selected = idx === step;
              return (
                <div
                  key={swatch.id}
                  className={styles.bgSwatchTile}
                  style={swatch.style}
                >
                  {selected && (
                    <motion.span
                      layoutId="swatch-selection-ring"
                      className={styles.bgSwatchRing}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 380, damping: 28 }
                      }
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className={styles.bgSwatchCaption}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={activeSwatch.id}
                className={styles.bgSwatchLabel}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -3 }}
                transition={{ duration: 0.18 }}
              >
                {activeSwatch.label} · {activeSwatch.kind}
              </motion.span>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </FeatureCard>
  );
}
