import type { Metadata, Viewport } from "next";
import { Inter, Italiana } from "next/font/google";
import { Noid } from "@/features/noid/noid";

// The faces the toolbox offers by name, exposed as CSS variables. Inter is loaded here with its
// optical-size axis, which the original's copy had: without it the body text sets about 1% wider and wraps differently.
const italiana = Italiana({ weight: "400", subsets: ["latin"], variable: "--font-italiana", display: "swap" });

const inter = Inter({ subsets: ["latin", "latin-ext"], axes: ["opsz"], variable: "--font-noid-inter", display: "swap" });

export const metadata: Metadata = {
  title: "NOID",
  description: "NOID, a humanoid robot design: the film, the final renders and the process behind them.",
};

// The one white page on the site: the browser's own chrome should match it.
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function NoidPage() {
  return <Noid className={`${italiana.variable} ${inter.variable}`} />;
}
