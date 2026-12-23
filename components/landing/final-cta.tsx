"use client";

import { animate, motion, MotionConfig, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import styles from "./final-cta.module.css";

const ENTER_EASE = [0.22, 1, 0.36, 1] as const;

const BENEFITS = [
  { id: "price", value: "$0", label: "Free to use", countTo: null as number | null },
  { id: "local", value: "100%", label: "Local processing", countTo: 100 },
  { id: "watermark", value: "Zero", label: "Watermarks", countTo: null as number | null },
] as const;

function AnimatedBenefitValue({
  value,
  countTo,
  inView,
  prefersReducedMotion,
}: {
  value: string;
  countTo: number | null;
  inView: boolean;
  prefersReducedMotion: boolean;
}) {
  const [displayPercent, setDisplayPercent] = useState(countTo ?? 0);

  useEffect(() => {
    if (countTo === null || prefersReducedMotion || !inView) return;
    const controls = animate(0, countTo, {
      duration: 0.9,
      delay: 0.15,
      ease: ENTER_EASE,
      onUpdate: (latest) => setDisplayPercent(Math.round(latest)),
    });
    return () => controls.stop();
  }, [countTo, inView, prefersReducedMotion]);

  if (countTo !== null && !prefersReducedMotion) {
    return <span className={styles.benefitValue}>{displayPercent}%</span>;
  }

  return <span className={styles.benefitValue}>{value}</span>;
}

export function FinalCta() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const benefitsRef = useRef<HTMLDivElement>(null);
  const benefitsInView = useInView(benefitsRef, { once: true, amount: 0.35 });

  return (
    <MotionConfig reducedMotion="user">
      <section id="pricing" className={styles.section} aria-labelledby="final-cta-title">
        <div className="wrap">
          <div className={styles.inner}>
            <motion.p
              className={styles.eyebrow}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.48, delay: 0, ease: ENTER_EASE }
              }
            >
              Built for developers, designers and creators.
            </motion.p>

            <motion.h2
              id="final-cta-title"
              tabIndex={-1}
              className={styles.headline}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.54, delay: 0.08, ease: ENTER_EASE }
              }
            >
              Your screenshots deserve better.
            </motion.h2>

            <motion.p
              className={styles.description}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.5, delay: 0.16, ease: ENTER_EASE }
              }
            >
              Turn everyday screenshots into beautiful, share-worthy visuals in seconds. No complicated tools. No unnecessary steps.
            </motion.p>

            <div ref={benefitsRef} className={styles.benefits}>
              {BENEFITS.map((item, idx) => (
                <motion.div
                  key={item.id}
                  className={styles.benefitItem}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 16, scale: 0.97 }}
                  animate={
                    prefersReducedMotion || benefitsInView
                      ? { opacity: 1, y: 0, scale: 1 }
                      : { opacity: 0, y: 16, scale: 0.97 }
                  }
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : {
                          duration: 0.5,
                          delay: 0.12 + idx * 0.09,
                          ease: ENTER_EASE,
                        }
                  }
                >
                  <AnimatedBenefitValue
                    value={item.value}
                    countTo={item.countTo}
                    inView={benefitsInView}
                    prefersReducedMotion={prefersReducedMotion}
                  />
                  <span className={styles.benefitLabel}>{item.label}</span>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}
