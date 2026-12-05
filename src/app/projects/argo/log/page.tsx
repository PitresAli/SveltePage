import type { Metadata } from "next";
import { ArgoBuildLog } from "@/features/argo/argo-build-log";
import { argoPageTitles } from "@/lib/content";

export const metadata: Metadata = { title: `ARGO - ${argoPageTitles.log ?? "Log"}` };

export default function ArgoLogPage() {
  return <ArgoBuildLog />;
}
