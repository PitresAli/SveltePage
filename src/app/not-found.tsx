import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "lost" };

/** Any address the site does not have. The star leads home. */
export default function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center bg-black px-6 text-center">
      <PageHeader title="lost" href="/" />
      <p className="text-sm tracking-wide text-white/60">Nothing lives at this address.</p>
    </main>
  );
}
