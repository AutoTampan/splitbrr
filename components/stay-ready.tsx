"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { steps } from "@/lib/steps";

/**
 * Loads every step as soon as someone starts, so a bill can be split where the signal is bad.
 * Without this, moving to a step that isn't loaded yet leaves the app for the browser's error page.
 */
export function StayReady() {
  const router = useRouter();
  useEffect(() => {
    // Someone who only opened a friend's link doesn't need the steps.
    if (window.location.pathname.startsWith("/b/")) return;
    for (const step of steps) router.prefetch(step);
  }, [router]);
  return null;
}
