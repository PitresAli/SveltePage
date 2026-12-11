import { type RefObject, useEffect, useRef, useState } from "react";

// Quiet period that marks the end of a gesture. Short, so that stopping and
// scrolling again responds immediately.
const GESTURE_GAP = 140;

// Hard ceiling on how long a single gesture can suppress further steps.
// Without it, continuous scrolling (or a long momentum tail) keeps pushing
// the release out and the page stops responding entirely.
const MAX_LOCK = 800;

const PAGE = ".about__para";

/**
 * How far a page's text is taller than its slot, in pixels. The breathing
 * space above and below the text does not count: a paragraph that only
 * overflows by its padding is all on screen, and making the reader scroll
 * through a few pixels of nothing would swallow the swipe meant to turn the page.
 */
function excess(page: Element) {
  const text = page.querySelector("p");
  const style = text && getComputedStyle(text);
  const padding = style ? parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) : 0;
  return page.scrollHeight - page.clientHeight - padding;
}

/** The page's own text can still scroll in the direction of `delta`. */
function canScroll(page: Element | null | undefined, delta: number) {
  if (!page) return false;
  // Overflowing is not the same as scrollable: only yield to an element that really scrolls.
  if (!/(auto|scroll)/.test(getComputedStyle(page).overflowY)) return false;
  if (excess(page) <= 0) return false;
  return delta > 0 ? page.scrollHeight - page.clientHeight - page.scrollTop > 2 : page.scrollTop > 2;
}

/**
 * Paging for the essay: one gesture moves exactly one paragraph, whatever its
 * size. The page itself never scrolls; advancing is driven by the input, not
 * by a scroll position, so a long fling and a short nudge do the same thing
 * and a half-scroll cannot leave the reader between two paragraphs. A
 * paragraph too tall for the screen scrolls inside itself first.
 *
 * `stage` is the element holding the `.about__para` pages. Returns the active
 * page and a function to jump to one.
 */
export function usePaging(count: number, stage: RefObject<HTMLElement | null>) {
  const [active, setActive] = useState(0);
  const current = useRef(0);

  // The jump lives inside the effect with the gesture state; this is how the dots reach it.
  const jump = useRef<(index: number) => void>(() => {});

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const pages = element.querySelectorAll(PAGE);

    function goTo(index: number) {
      const next = Math.max(0, Math.min(count - 1, index));
      const direction = next - current.current;
      if (direction === 0) return false;
      current.current = next;
      setActive(next);
      // Text that fits sits centred. Text that scrolls starts at its top, or at
      // its end when going back, where reading left off.
      const reset = () => {
        const page = pages[next];
        const range = page.scrollHeight - page.clientHeight;
        page.scrollTop = excess(page) <= 0 ? range / 2 : direction < 0 ? range : 0;
      };
      reset();
      setTimeout(reset, 10);
      return true;
    }
    jump.current = goTo;
    const step = (direction: number) => goTo(current.current + direction);

    let locked = false;
    let lockedAt = 0;
    let peak = 0;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;

    // True once a gesture has been used to scroll a paragraph's own text.
    // That gesture then belongs to the paragraph for its whole duration;
    // without this, one long scroll runs the text to its end and keeps
    // going straight into the next paragraph.
    let innerClaimed = false;

    const inToolbox = (target: EventTarget | null) => target instanceof Element && target.closest(".toolbox") !== null;

    function armRelease() {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        locked = false;
        peak = 0;
        innerClaimed = false;
      }, GESTURE_GAP);
    }

    /**
     * Advance one paragraph, but only if this input begins a new gesture.
     *
     * The lock is released two ways: shortly after input stops, and
     * unconditionally once MAX_LOCK has elapsed. With only the first, a
     * momentum tail (or someone simply scrolling continuously) keeps
     * renewing the lock forever and the page stops responding.
     */
    function tryStep(direction: number, momentum = false) {
      const now = performance.now();
      if (locked) {
        // A decaying tail is the tail of the gesture already counted, so it
        // never earns another step however long it runs. Steady or rising
        // input is the reader still scrolling, and that does get through
        // once the ceiling lapses.
        if (momentum || now - lockedAt < MAX_LOCK) {
          armRelease();
          return false;
        }
      }
      locked = true;
      lockedAt = now;
      armRelease();
      return step(direction);
    }

    const pageUnder = (target: EventTarget | null) => (target instanceof Element ? target.closest(PAGE) : null);

    function onWheel(event: WheelEvent) {
      // Ctrl + wheel is the browser's zoom (and a trackpad pinch).
      if (inToolbox(event.target) || event.ctrlKey) return;

      if (canScroll(pageUnder(event.target), event.deltaY)) {
        // Hand this gesture to the paragraph's own scrolling and mark it
        // claimed, so reaching the end of the text mid-gesture does not
        // spill over into a page change.
        innerClaimed = true;
        armRelease();
        return;
      }

      event.preventDefault();

      if (innerClaimed) {
        // Same gesture that was reading the text: it stops here. The reader
        // has to lift off and scroll again to move on.
        armRelease();
        return;
      }

      const size = Math.abs(event.deltaY);
      if (size < 0.5) return;
      // Measured against the gesture's peak, not the previous event: momentum
      // decays gradually, so a per-event comparison reads as "steady" and
      // lets a single flick step twice.
      peak = Math.max(peak, size);
      tryStep(Math.sign(event.deltaY), size < peak * 0.8);
    }

    let touchX = 0;
    let touchY: number | null = null;
    // When this touch last turned the page. A finger resting on the glass
    // drifts, and without this a pause followed by a few pixels of drift
    // would count as a new gesture and turn the page again.
    let touchSteppedAt = -Infinity;

    function onTouchStart(event: TouchEvent) {
      if (inToolbox(event.target)) return;
      touchX = event.touches[0]?.clientX ?? 0;
      touchY = event.touches.length === 1 ? event.touches[0].clientY : null;
      touchSteppedAt = -Infinity;
    }

    function onTouchMove(event: TouchEvent) {
      const touch = event.touches[0];
      if (touchY === null || !touch || inToolbox(event.target)) return;
      const dy = touchY - touch.clientY;
      const dx = touchX - touch.clientX;
      if (event.touches.length !== 1 || (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy))) {
        touchY = null;
        return;
      }

      if (canScroll(pageUnder(event.target), dy)) {
        innerClaimed = true;
        armRelease();
        touchY = touch.clientY;
        return;
      }
      if (event.cancelable) event.preventDefault();

      // A swipe that was reading the text keeps belonging to it until the
      // finger lifts, so running out of text mid-swipe cannot page.
      if (innerClaimed) return;

      if (Math.abs(dy) < 30 || performance.now() - touchSteppedAt < MAX_LOCK) return;
      // Re-baseline on a successful step so a long drag can advance again
      // once the lock lapses, instead of measuring from first contact.
      if (tryStep(Math.sign(dy))) {
        touchY = touch.clientY;
        touchSteppedAt = performance.now();
      }
    }

    function onTouchEnd() {
      touchY = null;
      innerClaimed = false;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target : null;
      // Typing in a field, or anywhere in the toolbox, is not paging.
      if (target?.closest("input, textarea, select, [contenteditable], .toolbox")) return;

      let direction = 0;
      if (event.key === "ArrowDown" || event.key === "PageDown" || event.key === "ArrowRight") direction = 1;
      else if (event.key === "ArrowUp" || event.key === "PageUp" || event.key === "ArrowLeft") direction = -1;
      // Space on a focused button presses the button.
      else if (event.key === " " && !target?.closest("button, a")) direction = event.shiftKey ? -1 : 1;
      else if (event.key === "Home") direction = -count;
      else if (event.key === "End") direction = count;
      else return;

      event.preventDefault();
      // The keyboard's version of scrolling a tall paragraph before leaving it.
      const page = pages[current.current];
      if (Math.abs(direction) === 1 && canScroll(page, direction)) {
        page.scrollBy({ top: direction * page.clientHeight * 0.7, behavior: "smooth" });
      } else {
        step(direction);
      }
    }

    // A paragraph that fits (give or take its padding) is kept centred as the screen changes shape.
    const centre = new ResizeObserver(() => {
      const page = pages[current.current];
      if (excess(page) <= 0) page.scrollTop = (page.scrollHeight - page.clientHeight) / 2;
    });
    centre.observe(element);

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    window.addEventListener("keydown", onKeyDown);

    return () => {
      clearTimeout(idleTimer);
      centre.disconnect();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [count, stage]);

  return { active, goTo: (index: number) => jump.current(index) };
}
