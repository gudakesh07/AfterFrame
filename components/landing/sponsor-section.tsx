"use client";

import { motion, MotionConfig, useReducedMotion, useScroll, useTransform } from "framer-motion";
import Image from "next/image";
import { useRef, useState } from "react";
import { sponsorshipLinks } from "../../lib/brand";
import styles from "./sponsor-section.module.css";

const ENTER_EASE = [0.22, 1, 0.36, 1] as const;

interface SponsorActionProps {
  label: string;
  href: string | null;
  variant: "primary" | "secondary";
  onUnconfiguredClick: () => void;
}

function ExternalArrowIcon() {
  return (
    <svg
      className={styles.arrowIcon}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4.5 11.5 11.5 4.5" />
      <path d="M5.5 4.5h6v6" />
    </svg>
  );
}

function SponsorAction({ label, href, variant, onUnconfiguredClick }: SponsorActionProps) {
  const className = `${styles.sponsorButton} ${
    variant === "primary" ? styles.sponsorButtonPrimary : styles.sponsorButtonSecondary
  }`;

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        aria-label={`${label} (opens in a new tab)`}
      >
        <span>{label}</span>
        <ExternalArrowIcon />
      </a>
    );
  }

  return (
    <button
      type="button"
      className={className}
      aria-disabled="true"
      onClick={onUnconfiguredClick}
    >
      <span>{label}</span>
      <ExternalArrowIcon />
    </button>
  );
}

export function SponsorSection() {
  const bannerRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [noticeVisible, setNoticeVisible] = useState(false);

  const { scrollYProgress } = useScroll({
    target: bannerRef,
    offset: ["start end", "end start"],
  });

  const parallaxY = useTransform(scrollYProgress, [0, 1], ["-6%", "6%"]);

  return (
    <MotionConfig reducedMotion="user">
      <section id="support" className={styles.section} aria-labelledby="support-title">
        <div className="wrap">
          <div ref={bannerRef} className={styles.banner}>
            <motion.div
              className={styles.mediaLayer}
              style={prefersReducedMotion ? undefined : { y: parallaxY }}
              aria-hidden="true"
            >
              <Image
                src="/images/flowering-mountain.webp"
                alt=""
                fill
                loading="lazy"
                sizes="(max-width: 80rem) 100vw, 1280px"
                className={styles.bgImage}
              />
            </motion.div>

            <div className={styles.overlay} aria-hidden="true" />

            <div className={styles.petals} aria-hidden="true">
              {[4, 18, 38, 56, 72, 89, 9, 31, 64, 82].map((left, index) => (
                <i key={left} style={{
                  left: left + "%",
                  animationDuration: 12 + index % 4 * 2 + "s",
                  animationDelay: -index * 3.7 + "s",
                }} />
              ))}
            </div>

            <div className={styles.content}>
              <div className={styles.copyColumn}>
                <motion.span
                  className={styles.eyebrow}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: 0.45, delay: 0, ease: ENTER_EASE }
                  }
                >
                  Support Afterframe
                </motion.span>

                <motion.h2
                  id="support-title"
                  className={styles.headline}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: 0.52, delay: 0.08, ease: ENTER_EASE }
                  }
                >
                  Help keep creativity free.
                </motion.h2>

                <motion.p
                  className={styles.description}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: 0.5, delay: 0.16, ease: ENTER_EASE }
                  }
                >
                  Afterframe is independently built to make beautiful screenshots accessible to everyone. Your support helps keep it free and makes future improvements possible.
                </motion.p>
              </div>

              <motion.div
                className={styles.actionsColumn}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: 0.5, delay: 0.2, ease: ENTER_EASE }
                }
              >
                <div className={styles.buttonStack}>
                  <div className={styles.collector} aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </div>
                  <SponsorAction
                    label="GitHub Sponsors"
                    href={sponsorshipLinks.githubSponsors}
                    variant="primary"
                    onUnconfiguredClick={() => setNoticeVisible(true)}
                  />
                  <SponsorAction
                    label="Buy Me a Coffee"
                    href={sponsorshipLinks.buyMeACoffee}
                    variant="secondary"
                    onUnconfiguredClick={() => setNoticeVisible(true)}
                  />
                </div>
                {noticeVisible && (
                  <p className={styles.pendingNote} role="status">
                    Sponsorship links are not configured yet.
                  </p>
                )}
              </motion.div>
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}
