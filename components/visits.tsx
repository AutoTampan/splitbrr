"use client";

import { Analytics } from "@vercel/analytics/react";
import { usePathname } from "next/navigation";
import { screenOf, screenOnly } from "@/lib/visits";

/**
 * Counts visits per screen with Vercel Web Analytics, which uses no cookies.
 * The Next.js version of Analytics would send the id of a bill when its link has something extra at the end.
 */
export function Visits() {
  const screen = screenOf(usePathname());
  return (
    <Analytics
      framework="next"
      route={screen}
      path={screen}
      beforeSend={(event) => ({ ...event, url: screenOnly(event.url) })}
    />
  );
}
