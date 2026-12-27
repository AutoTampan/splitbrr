"use client";

import { useLayoutEffect } from "react";
import { applyTheme } from "@/lib/theme";

/**
 * When a page fails or isn't found, Next.js builds the whole document again in the browser,
 * where the script in the layout never runs. This sets the theme in that case too.
 */
export function ThemeKeeper() {
  useLayoutEffect(applyTheme, []);
  return null;
}
