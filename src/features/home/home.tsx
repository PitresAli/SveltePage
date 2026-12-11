"use client";

import { useEffect, useRef, useState } from "react";
import { SiteLink, useNavigation, usePageReady } from "@/components/navigation";
import { SceneGrade } from "@/components/scene-grade";
import { Toolbox } from "@/components/toolbox";
import { type HomeCorner, homeContent } from "@/lib/content";
import { eclipse, useEclipse } from "@/lib/eclipse";
import { ticker } from "@/lib/render/ticker";
import { useSettings } from "@/lib/toolbox/settings";
import { homeGrade, homeSettings, homeToolbox } from "./settings";
import "./home.css";

const corners = homeContent.corners;
const isTop = (corner: HomeCorner) => corner.id === "TL" || corner.id === "TR";

/** The alpha channel of a corner highlight, so only its visible pixels count as the hit area. */
type HitMap = { alpha: Uint8ClampedArray; width: number; height: number };

async function loadHitMap(src: string): Promise<HitMap> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is unavailable");
  context.drawImage(image, 0, 0);
  return { alpha: context.getImageData(0, 0, image.width, image.height).data, width: image.width, height: image.height };
}

/**
 * The front door: the eclipse in the middle of a black screen, and four
 * destinations hidden in the corners around it. Moving the pointer over a
 * corner lights its highlight and shows the destination's name above or below
 * the eclipse; a click (or tap) goes there. Without a hovering pointer the
 * four names sit in the screen corners as plain links, which is also how
 * keyboard users reach them.
 */
export function Home() {
  const { navigate } = useNavigation();
  const theme = useEclipse();
  const settings = useSettings(homeSettings);
  const [loaded, setLoaded] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [clicked, setClicked] = useState<string | null>(null);
  const touch = useRef<{ id: number; x: number; y: number } | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const eclipseEl = useRef<HTMLDivElement>(null);
  const cornerEls = useRef(new Map<string, HTMLDivElement>());
  const hitMaps = useRef(new Map<string, HitMap>());
  // Where each corner's glow is and where it is heading, in the highlight image's own pixels.
  const glows = useRef(new Map<string, { x: number; y: number; targetX: number; targetY: number }>());

  usePageReady(loaded);

  // Next.js keeps this page mounted, hidden, after you leave it. Clear what was lit on the
  // way out, so coming back starts fresh and the corners can be clicked again.
  useEffect(
    () => () => {
      setClicked(null);
      setHovered(null);
    },
    [],
  );

  // Returning home shows a different eclipse, unless that is switched off in the toolbox.
  useEffect(() => {
    if (!homeSettings.get().eclipse.cycle) eclipse.select(0);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(any-hover: none)").matches) return;
    let cancelled = false;
    for (const corner of corners) {
      loadHitMap(corner.src)
        .then((map) => !cancelled && hitMaps.current.set(corner.id, map))
        .catch(() => { if (!cancelled) setUnavailable(true); });
    }
    return () => {
      cancelled = true;
    };
  }, []);

  /** The corner whose visible pixels are under the point, if any. Also aims that corner's glow. */
  function cornerAt(clientX: number, clientY: number) {
    for (const corner of corners) {
      const element = cornerEls.current.get(corner.id);
      const map = hitMaps.current.get(corner.id);
      if (!element || !map) continue;
      const rect = element.getBoundingClientRect();
      const x = Math.floor((clientX - rect.left) * map.width / rect.width);
      const y = Math.floor((clientY - rect.top) * map.height / rect.height);
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
      if (map.alpha[(y * map.width + x) * 4 + 3] <= 20) continue;
      const glow = glows.current.get(corner.id);
      if (glow) Object.assign(glow, { targetX: x, targetY: y });
      else glows.current.set(corner.id, { x, y, targetX: x, targetY: y });
      return corner;
    }
    return null;
  }

  // The centre is neutral. Slide back into it to cancel before lifting a finger.
  function explore(x: number, y: number) {
    const box = eclipseEl.current?.getBoundingClientRect();
    if (!box) return;
    eclipseEl.current?.style.setProperty("--glow-x", x - box.left + "px");
    eclipseEl.current?.style.setProperty("--glow-y", y - box.top + "px");
    const dx = x - box.left - box.width / 2;
    const dy = y - box.top - box.height / 2;
    const id = (dy < 0 ? "T" : "B") + (dx < 0 ? "L" : "R");
    const corner = Math.abs(dx) > 12 && Math.abs(dy) > 12 && Math.hypot(dx, dy) > 46
      ? corners.find((item) => item.id === id) : undefined;
    setHovered(corner?.id ?? null);
    const el = corner && cornerEls.current.get(id);
    if (el) {
      const bounds = el.getBoundingClientRect();
      const targetX = Math.max(0, Math.min(1, (x - bounds.left) / bounds.width)) * el.offsetWidth;
      const targetY = Math.max(0, Math.min(1, (y - bounds.top) / bounds.height)) * el.offsetHeight;
      glows.current.set(id, { x: targetX, y: targetY, targetX, targetY });
      el.style.setProperty("--glow-x", targetX + "px");
      el.style.setProperty("--glow-y", targetY + "px");
    }
    return corner;
  }

  function go(corner: HomeCorner) {
    if (clicked) return;
    setClicked(corner.id);
    navigate(corner.route);
  }

  useEffect(() => {
    function onPointerMove(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      setHovered(cornerAt(event.clientX, event.clientY)?.id ?? null);
      const box = eclipseEl.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      box.style.setProperty("--glow-x", `${event.clientX - rect.left}px`);
      box.style.setProperty("--glow-y", `${event.clientY - rect.top}px`);
    }
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  // Ease each corner's glow toward the pointer while a corner is lit.
  useEffect(() => {
    if (!hovered || touch.current) return;
    return ticker.add("home-glow", ({ delta }) => {
      const ease = 1 - Math.exp(-delta / 90);
      for (const [id, glow] of glows.current) {
        if (id !== hovered) continue;
        glow.x += (glow.targetX - glow.x) * ease;
        glow.y += (glow.targetY - glow.y) * ease;
        const element = cornerEls.current.get(id);
        element?.style.setProperty("--glow-x", `${glow.x}px`);
        element?.style.setProperty("--glow-y", `${glow.y}px`);
      }
    });
  }, [hovered]);

  const lit = clicked ?? hovered;
  const { eclipse: eclipseSettings, corners: cornerSettings, labels } = settings;

  return (
    <main
      className="home"
      data-lit={lit !== null}
      data-fallback={unavailable}
      style={{
        "--eclipse-size": `${eclipseSettings.size}px`,
        "--eclipse-glow": eclipseSettings.glow,
        "--eclipse-glow-radius": `${eclipseSettings.glowRadius}px`,
        "--corner-scale": cornerSettings.scale,
        "--corner-fade": `${cornerSettings.fade}ms`,
        "--label-size": labels.size,
        "--label-gap": `${labels.gap}rem`,
        "--label-fade": `${labels.fade}ms`,
      }}
      onClick={(event) => {
        if (event.defaultPrevented || (event.target as Element).closest("a, button, .toolbox")) return;
        if ("pointerType" in event.nativeEvent && event.nativeEvent.pointerType === "touch") return;
        if (window.matchMedia("(any-hover: none)").matches) return;
        const corner = cornerAt(event.clientX, event.clientY);
        if (corner) go(corner);
      }}
    >
      <h1 className="sr-only">Pitres — portfolio</h1>
      <Toolbox title="Home toolbox" settings={homeToolbox} />

      <SceneGrade settings={homeGrade} className="home__scene">
        <div
          className="home__explore"
          aria-hidden="true"
          onPointerDown={(event) => {
            if (event.pointerType !== "touch") return;
            if (!event.isPrimary) {
              touch.current = null;
              setHovered(null);
              return;
            }
            event.currentTarget.setPointerCapture(event.pointerId);
            touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
            explore(event.clientX, event.clientY);
          }}
          onPointerMove={(event) => {
            if (touch.current?.id === event.pointerId) explore(event.clientX, event.clientY);
          }}
          onPointerUp={(event) => {
            const start = touch.current;
            if (start?.id !== event.pointerId) return;
            const corner = explore(event.clientX, event.clientY);
            touch.current = null;
            setHovered(null);
            if (corner && Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 32) go(corner);
          }}
          onLostPointerCapture={() => {
            touch.current = null;
            setHovered(null);
          }}
        />
        <div className="home__centre" data-loaded={loaded}>
          {labels.curved ? (
            <svg className="home__curved" viewBox="-500 -500 1000 1000" aria-hidden="true">
              <defs>
                <path id="home-top-path" d="M -320 -50 A 320 200 0 0 1 320 -50" />
                {/* Drawn the other way round so the text stays upright. */}
                <path id="home-bottom-path" d="M -320 50 A 320 200 0 0 0 320 50" />
              </defs>
              {corners.map((corner) => (
                <text
                  key={corner.id}
                  className="home__curved-label"
                  data-shown={lit === corner.id}
                  dominantBaseline={isTop(corner) ? "text-after-edge" : "text-before-edge"}
                >
                  <textPath
                    href={isTop(corner) ? "#home-top-path" : "#home-bottom-path"}
                    startOffset="50%"
                    textAnchor="middle"
                  >
                    {corner.label}
                  </textPath>
                </text>
              ))}
            </svg>
          ) : (
            corners.map((corner) => (
              <p
                key={corner.id}
                className="home__label"
                data-side={isTop(corner) ? "top" : "bottom"}
                data-shown={lit === corner.id}
                aria-hidden="true"
              >
                {corner.label}
              </p>
            ))
          )}

          <div ref={eclipseEl} className="home__eclipse">
            {/* eslint-disable-next-line @next/next/no-img-element -- the same file is reused as the glow's CSS mask */}
            <img
              ref={(image) => {
                // A cached image may have finished loading before React attached onLoad.
                if (image?.complete) {
                  setLoaded(true);
                  if (!image.naturalWidth) setUnavailable(true);
                }
              }}
              src={theme.src}
              alt="Eclipse"
              draggable={false}
              onLoad={() => setLoaded(true)}
              onError={() => { setLoaded(true); setUnavailable(true); }}
            />
            <div className="home__eclipse-glow" style={{ maskImage: `url(${theme.src})` }} />
          </div>
        </div>

        {corners.map((corner) => (
          <div
            key={corner.id}
            ref={(element) => {
              if (element) cornerEls.current.set(corner.id, element);
              return () => {
                cornerEls.current.delete(corner.id);
              };
            }}
            className="home__corner"
            data-corner={corner.id}
            data-lit={lit === corner.id}
            style={{
              opacity: lit === corner.id ? cornerSettings.opacity * theme.opacity : 0,
              "--glow-radius": `${(theme.glowSize * cornerSettings.glow) / cornerSettings.scale}px`,
              "--glow-colour": theme.glowColor,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- hit-tested pixel for pixel, and reused as a CSS mask */}
            <img
              src={corner.src}
              alt=""
              draggable={false}
              style={{
                filter: theme.filter,
                maskImage: `radial-gradient(circle at ${corner.maskOrigin}, black 10%, transparent ${theme.maskStop})`,
              }}
            />
            <div className="home__corner-glow" style={{ maskImage: `url(${corner.src})` }} />
          </div>
        ))}
      </SceneGrade>

      <nav className="home__nav" aria-label="Primary navigation">
        {corners.map((corner) => (
          <SiteLink
            key={corner.id}
            href={corner.route}
            data-corner={corner.id}
            onFocus={() => setHovered(corner.id)}
            onBlur={() => setHovered(null)}
            onPointerDown={() => setHovered(corner.id)}
            onPointerCancel={() => setHovered(null)}
            onClick={(event) => {
              if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) setClicked(corner.id);
            }}
          >
            {corner.label}
          </SiteLink>
        ))}
      </nav>
    </main>
  );
}
