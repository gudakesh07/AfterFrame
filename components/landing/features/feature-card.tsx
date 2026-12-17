"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { CSSProperties, ReactNode } from "react";
import styles from "../features.module.css";

interface FeatureCardProps {
  title: string;
  description: string;
  children: ReactNode;
  index: number;
  className?: string;
  toneStyle?: CSSProperties;
}

const ENTER_EASE = [0.22, 1, 0.36, 1] as const;

export function FeatureCard({
  title,
  description,
  children,
  index,
  className = "",
  toneStyle,
}: FeatureCardProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <motion.article
      className={`${styles.card} ${className}`}
      style={toneStyle}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { duration: 0.5, delay: index * 0.08, ease: ENTER_EASE }
      }
    >
      <header className={styles.cardHeader}>
        <h3>{title}</h3>
        <p>{description}</p>
      </header>
      <div className={styles.visualStage} aria-hidden="true">
        {children}
      </div>
    </motion.article>
  );
}
