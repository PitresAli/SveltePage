import type { Metadata } from "next";
import { ArgoDesigns } from "@/features/argo/argo-designs";
import { argoPageTitles } from "@/lib/content";

export const metadata: Metadata = { title: `ARGO - ${argoPageTitles.designs ?? "Designs"}` };

export default function ArgoDesignsPage() {
  return <ArgoDesigns />;
}
