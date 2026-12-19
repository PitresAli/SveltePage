"use client";

import { type CSSProperties, type PointerEvent, useEffect, useEffectEvent, useRef, useState } from "react";
import { type Project, publishedMediaPath } from "@/lib/content";
import { useSettings } from "@/lib/toolbox/settings";
import { type CoverPlayer, createCoverPlayer, createSpin, type Phase, type Spin } from "./cover-player";
import { projectsSettings } from "./settings";

const FORWARD = "/videos/0001-0150-trans-opt.webm";
const REVERSE = "/videos/0001-0150-r-trans-opt.webm";
/** The stock clips' first frame (the disc edge-on), shown wherever a clip is not loaded. */
const FIRST_FRAME = "/videos/0001.webp";
const BACKDROP = "/images/BGCD-800.webp";
/** Opaque H.264 copies of the stock clips, for browsers that cannot play VP9. */
const MP4: Partial<Record<string, string>> = {
  [FORWARD]: "/videos/0001-0150-trans-opt-v2.mp4",
  [REVERSE]: "/videos/0001-0150-r-trans-opt-v2.mp4",
};

/** The clip's sources in the order to try them: the transparent WebM, then an MP4 copy if there is one. */
function sources(src: string) {
  const stock = Object.keys(MP4).find((path) => src.endsWith(path));
  const mp4 = stock && MP4[stock];
  return (
    <>
      <source src={src} type={src.endsWith(".webm") ? "video/webm" : undefined} />
      {mp4 && <source src={publishedMediaPath(mp4)} type="video/mp4" />}
    </>
  );
}

/** One of the plain glass discs that fill out the arc either side of the real projects. */
export function BackdropDisc({ style }: { style: CSSProperties }) {
  return (
    <div className="cover-slot" style={style} aria-hidden="true">
      <div className="cover cover--backdrop">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small decorative still, repeated many times */}
        <img src={BACKDROP} alt="" draggable={false} />
      </div>
    </div>
  );
}

/**
 * The cover's two clips and the player that runs them. Mounted only while the
 * cover is near the spotlight (or still animating), so distant covers cost one
 * small still each.
 */
function LiveDisc({
  project,
  active,
  open,
  onPhase,
  onLoaded,
  onOpaque,
}: {
  project: Project;
  /** In the spotlight, and allowed to start playing. */
  active: boolean;
  open: boolean;
  onPhase(phase: Phase): void;
  onLoaded(): void;
  onOpaque(): void;
}) {
  const forward = useRef<HTMLVideoElement>(null);
  const reverse = useRef<HTMLVideoElement>(null);
  const player = useRef<CoverPlayer | null>(null);
  const [video, setVideo] = useState<"pending" | "ready" | "failed">("pending");
  // A cover that mounts already open is one the visitor is coming back to.
  const wasActive = useRef(open);
  const isOpen = useEffectEvent(() => open);

  const report = useEffectEvent((event: { phase: Phase } | { usable: boolean } | "opaque") => {
    if (event === "opaque") onOpaque();
    else if ("phase" in event) onPhase(event.phase);
    else {
      setVideo(event.usable ? "ready" : "failed");
      onLoaded();
    }
  });

  useEffect(() => {
    if (!forward.current || !reverse.current) return;
    const created = createCoverPlayer(
      forward.current,
      reverse.current,
      {
        onPhase: (phase) => report({ phase }),
        onLoaded: (usable) => report({ usable }),
        onOpaque: () => report("opaque"),
      },
      isOpen(),
    );
    player.current = created;
    return () => {
      created.dispose();
      player.current = null;
    };
  }, []);

  // Gaining the spotlight opens the disc after a short wait (the cover is still
  // travelling); losing it closes the disc again.
  useEffect(() => {
    const { speed, reverseSpeed, startDelay } = projectsSettings.get().playback;
    if (active) {
      const timer = setTimeout(() => {
        wasActive.current = true;
        void player.current?.open(speed);
      }, startDelay);
      return () => clearTimeout(timer);
    }
    if (wasActive.current) {
      wasActive.current = false;
      void player.current?.close(reverseSpeed);
    }
  }, [active]);

  // Until the clip has a frame to show (or if it never will), a still stands in for it.
  const still = video === "failed" && open ? project.lastFrameImage || FIRST_FRAME : FIRST_FRAME;

  return (
    <>
      {video !== "ready" && (
        // eslint-disable-next-line @next/next/no-img-element -- stands in for a video frame at the video's own size
        <img className="cover__still" src={still} alt="" draggable={false} />
      )}
      <video ref={forward} className="cover__video" crossOrigin="anonymous" muted playsInline preload="auto">
        {sources(project.videoSrc || publishedMediaPath(FORWARD))}
      </video>
      <video
        ref={reverse}
        className="cover__video"
        crossOrigin="anonymous"
        muted
        playsInline
        preload="auto"
        style={{ opacity: 0 }}
      >
        {sources(project.videoReverseSrc || publishedMediaPath(REVERSE))}
      </video>
    </>
  );
}

/**
 * A project's cover on the arc. The one in the spotlight opens, turns slowly,
 * and leads to the project when activated; any other moves into the spotlight.
 * In the widescreen arrangement the open disc can also be dragged to spin it.
 */
export function Cover({
  project,
  distance,
  playing,
  startOpen,
  spinnable,
  style,
  neighborRim = 0,
  onSelect,
  onLoaded,
}: {
  project: Project;
  /** Steps from the spotlight: 0 is the spotlight itself. */
  distance: number;
  /** False holds the spotlight cover shut, for the page's intro. */
  playing: boolean;
  startOpen: boolean;
  spinnable: boolean;
  style: CSSProperties;
  /** Ambient rim bounce strength cast from the spotlight onto adjacent discs. */
  neighborRim?: number;
  onSelect(): void;
  onLoaded?(): void;
}) {
  const spotlight = distance === 0;
  const [phase, setPhase] = useState<Phase>(startOpen ? "open" : "rest");
  const [opaque, setOpaque] = useState(false);
  const [dragging, setDragging] = useState(false);
  const turn = useRef<HTMLSpanElement>(null);
  const spin = useRef<Spin | null>(null);
  const drag = useRef<{ id: number; startX: number; startY: number; x: number; y: number; time: number; spinning: boolean } | null>(
    null,
  );
  const dragged = useRef(false);

  const expanded = phase === "opening" || phase === "open";

  // The disc turns from the moment it starts to open until it starts to close.
  useEffect(() => {
    if (!expanded || !turn.current) return;
    const created = createSpin(turn.current, `projects-spin-${project.slug}`, () => projectsSettings.get().motion);
    created.start();
    spin.current = created;
    return () => {
      created.stop();
      spin.current = null;
    };
  }, [expanded, project.slug]);

  const canSpin = spinnable && spotlight && phase === "open";
  const { tone, playback, projection } = useSettings(projectsSettings);
  // Clips load for covers near the spotlight, and stay until a cover that has moved away is back at rest.
  const live = Math.abs(distance) <= playback.loadDistance || phase !== "rest";

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    dragged.current = false;
    if (!canSpin || !event.isPrimary || event.button !== 0) return;
    const mouse = event.pointerType === "mouse";
    drag.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
      // A mouse always spins; a finger might be starting a swipe, so wait and see which way it goes.
      spinning: mouse,
    };
    if (!mouse) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    spin.current?.hold(true);
    setDragging(true);
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const travelled = Math.hypot(event.clientX - current.startX, event.clientY - current.startY);
    if (!current.spinning) {
      if (travelled < 8) return;
      // Up or down is a swipe through the carousel; sideways spins the disc.
      if (Math.abs(event.clientY - current.startY) > Math.abs(event.clientX - current.startX)) {
        drag.current = null;
        return;
      }
      current.spinning = true;
      spin.current?.hold(true);
      setDragging(true);
    }
    // The carousel must not also read this as a swipe.
    event.stopPropagation();
    if (travelled > 4) dragged.current = true;
    const elapsed = Math.max(event.timeStamp - current.time, 1);
    // Sideways movement turns the disc; vertical movement adds a little.
    const distanceMoved = event.clientX - current.x + (event.clientY - current.y) * 0.3;
    spin.current?.push((distanceMoved * projectsSettings.get().motion.spin) / (elapsed / 16));
    current.x = event.clientX;
    current.y = event.clientY;
    current.time = event.timeStamp;
  }

  function onPointerEnd() {
    if (drag.current?.spinning) {
      spin.current?.hold(false);
      setDragging(false);
    }
    drag.current = null;
  }

  function onClick() {
    // Letting go after spinning the disc is not a request to open the project.
    if (dragged.current) dragged.current = false;
    else onSelect();
  }

  const hue = (project.hueRotate ?? 0) + tone.hue;
  const filter = [
    tone.brightness !== 1 && `brightness(${tone.brightness})`,
    tone.contrast !== 1 && `contrast(${tone.contrast})`,
    tone.saturation !== 1 && `saturate(${tone.saturation})`,
    hue !== 0 && `hue-rotate(${hue}deg)`,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="cover-slot" data-spotlight={spotlight} data-opaque={opaque} style={style}>
      <button
        type="button"
        className="cover"
        data-expanded={expanded}
        data-spinnable={canSpin}
        data-dragging={dragging}
        aria-label={spotlight ? `Open ${project.title}` : `${project.title}, ${project.year}`}
        aria-current={spotlight}
        style={{
          "--glow-colour": project.glowColor || "rgba(139, 0, 0, 0.6)",
          "--neighbor-rim": neighborRim,
        } as CSSProperties}
        onClick={onClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <span className="cover__glow" />
        {neighborRim > 0.005 && <span className="cover__rim" aria-hidden="true" />}
        <span ref={turn} className="cover__turn">
          <span className="cover__media" style={{ filter: filter || undefined }}>
            {live ? (
              <LiveDisc
                project={project}
                active={spotlight && playing}
                open={phase === "open"}
                onPhase={setPhase}
                onLoaded={() => onLoaded?.()}
                onOpaque={() => setOpaque(true)}
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- stands in for a video frame at the video's own size
              <img className="cover__still" src={FIRST_FRAME} alt="" draggable={false} />
            )}
          </span>
          {spotlight && phase === "open" && project.images[0] && (
            // eslint-disable-next-line @next/next/no-img-element -- decorative CMS artwork projected onto the spinning media
            <img className="cover__exposure" alt="" draggable={false} src={project.images[0]}
              data-spin={projection.spin} style={{
                "--exposure": projection.brightness, "--feather": projection.feather + "%",
                animationDelay: projection.delay + "ms", animationDuration: projection.duration + "ms",
              }} />
          )}
        </span>
        <span className="cover__sheen" aria-hidden="true" />
      </button>
    </div>
  );
}
