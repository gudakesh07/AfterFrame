"use client";

import { useEffect, useId, useRef, useState } from "react";
import styles from "./workspace.module.css";

export interface DockToolItem {
  id: string;
  label: string;
  inlineDesktop: boolean;
  inlineMobile: boolean;
}

interface StudioDockProps {
  items: readonly DockToolItem[];
  activeId: string;
  onSelect: (id: string) => void;
  onOpenChange?: (open: boolean) => void;
  onCropIntent?: () => void;
  onResetFrame?: () => void;
  onResetAll?: (returnFocus: HTMLButtonElement | null) => void;
  canResetAll?: boolean;
}

export function StudioDock({
  items,
  activeId,
  onSelect,
  onOpenChange,
  onCropIntent,
  onResetFrame,
  onResetAll,
  canResetAll = false,
}: StudioDockProps) {
  const [open, setOpen] = useState(false);
  const dockRef = useRef<HTMLElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const firstMenuButtonRef = useRef<HTMLButtonElement>(null);
  const pendingFocusRef = useRef<"open" | "close" | null>(null);
  const menuId = useId();

  const inlineTools = items.filter((item) => item.inlineDesktop);
  const moreTools = [
    ...items.filter((item) => !item.inlineDesktop),
    ...items.filter((item) => item.inlineDesktop && !item.inlineMobile),
  ];
  const isHiddenDesktopActive = Boolean(activeId) && !inlineTools.some((item) => item.id === activeId);
  const isHiddenMobileActive = Boolean(activeId) && !inlineTools.some((item) => item.inlineMobile && item.id === activeId);

  useEffect(() => {
    onOpenChange?.(open);
    const pendingFocus = pendingFocusRef.current;
    pendingFocusRef.current = null;
    if (open && pendingFocus === "open") {
      const activeBtn = dockRef.current?.querySelector<HTMLButtonElement>(
        `#${CSS.escape(menuId)} button[aria-pressed="true"]`
      );
      (activeBtn ?? firstMenuButtonRef.current)?.focus();
    } else if (!open && pendingFocus === "close") {
      moreButtonRef.current?.focus();
    }
  }, [open, onOpenChange, menuId]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(event.target as Node)) {
        pendingFocusRef.current = null;
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        pendingFocusRef.current = "close";
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [open]);

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      pendingFocusRef.current = next ? "open" : null;
      return next;
    });
  };

  return (
    <nav
      ref={dockRef}
      aria-label="Editing tools"
      className={styles.dock}
      data-open={open}
    >
      <div
        id={menuId}
        role="group"
        aria-label="More editing tools"
        className={styles.dockPanel}
        aria-hidden={!open}
      >
        <div className={styles.dockMenuRow}>
          {moreTools.map((item, index) => {
            const pressed = activeId === item.id;
            return (
              <button
                key={item.id}
                ref={index === 0 ? firstMenuButtonRef : undefined}
                type="button"
                tabIndex={open ? 0 : -1}
                aria-pressed={pressed}
                data-mobile-only={!item.inlineMobile && item.inlineDesktop ? "true" : undefined}
                className={styles.dockMenuButton}
                onPointerEnter={() => { if (item.id === "crop") onCropIntent?.(); }}
                onFocus={() => { if (item.id === "crop") onCropIntent?.(); }}
                onClick={() => {
                  onSelect(item.id);
                  pendingFocusRef.current = "close";
                  setOpen(false);
                }}
              >
                {item.label}
              </button>
            );
          })}
          {onResetFrame && (
            <button
              type="button"
              tabIndex={open ? 0 : -1}
              data-mobile-only="true"
              className={styles.dockMenuButton}
              onClick={() => {
                onResetFrame();
                pendingFocusRef.current = "close";
                setOpen(false);
              }}
            >
              Reset frame
            </button>
          )}
          {onResetAll && (
            <button
              type="button"
              tabIndex={open ? 0 : -1}
              disabled={!canResetAll}
              data-mobile-only="true"
              className={styles.dockMenuButton}
              onClick={() => {
                // Let the dialog take focus. The menu item will be hidden when it closes.
                pendingFocusRef.current = null;
                onResetAll(moreButtonRef.current);
                setOpen(false);
              }}
            >
              Reset all edits
            </button>
          )}
        </div>
      </div>

      <div className={styles.dockBar}>
        <button
          ref={moreButtonRef}
          type="button"
          className={styles.dockMoreButton}
          aria-expanded={open}
          aria-controls={menuId}
          data-active={!open && isHiddenDesktopActive}
          data-active-mobile={!open && isHiddenMobileActive}
          onPointerEnter={() => onCropIntent?.()}
          onFocus={() => onCropIntent?.()}
          onClick={handleToggle}
        >
          {open ? (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          )}
          <span>More</span>
        </button>

        <div className={styles.dockItems} aria-hidden={open}>
          {inlineTools.map((item) => {
            const pressed = activeId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                tabIndex={open ? -1 : 0}
                aria-pressed={pressed}
                data-mobile-hidden={!item.inlineMobile ? "true" : undefined}
                className={styles.dockItem}
                onPointerEnter={() => { if (item.id === "crop") onCropIntent?.(); }}
                onFocus={() => { if (item.id === "crop") onCropIntent?.(); }}
                onClick={() => onSelect(item.id)}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
