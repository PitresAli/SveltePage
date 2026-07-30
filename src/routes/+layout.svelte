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
  import { page } from "$app/state";
  import { onNavigate } from "$app/navigation";
  import "../app.css";

  import { injectAnalytics } from "@vercel/analytics/sveltekit";
  import { eclipseState } from "$lib/state.svelte.js";

  injectAnalytics();

  let { children } = $props();

  // Enable View Transitions API for navigation
  onNavigate((navigation) => {
    const isBackToHome =
      navigation.to?.route.id === "/" && navigation.from?.route.id !== "/";
    if (isBackToHome) {
      document.documentElement.classList.add("back-to-home");
      eclipseState.randomize();
    }

    return new Promise((resolve) => {
      const transition = document.startViewTransition(async () => {
        resolve();
        await navigation.complete;
      });

      transition.finished.finally(() => {
        document.documentElement.classList.remove("back-to-home");
      });
    });
  });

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
    href="https://fonts.googleapis.com/css2?family=Italiana&family=Inter:wght@300;400;500;600&family=Gruppo&family=Zen+Kaku+Gothic+Antique&family=Aboreto&family=Fahkwang&display=swap"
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
  <main class="min-h-screen bg-black w-full page-main">
    <div class="scroll-progress-container">
      <div class="scroll-progress-line" style="width: {scrollPercent}%;"></div>
    </div>
    {@render children()}
  </main>
</div>

<style>
  :global(html) {
    background: black;
  }

  /* Same reasoning as body: clip horizontally without becoming a scrollport. */
  .page-main {
    overflow-x: clip;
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

  /* View Transition Styles */

  :global(::view-transition-old(page-content)) {
    animation: fade-slide-out 0.25s ease-out forwards;
  }

  :global(::view-transition-new(page-content)) {
    animation: fade-slide-in 0.4s ease-out 0.15s backwards;
  }

  :global(::view-transition-old(eclipse-image)),
  :global(::view-transition-old(back-button)) {
    animation: scale-fade-out 0.4s ease-out forwards;
  }

  :global(::view-transition-new(eclipse-image)),
  :global(::view-transition-new(back-button)) {
    animation: scale-fade-in 0.5s ease-out 0.1s backwards;
  }

  :global(::view-transition-group(eclipse-image)) {
    animation-duration: 0.4s;
  }

  /* Page Header View Transitions - No scaling, just fade for smooth size matching */
  :global(::view-transition-group(page-header)) {
    animation-duration: 0.4s;
    animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  }

  @keyframes fade-out {
    to {
      opacity: 0;
    }
  }

  @keyframes fade-in {
    from {
      opacity: 0;
    }
  }

  @keyframes fade-slide-out {
    to {
      opacity: 0;
      transform: translateY(10px);
    }
  }

  @keyframes fade-slide-in {
    from {
      opacity: 0;
      transform: translateY(20px);
    }
  }

  /* Custom property for animating radial mask stops */
  @property --reveal-radius {
    syntax: "<percentage>";
    inherits: false;
    initial-value: 0%;
  }

  /* Specific view transition for back-to-home navigation */
  :global(.back-to-home) :global(::view-transition-new(eclipse-image)) {
    animation: eclipse-radial-reveal 0.8s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    mix-blend-mode: normal;
  }

  @keyframes eclipse-radial-reveal {
    0% {
      opacity: 0;
      --reveal-radius: 0%;
      -webkit-mask-image: radial-gradient(
        circle,
        black var(--reveal-radius),
        transparent calc(var(--reveal-radius) + 20%)
      );
      mask-image: radial-gradient(
        circle,
        black var(--reveal-radius),
        transparent calc(var(--reveal-radius) + 20%)
      );
    }
    100% {
      opacity: 1;
      --reveal-radius: 100%;
      -webkit-mask-image: radial-gradient(
        circle,
        black var(--reveal-radius),
        transparent calc(var(--reveal-radius) + 20%)
      );
      mask-image: radial-gradient(
        circle,
        black var(--reveal-radius),
        transparent calc(var(--reveal-radius) + 20%)
      );
    }
  }

  @keyframes scale-fade-out {
    to {
      opacity: 0;
      transform: scale(0.95);
    }
  }

  @keyframes scale-fade-in {
    from {
      opacity: 0;
      transform: scale(0.95);
    }
  }

  /* Header transitions - fade only, no scale to prevent size jumping */
  @keyframes header-fade-out {
    to {
      opacity: 0;
    }
  }

  @keyframes header-fade-in {
    from {
      opacity: 0;
    }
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
