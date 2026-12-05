"use client";

import { usePathname } from "next/navigation";
import { createContext, type ReactNode, use, useEffect, useRef, useState } from "react";
import { BackButton } from "@/components/back-button";
import { useNavigation, usePageReady } from "@/components/navigation";
import { SceneGrade } from "@/components/scene-grade";
import { Toolbox } from "@/components/toolbox";
import { type SceneStatus, useScene } from "@/lib/render/use-scene";
import { useSettings } from "@/lib/toolbox/settings";
import { argoGrade, argoSettings, argoToolbox } from "./settings";
import { createArgoWorld } from "./world/scene";
import { pageFromPath, resetStage, setStage, stage } from "./world/stage";
import "./argo.css";

/** Where the hub's last slide is, which is where a section's back star leads. */
const HUB_SECTIONS = "/projects/argo?slide=3";

const WorldStatus = createContext<SceneStatus>("pending");

/** Whether the world behind the page is drawing; pages with content that lives in it need to know. */
export const useWorldStatus = () => use(WorldStatus);

/**
 * Everything the four ARGO pages share: the underwater world, which stays
 * mounted and keeps moving while the pages change in front of it, the back
 * star, the toolbox, and the fade between pages.
 */
export function ArgoShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const page = pageFromPath(pathname);
  const { navigate } = useNavigation();
  const settings = useSettings(argoSettings);
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef(page);
  // The address being left, so the page fades out once and comes back clear on the next one.
  const [leaving, setLeaving] = useState<string | null>(null);

  // Declared before the scene starts, so its first frame already knows which page is on.
  useEffect(() => {
    // Moving between pages stirs the particles.
    setStage({ page, shakes: stage.shakes + (shown.current === page ? 0 : 1) });
    shown.current = page;
  }, [page]);

  useEffect(() => resetStage, []);

  const status = useScene(canvas, createArgoWorld);
  usePageReady(status !== "pending");

  function leaveSection() {
    if (leaving === pathname) return;
    setLeaving(pathname);
    setStage({ leavingSection: true });
    setTimeout(() => navigate(HUB_SECTIONS), argoSettings.get().timing.leave);
  }

  const { colors, timing, pages } = settings;

  return (
    <div
      className="argo"
      style={{
        "--argo-bg-top": colors.bgTop,
        "--argo-bg-bottom": colors.bgBottom,
        "--argo-fog-color": colors.fogColor,
        "--argo-caustic": colors.causticColor,
        "--argo-text": colors.textPrimary,
        "--argo-text-dim": colors.textDim,
        "--argo-route-fade": `${timing.routeFade}ms`,
        "--argo-title-scale": pages.titleScale,
        "--argo-heading-scale": pages.headingScale,
        "--argo-body-scale": pages.bodyScale,
        "--argo-readout-scale": pages.readoutScale,
      }}
    >
      <SceneGrade settings={argoGrade} className="argo__world">
        <canvas ref={canvas} className="argo__canvas" data-status={status} aria-hidden="true" />
      </SceneGrade>

      <div className="page-back">
        {page === "hub" ? <BackButton href="/projects" /> : <BackButton href={HUB_SECTIONS} onClick={leaveSection} />}
      </div>
      <Toolbox title="ARGO toolbox" settings={argoToolbox} />

      <main className="argo__content" data-page={page} data-leaving={leaving === pathname}>
        <div key={pathname} className="argo__route">
          <WorldStatus value={status}>{children}</WorldStatus>
        </div>
      </main>
    </div>
  );
}
