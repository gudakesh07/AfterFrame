"use client";

import { AnimatePresence, motion } from "framer-motion";
import styles from "../features.module.css";
import { FeatureCard } from "./feature-card";
import { useLoopStep } from "./use-loop-step";

const STEP_DURATIONS = [1050, 1250, 1100, 1900] as const;

const PIPELINE_STATUS = [
  "Reading shot locally…",
  "Rendering frame on device…",
  "Exporting PNG…",
  "Done · 0 bytes uploaded",
] as const;

export function PrivacyPipelineCard({ index }: { index: number }) {
  const { ref, step, prefersReducedMotion } = useLoopStep({
    durations: STEP_DURATIONS,
    staticStep: 3,
  });

  const pathInActive = step >= 1;
  const processing = step === 1;
  const pathOutActive = step >= 2;
  const done = step === 3;

  return (
    <FeatureCard
      index={index}
      title="Private by Design"
      description="Studio processes every pixel and exports PNGs directly on your device."
      className={styles.cardPrivacy}
    >
      <div ref={ref} className={styles.privacyStage}>
        <div className={styles.pipelineDiagram}>
          <div className={styles.pipelineRow}>
            {/* Left Node: Input Screenshot */}
            <motion.div
              className={styles.pipelineNode}
              animate={{
                borderColor: step === 0 ? "#8b483c" : "#cfc6b9",
                scale: step === 0 && !prefersReducedMotion ? 1.04 : 1,
              }}
              transition={{ type: "spring", stiffness: 320, damping: 24 }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={styles.pipelineIcon}>
                <rect x="3" y="4" width="18" height="16" rx="3" />
                <circle cx="8.5" cy="9.5" r="1.4" fill="currentColor" stroke="none" />
                <path d="M5 17l4.5-4.5 3.5 3.5 2.5-2.5L19 17" />
              </svg>
              <span>Capture</span>
            </motion.div>

            {/* Connector 1 */}
            <svg
              className={styles.pipelineConnector}
              viewBox="0 0 48 16"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M 2 8 L 46 8"
                fill="none"
                stroke="#cdc4b8"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
              <motion.path
                d="M 2 8 L 46 8"
                fill="none"
                stroke="#8b483c"
                strokeWidth="2"
                strokeLinecap="round"
                initial={false}
                animate={{ pathLength: pathInActive ? 1 : 0, opacity: pathInActive ? 1 : 0 }}
                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.5, ease: "easeInOut" }}
              />
            </svg>

            {/* Center Node: Device / Browser with Progress Ring */}
            <div className={styles.pipelineCenterWrap}>
              <svg
                className={styles.pipelineProgressRing}
                viewBox="0 0 76 76"
                aria-hidden="true"
              >
                <circle cx="38" cy="38" r="35" fill="none" stroke="#dfd7cb" strokeWidth="2" />
                <motion.circle
                  cx="38"
                  cy="38"
                  r="35"
                  fill="none"
                  stroke={done ? "#466e50" : "#8b483c"}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  transform="rotate(-90 38 38)"
                  initial={false}
                  animate={{
                    pathLength: step === 0 ? 0.12 : processing ? 0.68 : 1,
                  }}
                  transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                />
              </svg>

              <motion.div
                className={`${styles.pipelineNode} ${styles.pipelineNodeCenter}`}
                animate={{
                  borderColor: done ? "#466e50" : processing ? "#8b483c" : "#cfc6b9",
                }}
                transition={{ duration: 0.3 }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={styles.pipelineIcon}>
                  <rect x="5" y="11" width="14" height="9" rx="2.5" />
                  <path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
                </svg>
                <span>On device</span>
              </motion.div>
            </div>

            {/* Connector 2 */}
            <svg
              className={styles.pipelineConnector}
              viewBox="0 0 48 16"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M 2 8 L 46 8"
                fill="none"
                stroke="#cdc4b8"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
              <motion.path
                d="M 2 8 L 46 8"
                fill="none"
                stroke="#466e50"
                strokeWidth="2"
                strokeLinecap="round"
                initial={false}
                animate={{ pathLength: pathOutActive ? 1 : 0, opacity: pathOutActive ? 1 : 0 }}
                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.5, ease: "easeInOut" }}
              />
            </svg>

            {/* Right Node: PNG Export + Completion Checkmark */}
            <motion.div
              className={styles.pipelineNode}
              animate={{
                borderColor: done ? "#466e50" : "#cfc6b9",
                backgroundColor: done ? "#edf5ee" : "#fffefa",
                scale: done && !prefersReducedMotion ? 1.04 : 1,
              }}
              transition={{ type: "spring", stiffness: 320, damping: 24 }}
            >
              <div className={styles.pngBadge}>
                <span className={styles.pngBadgeLabel}>PNG</span>
                <motion.svg
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="#466e50"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={styles.pngCheck}
                  initial={false}
                  animate={{ opacity: done ? 1 : 0.15 }}
                  transition={{ duration: 0.25 }}
                >
                  <motion.path
                    d="M3.5 8.5 6.5 11.5 12.5 4.5"
                    initial={false}
                    animate={{ pathLength: done ? 1 : 0 }}
                    transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.35, ease: "easeOut" }}
                  />
                </motion.svg>
              </div>
              <span>Exported</span>
            </motion.div>
          </div>
        </div>

        <div className={styles.stageMetaBar}>
          <span
            className={styles.stageDot}
            data-active={done}
            data-tone="sage"
          />
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={step}
              className={styles.stageMetaText}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
            >
              {PIPELINE_STATUS[step]}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>
    </FeatureCard>
  );
}
