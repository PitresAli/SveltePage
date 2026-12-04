import type { Metadata, Viewport } from "next";
import { Instrument_Sans } from "next/font/google";
import localFont from "next/font/local";
import { site } from "@/content/site";
import "./globals.css";

// Body text. The width axis lets it run slightly narrow against the very wide display face.
const text = Instrument_Sans({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  variable: "--font-text",
});

// Ali's display face. Used lowercase and only for short words (see `.display`).
const display = localFont({
  src: [
    { path: "../fonts/NeueMetana-Regular.otf", weight: "400" },
    { path: "../fonts/NeueMetana-Bold.otf", weight: "700" },
  ],
  variable: "--font-display-face",
});

// Link previews need absolute URLs. Set SITE_URL to the live address; on Vercel
// the production domain is picked up automatically.
const siteUrl =
  process.env.SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: site.name, template: `%s — ${site.name}` },
  description: `${site.role}. Selected work: NOID, a humanoid robot concept, and ARGO, an underwater ROV.`,
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${text.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
