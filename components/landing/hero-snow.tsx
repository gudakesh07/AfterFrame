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

export function HeroSnow() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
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
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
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

        ctx.beginPath();
        ctx.arc(px, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 252, 246, ${f.alpha})`;
        ctx.shadowColor = "rgba(220, 236, 255, 0.55)";
        ctx.shadowBlur = f.r * 2.2;
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    };

    const tick = (now: number) => {
      if (!isVisible || motionQuery.matches) {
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
      if (!rafId && isVisible) {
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
        if (isVisible) start();
        else stop();
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(canvas);

    const handleMotionChange = () => {
      stop();
      start();
    };
    motionQuery.addEventListener("change", handleMotionChange);

    return () => {
      stop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      motionQuery.removeEventListener("change", handleMotionChange);
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.snowCanvas} aria-hidden="true" />;
}
