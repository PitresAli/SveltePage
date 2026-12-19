import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/** The optional external media buckets (see `src/lib/media.ts`), as origins the browser may load from. */
const mediaSources = [
  ...new Set(
    [process.env.NEXT_PUBLIC_R2_MEDIA_ORIGIN, process.env.NEXT_PUBLIC_R2_BASELINE_ORIGIN].flatMap((value) => {
      const url = URL.parse(value ?? "");
      return url?.protocol === "https:" && url.pathname === "/" && !url.search && !url.hash ? [url.origin] : [];
    }),
  ),
].join(" ");

// Next.js hydrates from inline scripts, so `script-src` has to allow them unless every page is
// rendered per request with a nonce, which would cost the static prerendering this site relies on.
// Everything else stays as narrow as the pages need: own files, WebGL textures from blob:/data:,
// WebAssembly mesh decoding, and the optional media buckets.
const contentSecurityPolicy = [
  "default-src 'self'",
  // React needs eval for its debugging overlays, and Vercel Analytics loads a debug script, in development only.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval' https://va.vercel-scripts.com" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  `img-src 'self' data: blob: ${mediaSources}`,
  `media-src 'self' blob: ${mediaSources}`,
  `connect-src 'self' data: blob: ${mediaSources}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
]
  .map((directive) => directive.trim())
  .join("; ");

const nextConfig: NextConfig = {
  devIndicators: false,
  cacheComponents: true,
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
  // The content editor's page and configuration are read from disk by the /admin route.
  outputFileTracingIncludes: {
    "/admin/**": ["src/lib/server/cms/*"],
  },
  headers() {
    return [
      {
        // Everything except /admin, which sends its own policy (the editor loads its script from a CDN).
        source: "/((?!admin/|admin$).*)",
        headers: [{ key: "Content-Security-Policy", value: contentSecurityPolicy }],
      },
    ];
  },
};

export default nextConfig;
