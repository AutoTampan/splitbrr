/**
 * Sets the theme someone picked, or else the one their device uses. The layout also puts this
 * function's source in the page, so it can only use what is inside it.
 */
export function applyTheme() {
  let theme: string | null = null;
  try {
    theme = localStorage.getItem("splitbrr-theme");
  } catch {
    // Storage is blocked. Follow the device.
  }
  theme ??= matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
}
