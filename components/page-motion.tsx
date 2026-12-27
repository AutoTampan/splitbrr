"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

const steps = ["/", "/foto", "/cek", "/teman", "/makan", "/hasil", "/bagikan"];

/**
 * Tells the CSS which way a new screen should slide in, from the order of the steps.
 * React's <ViewTransition> can't do this: it skips the browser's back button and the phone's
 * back gesture. Setting it before the first paint covers every way of moving between screens.
 */
export function PageMotion() {
  const pathname = usePathname();
  const previous = useRef(pathname);
  useLayoutEffect(() => {
    if (previous.current === pathname) return;
    const from = steps.indexOf(previous.current);
    const to = steps.indexOf(pathname);
    previous.current = pathname;
    if (from < 0 || to < 0) delete document.documentElement.dataset.slide;
    else document.documentElement.dataset.slide = to > from ? "forward" : "back";
  }, [pathname]);
  return null;
}
