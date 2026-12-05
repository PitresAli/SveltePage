import type { Metadata } from "next";
import { ArgoChallenges } from "@/features/argo/argo-challenges";
import { argoPageTitles } from "@/lib/content";

export const metadata: Metadata = { title: `ARGO - ${argoPageTitles.challenges ?? "Challenges"}` };

export default function ArgoChallengesPage() {
  return <ArgoChallenges />;
}
