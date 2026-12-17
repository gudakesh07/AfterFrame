"use client";

import Lenis from "lenis";
import Link from "next/link";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { brand } from "../../lib/brand";
import { BrandMark } from "../brand-mark";
import styles from "./floating-navigation.module.css";
import "lenis/dist/lenis.css";

const sections = [
  { id: "features", label: "Features" },
  { id: "pricing", label: "Pricing" },
];

export function FloatingNavigation() {
  const [floating, setFloating] = useState(false);
  const [active, setActive] = useState("top");
  const prefersReducedMotion = useReducedMotion();

  const pillTransition = prefersReducedMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 420, damping: 34, mass: 0.8 };

  useEffect(() => {
    const original = document.getElementById("hero-navigation");
    const features = document.getElementById("features");
    const pricing = document.getElementById("pricing");
    if (!original || !features || !pricing) return;

    const lenis = new Lenis({ autoRaf: true, lerp: 0.14, stopInertiaOnNavigate: true });

    const line = Number.parseFloat(getComputedStyle(features).scrollMarginTop) + 4;
    const update = () => {
      const atEnd = Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight;
      setFloating(original.getBoundingClientRect().bottom <= 0);
      setActive(pricing.getBoundingClientRect().top <= line || atEnd
        ? "pricing"
        : features.getBoundingClientRect().top <= line ? "features" : "top");
    };

    function followAnchor(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>("a[data-landing-anchor]");
      if (!link) return;
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;

      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(null, "", link.hash);
      lenis.scrollTo(target, {
        immediate: event.detail === 0,
        onComplete: () => target.querySelector<HTMLElement>("h1, h2")?.focus({ preventScroll: true }),
      });
    }

    const frame = requestAnimationFrame(update);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    document.addEventListener("click", followAnchor);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      document.removeEventListener("click", followAnchor);
      lenis.destroy();
    };
  }, []);

  return (
    <LayoutGroup id="floating-nav">
      <nav
        className={styles.pill}
        aria-label="Floating navigation"
        data-visible={floating}
        inert={!floating}
      >
        <a
          className={styles.brand}
          href="#top"
          data-landing-anchor
          aria-label={brand.name}
          aria-current={active === "top" ? "location" : undefined}
        >
          {active === "top" && (
            <motion.span
              layoutId="floating-nav-active-pill"
              className={styles.activePill}
              transition={pillTransition}
              aria-hidden="true"
            />
          )}
          <span className={styles.linkContent}>
            <BrandMark />
            <span>{brand.wordmark}</span>
          </span>
        </a>
        <div className={styles.links}>
          {sections.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              data-landing-anchor
              aria-current={active === id ? "location" : undefined}
            >
              {active === id && (
                <motion.span
                  layoutId="floating-nav-active-pill"
                  className={styles.activePill}
                  transition={pillTransition}
                  aria-hidden="true"
                />
              )}
              <span className={styles.linkContent}>{label}</span>
            </a>
          ))}
        </div>
        <Link className={styles.cta} href="/studio">Open Studio</Link>
      </nav>
    </LayoutGroup>
  );
}
