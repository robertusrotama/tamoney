import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false, // the floating "N" badge in development
  experimental: {
    // Prefetched menu pages (warmed up behind the loading screen) stay ready for 30 minutes; saving anything
    // revalidates them anyway, so this only skips refetching pages nobody changed.
    staleTimes: { dynamic: 1800 },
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
