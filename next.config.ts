import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false, // the floating "N" badge in development
  experimental: {
    // Prefetched menu pages stay ready for 3 minutes, so switching menus doesn't flash a skeleton again
    staleTimes: { dynamic: 180 },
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
