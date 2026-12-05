/**
 * The link between the four ARGO pages and the one world drawn behind them.
 * Pages write plain fields here and the scene reads them every frame, so
 * nothing re-renders on the way; what the scene finds under the pointer comes
 * back through `challengePointer`.
 */

export type ArgoPage = "hub" | "challenges" | "designs" | "log";

/** `/projects/argo/log` → "log"; the hub for anything else. */
export function pageFromPath(pathname: string): ArgoPage {
  const segment = pathname.replace(/\/+$/, "").split("/")[3];
  return segment === "challenges" || segment === "designs" || segment === "log" ? segment : "hub";
}

export const stage = {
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

const listeners = new Set<() => void>();
let pointed = -1;
let focused = -1;
let pick: ((index: number) => void) | null = null;

function change(update: () => void) {
  const before = challengePointer.hovered();
  update();
  if (challengePointer.hovered() !== before) for (const listener of listeners) listener();
}

/**
 * Which challenge cell is lit: the one the scene's ray cast finds under the
 * pointer, or failing that the one whose hidden button has keyboard focus.
 */
export const challengePointer = {
  hovered: () => (pointed >= 0 ? pointed : focused),
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /** Called by the scene with what its ray cast hit, or -1. */
  setPointed: (index: number) => change(() => (pointed = index)),
  /** Called by the page as focus moves between the cells' buttons. */
  setFocused: (index: number) => change(() => (focused = index)),
  /** The page's handler for a click or tap on a cell. Returns the unsubscribe. */
  onPick(handler: (index: number) => void) {
    pick = handler;
    return () => {
      if (pick === handler) pick = null;
    };
  },
  pick: (index: number) => pick?.(index),
};
