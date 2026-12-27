// Shared with the pre-paint script in the root layout.
export const THEME_KEY = "hl_theme";

export function applyTheme(light: boolean) {
  const root = document.documentElement;
  if (light) root.dataset.theme = "light";
  else delete root.dataset.theme;
}

export function restoreTheme() {
  try {
    applyTheme(localStorage.getItem(THEME_KEY) === "light");
  } catch {
    // Private browsing may allow the switch only for the current document.
  }
}

export function toggleTheme() {
  const light = document.documentElement.dataset.theme !== "light";
  applyTheme(light);
  try {
    if (light) localStorage.setItem(THEME_KEY, "light");
    else localStorage.removeItem(THEME_KEY);
  } catch {
    // The current page already changed, even when saving is unavailable.
  }
}
