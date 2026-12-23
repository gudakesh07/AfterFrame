"use client";

import { useEffect, useRef } from "react";
import styles from "./hero.module.css";

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  amp: number;
  freq: number;
  phase: number;
  alpha: number;
}

const FLAKE_COUNT = 56;

function createFlake(width: number, height: number, randomY = false): Flake {
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -8 - Math.random() * 24,
    r: 1.1 + Math.random() * 1.9,
    vy: 15 + Math.random() * 22,
    vx: -4 + Math.random() * 8,
    amp: 6 + Math.random() * 14,
    freq: 0.4 + Math.random() * 0.6,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.38 + Math.random() * 0.5,
  };
}

function createSnowflakeSprite(): HTMLCanvasElement {
  const size = 32;
  const sprite = document.createElement("canvas");
  sprite.width = size;
  sprite.height = size;
  const sctx = sprite.getContext("2d");
  if (sctx) {
    const half = size / 2;
    const grad = sctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, "rgba(255, 252, 246, 1)");
    grad.addColorStop(0.28, "rgba(255, 252, 246, 0.92)");
    grad.addColorStop(0.55, "rgba(220, 236, 255, 0.42)");
    grad.addColorStop(1, "rgba(220, 236, 255, 0)");
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, size, size);
  }
  return sprite;
}

export function HeroSnow() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sprite = createSnowflakeSprite();
    let width = 0;
    let height = 0;
    let dpr = 1;
    let flakes: Flake[] = [];
    let rafId = 0;
    let lastTime = 0;
    let isVisible = true;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (flakes.length === 0) {
        flakes = Array.from({ length: FLAKE_COUNT }, () => createFlake(width, height, true));
      }
    };

    const draw = (timeSec: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        const sway = Math.sin(timeSec * f.freq + f.phase) * f.amp;
        const px = ((f.x + sway) % width + width) % width;
        const drawSize = f.r * 6.4;
        const half = drawSize / 2;

        ctx.globalAlpha = f.alpha;
        ctx.drawImage(sprite, px - half, f.y - half, drawSize, drawSize);
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      if (!isVisible || document.hidden || motionQuery.matches) {
        rafId = 0;
        return;
      }

      if (!lastTime) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      for (const f of flakes) {
        f.y += f.vy * dt;
        f.x += f.vx * dt;
        if (f.y - f.r > height + 10) {
          f.y = -8 - Math.random() * 16;
          f.x = Math.random() * width;
        }
      }

      draw(now / 1000);
      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (motionQuery.matches) {
        draw(0);
        return;
      }
      if (!rafId && isVisible && !document.hidden) {
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const stop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    resize();
    start();

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (motionQuery.matches) draw(0);
    });
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible && !document.hidden) start();
        else stop();
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(canvas);

    const handleVisibilityChange = () => {
      if (document.hidden) stop();
      else start();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const handleMotionChange = () => {
      stop();
      start();
    };
    motionQuery.addEventListener("change", handleMotionChange);

    return () => {
      stop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      motionQuery.removeEventListener("change", handleMotionChange);
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.snowCanvas} aria-hidden="true" />;
}
