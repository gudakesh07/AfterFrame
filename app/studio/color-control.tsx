"use client";

import { useEffect, useId, useRef, useState } from "react";
import styles from "./workspace.module.css";

const QUICK_SWATCHES = [
  "#252c36",
  "#fbf8f3",
  "#dce4ed",
  "#cad8cc",
  "#efd7c0",
  "#3e4866",
  "#ffffff",
] as const;

const POPOVER_WIDTH = 228;
const POPOVER_EST_HEIGHT = 252;
const VIEWPORT_MARGIN = 12;

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function normalizeHex(input: string, fallback = "#252c36") {
  const clean = input.trim();
  return /^#[0-9a-fA-F]{6}$/.test(clean) ? clean.toLowerCase() : fallback;
}

function hexToHsv(hex: string): [number, number, number] {
  const clean = normalizeHex(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  const s = max === 0 ? 0 : d / max;
  return [Math.round(h), s, max];
}

function hsvToHex(h: number, s: number, v: number) {
  const hh = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0];
  else if (hh < 120) [r, g, b] = [x, c, 0];
  else if (hh < 180) [r, g, b] = [0, c, x];
  else if (hh < 240) [r, g, b] = [0, x, c];
  else if (hh < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

interface ColorControlProps {
  value: string;
  ariaLabel: string;
  onChange: (hex: string) => void;
  placement?: "vertical" | "right";
}

export function ColorControl({ value, ariaLabel, onChange, placement = "vertical" }: ColorControlProps) {
  const normalized = normalizeHex(value);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number; origin: string } | null>(null);
  const [stickyHue, setStickyHue] = useState<number | null>(null);
  const [hexDraft, setHexDraft] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const svRef = useRef<HTMLDivElement>(null);
  const dialogId = useId();

  const [parsedH, s, v] = hexToHsv(normalized);
  const h = s === 0 || v === 0 ? (stickyHue ?? parsedH) : parsedH;

  const computePos = (trigger: HTMLElement) => {
    const rect = trigger.getBoundingClientRect();
    if (placement === "right" && rect.right + 22 + POPOVER_WIDTH <= window.innerWidth - VIEWPORT_MARGIN) {
      return {
        left: rect.right + 22,
        top: clamp(
          rect.bottom + 15 - POPOVER_EST_HEIGHT,
          VIEWPORT_MARGIN,
          window.innerHeight - POPOVER_EST_HEIGHT - VIEWPORT_MARGIN
        ),
        origin: "bottom left",
      };
    }
    const left = clamp(
      rect.right - POPOVER_WIDTH,
      VIEWPORT_MARGIN,
      window.innerWidth - POPOVER_WIDTH - VIEWPORT_MARGIN
    );
    const fitsBelow = window.innerHeight - rect.bottom >= POPOVER_EST_HEIGHT + VIEWPORT_MARGIN;
    const top = fitsBelow
      ? rect.bottom + 6
      : Math.max(VIEWPORT_MARGIN, rect.top - POPOVER_EST_HEIGHT - 6);
    return {
      left,
      top,
      origin: fitsBelow ? "top right" : "bottom right",
    };
  };

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (popoverRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleReposition = () => {
      const trigger = triggerRef.current;
      if (trigger) setPos(computePos(trigger));
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, placement]);

  const toggleOpen = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const trigger = triggerRef.current;
    if (!trigger) return;
    setPos(computePos(trigger));
    setHexDraft(null);
    setOpen(true);
  };

  const updateSvFromPointer = (clientX: number, clientY: number) => {
    const box = svRef.current?.getBoundingClientRect();
    if (!box || box.width === 0 || box.height === 0) return;
    const nextS = clamp((clientX - box.left) / box.width, 0, 1);
    const nextV = clamp(1 - (clientY - box.top) / box.height, 0, 1);
    setStickyHue(h);
    setHexDraft(null);
    onChange(hsvToHex(h, nextS, nextV));
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={styles.colorTrigger}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? dialogId : undefined}
        style={{ background: normalized }}
        onClick={toggleOpen}
      />

      {open && pos && (
        <div
          ref={popoverRef}
          id={dialogId}
          role="dialog"
          aria-label={ariaLabel}
          className={styles.colorPopover}
          style={{
            left: `${pos.left}px`,
            top: `${pos.top}px`,
            transformOrigin: pos.origin,
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            ref={svRef}
            className={styles.colorSvArea}
            style={{ backgroundColor: `hsl(${h} 100% 50%)` }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              updateSvFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (e.buttons !== 1) return;
              updateSvFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
          >
            <div className={styles.colorSvWhite} />
            <div className={styles.colorSvBlack} />
            <span
              className={styles.colorSvThumb}
              style={{
                left: `${s * 100}%`,
                top: `${(1 - v) * 100}%`,
                background: normalized,
              }}
              aria-hidden="true"
            />
          </div>

          <input
            type="range"
            aria-label="Hue"
            min={0}
            max={359}
            value={h}
            className={styles.colorHueSlider}
            onChange={(e) => {
              const nextH = Number(e.target.value);
              setStickyHue(nextH);
              setHexDraft(null);
              onChange(hsvToHex(nextH, s, v));
            }}
          />

          <div className={styles.colorPopoverFooter}>
            <div className={styles.colorQuickSwatches}>
              {QUICK_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  aria-label={`Select ${swatch}`}
                  className={styles.colorQuickDot}
                  data-selected={normalized === swatch}
                  style={{ background: swatch }}
                  onClick={() => {
                    setStickyHue(null);
                    setHexDraft(null);
                    onChange(swatch);
                  }}
                />
              ))}
            </div>
            <input
              type="text"
              aria-label="Color hex value"
              className={styles.hexInput}
              value={hexDraft ?? normalized}
              maxLength={7}
              onChange={(e) => {
                const next = e.target.value;
                if (/^#[0-9a-fA-F]{6}$/.test(next)) {
                  setStickyHue(null);
                  setHexDraft(null);
                  onChange(next.toLowerCase());
                } else {
                  setHexDraft(next);
                }
              }}
              onBlur={() => setHexDraft(null)}
            />
          </div>
        </div>
      )}
    </>
  );
}
