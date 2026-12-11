"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { watchVisibility } from "@/lib/render/canvas";
import { getDevice, useDevice } from "@/lib/render/device";
import { createMosaic, type Mosaic, type MosaicOptions } from "./mosaic";

export type GridImage = {
  src: string;
  /** Small version for the grid. Defaults to `src`, which is also what is used if this one is missing. */
  thumbnail?: string;
  alt?: string;
};

/**
 * A seamless grid of square images that reads as one sheet of glass tiles:
 * rounded, softly joined, and the one under the pointer (or finger, or
 * keyboard focus) rises. The tiles are real buttons with real images; the
 * glass is a canvas laid over them once it has drawn, so without WebGL the
 * plain images are simply left showing.
 */
export function ImageGrid({
  images,
  options,
  onSelect,
}: {
  images: readonly GridImage[];
  options: MosaicOptions;
  onSelect: (index: number) => void;
}) {
  const grid = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const mosaic = useRef<Mosaic | null>(null);
  const [layout, setLayout] = useState({ width: 0, columns: 0 });
  // Counts renderer rebuilds after a lost context, so the layout is drawn again on the new one.
  const [rebuilt, setRebuilt] = useState(0);
  // The layout the canvas last finished drawing. It covers the images only while that is still the current one.
  const [drawn, setDrawn] = useState<string | null>(null);
  const { maxPixelRatio } = useDevice();

  const tiles = useMemo(
    () => images.map((image) => ({ src: image.thumbnail ?? image.src, fallback: image.thumbnail && image.src })),
    [images],
  );
  const wanted = `${rebuilt}|${layout.width}|${layout.columns}|${maxPixelRatio}|${tiles.map((tile) => tile.src).join("|")}`;
  const { seam, radius, bevel, lift, shadow, ease } = options;

  useEffect(() => {
    const box = grid.current;
    const element = canvas.current;
    if (!box || !element) return;

    let inView = false;
    const build = () => {
      try {
        mosaic.current = createMosaic(element);
        mosaic.current.setVisible(inView);
      } catch {
        mosaic.current = null; // No WebGL: the plain images stay.
      }
    };
    build();

    const resize = new ResizeObserver(() => {
      const width = box.clientWidth;
      const columns = getComputedStyle(box).gridTemplateColumns.split(" ").length;
      setLayout((prior) => prior.width === width && prior.columns === columns ? prior : { width, columns });
    });
    resize.observe(box);
    const stopWatching = watchVisibility(box, (visible) => {
      inView = visible;
      mosaic.current?.setVisible(visible);
    });

    function onLost(event: Event) {
      // Without this the context is gone for good.
      event.preventDefault();
      mosaic.current?.destroy();
      mosaic.current = null;
      setDrawn(null);
    }
    function onRestored() {
      build();
      setRebuilt((count) => count + 1);
    }
    element.addEventListener("webglcontextlost", onLost);
    element.addEventListener("webglcontextrestored", onRestored);

    return () => {
      resize.disconnect();
      stopWatching();
      element.removeEventListener("webglcontextlost", onLost);
      element.removeEventListener("webglcontextrestored", onRestored);
      mosaic.current?.destroy();
      mosaic.current = null;
    };
  }, []);

  useEffect(() => {
    const renderer = mosaic.current;
    if (!renderer || !layout.width || tiles.length === 0) return;
    let stale = false;
    renderer
      .setImages(tiles, layout.columns, layout.width)
      .then((loaded) => {
        if (loaded && !stale) setDrawn(wanted);
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, [tiles, layout, wanted]);

  useEffect(() => {
    mosaic.current?.setOptions({ seam, radius, bevel, lift, shadow, ease });
  }, [seam, radius, bevel, lift, shadow, ease, rebuilt]);

  // Under reduced motion nothing rises: the lift is decoration, and the tiles still open.
  function raise(index: number, instant = false) {
    if (index < 0 || !getDevice().reducedMotion) mosaic.current?.setActive(index, instant);
  }

  return (
    <div
      ref={grid}
      className="soft-grid"
      data-ready={drawn === wanted}
      style={{ "--grid-radius": `${radius}px` }}
      onPointerLeave={() => raise(-1)}
    >
      <canvas ref={canvas} aria-hidden="true" />
      {images.map((image, index) => (
        <button
          key={`${index}:${image.src}`}
          type="button"
          aria-label={`Open image ${index + 1}`}
          // Pointer events cover the finger too: a tile rises while it is pressed.
          onPointerEnter={() => raise(index)}
          onFocus={() => raise(index, true)}
          onBlur={() => raise(-1, true)}
          onClick={() => onSelect(index)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- the same file feeds the canvas atlas, and may be on the media origin */}
          <img
            src={image.thumbnail ?? image.src}
            alt={image.alt ?? `Gallery image ${index + 1}`}
            loading="lazy"
            draggable={false}
            onError={(event) => {
              if (image.thumbnail && event.currentTarget.getAttribute("src") !== image.src) event.currentTarget.src = image.src;
            }}
          />
        </button>
      ))}
    </div>
  );
}
