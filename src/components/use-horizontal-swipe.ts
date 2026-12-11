"use client";

import { type MouseEvent, type PointerEvent, useRef } from "react";

/** One side-step on release. Leave vertical movement to native scrolling (touch-action: pan-y). */
export function useHorizontalSwipe(
  step: (direction: number) => void,
  { distance = 44, onTap }: { distance?: number; onTap?: (event: PointerEvent) => void } = {},
) {
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const swiped = useRef(false);

  return {
    onPointerDown(event: PointerEvent) {
      swiped.current = false;
      start.current = event.isPrimary && event.pointerType !== "mouse"
        ? { id: event.pointerId, x: event.clientX, y: event.clientY }
        : null;
    },
    onPointerCancel() {
      start.current = null;
    },
    onPointerUp(event: PointerEvent) {
      const point = start.current;
      start.current = null;
      if (!point || point.id !== event.pointerId) return;
      const dx = event.clientX - point.x;
      const dy = event.clientY - point.y;
      // Chrome may suppress the next click after a quick fling. An unmoved finger is still a tap.
      if (onTap && Math.hypot(dx, dy) < 10) {
        onTap(event);
        return;
      }
      if (Math.abs(dx) < distance || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      swiped.current = true;
      step(dx < 0 ? 1 : -1);
    },
    onClickCapture(event: MouseEvent) {
      // Ignore the synthetic click following a swipe. Keyboard activation has no click count.
      if (!swiped.current || !event.detail) return;
      swiped.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
