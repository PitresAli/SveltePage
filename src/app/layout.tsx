import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { Inter } from "next/font/google";
import { NavigationProvider } from "@/components/navigation";
import { SiteEffects } from "@/components/site-effects";
import "./globals.css";

// Body text, toolbox and lightbox copy. The display faces are declared in globals.css
// under their real family names, because canvas-drawn text has to ask for them by name.
const body = Inter({ subsets: ["latin", "latin-ext"], axes: ["opsz"], variable: "--font-body" });

// Link previews need absolute URLs. Set SITE_URL to the live address; on Vercel
// the production domain is picked up automatically.
const siteUrl =
  process.env.SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Pitres — portfolio", template: "%s — Pitres" },
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={body.variable}>
      <body>
        <NavigationProvider>{children}</NavigationProvider>
        <SiteEffects />
        {/* The analytics endpoint only exists on Vercel. */}
        {process.env.VERCEL && <Analytics />}
      </body>
    </html>
  );
}
