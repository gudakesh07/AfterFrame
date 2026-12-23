"use client";

import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import styles from "../features.module.css";
import { FeatureCard } from "./feature-card";
import { useLoopStep } from "./use-loop-step";

const STEP_DURATIONS = [1750, 1750, 1750, 1750] as const;

const PLATFORMS = [
  {
    id: "x",
    shortLabel: "X",
    name: "X Post",
    ratio: "16:9",
    dimensions: "1600 × 900",
    width: 212,
    height: 119,
    backdrop: "#d5e0ec",
  },
  {
    id: "instagram",
    shortLabel: "Instagram",
    name: "Instagram",
    ratio: "4:5",
    dimensions: "1080 × 1350",
    width: 124,
    height: 155,
    backdrop: "#f5d7bd",
  },
  {
    id: "linkedin",
    shortLabel: "LinkedIn",
    name: "LinkedIn",
    ratio: "1.91:1",
    dimensions: "1200 × 627",
    width: 224,
    height: 117,
    backdrop: "#d8e3d6",
  },
  {
    id: "youtube",
    shortLabel: "YouTube",
    name: "YouTube",
    ratio: "16:9",
    dimensions: "1280 × 720",
    width: 196,
    height: 110,
    backdrop: "#36404a",
  },
] as const;

export function PlatformSizesCard({ index }: { index: number }) {
  const { ref, step, prefersReducedMotion } = useLoopStep({
    durations: STEP_DURATIONS,
    staticStep: 0,
  });

  const current = PLATFORMS[step];
  const spring = prefersReducedMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 250, damping: 27 };

  return (
    <FeatureCard
      index={index}
      title="Made for Every Platform"
      description="Morph your canvas between X, Instagram, LinkedIn and YouTube sizes without distorting your screenshot."
      className={styles.cardSizes}
    >
      <div ref={ref} className={styles.platformStage}>
        <div className={styles.platformTabs}>
          {PLATFORMS.map((platform, idx) => {
            const active = idx === step;
            return (
              <span
                key={platform.id}
                className={styles.platformTab}
                data-active={active}
              >
                {active && (
                  <motion.span
                    layoutId="platform-active-pill"
                    className={styles.platformTabBg}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 360, damping: 28 }
                    }
                  />
                )}
                <span className={styles.platformTabLabel}>{platform.shortLabel}</span>
              </span>
            );
          })}
        </div>

        <div className={styles.platformCanvasArea}>
          <motion.div
            className={styles.platformCanvas}
            animate={{
              width: current.width,
              height: current.height,
              backgroundColor: current.backdrop,
            }}
            transition={spring}
          >
            <motion.div layout transition={spring} className={styles.platformShotFrame}>
              <Image
                src="/images/studio-sample.webp"
                width={640}
                height={350}
                sizes="(max-width: 48rem) 80vw, 320px"
                loading="lazy"
                alt=""
                className={styles.platformShotImg}
              />
            </motion.div>
          </motion.div>
        </div>

        <div className={styles.platformFooter}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current.id}
              className={styles.platformMetaRow}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
            >
              <span>
                {current.name} · {current.ratio}
              </span>
              <span className={styles.tabularNum}>{current.dimensions}</span>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </FeatureCard>
  );
}
