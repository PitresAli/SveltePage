"use client";

import { type MouseEvent, type PointerEvent, useId, useRef, useState } from "react";
import { useEclipse } from "@/lib/eclipse";
import { useNavigation } from "./navigation";

// The four-point star, in the coordinates of the original artwork.
const STAR =
  "M2853.906,924.005C3039.147,924.005 3180.89,911.687 3180.89,698.589C3180.89,911.687 3322.633,924.005 3507.874,924.005C3322.633,924.005 3180.89,936.323 3180.89,1149.421C3180.89,936.323 3039.147,924.005 2853.906,924.005ZM2958.856,924.005C2983.748,925.884 3007.195,928.904 3028.855,933.715C3079.61,944.989 3120.616,966.098 3147.709,1005.061C3164.399,1029.064 3175.821,1059.892 3180.89,1099.496C3185.959,1059.892 3197.381,1029.064 3214.072,1005.061C3241.164,966.098 3282.171,944.989 3332.925,933.715C3354.586,928.904 3378.032,925.884 3402.924,924.005C3378.032,922.126 3354.586,919.106 3332.925,914.295C3282.171,903.021 3241.164,881.912 3214.072,842.949C3197.381,818.945 3185.959,788.118 3180.89,748.514C3175.821,788.118 3164.399,818.945 3147.709,842.949C3120.616,881.912 3079.61,903.021 3028.855,914.295C3007.195,919.106 2983.748,922.126 2958.856,924.005Z";
const STAR_TRANSFORM = "translate(-14.818073 -49.0428) matrix(0.336964 0 0 0.336964 -946.846873 -186.356771)";

/**
 * The star that leads back. With `onClick` it acts as a button (closing a
 * lightbox, say); otherwise it navigates to `href` behind the page cover.
 * On hover the outline takes the current eclipse's colour, a glint follows
 * the pointer and a ripple runs once.
 */
export function BackButton({
  href = "/",
  onClick,
  label = "Back",
  rippleOpacity = 1,
}: {
  href?: string;
  onClick?: () => void;
  label?: string;
  rippleOpacity?: number;
}) {
  const id = useId();
  const { navigate } = useNavigation();
  const theme = useEclipse().glowColor.replace(/[\d.]+\)$/, "1)");
  const glint = useRef<SVGRadialGradientElement>(null);
  const [hovered, setHovered] = useState(false);
  const [ripple, setRipple] = useState(0);

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(href);
  }

  function handleMove(event: MouseEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    glint.current?.setAttribute("cx", String((event.clientX - rect.left) / rect.width));
    glint.current?.setAttribute("cy", String((event.clientY - rect.top) / rect.height));
  }

  const props = {
    className: "back-button",
    "data-hovered": hovered,
    "aria-label": label,
    onPointerMove: handleMove,
    onPointerEnter: (event: PointerEvent<HTMLElement>) => {
      handleMove(event);
      setHovered(true);
      setRipple((count) => count + 1);
    },
    onPointerLeave: () => setHovered(false),
    onPointerCancel: () => setHovered(false),
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType === "touch") setHovered(false);
    },
  };

  const star = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- a tiny decorative PNG, drawn at a fixed size */}
      <img src="/images/Back.png" alt="" draggable={false} className="back-button__image" />
      <svg className="back-button__outline" viewBox="0 0 221 152" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id={`${id}-glint`} ref={glint} r="40%">
            <stop offset="0%" stopColor={theme} />
            <stop offset="60%" stopColor="#cccccc" />
            <stop offset="100%" stopColor="#999999" />
          </radialGradient>
          <mask id={`${id}-mask`}>
            <path d={STAR} transform={STAR_TRANSFORM} stroke="white" strokeWidth="4" fill="white" />
          </mask>
        </defs>
        <path
          d={STAR}
          transform={STAR_TRANSFORM}
          stroke={hovered ? theme : "#999999"}
          strokeWidth="2.5"
          className="back-button__stroke"
        />
        <rect
          width="100%"
          height="100%"
          fill={`url(#${id}-glint)`}
          mask={`url(#${id}-mask)`}
          opacity={hovered ? 1 : 0}
          className="back-button__stroke"
        />
        {ripple > 0 && (
          <g key={ripple} transform={STAR_TRANSFORM} opacity={rippleOpacity}>
            <path d={STAR} stroke={theme} strokeWidth="4" className="back-button__ripple" />
          </g>
        )}
      </svg>
    </>
  );
  return onClick ? (
    <button {...props} type="button" onClick={onClick}>{star}</button>
  ) : (
    <a {...props} href={href} onClick={handleClick}>{star}</a>
  );
}
