"use client";

import { useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

interface UseLoopStepOptions {
  /** Duration in milliseconds for each step in order. */
  durations: readonly number[];
  /** Index to display statically when reduced motion is preferred. */
  staticStep?: number;
}

/**
 * Advances sequentially through timed animation steps only while the target
 * element is inside the viewport and the document is visible.
 */
export function useLoopStep({ durations, staticStep = 0 }: UseLoopStepOptions) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { amount: 0.2 });
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [step, setStep] = useState(staticStep);
  const [documentVisible, setDocumentVisible] = useState(true);

  useEffect(() => {
    const handleVisibility = () => {
      setDocumentVisible(document.visibilityState !== "hidden");
    };
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const active = isInView && documentVisible && !prefersReducedMotion;

  useEffect(() => {
    if (!active || durations.length <= 1) return;

    const currentDuration = durations[step] ?? durations[0];
    const timer = window.setTimeout(() => {
      setStep((prev) => (prev + 1) % durations.length);
    }, currentDuration);

    return () => window.clearTimeout(timer);
  }, [active, durations, step]);

  return {
    ref,
    step: prefersReducedMotion ? staticStep : step,
    isInView,
    prefersReducedMotion,
  };
}
