"use client";

import { useSyncExternalStore } from "react";
import { studioThemeRoot, themeStorageKey } from "../../lib/theme";
import { IconButton } from "../../components/ui";
import styles from "./workspace.module.css";

const themeChange = "afterframe-theme-change";

function isDark() {
  return document.getElementById(studioThemeRoot)?.dataset.theme === "dark";
}

function subscribe(update: () => void) {
  window.addEventListener(themeChange, update);
  return () => window.removeEventListener(themeChange, update);
}

function toggleTheme() {
  const theme = isDark() ? "light" : "dark";
  const workspace = document.getElementById(studioThemeRoot);
  if (!workspace) return;
  workspace.dataset.theme = theme;
  document.documentElement.dataset.studioTheme = theme;
  try {
    localStorage.setItem(themeStorageKey, theme);
  } catch {
    // The current tab can still switch themes when browser storage is unavailable.
  }
  window.dispatchEvent(new Event(themeChange));
}

export function useStudioDark(): boolean {
  return useSyncExternalStore(subscribe, isDark, () => false);
}

export function ThemeToggle() {
  const dark = useStudioDark();
  return (
    <IconButton label="Dark mode" aria-pressed={dark} className={styles.toolButton} onClick={toggleTheme}>
      <svg className={styles.moon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.9 13.35A9 9 0 0 1 10.65 3.1 9 9 0 1 0 20.9 13.35Z" />
      </svg>
      <svg className={styles.sun} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" />
      </svg>
    </IconButton>
  );
}
