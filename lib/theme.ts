export const themeStorageKey = "afterframe-theme";
export const studioThemeRoot = "studio-workspace";

export function getStudioTheme() {
  try {
    return localStorage.getItem(themeStorageKey) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export const themeBootstrap = `try {
  if (localStorage.getItem(${JSON.stringify(themeStorageKey)}) === "dark") {
    document.documentElement.dataset.studioTheme = "dark";
  }
} catch {}`;
