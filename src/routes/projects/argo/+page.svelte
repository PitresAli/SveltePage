<script>
    import { onMount } from "svelte";
    import { fade } from "svelte/transition";
    import BackButton from "$lib/components/BackButton.svelte";
    import BackLinkLoader from "$lib/components/loaders/BackLinkLoader.svelte";

    let introVideo = $state();
    let revealVideo = $state();
    let pageScroller = $state();
    let phase = $state("idle");

    // Lightbox state
    let activeLightbox = $state(null);
    const LIGHTBOX_FADE_DURATION = 340;
    const LIGHTBOX_IMAGE_FADE_DURATION = 1400;
    const RADIAL_FADE_DURATION = 2200;
    const PAGE_BOOT_FALLBACK = 1200;
    const PAGE_STATE_KEY = "argo-page-state-v1";

    let bootLoading = $state(true);
    let showEntryFade = $state(true);
    let heroImageLoaded = $state(false);
    let lightboxImageLoaded = $state(false);
    let orthosLoaded = $state({});
    let radialFade = $state({ active: false, x: 0, y: 0 });
    let radialFadeTimer;
    let openLightboxTimer;

    const introSrc = "/videos/0001-0150-trans-opt.webm";
    const revealSrc = "/videos/0001-0150-r-trans-opt.webm";

    const orthographicViews = [
        { id: "top", type: "top", aria: "Top orthographic view", image: "/images/gallery_1_thumb.webp" },
        { id: "side", type: "side", aria: "Side orthographic view", image: "/images/gallery_2_thumb.webp" },
        { id: "front", type: "front", aria: "Front orthographic view", image: "/images/gallery_3_thumb.webp" },
        { id: "back", type: "back", aria: "Back orthographic view", image: "/images/gallery_4_thumb.webp" },
    ];

    const allOrthosLoaded = $derived(
        orthographicViews.every((view) => Boolean(orthosLoaded[view.id])),
    );

    const isPageLoading = $derived(
        bootLoading ||
            ((phase === "complete" && (!heroImageLoaded || !allOrthosLoaded)) && !activeLightbox) ||
            (activeLightbox && !lightboxImageLoaded),
    );

    $effect(() => {
        if (!showEntryFade) return;
        if (!isPageLoading) {
            const timer = setTimeout(() => {
                showEntryFade = false;
            }, 1300);
            return () => clearTimeout(timer);
        }
    });

    $effect(() => {
        phase;
        activeLightbox?.id;
        persistPageState();
    });

    onMount(() => {
        const bootTimer = setTimeout(() => {
            bootLoading = false;
        }, PAGE_BOOT_FALLBACK);

        restorePageState();

        const persistOnHide = () => persistPageState();
        document.addEventListener("visibilitychange", persistOnHide);
        window.addEventListener("pagehide", persistOnHide);

        return () => {
            clearTimeout(bootTimer);
            clearTimeout(radialFadeTimer);
            clearTimeout(openLightboxTimer);
            document.removeEventListener("visibilitychange", persistOnHide);
            window.removeEventListener("pagehide", persistOnHide);
        };
    });

    function preloadImage(src) {
        return new Promise((resolve) => {
            const img = new Image();
            img.src = src;

            if (img.complete) {
                resolve();
                return;
            }

            img.onload = () => resolve();
            img.onerror = () => resolve();
        });
    }

    function persistPageState() {
        if (typeof sessionStorage === "undefined" || !pageScroller) return;

        sessionStorage.setItem(
            PAGE_STATE_KEY,
            JSON.stringify({
                phase,
                activeLightboxId: activeLightbox?.id ?? null,
                scrollTop: pageScroller.scrollTop,
            }),
        );
    }

    function restorePageState() {
        if (typeof sessionStorage === "undefined") return;

        const raw = sessionStorage.getItem(PAGE_STATE_KEY);
        if (!raw) return;

        try {
            const saved = JSON.parse(raw);

            if (saved.phase === "idle" || saved.phase === "reveal" || saved.phase === "complete") {
                phase = saved.phase;
            }

            if (phase === "complete") {
                heroImageLoaded = true;
                bootLoading = false;
            }

            if (saved.activeLightboxId) {
                const found = orthographicViews.find((view) => view.id === saved.activeLightboxId);
                if (found) {
                    activeLightbox = found;
                    lightboxImageLoaded = false;
                    void preloadImage(found.image).then(() => {
                        if (activeLightbox?.id === found.id) {
                            lightboxImageLoaded = true;
                        }
                    });
                }
            }

            const restoredScroll = typeof saved.scrollTop === "number" ? saved.scrollTop : 0;
            requestAnimationFrame(() => {
                if (!pageScroller) return;
                pageScroller.scrollTop = restoredScroll;
            });
        } catch {
            // Ignore invalid serialized state.
        }
    }

    function startSequence() {
        if (phase !== "idle") return;
        phase = "reveal";

        if (introVideo) {
            introVideo.pause();
        }

        if (revealVideo) {
            revealVideo.currentTime = 0;
            const playback = revealVideo.play();
            if (playback?.catch) playback.catch(() => {});
        }
    }

    function completeSequence() {
        if (phase === "complete") return;
        heroImageLoaded = false;
        phase = "complete";

        setTimeout(() => {
            if (phase === "complete" && !heroImageLoaded) {
                heroImageLoaded = true;
            }
        }, 900);

        if (introVideo) {
            introVideo.pause();
        }

        if (revealVideo) {
            revealVideo.pause();
        }
    }

    function handleRevealEnded() {
        completeSequence();
    }

    function handleSkip(event) {
        event.stopPropagation();
        completeSequence();
    }

    function handleWheel(event) {
        if (phase === "idle") {
            void startSequence();
            return;
        }
    }

    function handleHeroIntent() {
        if (phase === "idle") {
            void startSequence();
        }
    }

    function handleTouchStart() {
        if (phase === "idle") {
            void startSequence();
        }
    }

    function openLightbox(view, event) {
        const target = event?.currentTarget;
        if (target instanceof HTMLElement) {
            const rect = target.getBoundingClientRect();
            radialFade = {
                active: true,
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
            };

            clearTimeout(radialFadeTimer);
            radialFadeTimer = setTimeout(() => {
                radialFade = { ...radialFade, active: false };
            }, RADIAL_FADE_DURATION + 160);
        }

        clearTimeout(openLightboxTimer);
        lightboxImageLoaded = false;

        openLightboxTimer = setTimeout(() => {
            activeLightbox = view;
        }, 80);

        void preloadImage(view.image).then(() => {
            lightboxImageLoaded = true;
        });
    }

    function closeLightbox() {
        activeLightbox = null;
        lightboxImageLoaded = false;
    }

    function handleBackFromLightbox(event) {
        event?.preventDefault();
        closeLightbox();
    }

    function handleLightboxKeydown(event) {
        if (event.key === "Escape") {
            event.preventDefault();
            closeLightbox();
        }
    }

    function handleOrthoImageLoad(viewId) {
        if (!orthosLoaded[viewId]) {
            orthosLoaded = { ...orthosLoaded, [viewId]: true };
        }
    }

    function handleIntroVideoReady() {
        bootLoading = false;
    }

    function handleHeroImageLoad() {
        heroImageLoaded = true;
    }
</script>

<svelte:head>
    <title>ARGO - Projects</title>
</svelte:head>

<div class="argo-page" bind:this={pageScroller} onwheel={handleWheel}>
    <div class="ambient ambient-a"></div>
    <div class="ambient ambient-b"></div>
    <div class="ambient ambient-c"></div>

    <header class="argo-header" class:argo-header--hidden={isPageLoading}>
        <div class="header-pill">
            {#if activeLightbox}
                <BackButton href="/projects" onclick={handleBackFromLightbox} />
            {:else}
                <BackButton href="/projects" />
            {/if}
        </div>
    </header>

    <main class="layout" style="view-transition-name: page-content;">
        <div class="content-group">
            <section class="hero-panel">
                <div
                    class="hero-stage hero-stage--{phase}"
                    onclick={handleHeroIntent}
                    ontouchstart={handleTouchStart}
                >
                    <div class="hero-frame">
                        {#if phase !== "complete"}
                            <video
                                bind:this={introVideo}
                                class="hero-video hero-video--intro"
                                src={introSrc}
                                autoplay
                                muted
                                loop
                                playsinline
                                preload="auto"
                                onloadeddata={handleIntroVideoReady}
                            ></video>

                            <video
                                bind:this={revealVideo}
                                class="hero-video hero-video--reveal"
                                src={revealSrc}
                                muted
                                playsinline
                                preload="auto"
                                onended={handleRevealEnded}
                            ></video>
                        {:else}
                            <img 
                                src="/images/projects/argo_heroshot.png" 
                                alt="ARGO Heroshot" 
                                class="hero-image"
                                onload={handleHeroImageLoad}
                                in:fade={{ duration: 800 }}
                            />
                        {/if}
                    </div>
                </div>
            </section>

            {#if phase === "complete"}
                <div class="argo-logo-container" style="view-transition-name: page-header;" in:fade={{ duration: 600 }}>
                    <svg viewBox="0 0 800 120" class="argo-logo-svg" aria-hidden="true">
                        <text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" fill="white" font-size="72" font-family="'Italiana', serif" letter-spacing="0.4em">ARGO</text>
                    </svg>
                </div>

                <p class="description" in:fade={{ duration: 600, delay: 100 }}>
                    Underwater ROV Team project. A masterclass in synthetic nature bridging industrial utility and premium product design.
                </p>

                <section class="orthos-panel" aria-label="Orthographic views">
                    {#each orthographicViews as view, index}
                        <button
                            class="ortho-btn ortho-btn--{view.type}"
                            in:fade={{ duration: 520, delay: index * 90 + 200 }}
                            aria-label={view.aria}
                            onclick={(e) => openLightbox(view, e)}
                        >
                            <div class="ortho-circle">
                                <img
                                    class="ortho-image"
                                    class:ortho-image--loaded={orthosLoaded[view.id]}
                                    src={view.image}
                                    alt={view.aria}
                                    loading="lazy"
                                    decoding="async"
                                    onload={() => handleOrthoImageLoad(view.id)}
                                />
                                <span class="ortho-hover-ring" aria-hidden="true"></span>
                            </div>
                        </button>
                    {/each}
                </section>
            {/if}
        </div>
    </main>

    {#if phase !== "complete"}
        <button
            class="skip-circle"
            type="button"
            onclick={handleSkip}
            aria-label="Skip animation"
            in:fade={{ duration: 300, delay: 1000 }}
            out:fade={{ duration: 200 }}
        ></button>
    {/if}

    {#if radialFade.active}
        <div
            class="radial-click-fade"
            style="--clip-x: {radialFade.x}px; --clip-y: {radialFade.y}px; --radial-duration: {RADIAL_FADE_DURATION}ms;"
        ></div>
    {/if}

    {#if activeLightbox}
        <div
            class="lightbox"
            transition:fade={{duration: LIGHTBOX_FADE_DURATION}}
            onclick={closeLightbox}
            onkeydown={handleLightboxKeydown}
            role="button"
            tabindex="0"
        >
            <div class="lightbox-content-wrapper">
                <div
                    class="lightbox-content"
                    onclick={(event) => event.stopPropagation()}
                    onkeydown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                            event.stopPropagation();
                        }
                    }}
                    role="button"
                    tabindex="0"
                >
                    <div class="lightbox-image-wrapper">
                        {#if !lightboxImageLoaded}
                            <div class="lightbox-image-loader">
                                <BackLinkLoader />
                            </div>
                        {/if}

                        {#key activeLightbox.id}
                            <img
                                src={activeLightbox.image}
                                alt={activeLightbox.aria}
                                in:fade={{duration: LIGHTBOX_IMAGE_FADE_DURATION}}
                                out:fade={{duration: LIGHTBOX_IMAGE_FADE_DURATION}}
                                class="lightbox-image"
                                class:lightbox-image--hidden={!lightboxImageLoaded}
                            />
                        {/key}

                        <div class="lightbox-image-overlay"></div>
                    </div>

                    <div class="lightbox-copy">
                        <h2>{activeLightbox.type.toUpperCase()} VIEW ANALYSIS</h2>
                        <p>
                            Performance Point 1: Structural integrity has been
                            tested to withstand critical depth pressures. The
                            load distribution primarily targets the reinforced
                            central chassis, alleviating stress from the
                            sensitive electronic bays, allowing true deep sea
                            operability.
                        </p>
                        <p>
                            Performance Point 2: Hydrodynamic drag is minimized
                            via the sleek external synthetic skin. Fluid flow
                            simulations indicate a 30% reduction in turbulence
                            trails, allowing for extended battery life during
                            sustained stealth missions.
                        </p>
                        <p>
                            Performance Point 3: Sensor array positioning
                            ensures zero blind spots. The multi-spectral
                            cameras are decoupled from the main vibratory nodes
                            to guarantee crystal clear data transmission in
                            low-light environments.
                        </p>

                        <div class="lightbox-meta">
                            <span>{activeLightbox.id.toUpperCase()}</span>
                            <span>{activeLightbox.type.toUpperCase()}</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    {/if}

    {#if showEntryFade}
        <div class="entry-fade" class:entry-fade--done={!isPageLoading}></div>
    {/if}

    {#if isPageLoading}
        <div class="page-loader" transition:fade={{ duration: 150 }}>
            <BackLinkLoader />
        </div>
    {/if}
</div>

<style>
    .argo-page {
        position: fixed;
        inset: 0;
        overflow-y: auto;
        overflow-x: hidden;
        background: black;
        color: white;
        display: flex;
        flex-direction: column;
    }

    .argo-page:has(.lightbox) {
        overflow: hidden;
    }

    .argo-header {
        position: fixed;
        top: 3rem;
        left: 50%;
        transform: translateX(-50%);
        z-index: 100;
        pointer-events: none;
        transition: opacity 220ms ease;
    }

    .argo-header--hidden {
        opacity: 0;
        pointer-events: none;
    }

    .header-pill {
        position: relative;
        background: transparent;
        padding: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: auto;
    }

    .header-pill::before {
        content: "";
        position: absolute;
        inset: -0.8rem -1.2rem;
        z-index: -1;
        pointer-events: none;
        background: radial-gradient(
            circle at center,
            rgba(0, 0, 0, 0.8) 0%,
            rgba(0, 0, 0, 0.4) 38%,
            rgba(0, 0, 0, 0) 76%
        );
        filter: blur(14px);
    }

    .layout {
        flex: 1;
        position: relative;
        z-index: 2;
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 6rem 1rem 5rem;
        min-height: 100svh;
    }

    .content-group {
        width: 100%;
        max-width: none;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2rem;
    }

    .hero-panel {
        width: 100%;
        display: flex;
        justify-content: center;
        padding-inline: clamp(0.5rem, 1vw, 1rem);
    }

    .hero-stage {
        position: relative;
        width: min(33vw, 460px);
        height: min(66svh, 760px);
        overflow: hidden;
        background: black;
        isolation: isolate;
        cursor: pointer;
    }

    .argo-logo-container {
        width: 100%;
        display: flex;
        justify-content: center;
        margin-top: -1rem;
    }

    .argo-logo-svg {
        width: 100%;
        max-width: 800px;
        height: auto;
        opacity: 0.9;
    }

    .description {
        text-align: center;
        max-width: 600px;
        color: rgba(255, 255, 255, 0.75);
        font-size: 1.05rem;
        line-height: 1.6;
        margin: 0 0 1.5rem; /* Added bottom margin */
    }

    .orthos-panel {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        column-gap: clamp(0.6rem, 1vw, 1.2rem);
        row-gap: clamp(1rem, 2vw, 1.8rem);
        width: 100%;
        max-width: none;
        padding: 1.5rem 0 0;
    }

    .ortho-btn {
        background: transparent;
        border: none;
        padding: 0;
        cursor: pointer;
        outline: none;
        display: block;
        width: 100%;
        aspect-ratio: 1 / 1;
        position: relative;
    }

    .ortho-circle {
        position: relative;
        width: 100%;
        height: 100%;
        margin: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 50%;
        overflow: hidden;
        background: transparent;
    }

    .ortho-hover-ring {
        position: absolute;
        inset: 0;
        border: 2.2px solid rgba(255, 255, 255, 0.7);
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.03);
        opacity: 0;
        transition: opacity 260ms ease;
        pointer-events: none;
    }

    .ortho-btn:hover .ortho-hover-ring,
    .ortho-btn:focus-visible .ortho-hover-ring {
        opacity: 1;
    }

    .ortho-image {
        width: 50%;
        height: 50%;
        object-fit: cover;
        border-radius: 50%;
        display: block;
        opacity: 1; /* Always visible */
        transition: opacity 260ms ease;
    }

    .ortho-image--loaded {
        opacity: 1;
    }

    .ortho-btn:hover .ortho-image--loaded {
        opacity: 1;
    }

    .ortho-btn:focus-visible .ortho-image--loaded {
        opacity: 1;
    }

    .hero-frame {
        position: absolute;
        inset: 0;
    }

    .hero-video,
    .hero-image {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center 40%;
        transform: scale(1.02);
        will-change: opacity, transform;
    }

    .hero-video {
        transition:
            opacity 900ms cubic-bezier(0.22, 1, 0.36, 1),
            transform 1400ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .hero-video--intro {
        opacity: 1;
        animation: pulseScale 4.8s ease-in-out infinite;
    }

    .hero-video--reveal {
        opacity: 0;
        transform: scale(1.12);
    }

    .hero-stage--reveal .hero-video--intro,
    .hero-stage--complete .hero-video--intro {
        opacity: 0;
        animation: none;
        transform: scale(1.01);
    }

    .hero-stage--reveal .hero-video--reveal {
        opacity: 1;
        transform: scale(1.1);
    }

    .hero-stage--complete .hero-video--reveal {
        opacity: 1;
        transform: scale(1);
    }

    .skip-circle {
        position: fixed;
        bottom: 2rem;
        left: 50%;
        transform: translateX(-50%);
        width: 54px;
        height: 54px;
        border-radius: 50%;
        background: rgba(0, 0, 0, 0.56);
        border: 1.2px solid rgba(255, 255, 255, 0.3);
        display: flex;
        justify-content: center;
        align-items: center;
        cursor: pointer;
        z-index: 30;
        backdrop-filter: blur(8px);
        transition: background-color 220ms ease, border-color 220ms ease;
    }

    .skip-circle:hover {
        background: rgba(255, 255, 255, 0.92);
        border-color: rgba(255, 255, 255, 0.92);
    }

    .lightbox {
        cursor: pointer;
        position: fixed;
        inset: 0;
        z-index: 90;
        background: rgba(0, 0, 0, 0.98);
        backdrop-filter: blur(15px);
        color: white;
        display: block;
        overflow-y: auto;
    }

    .lightbox-content-wrapper {
        pointer-events: none;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        width: 100%;
        min-height: 100%;
        padding: 6rem 1rem;
    }

    .lightbox-content-wrapper > * {
        pointer-events: auto;
    }

    .lightbox-content {
        width: min(95vw, 1200px);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2rem;
    }

    .lightbox-image-wrapper {
        position: relative;
        display: block;
        width: fit-content;
        max-width: 100%;
        line-height: 0;
        font-size: 0;
        margin: 0 auto;
        overflow: hidden;
        transform: translateZ(0);
        backface-visibility: hidden;
    }

    .lightbox-image-loader {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 2;
    }

    .lightbox-image {
        max-height: 75vh;
        max-width: 95vw;
        width: auto;
        height: auto;
        display: block;
        border-radius: inherit;
        transform: translateZ(0);
        backface-visibility: hidden;
        transition: opacity 320ms ease;
    }

    .lightbox-image--hidden {
        opacity: 0;
    }

    .lightbox-image-overlay {
        position: absolute;
        inset: 0;
        pointer-events: none;
        box-shadow: inset 0 0 12px rgba(255, 255, 255, 0.08);
    }

    .lightbox-copy {
        width: 100%;
        max-width: 620px;
        text-align: center;
    }

    .lightbox-desktop-back {
        display: none;
        margin-bottom: 2.5rem;
        justify-content: flex-start;
    }

    .page-loader {
        position: fixed;
        top: 3rem;
        left: 50%;
        transform: translateX(-50%);
        z-index: 130;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
    }

    .entry-fade {
        position: fixed;
        inset: 0;
        z-index: 110;
        pointer-events: none;
        background: black;
        opacity: 1;
        transition: opacity 1200ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .entry-fade--done {
        opacity: 0;
    }

    .radial-click-fade {
        position: fixed;
        inset: 0;
        z-index: 98;
        pointer-events: none;
        background: black;
        animation: radialClose var(--radial-duration) cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes radialClose {
        0% {
            clip-path: circle(0vmax at var(--clip-x) var(--clip-y));
            opacity: 0.96;
        }
        75% {
            clip-path: circle(170vmax at var(--clip-x) var(--clip-y));
            opacity: 0.96;
        }
        100% {
            clip-path: circle(170vmax at var(--clip-x) var(--clip-y));
            opacity: 0;
        }
    }

    .lightbox-copy h2 {
        font-family: 'Italiana', serif;
        font-size: 2rem;
        margin-bottom: 1.5rem;
        letter-spacing: 0.1em;
    }

    .lightbox-copy p {
        color: rgba(255,255,255,0.7);
        line-height: 1.7;
        margin-bottom: 1.5rem;
        font-size: 1.05rem;
    }

    .lightbox-meta {
        display: flex;
        justify-content: center;
        gap: 1rem;
        font-size: 0.65rem;
        letter-spacing: 0.25em;
        color: rgba(255, 255, 255, 0.32);
        margin-top: 1rem;
    }
    @keyframes pulseScale {
        0%,
        100% {
            transform: scale(1.015);
        }
        50% {
            transform: scale(1.045);
        }
    }

    @media (max-width: 768px) {
        .hero-panel {
            padding-inline: 0;
        }

        .hero-stage {
            width: 100%;
            height: auto;
            aspect-ratio: 16 / 9;
            min-height: 50svh;
        }

        .orthos-panel {
            grid-template-columns: 1fr;
            column-gap: 0;
            row-gap: 1rem;
        }

        .lightbox-image {
            max-height: 60vh;
            max-width: 92vw;
        }
    }

    @media (min-width: 1024px) {
        .lightbox-content-wrapper {
            justify-content: center;
        }

        .lightbox-content {
            flex-direction: row;
            align-items: center;
            gap: 4rem;
        }

        .lightbox-copy {
            text-align: left;
            max-width: 440px;
        }

        .lightbox-meta {
            justify-content: flex-start;
        }
    }
</style>
