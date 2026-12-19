import { type Tick, ticker } from "@/lib/render/ticker";
import { FRAME_MS } from "./scroller";

/**
 * A cover is a disc seen edge-on that opens to face the viewer when it takes
 * the spotlight. That is one short transparent clip played forward, and a
 * second, reversed clip played when it loses the spotlight again.
 *
 *   rest ──open()──▶ opening ──clip ends──▶ open ──close()──▶ closing ──clip ends──▶ rest
 */
export type Phase = "rest" | "opening" | "open" | "closing";

type Hooks = {
  onPhase(phase: Phase): void;
  /** The forward clip can be played (or `usable` is false: no source would load). */
  onLoaded(usable: boolean): void;
  /** The clip has no usable alpha channel here, so it needs blending onto the page instead. */
  onOpaque(): void;
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Whether a clip arrives on a black square instead of a transparent one: the
 * MP4 copies have no alpha channel, and Safari plays VP9 but ignores its
 * alpha. Nothing reports the latter, and reading a frame back to check stalls
 * the compositor, so Safari is recognised by name.
 */
function playsOpaque(video: HTMLVideoElement) {
  const agent = navigator.userAgent;
  const safari = agent.includes("AppleWebKit") && !/Chrom(e|ium)|Android|Edg/.test(agent);
  return safari || /\.mp4(\?|$)/.test(video.currentSrc);
}

/**
 * Drive a cover's pair of clips. Framework-free; the component mirrors
 * `onPhase` into its markup. The clips may be fresh or left over from before
 * the page was hidden (Next.js keeps a page's DOM when you navigate away), so
 * the player first puts them in a known pose: open if `startOpen`, otherwise
 * at rest. `onPhase` reports that pose straight away.
 */
export function createCoverPlayer(
  forward: HTMLVideoElement,
  reverse: HTMLVideoElement,
  hooks: Hooks,
  startOpen: boolean,
) {
  const listeners = new AbortController();
  const { signal } = listeners;
  // Unknown until the first pose is taken, so that pose is always reported.
  let phase: Phase | null = null;
  let failed = false;
  // Every command takes a turn, so a command that waited for a seek can tell it was overtaken.
  let turn = 0;

  function setPhase(next: Phase) {
    if (phase === next) return;
    phase = next;
    hooks.onPhase(next);
  }

  function show(video: HTMLVideoElement) {
    if (failed) return;
    forward.style.opacity = video === forward ? "1" : "0";
    reverse.style.opacity = video === reverse ? "1" : "0";
  }

  const settled = (video: HTMLVideoElement) =>
    new Promise<void>((resolve) => {
      if (video.seeking) video.addEventListener("seeked", () => resolve(), { once: true, signal });
      else resolve();
    });

  /** Put `target` at the moment in its clip that shows what `source` is showing now. */
  function mirror(source: HTMLVideoElement, target: HTMLVideoElement) {
    if (!Number.isFinite(source.duration) || !Number.isFinite(target.duration)) return;
    target.currentTime = clamp01(1 - source.currentTime / source.duration) * target.duration;
  }

  /** Back to the edge-on first frame, with the reversed clip parked on its matching last frame. */
  async function reset() {
    const mine = ++turn;
    setPhase("rest");
    forward.pause();
    reverse.pause();
    if (forward.currentTime !== 0) forward.currentTime = 0;
    // Swap only once the forward clip really shows its first frame, or its last one flashes.
    await settled(forward);
    if (mine !== turn) return;
    show(forward);
    parkReverse();
  }

  /** Leave the closing clip on its last frame, which matches the opening clip's first. */
  function parkReverse() {
    if (Number.isFinite(reverse.duration) && reverse.currentTime !== reverse.duration) reverse.currentTime = reverse.duration;
  }

  /** Straight to the open pose, on the opening clip's last frame. */
  function showOpen() {
    turn++;
    setPhase("open");
    reverse.pause();
    show(forward);
    const seekToEnd = () => {
      if (Number.isFinite(forward.duration)) forward.currentTime = forward.duration;
    };
    if (forward.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) seekToEnd();
    else forward.addEventListener("loadeddata", seekToEnd, { once: true, signal });
  }

  function loaded() {
    if (failed) return;
    hooks.onLoaded(true);
    if (playsOpaque(forward)) hooks.onOpaque();
  }
  function failedToLoad() {
    failed = true;
    forward.style.opacity = "0";
    reverse.style.opacity = "0";
    hooks.onLoaded(false);
    // Nothing will ever play, so finish whatever was under way.
    if (phase === "opening") setPhase("open");
    else if (phase === "closing") setPhase("rest");
  }
  const unplayable = () => forward.networkState === HTMLMediaElement.NETWORK_NO_SOURCE || forward.error !== null;

  forward.addEventListener("loadeddata", loaded, { signal });
  forward.addEventListener("ended", () => phase === "opening" && setPhase("open"), { signal });
  // Firefox also fires "ended" for a seek to the end, so both handlers check that a clip was really playing.
  reverse.addEventListener("ended", () => phase === "closing" && void reset(), { signal });
  reverse.addEventListener("loadedmetadata", () => phase !== "closing" && parkReverse(), { signal });
  // With <source> children the error lands on the last source and does not bubble, hence the capture.
  forward.addEventListener("error", () => unplayable() && failedToLoad(), { signal, capture: true });

  if (startOpen) showOpen();
  else void reset();
  // A cached clip can be ready (or beyond hope) before anyone was listening.
  if (forward.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) loaded();
  else if (forward.error) failedToLoad();

  return {
    /** Play the opening clip at `rate`, picking up from the closing clip if that was still running. */
    async open(rate: number) {
      const mine = ++turn;
      const wasClosing = !reverse.paused;
      reverse.pause();
      if (phase === "open") return;
      if (failed) return setPhase("open");
      setPhase("opening");
      if (wasClosing) {
        mirror(reverse, forward);
        await settled(forward);
        if (mine !== turn) return;
      }
      show(forward);
      try {
        forward.playbackRate = rate;
        await forward.play();
      } catch {
        if (mine === turn) failedToLoad();
      }
    },

    /** Play the closing clip at `rate` from wherever the opening clip had got to. */
    async close(rate: number) {
      const mine = ++turn;
      forward.pause();
      // A clip that had barely started simply snaps back.
      if (failed || forward.currentTime <= 0.1) return reset();
      setPhase("closing");
      mirror(forward, reverse);
      await settled(reverse);
      if (mine !== turn) return;
      show(reverse);
      try {
        reverse.playbackRate = rate;
        await reverse.play();
      } catch {
        if (mine === turn) await reset();
      }
    },

    dispose() {
      turn++;
      listeners.abort();
      forward.pause();
      reverse.pause();
    },
  };
}

export type CoverPlayer = ReturnType<typeof createCoverPlayer>;

const MIN_VELOCITY = 0.01;

/**
 * The open disc's slow turn, plus the momentum a drag gives it (the "DJ
 * turntable"). Writes `--rotation` on `element` every frame; speeds are in
 * degrees per 60 Hz frame, as in the original.
 */
export function createSpin(element: HTMLElement, id: string, read: () => { rotation: number; friction: number }) {
  let rotation = 0;
  let velocity = 0;
  let held = false;

  function frame({ delta, still }: Tick) {
    const { rotation: speed, friction } = read();
    const frames = delta / FRAME_MS;
    // The idle turn is ambient motion; what a drag adds is the visitor's own doing.
    rotation += ((still ? 0 : speed) + velocity) * frames;
    if (!held) {
      velocity *= friction ** frames;
      if (Math.abs(velocity) <= MIN_VELOCITY) velocity = 0;
    }
    rotation = ((rotation % 360) + 360) % 360;
    element.style.setProperty("--rotation", `${rotation.toFixed(2)}deg`);
    // While turning the element follows instantly; back at 0 it eases home (see `.cover__turn`).
    element.dataset.turning = String(rotation > 0);
  }

  return {
    start: () => ticker.add(id, frame),
    stop() {
      ticker.remove(id);
      rotation = 0;
      velocity = 0;
      held = false;
      element.style.setProperty("--rotation", "0deg");
      element.dataset.turning = "false";
    },
    /** While held, the disc keeps the speed the drag gives it instead of slowing down. */
    hold(active: boolean) {
      held = active;
    },
    push(next: number) {
      velocity = next;
    },
  };
}

export type Spin = ReturnType<typeof createSpin>;
