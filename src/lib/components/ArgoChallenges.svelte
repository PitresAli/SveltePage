<script>
    import { onMount, onDestroy } from "svelte";
    import { fade } from "svelte/transition";
    import CommonLightbox from "$lib/components/CommonLightbox.svelte";
    import { argoChallenges } from "$lib/argoContent.svelte.js";
    import { argoNavigationContent, argoPageTitles } from "$lib/content/index.js";
    import { argoModalState } from "$lib/argo/argoNavState.svelte.js";


    let hoveredIndex = $state(-1);
    let active = $state(null);
    let activeIndex = $state(-1);
    let openLightboxTimer;

    // The CMS provides the number of entries to show; the renderer supports up to 16.
    const targetCount = $derived(
        Math.min(argoChallenges.length, 16, Math.max(6, Math.round(argoNavigationContent.displayCount ?? 6))),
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

        openLightboxTimer = setTimeout(() => {
            active = challenge;
            activeIndex = index;
            argoModalState.activeModal = "challenge";
            argoModalState.closeFn = closeLightbox;
        }, 80);

    }

    function closeLightbox() {
        clearTimeout(openLightboxTimer);
        active = null;
        argoModalState.activeModal = null;
        argoModalState.closeFn = null;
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
            <h1 class="challenges-title">{(argoPageTitles.challenges ?? "Challenges").toLowerCase()}</h1>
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
    <div class="sr-only">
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
    </div>

    {#if active}
        <CommonLightbox
            images={displayedChallenges.map(ch => ({ src: ch.image, title: ch.title, category: ch.theme.label, bodyHtml: ch.bodyHtml }))}
            bind:index={activeIndex}
            title="Challenges"
            displayFont="Pavanam"
            onclose={closeLightbox}
        />
    {/if}
{/if}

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

</style>
