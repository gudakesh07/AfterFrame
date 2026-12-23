"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";

const DEFAULT_CHARSET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+-={}[];:,.<>/?";

type EncryptedTextProps = {
  text: string;
  className?: string;
  revealDelayMs?: number;
  charset?: string;
  flipDelayMs?: number;
  encryptedClassName?: string;
  revealedClassName?: string;
};

export function EncryptedText({
  text,
  className,
  revealDelayMs = 50,
  charset = DEFAULT_CHARSET,
  flipDelayMs = 50,
  encryptedClassName,
  revealedClassName,
}: EncryptedTextProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reducedMotion = useReducedMotion();
  const [frame, setFrame] = useState<{ text: string; chars: string[]; revealed: number } | null>(null);

  useEffect(() => {
    if (!inView || reducedMotion || !text) return;

    const characters = Array.from(text);
    const alphabet = Array.from(charset || DEFAULT_CHARSET);
    const start = performance.now();
    let lastFlip = -Infinity;
    let lastRevealed = -1;
    let request: number;
    const scrambled = [...characters];

    function update(now: number) {
      const revealed = Math.min(characters.length, Math.floor((now - start) / Math.max(1, revealDelayMs)));
      if (revealed >= characters.length) {
        setFrame(null);
        return;
      }

      const flip = now - lastFlip >= Math.max(0, flipDelayMs);
      if (flip || revealed !== lastRevealed) {
        if (flip) {
          for (let index = revealed; index < characters.length; index++) {
            scrambled[index] = /\s/.test(characters[index])
              ? characters[index]
              : alphabet[Math.floor(Math.random() * alphabet.length)];
          }
          lastFlip = now;
        }
        lastRevealed = revealed;
        setFrame({ text, chars: [...scrambled], revealed });
      }
      request = requestAnimationFrame(update);
    }

    request = requestAnimationFrame(update);
    return () => cancelAnimationFrame(request);
  }, [inView, reducedMotion, text, charset, revealDelayMs, flipDelayMs]);

  const active = !reducedMotion && frame?.text === text ? frame : null;

  return (
    <span ref={ref} className={className} style={{ position: "relative", display: "inline-block" }}>
      <span className={revealedClassName} style={{ opacity: active ? 0 : undefined }}>{text}</span>
      {active && (
        <span aria-hidden="true" style={{ position: "absolute", inset: 0, whiteSpace: "nowrap" }}>
          {Array.from(text).map((char, index) => (
            <span key={index} className={index < active.revealed ? revealedClassName : encryptedClassName}>
              {index < active.revealed ? char : active.chars[index]}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
