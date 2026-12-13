import { argoNavigationContent } from "@/lib/content";

/** Mission keeps the existing /designs address. Decisions live with Challenges. */
export function ArgoDesigns() {
  return (
    <article className="argo-mission">
      {argoNavigationContent.overview.trim().split(/\n\s*\n/).map((text, i) => <p key={i}>{text}</p>)}
    </article>
  );
}
