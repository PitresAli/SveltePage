import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 90],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Addresses from the old SvelteKit site that people may still have bookmarked.
  async redirects() {
    return [
      { source: "/projects", destination: "/#work", permanent: false },
      { source: "/projects/interface", destination: "/#work", permanent: false },
      { source: "/projects/argo/challenges", destination: "/projects/argo#challenges", permanent: false },
      { source: "/projects/argo/designs", destination: "/projects/argo#design", permanent: false },
      { source: "/projects/argo/log", destination: "/projects/argo", permanent: false },
      { source: "/about", destination: "/#about", permanent: false },
      { source: "/pictures", destination: "/gallery", permanent: false },
      { source: "/contact", destination: "/#contact", permanent: false },
    ];
  },
};

export default nextConfig;
