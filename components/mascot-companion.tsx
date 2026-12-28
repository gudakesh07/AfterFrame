"use client";

import { useSpring } from "framer-motion";
import "@fontsource/nunito/latin-800.css";
import "@fontsource/dynapuff/latin-400.css";
import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { MascotFace, type Mood, type Thought } from "./mascot";
import styles from "./mascot.module.css";

type Reaction = {
  mood: Mood;
  thought?: Thought;
  exporting?: boolean;
  message?: string;
};

const welcome = "Welcome!!";
const notes = [
  "I’m glad you’re here.",
  "Take your time. I’ll wait!",
  "Little details, big magic.",
  "You’ve got this!",
  "I like your style.",
  "Want to try something new?",
];

export function reactMascot(mood: Mood, details: Omit<Reaction, "mood"> = {}) {
  window.dispatchEvent(new CustomEvent<Reaction>("mascot", { detail: { mood, ...details } }));
}

function preference(key: string, value?: string) {
  try {
    if (value !== undefined) localStorage.setItem(key, value);
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

const MascotContext = createContext<{
  reaction: Reaction;
  paused: boolean;
} | null>(null);

export function MascotProvider({ children }: { children: ReactNode }) {
  const [reaction, setReaction] = useState<Reaction>({ mood: "idle" });
  const [paused, setPaused] = useState(false);
  const greeting = useRef<string | null>(null);
  useLayoutEffect(() => {
    let timer = 0;
    let sleep = 0;
    let current: Reaction = { mood: "idle" };
    let lastThought = -Infinity;
    let lastNote = -1;
    let nextNote = performance.now() + 30000;
    function react(next: Reaction) {
      const routine = next.mood === "curious" || next.mood === "working";
      if (routine && !next.exporting && (current.exporting || current.mood === "error")) return;
      if (next.mood === "working" && next.thought) {
        if (performance.now() - lastThought > 10000) {
          lastThought = performance.now();
          next = { mood: "thinking", thought: next.thought };
        } else if (current.mood === "thinking" && current.thought) {
          return;
        } else {
          next = { mood: "working", thought: current.thought };
        }
      }
      clearTimeout(timer);
      if (current.mood !== next.mood || current.thought !== next.thought || current.message !== next.message) {
        setReaction(next);
      }
      current = next;
      if (next.mood === "thinking" && next.thought) {
        timer = window.setTimeout(() => {
          current = { mood: "working", thought: next.thought };
          setReaction(current);
          timer = window.setTimeout(() => react({ mood: "idle" }), 1800);
        }, 800);
      } else if (next.message) {
        timer = window.setTimeout(() => {
          current = { mood: "idle", message: next.message };
          setReaction(current);
          timer = window.setTimeout(() => {
            if (next.message === welcome) react({ mood: "happy", message: "Hi, I’m Moo" });
            else react({ mood: "idle" });
          }, next.message === welcome ? 1100 : 2700);
        }, 1500);
      } else if (!next.exporting && next.mood !== "idle" && next.mood !== "sleepy") {
        timer = window.setTimeout(() => react({ mood: "idle" }), next.mood === "working" ? 1800 : 900);
      }
    }
    function activity(event?: Event) {
      clearTimeout(sleep);
      sleep = window.setTimeout(() => {
        if (!current.exporting) react({ mood: "sleepy" });
      }, 90000);
      if (current.mood === "sleepy") react({ mood: "curious" });
      if (event?.type === "pointermove" && current.mood === "idle" && !current.message && performance.now() >= nextNote && !document.hidden) {
        nextNote = performance.now() + 60000;
        lastNote = (lastNote + 1 + Math.floor(Math.random() * (notes.length - 1))) % notes.length;
        react({ mood: "happy", message: notes[lastNote] });
      }
    }
    const receive = (event: Event) => react((event as CustomEvent<Reaction>).detail);
    const visibility = () => {
      setPaused(document.hidden);
      if (!document.hidden) {
        activity();
        if (current.mood === "idle") react({ mood: "curious" });
      }
    };
    activity();
    if (!greeting.current && document.querySelector("[data-companion]")) {
      const returning = preference("mascot-visited") === "true";
      preference("mascot-visited", "true");
      greeting.current = returning ? "Welcome back!" : welcome;
    }
    if (greeting.current) react({ mood: "happy", message: greeting.current });
    window.addEventListener("mascot", receive);
    window.addEventListener("pointermove", activity);
    window.addEventListener("pointerdown", activity);
    window.addEventListener("keydown", activity);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(timer);
      clearTimeout(sleep);
      window.removeEventListener("mascot", receive);
      window.removeEventListener("pointermove", activity);
      window.removeEventListener("pointerdown", activity);
      window.removeEventListener("keydown", activity);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  return (
    <MascotContext.Provider value={{ reaction, paused }}>
      {children}
    </MascotContext.Provider>
  );
}

function Message({ text }: { text: string }) {
  const delay = Math.min(1200, 400 + text.length * 25);
  const split = text.length > 20 ? text.indexOf(", ") : -1;
  return (
    <span className={styles.message} data-intro={text === welcome} role="status" style={{ "--typing": delay + "ms" } as CSSProperties}>
      <svg className={styles.puff} viewBox="0 0 160 50" preserveAspectRatio="none" aria-hidden="true">
        <path d="M19 43C-4 43 -5 12 17 11C25 1 40 0 51 6C63 -1 85 -1 95 6C107 0 127 1 135 10C163 6 168 42 143 42C134 50 114 50 103 45C90 51 71 50 61 45C47 50 29 49 19 43Z"/>
      </svg>
      <span className={styles.dots} aria-hidden="true"><i /><i /><i /></span>
      <span className={styles.words}>
        {split < 0 ? text : <>{text.slice(0, split + 1)}<br />{text.slice(split + 2)}</>}
      </span>
    </span>
  );
}

export function MascotDecoration() {
  const { reaction, paused } = useContext(MascotContext)!;
  return (
    <span aria-hidden="true" className={styles.exportFace} data-paused={paused}>
      <MascotFace mood={reaction.mood} />
      {reaction.message && <Message key={reaction.message} text={reaction.message} />}
    </span>
  );
}

export function Companion({ floating = false, draggable = true, dockRef }: {
  floating?: boolean;
  draggable?: boolean;
  dockRef?: RefObject<HTMLDivElement | null>;
}) {
  const { reaction, paused } = useContext(MascotContext)!;
  const button = useRef<HTMLButtonElement>(null);
  const drag = useRef<number | null>(null);
  const moved = useRef(false);
  const position = useRef(1);
  const x = useSpring(0, { stiffness: 380, damping: 28 });
  const y = useSpring(0, { stiffness: 380, damping: 28 });
  const tilt = useSpring(0, { stiffness: 210, damping: 21 });

  const place = useCallback((fraction: number) => {
    const mascot = button.current!;
    const rail = mascot.parentElement!;
    position.current = Math.max(0, Math.min(1, fraction));
    let safePosition = position.current;
    const dock = dockRef?.current?.firstElementChild;
    if (dock) {
      const railBox = rail.getBoundingClientRect();
      const dockBox = dock.getBoundingClientRect();
      const mascotBox = mascot.getBoundingClientRect();
      const travel = railBox.width - 60;
      const start = railBox.left + 30;
      const halfWidth = mascotBox.width / 2 + 4;
      const center = start + travel * safePosition;
      const left = dockBox.left - halfWidth;
      const right = dockBox.right + halfWidth;
      const sharesRow = rail.dataset.dockFallback === "true" ||
        (mascotBox.top < dockBox.bottom && mascotBox.bottom > dockBox.top);
      const overlaps = sharesRow && center > left && center < right;
      const canGoLeft = left >= start;
      const canGoRight = right <= start + travel;
      rail.dataset.dockFallback = String(overlaps && !canGoLeft && !canGoRight);
      if (overlaps && travel > 0 && (canGoLeft || canGoRight)) {
        const nearest = canGoLeft && (!canGoRight || center - left <= right - center) ? left : right;
        safePosition = (nearest - start) / travel;
      }
    }
    rail.style.setProperty("--position", String(safePosition));
    rail.dataset.side = safePosition > .5 ? "left" : "right";
  }, [dockRef]);

  useLayoutEffect(() => {
    const saved = Number(preference("mascot-position") ?? 1);
    place(draggable && saved >= 0 && saved <= 1 ? saved : 1);
    const dock = dockRef?.current;
    if (!dock) return;
    const refresh = () => place(position.current);
    const observer = new ResizeObserver(refresh);
    observer.observe(dock);
    observer.observe(button.current!.parentElement!);
    window.addEventListener("resize", refresh);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", refresh);
    };
  }, [dockRef, draggable, place]);

  useLayoutEffect(() => {
    const node = button.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    function rest() {
      x.jump(0);
      y.jump(0);
      tilt.jump(0);
    }
    function look(event: PointerEvent) {
      if (event.pointerType === "touch" || reduced.matches || drag.current !== null) return;
      const box = node.getBoundingClientRect();
      const dx = event.clientX - box.left - box.width * .65;
      const dy = event.clientY - box.top - box.height * .38;
      const distance = Math.hypot(dx, dy, 90);
      x.set(dx / distance * (dx < 0 ? 10 : 3.5));
      y.set(dy / distance * (dy < 0 ? 4 : 8));
      tilt.set(dx / distance * 5);
    }
    if (paused) return rest();
    window.addEventListener("pointermove", look);
    document.documentElement.addEventListener("pointerleave", rest);
    window.addEventListener("blur", rest);
    reduced.addEventListener("change", rest);
    return () => {
      window.removeEventListener("pointermove", look);
      document.documentElement.removeEventListener("pointerleave", rest);
      window.removeEventListener("blur", rest);
      reduced.removeEventListener("change", rest);
    };
  }, [paused, x, y, tilt]);

  function move(x: number) {
    const box = button.current!.parentElement!.getBoundingClientRect();
    place((x - box.left - 30) / (box.width - 60));
  }

  function savePosition() {
    preference("mascot-position", String(position.current));
  }

  return (
    <div data-companion data-paused={paused} className={floating ? styles.floating : styles.rail}>
      <button ref={button} type="button" className={styles.companion}
        data-draggable={draggable}
        aria-label="Dismiss mascot message"
        onPointerEnter={event => {
          if (event.pointerType === "mouse" && reaction.mood === "idle" && !reaction.message) {
            reactMascot("curious");
          }
        }}
        onPointerDown={event => {
          if (!draggable || drag.current !== null || !event.isPrimary) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = event.clientX;
          moved.current = false;
        }}
        onPointerMove={event => {
          if (!event.isPrimary || drag.current === null || (!moved.current && Math.abs(event.clientX - drag.current) < 5)) return;
          if (!moved.current) reactMascot("curious");
          moved.current = true;
          move(event.clientX);
        }}
        onLostPointerCapture={event => {
          if (!event.isPrimary) return;
          drag.current = null;
          if (moved.current) {
            savePosition();
            reactMascot("happy");
          }
        }}
        onClick={event => {
          if (event.detail && moved.current) return;
          reactMascot("idle");
        }}>
        <MascotFace {...reaction} gaze={{ x, y, tilt }} />
      </button>
      {reaction.message && <Message key={reaction.message} text={reaction.message} />}
    </div>
  );
}
