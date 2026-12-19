/**
 * The link between the four ARGO pages and the one world drawn behind them.
 * Pages write plain fields here and the scene reads them every frame, so
 * nothing re-renders on the way.
 */

export type ArgoPage = "hub" | "challenges" | "designs" | "log";

/** `/projects/argo/log` → "log"; the hub for anything else. */
export function pageFromPath(pathname: string): ArgoPage {
  const segment = pathname.replace(/\/+$/, "").split("/")[3];
  return segment === "challenges" || segment === "designs" || segment === "log" ? segment : "hub";
}

export const stage = {
  challengeImage: "",
  page: "hub" as ArgoPage,
  /** The hub is on its last slide: the hull dims and the column lights come on. */
  lastSlide: false,
  /** Which of the three section columns is hovered or focused, or -1. */
  hoveredColumn: -1,
  /** A section was chosen on the hub: the hull fades out before the address changes. */
  openingSection: false,
  /** A section is being left for the hub: its challenge cells go first. */
  leavingSection: false,
  /** How far the hull is being dragged, -1..1 on each axis. */
  tugX: 0,
  tugY: 0,
  /** Particle shakes asked for and not yet started. */
  shakes: 0,
};

/** How pages write to the stage. */
export function setStage(change: Partial<typeof stage>) {
  Object.assign(stage, change);
}

/** Back to a quiet hub, for when ARGO is left altogether. */
export function resetStage() {
  setStage({ lastSlide: false, hoveredColumn: -1, openingSection: false, leavingSection: false, tugX: 0, tugY: 0 });
}
