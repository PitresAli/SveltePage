"use client";

import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { Inter, Italiana } from "next/font/google";
import { BackButton } from "./back-button";
import { LightboxLinks } from "./lightbox-links";
import { LightboxMusic } from "./lightbox-music";
import { LoadingLogo } from "./loading-logo";
import type { LightboxLink, LightboxMusic as LightboxMusicData } from "@/lib/lightbox-media";
import "./lightbox.css";

const display = Italiana({ subsets: ["latin"], weight: "400", display: "swap" });
const body = Inter({ subsets: ["latin"], display: "swap" });

export type LightboxImage = {
  src: string;
  /** Small version for the thumbnail strip. Defaults to `src`. */
  thumbnail?: string;
  alt?: string;
  title?: string;
  subtitle?: string;
  description?: string;
  secondaryDescription?: string;
  /** Trusted, already-sanitised HTML (see `renderMarkdownBlock`). */
  bodyHtml?: string;
  links?: readonly LightboxLink[];
  music?: LightboxMusicData | null;
};

type Point = { x: number; y: number };
type Gesture = Point & { panX: number; panY: number; pinched: boolean; distance: number; type: string };
type View = { zoom: number; x: number; y: number };

const REST: View = { zoom: 1, x: 0, y: 0 };

/**
 * The full-screen image viewer every gallery on the site opens: the image on
 * the left, its title and text in a frosted panel on the right (stacked on
 * phones), and a thumbnail strip to move between images.
 *
 * Zoom with the wheel, a pinch, double click or + and −; drag to pan; arrow
 * keys or a swipe change image; Esc or the star closes. The parent owns
 * `index` and mounts this only while the lightbox is open.
 */
export function Lightbox({
  images,
  index,
  onIndexChange,
  onClose,
  title = "Gallery",
  loop = false,
  displayFont = display.style.fontFamily,
  bodyFont = body.style.fontFamily,
  panelWidth = 33,
  mobileStageHeight = 50,
  links = [],
  music = null,
}: {
  images: readonly LightboxImage[];
  index: number;
  onIndexChange?: (index: number) => void;
  onClose: () => void;
  title?: string;
  loop?: boolean;
  displayFont?: string;
  bodyFont?: string;
  /** Text panel width in vw (desktop). */
  panelWidth?: number;
  /** Image stage height in svh (phones). */
  mobileStageHeight?: number;
  links?: readonly LightboxLink[];
  music?: LightboxMusicData | null;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const lastPointer = useRef("mouse");
  const lastTap = useRef<(Point & { time: number }) | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const [view, setView] = useState(REST);
  const [panning, setPanning] = useState(false);
  // The src that finished loading (or failed), so a slow earlier image cannot mark the current one.
  const [settled, setSettled] = useState<{ src: string; failed: boolean } | null>(null);
  const active = images[index];
  const loading = settled?.src !== active?.src;
  const failed = !loading && settled?.failed === true;
  const effectiveLinks = active?.links?.length ? active.links : links;
  const effectiveMusic = active?.music ?? music;
  const hasScrollText = Boolean(
    active?.description ||
      (active?.secondaryDescription && active.secondaryDescription !== active.description) ||
      active?.bodyHtml ||
      effectiveLinks.length > 0,
  );

  /** Keep the zoomed image from being dragged off the stage. */
  function constrain(next: View): View {
    const box = frame.current?.getBoundingClientRect();
    const picture = image.current;
    if (!box || !picture?.naturalWidth) return next;
    const fit = Math.min(box.width / picture.naturalWidth, box.height / picture.naturalHeight);
    const maxX = Math.max(0, (picture.naturalWidth * fit * next.zoom - box.width) / 2);
    const maxY = Math.max(0, (picture.naturalHeight * fit * next.zoom - box.height) / 2);
    return { zoom: next.zoom, x: Math.max(-maxX, Math.min(maxX, next.x)), y: Math.max(-maxY, Math.min(maxY, next.y)) };
  }

  /** Zoom to `factor` × the current zoom (or an absolute `to`), keeping the point under the cursor still. */
  function zoomAt(scale: (zoom: number) => number, clientX?: number, clientY?: number, dx = 0, dy = 0) {
    const box = frame.current?.getBoundingClientRect();
    if (!box) return;
    setView((current) => {
      const x = (clientX ?? box.left + box.width / 2) - box.left - box.width / 2;
      const y = (clientY ?? box.top + box.height / 2) - box.top - box.height / 2;
      const zoom = Math.max(1, Math.min(8, scale(current.zoom)));
      const ratio = zoom / current.zoom;
      return constrain({ zoom, x: x - (x - dx - current.x) * ratio, y: y - (y - dy - current.y) * ratio });
    });
  }

  function resetZoom() {
    setView(REST);
    setPanning(false);
    lastTap.current = null;
    pointers.current.clear();
    gesture.current = null;
  }

  function select(next: number) {
    if (images.length === 0) return;
    const target = loop
      ? ((next % images.length) + images.length) % images.length
      : Math.max(0, Math.min(images.length - 1, next));
    if (target === index) return;
    resetZoom();
    onIndexChange?.(target);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowRight") select(index + 1);
    else if (event.key === "ArrowLeft") select(index - 1);
    else if (event.key === "+" || event.key === "=") zoomAt((zoom) => zoom * 1.3);
    else if (event.key === "-") zoomAt((zoom) => zoom / 1.3);
    else if (event.key === "0") resetZoom();
    else return;
    event.preventDefault();
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || pointers.current.size >= 2) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    lastPointer.current = event.pointerType;
    event.currentTarget.setPointerCapture(event.pointerId);
    const points = [...pointers.current.values()];
    if (points.length === 1) {
      gesture.current = {
        x: event.clientX,
        y: event.clientY,
        panX: view.x,
        panY: view.y,
        pinched: false,
        distance: 0,
        type: event.pointerType,
      };
    } else if (points.length === 2 && gesture.current) {
      gesture.current.pinched = true;
      gesture.current.distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
    }
    setPanning(points.length === 2 || view.zoom > 1);
  }

  function onPointerMove(event: PointerEvent) {
    const current = gesture.current;
    const old = pointers.current.get(event.pointerId);
    if (!current || !old) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = [...pointers.current.values()];
    if (points.length === 2) {
      const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const previous = current.distance;
      if (previous > 0) {
        zoomAt(
          (zoom) => (zoom * distance) / previous,
          (points[0].x + points[1].x) / 2,
          (points[0].y + points[1].y) / 2,
          (event.clientX - old.x) / 2,
          (event.clientY - old.y) / 2,
        );
      }
      current.distance = distance;
    } else if (view.zoom > 1) {
      setView(constrain({ zoom: view.zoom, x: current.panX + event.clientX - current.x, y: current.panY + event.clientY - current.y }));
    }
  }

  function onPointerEnd(event: PointerEvent) {
    if (!pointers.current.delete(event.pointerId)) return;
    const current = gesture.current;
    const [remaining] = [...pointers.current.values()];
    if (remaining && current) {
      // One finger left after a pinch: carry on as a pan from where it is.
      gesture.current = { ...current, ...remaining, panX: view.x, panY: view.y, pinched: true };
      return;
    }
    // A sideways flick with touch or pen, when not zoomed, changes image.
    if (event.type === "pointerup" && current && !current.pinched && current.type !== "mouse") {
      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      const tap = lastTap.current;
      lastTap.current = null;
      if (Math.hypot(dx, dy) < 10) {
        const { clientX: x, clientY: y, timeStamp: time } = event;
        if (tap && time - tap.time < 320 && Math.hypot(x - tap.x, y - tap.y) < 32) {
          if (view.zoom > 1.05) resetZoom();
          else zoomAt(() => 2.5, x, y);
        } else lastTap.current = { x, y, time };
      } else if (view.zoom <= 1.01 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        select(index + (dx < 0 ? 1 : -1));
      }
    } else lastTap.current = null;
    gesture.current = null;
    setPanning(false);
  }

  // Open as a modal dialog, which traps focus and makes the page behind inert; restore focus on close.
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.setAttribute("data-lightbox", "");
    element.showModal();
    element.focus({ preventScroll: true });
    window.addEventListener("resize", resetZoom);
    return () => {
      window.removeEventListener("resize", resetZoom);
      document.body.removeAttribute("data-lightbox");
      element.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const current = dialog.current?.querySelector<HTMLElement>('[aria-current="true"]');
    const strip = current?.parentElement;
    if (current && strip) {
      strip.scrollLeft += current.getBoundingClientRect().left - strip.getBoundingClientRect().left
        - (strip.clientWidth - current.offsetWidth) / 2;
    }
  }, [index]);

  // React's onWheel is passive, and zooming must be able to stop the page from scrolling.
  function onWheel(event: WheelEvent) {
    event.preventDefault();
    const height = frame.current?.clientHeight ?? 1;
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1);
    zoomAt((zoom) => zoom * Math.exp(-Math.max(-100, Math.min(100, delta)) * 0.0035), event.clientX, event.clientY);
  }

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className="lightbox"
      style={{
        "--lightbox-panel-width": `${panelWidth}vw`,
        "--lightbox-mobile-height": `${mobileStageHeight}svh`,
        "--lightbox-display-font": displayFont,
        "--lightbox-body-font": bodyFont,
      }}
      aria-label={`${title} image gallery`}
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="lightbox__back">
        <BackButton onClick={onClose} label="Close" />
      </div>
      <div className="lightbox__stage" data-zoomed={view.zoom > 1} data-panning={panning}>
        <div
          ref={(element) => {
            frame.current = element;
            if (!element) return;
            element.addEventListener("wheel", onWheel, { passive: false });
            return () => {
              frame.current = null;
              element.removeEventListener("wheel", onWheel);
            };
          }}
          className="lightbox__frame"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onLostPointerCapture={onPointerEnd}
          onDoubleClick={(event) => {
            // Touch taps were handled on pointerup. Ignore the synthetic mouse event.
            if (lastPointer.current !== "mouse") return;
            if (view.zoom > 1.05) resetZoom();
            else zoomAt(() => 2.5, event.clientX, event.clientY);
          }}
        >
          {active && (
            // eslint-disable-next-line @next/next/no-img-element -- zoomed and panned by hand; needs the natural size
            <img
              key={active.src}
              ref={image}
              className="lightbox__image"
              src={active.src}
              alt={active.alt ?? `${title}, image ${index + 1}`}
              draggable={false}
              style={{
                transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
                opacity: loading || failed ? 0 : 1,
              }}
              onLoad={() => setSettled({ src: active.src, failed: false })}
              onError={(event) => {
                if (active.thumbnail && event.currentTarget.getAttribute("src") !== active.thumbnail) {
                  event.currentTarget.src = active.thumbnail;
                } else setSettled({ src: active.src, failed: true });
              }}
            />
          )}
          {failed ? (
            <p className="lightbox__status" role="status">
              This image could not be loaded.
            </p>
          ) : (
            loading && (
              <div className="lightbox__status">
                <LoadingLogo label="Loading image" />
              </div>
            )
          )}
        </div>
      </div>
      <div className="lightbox__panel">
        <h2 className="lightbox__title">{active?.title ?? title}</h2>
        {active?.subtitle && <p className="lightbox__subtitle">{active.subtitle}</p>}
        {hasScrollText && (
          <div key={`${index}:${active?.src ?? ""}`} className="lightbox__text">
            {active?.description && <p>{active.description}</p>}
            {active?.secondaryDescription && active.secondaryDescription !== active.description && (
              <p className="lightbox__secondary">{active.secondaryDescription}</p>
            )}
            {active?.bodyHtml && (
              <div className="lightbox__rich" dangerouslySetInnerHTML={{ __html: active.bodyHtml }} />
            )}
            {effectiveLinks.length > 0 && <LightboxLinks links={effectiveLinks} />}
          </div>
        )}
        {(effectiveMusic || images.length > 1) && (
          <div className="lightbox__footer">
            {effectiveMusic && <LightboxMusic music={effectiveMusic} />}
            {images.length > 1 && (
              <div className="lightbox__thumbnails" aria-label="Choose an image">
                {images.map((item, i) => (
                  <button
                    key={`${i}:${item.src}`}
                    type="button"
                    aria-label={`Image ${i + 1}`}
                    aria-current={i === index || undefined}
                    onClick={() => select(i)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- 48px thumbnails of files that may be remote */}
                    <img src={item.thumbnail ?? item.src} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
