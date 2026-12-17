"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useId } from "react";
import styles from "./workspace.module.css";

export const STUDIO_EASE = [0.23, 1, 0.32, 1] as const;

export function CalmSection({
  sectionKey,
  children,
  className,
}: {
  sectionKey: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      key={sectionKey}
      className={className}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: STUDIO_EASE }}
    >
      {children}
    </motion.div>
  );
}

export function CalmCollapse({
  open,
  children,
  onExpanded,
}: {
  open: boolean;
  children: React.ReactNode;
  onExpanded?: () => void;
}) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{
            height: { duration: 0.24, ease: STUDIO_EASE },
            opacity: { duration: 0.18, ease: STUDIO_EASE },
          }}
          style={{ overflow: "hidden" }}
          onAnimationComplete={() => {
            if (open) onExpanded?.();
          }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
  itemClassName,
  groupRole = "group",
}: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className: string;
  itemClassName?: string;
  groupRole?: "group" | "tablist";
}) {
  const layoutId = useId();

  return (
    <div className={className} role={groupRole} aria-label={ariaLabel}>
      {options.map((opt) => {
        const active = value === opt.value;
        const roleProps =
          groupRole === "tablist"
            ? { role: "tab" as const, "aria-selected": active }
            : { "aria-pressed": active };

        return (
          <button
            key={opt.value}
            type="button"
            className={itemClassName}
            data-motion="true"
            onClick={() => onChange(opt.value)}
            {...roleProps}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className={styles.segmentIndicator}
                transition={{ type: "spring", stiffness: 500, damping: 38, mass: 0.75 }}
                aria-hidden="true"
              />
            )}
            <span className={styles.segmentText}>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
