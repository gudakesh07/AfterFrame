"use client";

import { useEffect, useRef } from "react";
import styles from "./hero.module.css";
import { createSnowbank } from "./hero-snowbank";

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
  gustX?: number;
  gustY?: number;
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
  const bankRef = useRef<HTMLCanvasElement>(null);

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
    let bursts: { x: number; y: number; vx: number; vy: number; size: number; life: number }[] = [];
    const stage = canvas.parentElement!;
    const bank = bankRef.current!;
    let settle: ReturnType<typeof createSnowbank> | undefined;
    let layoutTimer = 0;
    function prepareSurfaces() {
      clearTimeout(layoutTimer);
      settle = undefined;
      bank.width = 0;
      if (motionQuery.matches) return;
      layoutTimer = window.setTimeout(() => {
        settle = createSnowbank(stage, bank);
      }, 1800);
    }
    function scatter(event: PointerEvent) {
      if (motionQuery.matches || event.button !== 0 || !event.isPrimary || !(event.target instanceof Element)) return;
      if (event.target.closest("a, button, input, [role=button]")) return;
      const rect = canvas!.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const settled = bank.getContext("2d");
      if (settled) {
        settled.save();
        settled.globalCompositeOperation = "destination-out";
        settled.beginPath();
        settled.arc(x, y, 55, 0, Math.PI * 2);
        settled.fill();
        settled.restore();
      }
      const radius = Math.min(240, width * .48);
      for (const flake of flakes) {
        const dx = flake.x - x;
        const dy = flake.y - y;
        const distance = Math.hypot(dx, dy);
        if (distance >= radius) continue;
        const force = 600 * (1 - distance / radius) / Math.max(distance, 1);
        flake.gustX = dx * force;
        flake.gustY = dy * force;
      }
      // A short-lived spray keeps the click visible even between flakes.
      bursts = bursts.slice(-24);
      for (let i = 0; i < 18; i++) {
        const angle = i * Math.PI / 9 + Math.random() * .3;
        const speed = 100 + Math.random() * 165;
        bursts.push({
          x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
          size: 9 + Math.random() * 15, life: 1,
        });
      }
    }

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
      for (const puff of bursts) {
        const size = puff.size * (2 - puff.life);
        ctx.globalAlpha = puff.life;
        ctx.drawImage(sprite, puff.x - size / 2, puff.y - size / 2, size, size);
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
        f.y += (f.vy + (f.gustY ?? 0)) * dt;
        f.x += (f.vx + (f.gustX ?? 0)) * dt;
        if (f.gustX !== undefined && f.gustY !== undefined) {
          f.gustX *= Math.exp(-4 * dt);
          f.gustY *= Math.exp(-4 * dt);
        }
        if (f.y - f.r > height + 10) {
          f.y = -8 - Math.random() * 16;
          f.x = Math.random() * width;
        }
      }
      for (let i = bursts.length - 1; i >= 0; i--) {
        const puff = bursts[i];
        puff.x += puff.vx * dt;
        puff.y += puff.vy * dt;
        puff.life -= dt * 1.15;
        if (puff.life <= 0) bursts.splice(i, 1);
      }

      draw(now / 1000);
      settle?.(ctx, dt);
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
    prepareSurfaces();
    start();
    stage.addEventListener("pointerdown", scatter, true);

    const resizeObserver = new ResizeObserver(() => {
      resize();
      prepareSurfaces();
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
      bursts = [];
      prepareSurfaces();
      start();
    };
    motionQuery.addEventListener("change", handleMotionChange);

    return () => {
      stop();
      clearTimeout(layoutTimer);
      stage.removeEventListener("pointerdown", scatter, true);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      motionQuery.removeEventListener("change", handleMotionChange);
    };
  }, []);

  return (
    <>
      <canvas ref={bankRef} className={styles.snowCanvas} data-snowbank aria-hidden="true" />
      <canvas ref={canvasRef} className={styles.snowCanvas} aria-hidden="true" />
    </>
  );
}

// Sample the artwork once, independently of the falling snow animation.
export function TreeSnow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const image = canvas.parentElement!.querySelector("img")!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    function coatTrees() {
      const width = canvas.width;
      const height = canvas.height;
      ctx!.drawImage(image, 0, 0, width, height);
      const source = ctx!.getImageData(0, 0, width, height).data;
      const snow = ctx!.createImageData(width, height);
      for (let y = 0; y < height * .88; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const green = source[i + 1];
          if (green < 70 || green < source[i + 2] * 1.35 || green < source[i] * 1.15) continue;
          const above = i - width * 4 * 4;
          const exposed = above < 0 || source[above + 1] < green - 35 || source[above + 2] > source[above + 1];
          if (!exposed && green < 185) continue;
          snow.data[i] = 222;
          snow.data[i + 1] = 239;
          snow.data[i + 2] = 255;
          snow.data[i + 3] = exposed ? 235 : 155;
        }
      }
      ctx!.putImageData(snow, 0, 0);
    }

    if (image.complete && image.naturalWidth) coatTrees();
    else image.addEventListener("load", coatTrees, { once: true });
    return () => image.removeEventListener("load", coatTrees);
  }, []);

  return <canvas ref={ref} width={887} height={444} className={styles.treeSnow} aria-hidden="true" />;
}
