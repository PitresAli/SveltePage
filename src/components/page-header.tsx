import type { ComponentProps } from "react";
import { Toolbox } from "./toolbox";
import { BackButton } from "./back-button";

/**
 * Shared destination-page chrome: the back star, fixed at the top centre, and
 * the page title under it. Do not recreate these in a page; using this
 * component is what keeps every page's title size and back-button position
 * identical. Pass no `title` for pages that draw their own (NOID, ARGO).
 */
export function PageHeader({
  title,
  href = "/",
  hidden = false,
  onBack,
}: {
  title?: string;
  href?: string;
  hidden?: boolean;
  /** Run this instead of navigating to `href` (to play a leave animation first, say). */
  onBack?: () => void;
}) {
  return (
    <>
      <div className="page-back" data-hidden={hidden} inert={hidden}>
        <BackButton href={href} onClick={onBack} />
      </div>
      {title && (
        <header className="page-header">
          <h1 className="page-header__title">{title}</h1>
        </header>
      )}
    </>
  );
}

/** Standard destinations share navigation and settings. Home and NOID frame their own scenes. */
export function PageChrome({
  toolboxTitle, settings, ...header
}: ComponentProps<typeof PageHeader> & {
  toolboxTitle: string;
  settings: ComponentProps<typeof Toolbox>["settings"];
}) {
  return (
    <>
      <Toolbox title={toolboxTitle} settings={settings} />
      <PageHeader {...header} />
    </>
  );
}
