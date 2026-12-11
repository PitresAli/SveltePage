"use client";

import { type CSSProperties, useState } from "react";
import { Lightbox, type LightboxImage } from "./lightbox";
import { usePageReady } from "./navigation";

/** A project cover can be its own image or a doorway into its project photos. */
export function ProjectCover({
  src,
  title,
  className,
  images,
  style,
  displayFont,
}: {
  src: string;
  title: string;
  className: string;
  images?: readonly LightboxImage[];
  style?: CSSProperties;
  displayFont?: string;
}) {
  const [settled, setSettled] = useState<string | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [index, setIndex] = useState<number | null>(null);
  const source = failed.includes(src) ? images?.[0]?.src : src;
  usePageReady(!source || settled === source || failed.includes(source));
  if (!source || failed.includes(source)) return null;

  const ready = (image: HTMLImageElement | null) => {
    if (!image?.complete) return;
    if (image.naturalWidth) setSettled(source);
    else setFailed((prior) => prior.includes(source) ? prior : [...prior, source]);
  };

  return (
    <>
      <button type="button" className={className} aria-label={"View " + title} onClick={() => setIndex(0)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- may be served from the configured media origin */}
        <img
          ref={ready}
          src={source}
          alt={title}
          style={style}
          draggable={false}
          fetchPriority="high"
          onLoad={(event) => ready(event.currentTarget)}
          onError={(event) => ready(event.currentTarget)}
        />
      </button>
      {index !== null && (
        <Lightbox
          images={images?.length ? images : [{ src: source, alt: title }]}
          title={title}
          index={index}
          displayFont={displayFont}
          onIndexChange={setIndex}
          onClose={() => setIndex(null)}
        />
      )}
    </>
  );
}
