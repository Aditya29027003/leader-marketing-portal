import type { NextConfig } from "next";

// Every page is per-user (auth + row-level security), so we keep rendering fully dynamic
// and skip Cache Components / partial prefetching.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: { bodySizeLimit: "2mb" }, // files go straight to storage, never through actions
  },
};

export default nextConfig;
