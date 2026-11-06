<script>
    import { onMount, onDestroy, getContext } from "svelte";
    import { fade } from "svelte/transition";
    import Spinner from "$lib/components/loaders/Spinner.svelte";
    import BackButton from "$lib/components/BackButton.svelte";
    import { argoChallenges } from "$lib/argoContent.svelte.js";
    import { getGroup } from "$lib/argo/worldSettings.svelte.js";
    import { argoModalState } from "$lib/argo/argoNavState.svelte.js";

    const sceneState = getContext("argo-scene");
    const challengesSettings = $derived(getGroup("challenges") ?? {});

    const LIGHTBOX_FADE_DURATION = 340;
    const LIGHTBOX_IMAGE_FADE_DURATION = 1400;

    let hoveredIndex = $state(-1);
    let active = $state(null);
    let activeIndex = $state(-1);
    let lightboxImageLoaded = $state(false);
    let openLightboxTimer;

    // Range: 6 to 8 challenges (custom precalculated layouts)
    const targetCount = $derived(
        Math.min(8, Math.max(6, Math.round(challengesSettings.displayCount ?? 6))),
    );

    const displayedChallenges = $derived(
        argoChallenges.slice(0, targetCount),
    );

    function openLightbox(event, challenge, index) {
        if (event) {
            const clientX = event.clientX ?? window.innerWidth / 2;
            const clientY = event.clientY ?? window.innerHeight / 2;
            window.dispatchEvent(
                new CustomEvent("argo-click-flash", {
                    detail: { x: clientX, y: clientY },
                }),
            );
        }

        clearTimeout(openLightboxTimer);
        lightboxImageLoaded = false;

        openLightboxTimer = setTimeout(() => {
            active = challenge;
            activeIndex = index;
            argoModalState.activeModal = "challenge";
            argoModalState.closeFn = closeLightbox;
        }, 80);

        preloadImage(challenge.image).then(() => {
            lightboxImageLoaded = true;
        });
    }

    function closeLightbox() {
        active = null;
        activeIndex = -1;
        lightboxImageLoaded = false;
        argoModalState.activeModal = null;
        argoModalState.closeFn = null;
    }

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

    onMount(() => {
        function handleChallengeHover(e) {
            hoveredIndex = e.detail?.index ?? -1;
        }

        function handleChallengeClick(e) {
            const index = e.detail?.index;
            if (index !== undefined && index >= 0 && displayedChallenges[index]) {
                openLightbox(
                    { clientX: e.detail.clientX, clientY: e.detail.clientY },
                    displayedChallenges[index],
                    index,
                );
            }
        }

        window.addEventListener("argo-challenge-hover", handleChallengeHover);
        window.addEventListener("argo-challenge-click", handleChallengeClick);

        return () => {
            window.removeEventListener("argo-challenge-hover", handleChallengeHover);
            window.removeEventListener("argo-challenge-click", handleChallengeClick);
        };
    });

    onDestroy(() => {
        clearTimeout(openLightboxTimer);
        if (argoModalState.closeFn === closeLightbox) {
            argoModalState.activeModal = null;
            argoModalState.closeFn = null;
        }
    });
</script>

{#if displayedChallenges.length > 0}
    <div class="challenges-page">
        <!-- Title positioned under the top back button matching projects page structure -->
        <header class="challenges-head" transition:fade={{ duration: 520 }}>
            <h1 class="challenges-title">challenges</h1>
        </header>

        <!-- Readout: dynamically updates when cell is hovered on the seabed -->
        <div
            class="readout"
            class:readout--active={hoveredIndex >= 0}
            aria-live="polite"
        >
            {#if hoveredIndex >= 0 && displayedChallenges[hoveredIndex]}
                <span
                    class="readout-class"
                    style="color: {displayedChallenges[hoveredIndex].theme.accent};"
                >
                    {displayedChallenges[hoveredIndex].theme.label}
                </span>
                <span class="readout-title">
                    {displayedChallenges[hoveredIndex].title}
                </span>
            {/if}
        </div>
    </div>

    <!-- Accessibility helper for keyboard screen-reader users -->
    <nav class:sr-only={!sceneState?.unavailable} class:challenge-fallback={sceneState?.unavailable} aria-label="Choose a challenge">
        {#each displayedChallenges as ch, i}
            <button
                type="button"
                onfocus={() => (hoveredIndex = i)}
                onblur={() => (hoveredIndex = -1)}
                onclick={(e) => openLightbox(e, ch, i)}
            >
                {ch.title} ({ch.theme.label})
            </button>
        {/each}
    </nav>

    {#if active}
        <div
            class="challenge-lightbox"
            transition:fade={{ duration: LIGHTBOX_FADE_DURATION }}
            role="presentation"
        >
            <button class="lightbox-dismiss" onclick={closeLightbox} aria-label="Close challenge"></button>
            <div class="lightbox-header">
                <BackButton href="/projects/argo" onclick={closeLightbox} />
            </div>

            <div class="lightbox-content-wrapper">
                <div
                    class="lightbox-content"
                    role="dialog"
                    aria-modal="true"
                >
                    <div class="lightbox-image-wrapper">
                        {#if !lightboxImageLoaded}
                            <div class="lightbox-image-loader">
                                <Spinner size="w-10 h-10" />
                            </div>
                        {/if}

                        {#key active.image}
                            <img
                                src={active.image}
                                alt={active.title}
                                in:fade={{ duration: LIGHTBOX_IMAGE_FADE_DURATION }}
                                out:fade={{ duration: LIGHTBOX_IMAGE_FADE_DURATION }}
                                class="lightbox-image"
                                class:lightbox-image--hidden={!lightboxImageLoaded}
                            />
                        {/key}

                        <div class="lightbox-image-overlay"></div>
                    </div>

                    <div class="lightbox-copy">
                        <div
                            class="lightbox-class"
                            style="color: {active.theme.accent};"
                        >
                            {active.theme.label}
                        </div>
                        <h2>{active.title}</h2>
                        {@html active.bodyHtml}
                    </div>
                </div>
            </div>
        </div>
    {/if}
{/if}

<svelte:window
    onkeydown={(e) => {
        if (e.key === "Escape") closeLightbox();
    }}
/>

<style>
    .challenges-page {
        position: fixed;
        inset: 0;
        pointer-events: none;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        padding: 4.2rem 1.5rem 2.4rem;
        z-index: 10;
        box-sizing: border-box;
    }

    .challenges-head {
        text-align: center;
        pointer-events: none;
        margin: 0;
        width: min(100% - 2rem, 90rem);
    }

    .challenges-title {
        margin: 0;
        font-family: var(--argo-display, "Syne", sans-serif);
        font-weight: 700;
        font-size: clamp(1.6rem, 3.5vw, 2.3rem);
        text-transform: uppercase;
        letter-spacing: 0.08em;
        line-height: 1.1;
        color: var(--argo-text, #fff);
    }

    @media (max-width: 680px) {
        .challenges-page {
            padding: 3.8rem 1rem 1.8rem;
        }

        .challenges-title {
            font-size: clamp(1.4rem, 6.5vw, 2rem);
        }
    }

    .readout {
        min-height: 3.2rem;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.35rem;
        text-align: center;
        transition: opacity 240ms ease;
        pointer-events: none;
        opacity: 0;
    }

    .readout--active {
        opacity: 1;
    }

    .readout-class {
        font-size: 0.62rem;
        letter-spacing: 0.32em;
        text-transform: uppercase;
    }

    .readout-title {
        font-family: var(--argo-display, "Syne", sans-serif);
        font-weight: 600;
        font-size: 1.05rem;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: var(--argo-text, #fff);
    }

    .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
    }

    .challenge-fallback {
        position: fixed;
        top: clamp(7.5rem, 18vh, 10rem);
        left: 50%;
        transform: translateX(-50%);
        z-index: 20;
        pointer-events: auto;
        display: grid;
        gap: 0.65rem;
        width: min(calc(100% - 2rem), 32rem);
        max-height: calc(100svh - clamp(7.5rem, 18vh, 10rem) - 1rem);
        overflow-y: auto;
    }

    .challenge-fallback button {
        min-height: 48px;
        padding: 0.75rem 1rem;
        border: 1px solid #ffffff80;
        border-radius: 0.75rem;
        background: #071321e8;
        color: #fff;
        cursor: pointer;
    }

    /* Lightbox */
    .challenge-lightbox {
        position: fixed;
        inset: 0;
        z-index: 90;
        background: rgba(2, 5, 10, 0.96);
        backdrop-filter: blur(22px);
        -webkit-backdrop-filter: blur(22px);
        color: #fff;
        overflow-y: auto;
    }

    .lightbox-dismiss {
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100%;
        border: 0;
        background: transparent;
        cursor: default;
    }

    .lightbox-content-wrapper {
        pointer-events: none;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        width: 100%;
        min-height: 100%;
        padding: 5.5rem 1rem;
    }

    .lightbox-content-wrapper > * {
        pointer-events: auto;
    }

    .lightbox-content {
        width: min(94vw, 1180px);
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
        max-height: 66vh;
        max-width: 95vw;
        width: auto;
        height: auto;
        display: block;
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
        box-shadow: inset 0 0 14px rgba(255, 255, 255, 0.07);
    }

    .lightbox-copy {
        width: 100%;
        max-width: 620px;
        text-align: center;
    }

    .lightbox-class {
        font-size: 0.62rem;
        letter-spacing: 0.32em;
        margin-bottom: 0.85rem;
        text-transform: uppercase;
    }

    .lightbox-copy h2 {
        font-family: var(--argo-display, "Syne", sans-serif);
        font-weight: 700;
        font-size: clamp(1.6rem, 3vw, 2.2rem);
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: #fff;
        margin: 0 0 1.25rem;
    }

    .lightbox-copy :global(p) {
        color: rgba(255, 255, 255, 0.72);
        font-size: 1.02rem;
        line-height: 1.75;
        margin: 0 0 0.9rem;
    }

    .lightbox-copy :global(ul) {
        margin: 0 0 0.9rem;
        padding-left: 1.2rem;
        text-align: left;
    }

    .lightbox-copy :global(li) {
        color: rgba(255, 255, 255, 0.72);
        font-size: 1.02rem;
        line-height: 1.7;
        margin: 0.35rem 0;
    }

    .lightbox-copy :global(h3) {
        font-family: var(--argo-display, "Syne", sans-serif);
        font-weight: 600;
        font-size: 1.15rem;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: rgba(255, 255, 255, 0.92);
        margin: 1.6rem 0 0.6rem;
    }

    .lightbox-copy :global(code) {
        font-family: "Space Grotesk", monospace;
        font-size: 0.85em;
        color: rgba(255, 255, 255, 0.85);
        background: rgba(255, 255, 255, 0.07);
        padding: 0.1rem 0.35rem;
        border-radius: 3px;
    }

    .lightbox-copy :global(a) {
        color: #fff;
        text-decoration: underline;
        text-underline-offset: 3px;
        text-decoration-color: rgba(255, 255, 255, 0.35);
    }

    .lightbox-copy :global(a:hover) {
        text-decoration-color: #fff;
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
            max-width: 460px;
            text-align: left;
        }
    }
</style>
