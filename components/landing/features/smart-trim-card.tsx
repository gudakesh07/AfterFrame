"use client";

import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import styles from "../features.module.css";
import { FeatureCard } from "./feature-card";
import { useLoopStep } from "./use-loop-step";

const STEP_DURATIONS = [1100, 950, 1200, 1850] as const;

const STATUS_LABELS = [
  "Original · 840 × 560",
  "Scanning outer margin...",
  "Trimming whitespace...",
  "Trimmed · 640 × 350",
] as const;

export function SmartTrimCard({ index }: { index: number }) {
  const { ref, step, prefersReducedMotion } = useLoopStep({
    durations: STEP_DURATIONS,
    staticStep: 3,
  });

  const showGuides = step === 1 || step === 2;
  const trimmedInward = step >= 2;
  const isCropped = step === 3;

  return (
    <FeatureCard
      index={index}
      title="Smart Trim"
      description="Automatically detect and remove excess outer whitespace around your capture."
      className={styles.cardTrim}
    >
      <div ref={ref} className={styles.trimStage}>
        <div className={styles.trimCanvas}>
          <div className={styles.trimSheet}>
            {/* Outer whitespace mat that fades away once cropped */}
            <motion.div
              className={styles.trimOuterMat}
              animate={{
                opacity: isCropped ? 0 : 1,
                scale: isCropped ? 0.96 : 1,
              }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.4, ease: [0.22, 1, 0.36, 1] }
              }
            />

            {/* Shaded trim zone shown while crop lines move inward */}
            <motion.div
              className={styles.trimCutShade}
              animate={{ opacity: step === 2 ? 1 : 0 }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25 }}
            />

            {/* The screenshot itself: preserves exact 640:350 ratio without distortion */}
            <motion.div
              className={styles.trimShotWrap}
              animate={{
                scale: isCropped ? 1.32 : 1,
              }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 210, damping: 26 }
              }
            >
              <Image
                src="/images/studio-sample.webp"
                width={640}
                height={350}
                sizes="(max-width: 48rem) 80vw, 320px"
                loading="lazy"
                alt=""
                className={styles.trimShotImg}
              />
            </motion.div>

            {/* Animated crop boundaries */}
            <motion.div
              className={styles.trimCropBox}
              initial={false}
              animate={{
                opacity: showGuides ? 1 : isCropped && prefersReducedMotion ? 1 : 0,
                inset: trimmedInward ? "14%" : "0%",
              }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : {
                      inset: { type: "spring", stiffness: 220, damping: 25 },
                      opacity: { duration: 0.28 },
                    }
              }
            >
              <span className={`${styles.cropCorner} ${styles.cropCornerTl}`} />
              <span className={`${styles.cropCorner} ${styles.cropCornerTr}`} />
              <span className={`${styles.cropCorner} ${styles.cropCornerBl}`} />
              <span className={`${styles.cropCorner} ${styles.cropCornerBr}`} />
            </motion.div>
          </div>
        </div>

        <div className={styles.stageMetaBar}>
          <span className={styles.stageDot} data-active={isCropped} />
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={step}
              className={styles.stageMetaText}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
            >
              {STATUS_LABELS[step]}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>
    </FeatureCard>
  );
}
