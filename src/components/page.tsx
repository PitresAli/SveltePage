import type { ReactNode } from "react";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

type Theme = "site" | "noid" | "argo";

/**
 * Wraps every route: sets the surface (`data-theme` drives all colour tokens in
 * globals.css) and adds the shared header and contact footer.
 */
export function Page({ theme = "site", children }: { theme?: Theme; children: ReactNode }) {
  return (
    <div data-theme={theme} className="flex min-h-svh flex-col bg-surface text-ink">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
