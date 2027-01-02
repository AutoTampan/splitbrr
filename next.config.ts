import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  env: { ON_VERCEL: process.env.VERCEL ?? "" },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // The steps hold no data from the server, so once loaded they stay usable for a whole evening.
    staleTimes: { static: 12 * 60 * 60 },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
