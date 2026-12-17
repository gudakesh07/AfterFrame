"use client";

import { BorderBeam as LibrariesBorderBeam, type BorderBeamProps } from "border-beam";
import { useReducedMotion } from "framer-motion";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Client wrapper around `border-beam` that disables animation under
 * `prefers-reduced-motion` and keeps focus outlines unclipped.
 */
export function BorderBeam({
  active = true,
  theme = "light",
  css,
  ...props
}: BorderBeamProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  const focusVisibleRule = '[data-beam="{id}"]:has(:focus-visible) { overflow: visible; }';
  const combinedCss = css ? `${focusVisibleRule}\n${css}` : focusVisibleRule;

  return (
    <LibrariesBorderBeam
      {...props}
      theme={theme}
      active={mounted && active && !prefersReducedMotion}
      css={combinedCss}
    />
  );
}
