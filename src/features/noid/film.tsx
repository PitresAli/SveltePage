"use client";

import {
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { LoadingLogo } from "@/components/loading-logo";
import { publishedMediaPath } from "@/lib/content";

const FILM = publishedMediaPath("/videos/projects/noid/FinalRender.webm");
// A 720p H.264 copy a quarter of the size, for small screens and browsers without WebM.
const FILM_SMALL = "/videos/projects/noid/FinalRender-720.mp4";
const FILM_POSTER = "/videos/projects/noid/FinalRender-poster.webp";
export const FILM_POSTER_SMALL = "/videos/projects/noid/FinalRender-poster-small.webp";

export type FilmHandle = {
  /** Start (or resume) the film. This is what first downloads it. */
  play(): void;
};

type Status = "idle" | "loading" | "playing" | "paused" | "ended" | "failed";

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

/**
 * The NOID film, filling the screen over the page. It opens on its poster and
 * downloads nothing until the visitor presses play. Scrolling, swiping up,
 * Escape or the exit button put it away; the page keeps a pill in its header
 * to bring it back.
 */
export function Film({
  ref,
  open,
  onClose,
  onPosterLoad,
  controlsHideMs,
  dismissDistance,
}: {
  ref: Ref<FilmHandle>;
  open: boolean;
  onClose: () => void;
  onPosterLoad: () => void;
  /** How long the controls stay after the pointer stops, while playing. */
  controlsHideMs: number;
  /** How far a scroll or upward swipe must go to put the film away (px). */
  dismissDistance: number;
}) {
  const region = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wheel = useRef({ travelled: 0, at: 0 });
  const drag = useRef<{ y: number; id: number } | null>(null);
  // The video element exists only once the visitor has asked to play.
  const [requested, setRequested] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [seconds, setSeconds] = useState(0);
  const [duration, setDuration] = useState(0);
  const [active, setActive] = useState(true);
  const [scrubbing, setScrubbing] = useState(false);

  const playing = status === "playing";
  const controlsShown = !playing || active || scrubbing;

  function play() {
    const element = video.current;
    if (!element) {
      // The effect below starts it once the element exists.
      setRequested(true);
      setStatus("loading");
      return;
    }
    if (element.ended) element.currentTime = 0;
    element.play().catch(() => setStatus("paused"));
  }

  useImperativeHandle(ref, () => ({ play }));

  /** Show the controls, and hide them again after a pause in activity. */
  function stir() {
    setActive(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setActive(false), controlsHideMs);
  }

  // Leaving the page (it may be kept alive, hidden, for the back button) stops the film and its timer.
  useEffect(() => {
    const element = region.current;
    return () => {
      clearTimeout(hideTimer.current);
      element?.querySelector("video")?.pause();
    };
  }, []);

  useEffect(() => {
    if (requested) video.current?.play().catch(() => setStatus("paused"));
  }, [requested]);

  // Open: take the keyboard, so Space plays and Escape leaves. Put away: stop the film where it is.
  useEffect(() => {
    if (open) region.current?.focus({ preventScroll: true });
    else video.current?.pause();
  }, [open]);

  function toggle() {
    stir();
    if (playing || status === "loading") video.current?.pause();
    else play();
  }

  function showProgress(time: number, total: number) {
    bar.current?.style.setProperty("--film-progress", total > 0 ? String(Math.min(1, time / total)) : "0");
    setSeconds(Math.floor(time));
  }

  function seek(time: number) {
    const element = video.current;
    if (!element || !(duration > 0)) return;
    element.currentTime = Math.min(duration, Math.max(0, time));
    showProgress(element.currentTime, duration);
  }

  function scrubTo(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    seek(((event.clientX - rect.left) / rect.width) * duration);
  }

  function onScrubKey(event: KeyboardEvent) {
    const element = video.current;
    if (!element) return;
    if (event.key === "ArrowRight") seek(element.currentTime + 5);
    else if (event.key === "ArrowLeft") seek(element.currentTime - 5);
    else if (event.key === "Home") seek(0);
    else if (event.key === "End") seek(duration);
    else return;
    event.preventDefault();
    event.stopPropagation();
    stir();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" || event.key === "ArrowDown" || event.key === "PageDown") {
      event.preventDefault();
      onClose();
    } else if (event.key === " " && event.target === event.currentTarget) {
      event.preventDefault();
      toggle();
    } else {
      stir();
    }
  }

  // The page is underneath: scrolling down is how the original left the film.
  function onWheel(event: { deltaY: number; timeStamp: number }) {
    const gesture = wheel.current;
    if (event.timeStamp - gesture.at > 400) gesture.travelled = 0;
    gesture.at = event.timeStamp;
    gesture.travelled += event.deltaY;
    if (gesture.travelled > dismissDistance) {
      gesture.travelled = 0;
      onClose();
    }
  }

  function onPointerDown(event: PointerEvent) {
    if (event.target instanceof Element && event.target.closest(".noid-film__controls")) return;
    if (event.pointerType !== "mouse") drag.current = { y: event.clientY, id: event.pointerId };
  }

  function onPointerMove(event: PointerEvent) {
    if (event.pointerType === "mouse") stir();
    const start = drag.current;
    if (start && start.id === event.pointerId && start.y - event.clientY > dismissDistance) {
      drag.current = null;
      onClose();
    }
  }

  return (
    <div
      ref={region}
      className="noid-film"
      data-open={open}
      data-controls={controlsShown}
      inert={!open}
      role="region"
      aria-label="NOID film"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- one still that must paint first and exactly fill the screen */}
      <img
        ref={(image) => {
          // A cached poster may have loaded before React attached onLoad.
          if (image?.complete) onPosterLoad();
        }}
        className="noid-film__poster"
        src={FILM_POSTER}
        alt=""
        draggable={false}
        fetchPriority="high"
        onLoad={onPosterLoad}
        onError={onPosterLoad}
      />
      {requested && (
        <video
          ref={video}
          className="noid-film__video"
          poster={FILM_POSTER}
          playsInline
          muted
          onPlaying={() => { setStatus("playing"); stir(); }}
          onWaiting={() => setStatus((current) => (current === "playing" ? "loading" : current))}
          onPause={(event) => setStatus(event.currentTarget.ended ? "ended" : "paused")}
          onEnded={() => setStatus("ended")}
          onError={() => setStatus("failed")}
          onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
          onTimeUpdate={(event) => {
            if (!scrubbing) showProgress(event.currentTarget.currentTime, event.currentTarget.duration || 0);
          }}
        >
          <source src={FILM_SMALL} type="video/mp4" media="(max-width: 1024px)" />
          <source src={FILM} type="video/webm" />
          <source src={FILM_SMALL} type="video/mp4" />
        </video>
      )}

      <button
        type="button"
        className="noid-film__stage"
        aria-label={playing ? "Pause the film" : status === "ended" ? "Play the film again" : "Play the film"}
        onClick={toggle}
      >
        {status === "loading" ? (
          <LoadingLogo label="Loading the film" />
        ) : (
          !playing && (
            <span className="noid-film__play" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          )
        )}
      </button>

      {status === "failed" && (
        <p className="noid-film__error" role="alert">
          The film could not be played.
        </p>
      )}

      <div className="noid-film__controls" onPointerMove={stir} onFocus={stir}>
        <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {playing ? (
              <>
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </>
            ) : (
              <path d="M8 5v14l11-7z" />
            )}
          </svg>
        </button>

        <div
          ref={bar}
          className="noid-film__bar"
          role="slider"
          tabIndex={0}
          aria-label="Position in the film"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={seconds}
          aria-valuetext={`${formatTime(seconds)} of ${formatTime(duration)}`}
          aria-disabled={!(duration > 0)}
          data-scrubbing={scrubbing}
          onKeyDown={onScrubKey}
          onPointerDown={(event) => {
            if (!(duration > 0)) return;
            event.stopPropagation();
            event.currentTarget.setPointerCapture(event.pointerId);
            setScrubbing(true);
            scrubTo(event);
          }}
          onPointerMove={(event) => {
            if (scrubbing) scrubTo(event);
          }}
          onPointerUp={() => setScrubbing(false)}
          onPointerCancel={() => setScrubbing(false)}
        >
          <span />
        </div>

        <span className="noid-film__time">{formatTime(seconds)}</span>

        <button type="button" onClick={onClose} aria-label="Leave the film">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M5 5l14 14M19 5 5 19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
