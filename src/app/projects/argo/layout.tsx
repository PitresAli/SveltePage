import type { Metadata } from "next";
import { Pavanam } from "next/font/google";
import type { ReactNode } from "react";
import { ArgoShell } from "@/features/argo/argo-shell";

// ARGO's own display face. It has one weight; the bolder headings are synthesised, as on the original site.
const pavanam = Pavanam({ weight: "400", subsets: ["latin"], variable: "--font-pavanam" });

export const metadata: Metadata = {
  description: "ARGO - an underwater ROV, built one challenge at a time.",
};

/** The underwater world stays mounted here while the hub and its three sections change inside it. */
export default function ArgoLayout({ children }: { children: ReactNode }) {
  return (
    <div className={pavanam.variable}>
      <ArgoShell>{children}</ArgoShell>
    </div>
  );
}
