"use client";

import { type MouseEvent, type PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Lightbox, type LightboxImage } from "@/components/lightbox";
import { usePageReady } from "@/components/navigation";
import { PageChrome } from "@/components/page-header";
import { SceneGrade } from "@/components/scene-grade";
import { galleryItems } from "@/lib/content";
import { fitCanvas } from "@/lib/render/canvas";
import { ticker } from "@/lib/render/ticker";
import { useScene } from "@/lib/render/use-scene";
import { useSettings } from "@/lib/toolbox/settings";
import {
  breakpointFor,
  computeVoronoiLayout,
  EMPTY_LAYOUT,
  fitLoneLens,
  lensAt,
  lensDiscs,
  MAX_CELLS,
  type Layout,
} from "./layout";
import { createLensScene, type LensScene } from "./lens-scene";
import { picturesGrade, picturesSettings, picturesToolbox } from "./settings";
import { drawStarField } from "./star-field";
import "./pictures.css";

const photos = galleryItems;
const sources = photos.map((photo) => photo.src);

function imagesForPhoto(photo: (typeof photos)[number]): LightboxImage[] {
  const base: LightboxImage = {
    src: photo.fullSrc,
    thumbnail: photo.src,
    title: photo.title,
    subtitle: photo.subtitle,
    description: photo.description,
    secondaryDescription: photo.secondaryDescription,
  };
  const extras: LightboxImage[] = photo.images.map((img) => ({
    src: img.src,
    thumbnail: img.thumbnail || img.src,
    title: img.title || photo.title,
    subtitle: photo.subtitle,
    description: img.caption || img.description || photo.description,
    secondaryDescription: img.caption ? "" : photo.secondaryDescription,
  }));
  return [base, ...extras];
}

/** The canvas covers the screen and holds every lens, so it is allowed several lenses' worth of pixels. */
const MAX_CANVAS_PIXELS = 8_000_000;

/** The navigation cover starts to lift this long after the page reports ready. */
const REVEAL_DELAY_MS = 80;

type Size = { width: number; height: number; headerBottom: number };

/** True once nothing has been pressed or moved for `seconds`. */
function useIdle(seconds: number, enabled: boolean) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let timer = 0;
    function restart() {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), seconds * 1000);
    }
    const events = ["pointermove", "pointerdown", "keydown"] as const;
    for (const name of events) window.addEventListener(name, restart, { passive: true });
    restart();
    return () => {
      window.clearTimeout(timer);
      for (const name of events) window.removeEventListener(name, restart);
      setIdle(false);
    };
  }, [seconds, enabled]);
  return idle;
}

/** The star field: a backdrop behind the lenses, or the screen the gallery drifts to when left alone. */
function StarField({ paused }: { paused: boolean }) {
  const { show, opacity, count, size, distortion, idle: idleAfter } = useSettings(picturesSettings).stars;
  const canvas = useRef<HTMLCanvasElement>(null);
  const idle = useIdle(idleAfter, show === "when idle" && !paused);
  const shown = show !== "never";

  // Painted once per size and per change to the sky itself, never per frame.
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context || !shown) return;
    return fitCanvas(element, (width, height, ratio) =>
      drawStarField(context, width / ratio, height / ratio, ratio, { count, size, distortion }),
    );
  }, [shown, count, size, distortion]);

  return (
    <canvas
      ref={canvas}
      className="pictures__stars"
      data-show={show}
      data-idle={idle}
      style={{ "--stars-opacity": opacity }}
      aria-hidden="true"
    />
  );
}

/**
 * The gallery: every photo seen through its own organic glass lens, the
 * lenses packed like balloons across a black screen. Pointing at a lens lights
 * it; a click opens the photo in the lightbox. With multiple photos, touch can preview
 * the lens on the first tap and open it on the second. Each lens is also a button, so Tab and
 * Enter work.
 */
export function Pictures() {
  const settings = useSettings(picturesSettings);
  const root = useRef<HTMLElement>(null);
  const gallery = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const vignette = useRef<HTMLDivElement>(null);
  const scene = useRef<LensScene | null>(null);
  // Which photo is lit, and why. Hover and focus change too often to be worth a render.
  const hovered = useRef(-1);
  const focused = useRef(-1);
  const pointerType = useRef("mouse");
  const previewTimer = useRef(0);
  const [size, setSize] = useState<Size | null>(null);
  const [previewed, setPreviewed] = useState(-1);
  const [opened, setOpened] = useState<number | null>(null);
  const [slide, setSlide] = useState(0);
  const activePhoto = opened !== null ? photos[opened] : null;
  const activeImages = useMemo(() => (activePhoto ? imagesForPhoto(activePhoto) : []), [activePhoto]);

  const create = useCallback((element: HTMLCanvasElement, signal: AbortSignal) => {
    // Strict mode mounts twice on one canvas. A scene made for the abandoned mount would,
    // when disposed, lose the WebGL context the real one shares with it.
    if (signal.aborted) throw new Error("Mount abandoned");
    const made = createLensScene(element, sources);
    scene.current = made;
    return made;
  }, []);
  const status = useScene(canvas, create, { maxPixels: MAX_CANVAS_PIXELS });
  usePageReady(status !== "pending");

  // Measure the gallery and how far down the title reaches.
  useEffect(() => {
    const element = gallery.current;
    if (!element) return;
    const title = root.current?.querySelector(".page-header__title");
    function measure() {
      if (!element) return;
      const box = element.getBoundingClientRect();
      const next = {
        width: element.clientWidth,
        height: element.clientHeight,
        headerBottom: Math.round((title?.getBoundingClientRect().bottom ?? 0) - box.top),
      };
      // As the original did, ignore changes too small to be worth a new arrangement.
      const coarse = (value: Size) => `${Math.round(value.width / 8)}_${Math.round(value.height / 8)}_${value.headerBottom}`;
      setSize((current) => (current && coarse(current) === coarse(next) ? current : next));
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (title) observer.observe(title);
    return () => observer.disconnect();
  }, []);

  // Taken apart because the section object is new after any toolbox change, and only these should relay the lenses.
  const { seed, relaxation, gap, radius, clearX, clearY, clearRadius, spread } = settings[breakpointFor(size?.width ?? 0)];
  const layout: Layout = useMemo(() => {
    if (!size) return EMPTY_LAYOUT;
    const config = { seed, relaxation, gap, radius, clearX, clearY, clearRadius, spread };
    const count = Math.min(photos.length, MAX_CELLS);
    return fitLoneLens(computeVoronoiLayout(size.width, size.height, count, config), size.headerBottom, size.height);
  }, [size, seed, relaxation, gap, radius, clearX, clearY, clearRadius, spread]);
  const discs = useMemo(() => (size ? lensDiscs(layout, size.width, size.height) : []), [layout, size]);

  useEffect(() => {
    if (status === "running") scene.current?.setLayout(layout);
  }, [layout, status]);

  const light = useCallback((preview: number) => {
    scene.current?.setActive([hovered.current, focused.current, preview].filter((photo) => photo >= 0));
  }, []);
  useEffect(() => light(previewed), [light, previewed]);

  // Once the cover starts to lift: let the lenses in and open the vignette like an eye.
  useEffect(() => {
    if (status === "pending") return;
    let stop = () => {};
    const timer = window.setTimeout(() => {
      scene.current?.reveal();
      let progress = 0;
      stop = ticker.add("pictures-vignette", ({ delta, still }) => {
        const duration = picturesSettings.get().vignette.opening;
        progress = still || duration <= 0 ? 1 : Math.min(1, progress + delta / duration);
        // Ease-out cubic.
        vignette.current?.style.setProperty("--open", String(1 - (1 - progress) ** 3));
        return progress < 1;
      });
    }, REVEAL_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
      stop();
    };
  }, [status]);

  useEffect(() => () => window.clearTimeout(previewTimer.current), []);

  /** The photo whose lens is under the pointer, or -1. */
  function photoAt(event: { clientX: number; clientY: number }) {
    const box = gallery.current?.getBoundingClientRect();
    if (!box) return -1;
    const lens = lensAt(layout, event.clientX - box.left, event.clientY - box.top);
    return layout.cells[lens]?.photoIndex ?? -1;
  }

  function hover(photo: number) {
    if (photo === hovered.current) return;
    hovered.current = photo;
    if (gallery.current) gallery.current.style.cursor = photo >= 0 ? "pointer" : "";
    light(previewed);
  }

  function preview(photo: number) {
    window.clearTimeout(previewTimer.current);
    setPreviewed(photo);
    if (photo >= 0) previewTimer.current = window.setTimeout(() => setPreviewed(-1), settings.hover.previewHold);
  }

  function onPointerMove(event: PointerEvent) {
    if (event.pointerType === "mouse") hover(photoAt(event));
  }

  function onClick(event: MouseEvent) {
    const photo = photoAt(event);
    const touch = pointerType.current !== "mouse";
    if (photo < 0) preview(-1);
    else if (touch && photos.length > 1 && settings.hover.preview && previewed !== photo) preview(photo);
    else {
      preview(-1);
      setSlide(0);
      setOpened(photo);
    }
  }

  const { vignette: shade } = settings;

  return (
    <main ref={root} className="pictures">
      <PageChrome toolboxTitle="Gallery toolbox" settings={picturesToolbox} title="gallery" />

      <SceneGrade settings={picturesGrade} className="pictures__scene">
        <StarField paused={opened !== null} />

        <div
          ref={gallery}
          className="pictures__gallery"
          onPointerDown={(event) => (pointerType.current = event.pointerType)}
          onPointerMove={onPointerMove}
          onPointerLeave={() => hover(-1)}
          onClick={onClick}
        >
          <canvas ref={canvas} className="pictures__canvas" hidden={status === "failed"} aria-hidden="true" />

          {layout.cells.map((cell, index) => {
            const photo = photos[cell.photoIndex];
            const disc = discs[index];
            if (!photo || !disc) return null;
            return (
              <div key={cell.photoIndex}>
                {status === "failed" && (
                  // The plain version: the photo over the same box, clipped to the lens's inner circle.
                  // eslint-disable-next-line @next/next/no-img-element -- sized and clipped by the layout, not by the image
                  <img
                    className="pictures__still"
                    src={photo.src}
                    alt=""
                    // Matches the preload in the route, so the photo is fetched once.
                    crossOrigin="anonymous"
                    draggable={false}
                    style={{
                      left: cell.x,
                      top: cell.y,
                      width: cell.width,
                      height: cell.height,
                      clipPath: `circle(${disc.radius}px at ${disc.x - cell.x}px ${disc.y - cell.y}px)`,
                    }}
                  />
                )}
                <button
                  type="button"
                  className="pictures__lens"
                  aria-label={`View ${photo.title || `picture ${cell.photoIndex + 1}`}`}
                  style={{
                    left: disc.x - disc.radius,
                    top: disc.y - disc.radius,
                    width: disc.radius * 2,
                    height: disc.radius * 2,
                  }}
                  onFocus={() => {
                    focused.current = cell.photoIndex;
                    light(previewed);
                  }}
                  onBlur={() => {
                    focused.current = -1;
                    light(previewed);
                  }}
                  onClick={(event) => {
                    // Only the keyboard and assistive technology reach the button; pointers hit the gallery.
                    event.stopPropagation();
                    setSlide(0);
                    setOpened(cell.photoIndex);
                  }}
                />
              </div>
            );
          })}
        </div>

        <div
          ref={vignette}
          className="pictures__vignette"
          style={{
            "--inner": `${shade.inner}%`,
            "--outer": `${shade.outer}%`,
            "--opacity": shade.opacity,
            "--width": shade.width,
            "--height": shade.height,
          }}
        />
      </SceneGrade>

      {previewed >= 0 && (
        <p className="pictures__hint" role="status">
          Tap to view
        </p>
      )}

      {activePhoto && (
        <Lightbox
          images={activeImages}
          index={slide}
          onIndexChange={setSlide}
          onClose={() => setOpened(null)}
          title={activePhoto.title || "Pictures"}
          links={activePhoto.links}
          music={activePhoto.music}
          loop={activeImages.length > 1}
        />
      )}
    </main>
  );
}
