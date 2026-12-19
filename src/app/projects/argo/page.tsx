import type { Metadata } from "next";
import { Suspense } from "react";
import { ArgoPresentation } from "@/features/argo/argo-presentation";
import { argoNavigationContent } from "@/lib/content";

export const metadata: Metadata = { title: `${argoNavigationContent.title} - Projects` };

export default function ArgoPage() {
  return (
    // The slide comes from the address (?slide=3), which is only known in the browser.
    <Suspense fallback={null}>
      <ArgoPresentation />
    </Suspense>
  );
}
