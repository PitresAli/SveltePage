"use client";

import { useEffect, useRef, useState } from "react";

type LoopClipProps = { src: string; poster: string; label: string };

/**
 * A short silent clip that loops while it is on screen and the tab is in front.
 * The button pauses it, and that choice sticks when the clip scrolls back into
 * view. With reduced motion it starts paused.
 */
export function LoopClip({ src, poster, label }: LoopClipProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pausedByVisitor = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    pausedByVisitor.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let inView = false;

    function sync() {
      if (inView && !document.hidden && !pausedByVisitor.current) void video?.play().catch(() => {});
      else video?.pause();
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        sync();
      },
      { threshold: 0.4 },
    );
    observer.observe(video);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  function toggle() {
    const video = videoRef.current;
    if (!video) return;
    pausedByVisitor.current = playing;
    if (playing) video.pause();
    else void video.play().catch(() => {});
  }

  return (
    <div className="relative">
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        aria-label={label}
        muted
        loop
        playsInline
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className="aspect-square w-full bg-[#e8e9e6] object-cover"
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Pause clip" : "Play clip"}
        className="absolute bottom-3 right-3 grid size-11 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75"
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
          {playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 4.5v15l12-7.5z" />}
        </svg>
      </button>
    </div>
  );
}
