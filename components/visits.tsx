"use client";

import { Analytics } from "@vercel/analytics/next";
import { screenOnly } from "@/lib/visits";

/** Counts visits per screen with Vercel Web Analytics, which uses no cookies. */
export function Visits() {
  return <Analytics beforeSend={(event) => ({ ...event, url: screenOnly(event.url) })} />;
}
