"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  type ComponentProps,
  createContext,
  type MouseEvent,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { eclipse } from "@/lib/eclipse";
import { getDevice } from "@/lib/render/device";
import { LoadingLogo } from "./loading-logo";

/**
 * One navigation rhythm everywhere: the page fades to black (400 ms), the
 * route swaps behind it, black holds until the new page says its first frame
 * is ready (plus 100 ms), then a soft 900 ms reveal. Keep the durations in
 * sync with the `.navigation-cover` rules in globals.css.
 *
 * Pages take part with two things: `<SiteLink>` (or `useNavigation().navigate`)
 * instead of a bare link, and `usePageReady(ready)` if they have something
 * heavy to finish before being shown.
 */
const COVER_MS = 400;
const HOLD_MS = 100;
const REVEAL_MS = 900;
/** A page that never reports ready is revealed anyway after this long. */
const READY_TIMEOUT_MS = 5000;

/** covered: black, waiting for the page. revealing: fading out. clear: page fully visible. */
type Phase = "covering" | "covered" | "revealing" | "clear";

type Navigation = {
  /** Go to `href` behind the cover. */
  navigate(href: string): void;
  /** True from the start of the cover until the reveal starts. */
  covered: boolean;
  /** Register something the reveal must wait for. Returns the release. */
  hold(): () => void;
};

const NavigationContext = createContext<Navigation | null>(null);

export function useNavigation() {
  const navigation = use(NavigationContext);
  if (!navigation) throw new Error("useNavigation needs <NavigationProvider>");
  return navigation;
}

/**
 * Keep the navigation cover up until `ready` is true, so a page is never
 * revealed with a half-built first frame.
 */
export function usePageReady(ready: boolean) {
  const { hold } = useNavigation();
  useEffect(() => {
    if (!ready) return hold();
  }, [ready, hold]);
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/** Moving between ARGO's own pages keeps its world on screen, so there is nothing to cover. */
const staysInsideArgo = (from: string, to: string) =>
  from.startsWith("/projects/argo") && to.startsWith("/projects/argo");

export function NavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  // Every visit starts behind the cover, as the original site did.
  const [phase, setPhase] = useState<Phase>("covered");
  const [initial, setInitial] = useState(true);
  const holds = useRef(0);
  const released = useRef<(() => void) | null>(null);
  const shown = useRef<string | null>(null);
  const back = useRef("/");
  const pending = useRef<number | undefined>(undefined);
  const transition = useRef(0);

  const hold = useCallback(() => {
    holds.current++;
    let done = false;
    return () => {
      if (done) return;
      done = true;
      if (--holds.current === 0) released.current?.();
    };
  }, []);

  const navigate = useCallback(
    (href: string) => {
      const target = new URL(href, window.location.href);
      if (target.origin !== window.location.origin) return window.location.assign(href);
      window.clearTimeout(pending.current);
      if (target.pathname === window.location.pathname) {
        transition.current++;
        setPhase("clear");
        return router.push(href);
      }
      if (staysInsideArgo(window.location.pathname, target.pathname)) {
        return router.push(href);
      }
      transition.current++;
      back.current = window.location.pathname;
      setPhase("covering");
      pending.current = window.setTimeout(() => {
        if (target.pathname === "/") eclipse.randomize();
        setPhase("covered");
        router.push(href);
      }, getDevice().reducedMotion ? 0 : COVER_MS);
    },
    [router],
  );

  // A new pathname is on screen (first load, our own navigation, or the
  // browser's back button): wait for it to be ready, then reveal it.
  useEffect(() => {
    const previous = shown.current;
    shown.current = pathname;
    // React re-runs effects in development; the same pathname twice is not a move inside ARGO.
    if (previous !== null && previous !== pathname && staysInsideArgo(previous, pathname)) return;
    const visit = ++transition.current;
    let cancelled = false;
    window.clearTimeout(pending.current);

    (async () => {
      setPhase("covered");
      // Two frames so the new page has mounted and registered its holds.
      await nextFrame();
      await nextFrame();
      if (cancelled || visit !== transition.current) return;
      if (holds.current > 0) {
        await Promise.race([new Promise<void>((resolve) => (released.current = resolve)), wait(READY_TIMEOUT_MS)]);
        if (cancelled || visit !== transition.current) return;
        released.current = null;
      }
      if (!getDevice().reducedMotion) await wait(HOLD_MS);
      if (cancelled || visit !== transition.current) return;
      setPhase("revealing");
      if (!getDevice().reducedMotion) await wait(REVEAL_MS);
      if (cancelled || visit !== transition.current) return;
      setPhase("clear");
      setInitial(false);
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(pending.current);
      released.current?.();
      released.current = null;
    };
  }, [pathname]);

  const covered = phase === "covered" || phase === "covering";
  const value = useMemo(() => ({ navigate, covered, hold }), [navigate, covered, hold]);

  return (
    <NavigationContext value={value}>
      {children}
      {phase !== "clear" && (
        <div className="navigation-cover" data-phase={phase} data-initial={initial} aria-live="polite">
          <div className="navigation-cover__screen" />
          <button type="button" className="navigation-cover__logo" aria-label="Back" onClick={() => navigate(back.current)}>
            <LoadingLogo decorative />
          </button>
        </div>
      )}
    </NavigationContext>
  );
}

/** A link that navigates behind the cover. Modified clicks (new tab and so on) behave as usual. */
export function SiteLink({ href, onClick, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const { navigate } = useNavigation();
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    navigate(href);
  }
  return <Link href={href} onClick={handleClick} {...props} />;
}
