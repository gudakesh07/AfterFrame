import { motion, type MotionValue } from "framer-motion";
import styles from "./mascot.module.css";

export const moods = ["idle", "happy", "curious", "thinking", "working", "excited", "sleepy", "confused", "error"] as const;
export type Mood = typeof moods[number];

const icons = {
  frame: "M3 5H21V19H3ZM3 9H21M6 7H7",
  background: "M3 4H21V20H3ZM3 17L9 11L13 15L16 12L21 17M16 8H17",
  layout: "M3 7V4H7M17 4H21V7M3 17V20H7M17 20H21V17M7 9H17V15H7Z",
  crop: "M6 2V18H22M2 6H18V22M6 18L18 6",
  adjustments: "M3 7H9M13 7H21M3 17H13M17 17H21M9 7A2 2 0 1 0 13 7A2 2 0 1 0 9 7M13 17A2 2 0 1 0 17 17A2 2 0 1 0 13 17",
  output: "M3 6H21V18H3ZM7 10H10M17 14H14",
  privacy: "M5 5L20 18M5 19L20 6M2 4A3 3 0 1 0 8 4A3 3 0 1 0 2 4M2 20A3 3 0 1 0 8 20A3 3 0 1 0 2 20",
  tweet: "M3 4H21V20H3ZM7 8H17M7 12H17M7 16H12",
  quotes: "M4 12H10V18H4V10Q4 6 9 5M14 12H20V18H14V10Q14 6 19 5",
  text: "M4 7V4H20V7M12 4V20M8 20H16",
};
export type Thought = keyof typeof icons;

export function MascotFace({ mood, thought, gaze }: {
  mood: Mood;
  thought?: Thought;
  gaze?: { x: MotionValue<number>; y: MotionValue<number>; tilt: MotionValue<number> };
}) {
  return (
    <>
      <svg className={styles.face} data-mood={mood} viewBox="0 0 64 64" aria-hidden="true">
        <motion.g style={{ rotate: gaze?.tilt, transformOrigin: "32px 48px" }}>
          <path fill="currentColor" d="M2 38C2 25 23 9 38 9C51 9 62 20 62 33C62 46 44 55 25 55C11 55 2 49 2 38Z"/>
          <g transform="translate(0 3) rotate(-15 31 11)">
            <path fill="#d9363e" d="M15 12C16 1 23 -10 33 -11C23 -12 12 -8 8 1L4 -2C10 -17 27 -20 40 -13C48 -8 48 1 49 10Z"/>
            <path fill="#ac2536" d="M15 12C17 0 24 -9 33 -11C25 -6 23 1 23 10Z"/>
            <path fill="#fffaf1" stroke="#e6dfd7" strokeWidth="1" d="M14 7Q30 2 48 6C54 7 53 15 48 15Q31 12 16 16C9 17 8 9 14 7Z"/>
            <circle cx="6" cy="1" r="6" fill="#fffaf1" stroke="#e6dfd7"/>
          </g>
          <motion.g data-gaze style={{ x: gaze?.x, y: gaze?.y }}>
            <g className={styles.eyes}>
              <ellipse cx="36" cy="24" rx="3.4" ry="4.9"/>
              <ellipse cx="47.5" cy="24" rx="3.4" ry="4.9"/>
              <path d="M32.5 26C33.4 20 38.5 20 39.5 26M44 26C44.9 20 50 20 51 26" fill="none" strokeWidth="3" strokeLinecap="round"/>
            </g>
          </motion.g>
        </motion.g>
      </svg>
    {mood === "excited" && <span className={styles.spark} aria-hidden="true">✦</span>}
    {(thought || mood === "thinking") && (
      <svg className={styles.thought} viewBox="0 0 44 40" aria-hidden="true">
        <path className={styles.bulb} d="M18 24V21C10 9 34 9 26 21V24ZM19 28H25M22 5V8M10 10L13 12M34 10L31 12"/>
        {thought && (
          <g className={styles.cloud}>
            <path fill="var(--color-surface)" d="M7 25C2 22 2 15 9 13C10 6 18 4 23 8C31 3 38 9 38 15C45 21 38 29 32 28C26 33 19 30 17 28C12 31 8 29 7 25Z"/>
            <circle cx="5" cy="33" r="2"/>
            <circle cx="1" cy="38" r="1"/>
            <path transform="translate(12 8) scale(.85)" d={icons[thought]}/>
          </g>
        )}
      </svg>
    )}
    </>
  );
}
