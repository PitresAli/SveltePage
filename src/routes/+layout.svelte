<script module>
  // Shared state for font experimentation
  import { writable } from "svelte/store";
  export const fontState = writable({
    family: "'NeueMetana', sans-serif",
    scale: 0.8,
    tracking: 0.7,
    curvedMode: false,
    weight: 495,
  });
</script>

<script>
  import favicon from "$lib/assets/favicon.svg";
  import { onNavigate, afterNavigate, goto } from "$app/navigation";
  import { tick } from "svelte";
  import "../app.css";

  import { injectAnalytics } from "@vercel/analytics/sveltekit";
  import { dev } from "$app/environment";
  import { eclipseState } from "$lib/state.svelte.js";
  import PageNavigationLoader from "$lib/components/PageNavigationLoader.svelte";

  // Vercel serves analytics from a same-origin endpoint in production. Its
  // development helper is external and conflicts with this site's CSP, so do
  // not inject it locally (and never inject the tracker twice).
  if (!dev) injectAnalytics();

  let { children } = $props();

  // One navigation rhythm everywhere: 400ms cover, route load, 300ms black hold,
  // then a soft 900ms reveal. Keep these values in sync with the loader CSS.
  const COVER_DURATION = 400;
  const REVEAL_DURATION = 900;
  const MINIMUM_BLACK_SCREEN = 300;
  let revealNavigation = $state(false);
  let showNavigationLoader = $state(true);
  let initialNavigation = $state(true);
  let concealDestination = $state(true);
  let revealDestination = $state(false);
  let navigationBackHref = $state("/");

  const wait = (duration) => new Promise((resolve) => setTimeout(resolve, duration));

  // GPU/image-heavy routes can opt into the same transition without revealing
  // a half-built first frame. Put data-navigation-ready on the route root and
  // dispatch `sveltepage:ready` after its first complete renderable frame.
  async function waitForDestinationFrame() {
    const routeRoot = document.querySelector("[data-navigation-ready]");
    if (!routeRoot || routeRoot.getAttribute("data-navigation-ready") === "true") return;
    await new Promise((resolve) => {
      const finish = () => {
        clearTimeout(timeout);
        document.removeEventListener("sveltepage:ready", finish);
        resolve();
      };
      const timeout = setTimeout(finish, 5000);
      document.addEventListener("sveltepage:ready", finish, { once: true });
      if (routeRoot.getAttribute("data-navigation-ready") === "true") finish();
    });
  }

  // Navigation is intentionally coordinated here, not in individual routes. The
  // fade-out finishes before SvelteKit swaps pages; the loader remains until the
  // destination navigation completes, then holds black briefly before fading in.
  onNavigate(async (navigation) => {
    if (!navigation.to) return;

    const fromPath = navigation.from?.url?.pathname ?? "";
    const toPath = navigation.to.url.pathname;
    const staysInsideArgo = fromPath.startsWith("/projects/argo") && toPath.startsWith("/projects/argo");
    if (staysInsideArgo) return;

    revealNavigation = false;
    revealDestination = false;
    if (!initialNavigation) concealDestination = false;
    showNavigationLoader = true;
    document.documentElement.dataset.navigationCovered = 'true';
    navigationBackHref = navigation.from?.url?.pathname || "/";
    await tick();
    await wait(COVER_DURATION);
    concealDestination = true;

    const isBackToHome =
      navigation.to?.route.id === "/" && navigation.from?.route.id !== "/";
    if (isBackToHome) {
      eclipseState.randomize();
    }

  });

  // The destination is mounted by this point. Using afterNavigate avoids waiting
  // on navigation.complete from inside its own lifecycle (which can hang on data-heavy routes).
  afterNavigate(async () => {
    if (!showNavigationLoader) return;
    await tick();
    await waitForDestinationFrame();
    await wait(MINIMUM_BLACK_SCREEN);
    revealNavigation = true;
    concealDestination = false;
    revealDestination = true;
    await wait(REVEAL_DURATION);
    showNavigationLoader = false;
    initialNavigation = false;
    revealDestination = false;
    await tick();
    delete document.documentElement.dataset.navigationCovered;
    document.dispatchEvent(new CustomEvent('sveltepage:uncovered'));
  });

  function handleLoaderBack() {
    // This remains available while the destination is still behind the loader.
    goto(navigationBackHref);
  }

  let showFontControls = $state(false);
  let currentFontState = $state({
    family: "'NeueMetana', sans-serif",
    scale: 0.8,
    tracking: 0.7,
    curvedMode: false,
    weight: 495,
  });

  fontState.subscribe((v) => (currentFontState = v));

  let scrollPercent = $state(0);

  import { onMount } from "svelte";
  onMount(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          const scrollY = window.scrollY;
          const winHeight = window.innerHeight;
          const docHeight = document.documentElement.scrollHeight;
          scrollPercent = docHeight > winHeight ? (scrollY / (docHeight - winHeight)) * 100 : 0;
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  });
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link
    href="https://fonts.googleapis.com/css2?family=Italiana&family=Inter:wght@300;400;500;600&family=Gruppo&family=Zen+Kaku+Gothic+Antique&family=Aboreto&family=Fahkwang&family=Syne:wght@400;600;700&family=Space+Grotesk:wght@300;400;500;600&display=swap"
    rel="stylesheet"
  />
  <link
    href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,200,0,-25&icon_names=keyboard_arrow_down,keyboard_arrow_left,keyboard_arrow_right,keyboard_arrow_up&display=block"
    rel="stylesheet"
  />
</svelte:head>

<div
  style="--heading-font: {currentFontState.family}; --heading-scale: {currentFontState.scale}; --heading-tracking: {currentFontState.tracking}; --heading-weight: {currentFontState.weight}; display: contents;"
>
  <main class="min-h-screen bg-black w-full page-main" class:destination-concealed={concealDestination} class:destination-revealing={revealDestination}>
    <div class="scroll-progress-container">
      <div class="scroll-progress-line" style="width: {scrollPercent}%;"></div>
    </div>
    {@render children()}
  </main>
</div>

{#if showNavigationLoader}
  <PageNavigationLoader
    revealing={revealNavigation}
    initial={initialNavigation}
    onBack={handleLoaderBack}
  />
{/if}

<style>
  :global(html) {
    background: black;
  }

  /* Same reasoning as body: clip horizontally without becoming a scrollport. */
  .page-main {
    overflow-x: clip;
  }

  .page-main.destination-concealed {
    opacity: 0;
    transition: none;
  }

  .page-main.destination-revealing {
    opacity: 1;
    transition: opacity 900ms cubic-bezier(0.65, 0, 0.35, 1);
  }

  :global(body) {
    margin: 0;
    background: black;
    /* `clip` rather than `hidden`: both stop horizontal overflow, but `hidden`
       makes this a scroll container, which stops `position: sticky` children
       from ever sticking to the viewport. */
    overflow-x: clip;
    font-family: var(--heading-font, "Inter", sans-serif);
  }

  :global(::selection) {
    background-color: white;
    color: black;
  }

  /* Thin Scrollbar Styling */
  :global(::-webkit-scrollbar) {
    width: 2px;
    height: 2px;
  }

  :global(::-webkit-scrollbar-track) {
    background: black;
  }

  :global(::-webkit-scrollbar-thumb) {
    background: rgba(255, 255, 255, 0.2);
    border-radius: 1px;
  }

  :global(::-webkit-scrollbar-thumb:hover) {
    background: rgba(255, 255, 255, 0.4);
  }

  /* Firefox Scrollbar */
  :global(html) {
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, 0.2) black;
  }

  /* Global Scroll Progress Bar Redesign */
  .scroll-progress-container {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    height: 1px;
    z-index: 9999;
    pointer-events: none;
    display: flex;
    justify-content: center;
  }

  .scroll-progress-line {
    height: 100%;
    background: linear-gradient(
      to right,
      transparent,
      rgba(255, 255, 255, 0.8),
      transparent
    );
    transition: width 0.1s ease-out;
  }
</style>
