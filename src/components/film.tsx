"use client";

import Image, { type StaticImageData } from "next/image";
import { useState } from "react";

type FilmProps = { src: string; poster: StaticImageData; alt: string; duration: string };

/** Poster first; the video file is only requested once the visitor presses play. */
export function Film({ src, poster, alt, duration }: FilmProps) {
  const [playing, setPlaying] = useState(false);

  if (playing) {
    return (
      <video
        src={src}
        poster={poster.src}
        controls
        autoPlay
        playsInline
        className="aspect-video w-full bg-black"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      aria-label={`Play the film, ${duration}`}
      className="group relative block aspect-video w-full overflow-hidden bg-black"
    >
      <Image src={poster} alt={alt} fill sizes="(min-width: 1408px) 1296px, 92vw" className="object-cover" />
      <span className="absolute bottom-4 left-4 flex items-center gap-3 rounded-full bg-black/55 py-2 pl-2 pr-5 text-white backdrop-blur-sm transition-colors group-hover:bg-black/75 sm:bottom-6 sm:left-6">
        <span className="grid size-10 place-items-center rounded-full bg-white text-black">
          <svg viewBox="0 0 24 24" className="ml-0.5 size-4" fill="currentColor" aria-hidden="true">
            <path d="M7 4.5v15l13-7.5z" />
          </svg>
        </span>
        <span className="small num">Play film, {duration}</span>
      </span>
    </button>
  );
}
