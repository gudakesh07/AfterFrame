"use client";

import { useRef, useState } from "react";
import type { EditorDocumentState, PrivacyMask, PrivacyMaskMode } from "./editor-state";
import { createMaskId, overlayPercentToSourceRect, sourceRectToOverlayPercent, type OverlayPercentRect } from "./privacy-utils";
import { computeCompositionMetrics } from "./renderer";
import styles from "./workspace.module.css";

interface PrivacyOverlayProps {
  doc: EditorDocumentState;
  activeMode: PrivacyMaskMode;
  selectedId: string | null;
  onSelectMask: (id: string | null) => void;
  onUpdate: (patch: Partial<EditorDocumentState>, groupKey?: string) => void;
  onCommitHistory: () => void;
}

type DragInteraction =
  | { kind: "draw"; startX: number; startY: number }
  | { kind: "move"; maskId: string; startX: number; startY: number; origin: OverlayPercentRect }
  | { kind: "resize"; maskId: string; startX: number; startY: number; origin: OverlayPercentRect };

export function PrivacyOverlay({
  doc,
  activeMode,
  selectedId,
  onSelectMask,
  onUpdate,
  onCommitHistory,
}: PrivacyOverlayProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragInteraction | null>(null);
  const [drawBox, setDrawBox] = useState<OverlayPercentRect | null>(null);

  const metrics = computeCompositionMetrics(doc);
  const { crop, outputWidth, outputHeight, cardX, cardY, scaledBarH, scaledContentW, scaledContentH } = metrics;

  const leftPct = (cardX / outputWidth) * 100;
  const topPct = ((cardY + scaledBarH) / outputHeight) * 100;
  const widthPct = (scaledContentW / outputWidth) * 100;
  const heightPct = (scaledContentH / outputHeight) * 100;

  const toOverlayPercent = (clientX: number, clientY: number) => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)),
    };
  };

  const commitOverlayRect = (maskId: string, nextRect: OverlayPercentRect) => {
    const srcRect = overlayPercentToSourceRect(
      nextRect,
      crop,
      doc.transform.rotation,
      doc.transform.flipHorizontal,
      doc.transform.flipVertical
    );
    onUpdate(
      {
        privacyMasks: doc.privacyMasks.map((m) => (m.id === maskId ? { ...m, ...srcRect } : m)),
      },
      `privacy.drag.${maskId}`
    );
  };

  return (
    <div
      ref={overlayRef}
      className={styles.privacyOverlay}
      style={{
        left: `${leftPct}%`,
        top: `${topPct}%`,
        width: `${widthPct}%`,
        height: `${heightPct}%`,
      }}
      aria-label="Privacy redaction canvas overlay"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const pt = toOverlayPercent(e.clientX, e.clientY);
        dragRef.current = { kind: "draw", startX: pt.x, startY: pt.y };
        setDrawBox({ left: pt.x, top: pt.y, width: 0, height: 0 });
        onSelectMask(null);
      }}
      onPointerMove={(e) => {
        const drag = dragRef.current;
        if (!drag) return;
        const pt = toOverlayPercent(e.clientX, e.clientY);

        if (drag.kind === "draw") {
          const left = Math.min(drag.startX, pt.x);
          const top = Math.min(drag.startY, pt.y);
          const width = Math.abs(pt.x - drag.startX);
          const height = Math.abs(pt.y - drag.startY);
          setDrawBox({ left, top, width, height });
        } else if (drag.kind === "move") {
          const dx = pt.x - drag.startX;
          const dy = pt.y - drag.startY;
          commitOverlayRect(drag.maskId, {
            left: Math.max(0, Math.min(100 - drag.origin.width, drag.origin.left + dx)),
            top: Math.max(0, Math.min(100 - drag.origin.height, drag.origin.top + dy)),
            width: drag.origin.width,
            height: drag.origin.height,
          });
        } else if (drag.kind === "resize") {
          const width = Math.max(2, Math.min(100 - drag.origin.left, drag.origin.width + (pt.x - drag.startX)));
          const height = Math.max(2, Math.min(100 - drag.origin.top, drag.origin.height + (pt.y - drag.startY)));
          commitOverlayRect(drag.maskId, { ...drag.origin, width, height });
        }
      }}
      onPointerUp={(e) => {
        const drag = dragRef.current;
        if (!drag) return;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }

        if (drag.kind === "draw" && drawBox && drawBox.width >= 2 && drawBox.height >= 2) {
          const srcRect = overlayPercentToSourceRect(
            drawBox,
            crop,
            doc.transform.rotation,
            doc.transform.flipHorizontal,
            doc.transform.flipVertical
          );
          const id = createMaskId();
          const newMask: PrivacyMask = {
            id,
            ...srcRect,
            mode: activeMode,
            intensity: activeMode === "pixelate" ? 16 : 14,
            color: "#1c2026",
          };
          onUpdate({ privacyMasks: [...doc.privacyMasks, newMask] });
          onSelectMask(id);
        } else {
          onCommitHistory();
        }
        dragRef.current = null;
        setDrawBox(null);
      }}
    >
      {doc.privacyMasks.map((mask, index) => {
        const box = sourceRectToOverlayPercent(
          mask,
          crop,
          doc.transform.rotation,
          doc.transform.flipHorizontal,
          doc.transform.flipVertical
        );
        if (!box) return null;
        const selected = mask.id === selectedId;

        return (
          <div
            key={mask.id}
            role="button"
            tabIndex={0}
            aria-label={`Privacy region ${index + 1}`}
            data-selected={selected}
            className={styles.privacyMaskBox}
            style={{
              left: `${box.left}%`,
              top: `${box.top}%`,
              width: `${box.width}%`,
              height: `${box.height}%`,
            }}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.stopPropagation();
              overlayRef.current?.setPointerCapture(e.pointerId);
              const pt = toOverlayPercent(e.clientX, e.clientY);
              dragRef.current = {
                kind: "move",
                maskId: mask.id,
                startX: pt.x,
                startY: pt.y,
                origin: box,
              };
              onSelectMask(mask.id);
            }}
            onKeyDown={(e) => {
              if ((e.key === "Delete" || e.key === "Backspace") && selected) {
                e.preventDefault();
                onUpdate({ privacyMasks: doc.privacyMasks.filter((m) => m.id !== mask.id) });
                onSelectMask(null);
              }
            }}
          >
            <span
              className={styles.privacyResizeHandle}
              aria-hidden="true"
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.stopPropagation();
                overlayRef.current?.setPointerCapture(e.pointerId);
                const pt = toOverlayPercent(e.clientX, e.clientY);
                dragRef.current = {
                  kind: "resize",
                  maskId: mask.id,
                  startX: pt.x,
                  startY: pt.y,
                  origin: box,
                };
                onSelectMask(mask.id);
              }}
            />
          </div>
        );
      })}

      {drawBox && drawBox.width > 0.5 && drawBox.height > 0.5 && (
        <div
          className={styles.privacyDrawBox}
          style={{
            left: `${drawBox.left}%`,
            top: `${drawBox.top}%`,
            width: `${drawBox.width}%`,
            height: `${drawBox.height}%`,
          }}
        />
      )}
    </div>
  );
}
