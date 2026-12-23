"use client";

import { MotionConfig } from "framer-motion";
import styles from "./features.module.css";
import { BackgroundsCard } from "./features/backgrounds-card";
import { EditorFrameCard } from "./features/editor-frame-card";
import { PlatformSizesCard } from "./features/platform-sizes-card";
import { PrivacyPipelineCard } from "./features/privacy-pipeline-card";
import { SmartTrimCard } from "./features/smart-trim-card";

export function Features() {
  return (
    <section id="features" className={styles.features} aria-labelledby="features-title">
      <div className="wrap">
        <div className={styles.sectionHeader}>
          <h2 id="features-title" tabIndex={-1}>
            Studio features
          </h2>
          <p className={styles.intro}>
            Everything you need to frame, style, and export screenshots locally.
          </p>
        </div>

        <MotionConfig reducedMotion="user">
          <div className={styles.grid}>
            <EditorFrameCard index={0} />
            <SmartTrimCard index={1} />
            <PlatformSizesCard index={2} />
            <BackgroundsCard index={3} />
            <PrivacyPipelineCard index={4} />
          </div>
        </MotionConfig>
      </div>
    </section>
  );
}
