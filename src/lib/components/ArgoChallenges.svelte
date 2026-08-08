<script>
    import { onMount, onDestroy } from "svelte";
    import { fade } from "svelte/transition";
    import LiquidGlass from "$lib/components/LiquidGlass.svelte";
    import BackButton from "$lib/components/BackButton.svelte";
    import Spinner from "$lib/components/loaders/Spinner.svelte";
    import { argoChallenges } from "$lib/argoContent.svelte.js";
    import { computeChallengeLayout } from "$lib/argo/challengeLayout.js";
    import { world } from "$lib/argo/worldSettings.svelte.js";

    const LIGHTBOX_FADE_DURATION = 340;
    const LIGHTBOX_IMAGE_FADE_DURATION = 1400;

    let stageEl = $state(null);
    let stagePx = $state(0);
    let hoveredIndex = $state(-1);

    let active = $state(null);
    let activeIndex = $state(-1);
    let lightboxImageLoaded = $state(false);
    let openLightboxTimer;
    let resizeObserver;

    const S = $derived(stagePx);

    const cells = $derived.by(() => {
        if (S <= 0 || argoChallenges.length === 0) return [];
        const { cells: layout } = computeChallengeLayout(argoChallenges.length, {
            seed: 42,
            steps: 8,
            gap: 0.045,
        });
        return layout.map((cell) => {
            const pts = cell.polygon.map(([x, y]) => [
                (x * 0.5 + 0.5) * S,
                (y * 0.5 + 0.5) * S,
            ]);

            let minX = Infinity;
            let minY = Infinity;
            let maxX = -Infinity;
            let maxY = -Infinity;
            for (const [x, y] of pts) {
                minX = Math.min(minX, x);
                minY = Math.min(minY, y);
                maxX = Math.max(maxX, x);
                maxY = Math.max(maxY, y);
            }

            const cx = (cell.site[0] * 0.5 + 0.5) * S;
            const cy = (cell.site[1] * 0.5 + 0.5) * S;
            const pad = 2;
            const bw = maxX - minX + pad * 2;
            const bh = maxY - minY + pad * 2;
            const verts = [];
            for (const [x, y] of pts) {
                verts.push(x - minX + pad, y - minY + pad);
            }

            return {
                index: cell.index,
                challenge: argoChallenges[cell.index],
                pts,
                cx,
                cy,
                minX,
                minY,
                bw,
                bh,
                localCenter: [cx - minX + pad, cy - minY + pad],
                verts,
                maxDepth: Math.max(20, cell.inRadius * S * 0.5),
            };
        });
    });

    function openLightbox(event, cell) {
        const target = event?.currentTarget;
        if (target instanceof HTMLElement) {
            const rect = target.getBoundingClientRect();
            const ev = new CustomEvent("argo-click-flash", {
                detail: {
                    x: rect.left + rect.width / 2,
                    y: rect.top + rect.height / 2,
                },
            });
            window.dispatchEvent(ev);
        }

        clearTimeout(openLightboxTimer);
        lightboxImageLoaded = false;

        openLightboxTimer = setTimeout(() => {
            active = cell.challenge;
            activeIndex = cell.index;
        }, 80);

        preloadImage(cell.challenge.image).then(() => {
            lightboxImageLoaded = true;
        });
    }

    function closeLightbox() {
        active = null;
        activeIndex = -1;
        lightboxImageLoaded = false;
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
        if (!stageEl) return;
        resizeObserver = new ResizeObserver((entries) => {
            const rect = entries[0]?.contentRect;
            if (rect && rect.width > 0) {
                stagePx = rect.width;
            }
        });
        resizeObserver.observe(stageEl);
    });

    onDestroy(() => {
        resizeObserver?.disconnect();
        clearTimeout(openLightboxTimer);
    });
</script>

{#if argoChallenges.length > 0}
    <div class="challenges">
        <header class="challenges-head">
            <h1>challenges</h1>
            <span class="challenges-count">{argoChallenges.length} solved</span>
        </header>

        <div class="challenges-stage" bind:this={stageEl}>
            <div class="challenges-map">
                <svg
                    class="cells-svg"
                    viewBox="0 0 {S} {S}"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                >
                    {#each cells as cell}
                        <path
                            class="cell-path"
                            class:cell-path--hovered={hoveredIndex === cell.index}
                            d="M {cell.pts.map((p) => `${p[0]},${p[1]}`).join(" L ")} Z"
                            fill="none"
                            stroke-linejoin="round"
                        />
                    {/each}
                </svg>

                {#each cells as cell}
                    {#if cell.challenge}
                        <div
                            class="cell-bubble"
                            style="left: {cell.minX}px; top: {cell.minY}px; width: {cell.bw}px; height: {cell.bh}px;"
                            role="button"
                            tabindex="0"
                            aria-label={cell.challenge.title}
                            onmouseenter={() => (hoveredIndex = cell.index)}
                            onmouseleave={() => (hoveredIndex = -1)}
                            onfocus={() => (hoveredIndex = cell.index)}
                            onblur={() => (hoveredIndex = -1)}
                            onclick={(e) => openLightbox(e, cell)}
                            onkeydown={(e) => {
                                if (e.key === "Enter") openLightbox(e, cell);
                            }}
                        >
                            <LiquidGlass
                                imageSrc={cell.challenge.image}
                                isHovered={hoveredIndex === cell.index}
                                tintColor={cell.challenge.theme.tint}
                                highlightBias={0.8}
                                shapeMode="polygon"
                                polygonVertices={cell.verts}
                                cellCenter={cell.localCenter}
                                maxDepth={cell.maxDepth}
                                cornerRadius={4}
                                refThickness={world.glass.refThickness}
                                refFactor={world.glass.refFactor}
                                dispersionR={world.glass.dispersionR}
                                dispersionG={world.glass.dispersionG}
                                dispersionB={world.glass.dispersionB}
                                baseDispersion={world.glass.baseDispersion}
                                hoverDispersion={world.glass.hoverDispersion}
                                blurRadius={world.glass.blurRadius}
                                fresnelFactor={world.glass.fresnelFactor}
                                glareFactor={world.glass.glareFactor}
                                shineStrength={world.glass.shineStrength}
                            />
                            {#if hoveredIndex === cell.index}
                                <span class="sonar" aria-hidden="true"></span>
                            {/if}
                        </div>
                    {/if}
                {/each}
            </div>
        </div>

        <div
            class="readout"
            class:readout--active={hoveredIndex >= 0}
            aria-live="polite"
        >
            {#if hoveredIndex >= 0 && cells[hoveredIndex]}
                <span
                    class="readout-class"
                    style="color: {cells[hoveredIndex].challenge.theme.accent};"
                >
                    {cells[hoveredIndex].challenge.theme.label}
                </span>
                <span class="readout-title">
                    {cells[hoveredIndex].challenge.title}
                </span>
            {:else}
                <span class="readout-hint">hover a cell — each is a problem we solved</span>
            {/if}
        </div>
    </div>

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
    .challenges {
        width: 100%;
        max-width: 820px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        align-items: center;
    }

    .challenges-head {
        width: 100%;
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        margin-bottom: 1.25rem;
    }

    .challenges-head h1 {
        font-family: var(--argo-display, "Syne", sans-serif);
        font-weight: 700;
        font-size: clamp(1.7rem, 4vw, 2.5rem);
        text-transform: uppercase;
        letter-spacing: 0.02em;
        margin: 0;
        color: var(--argo-text, #fff);
    }

    .challenges-count {
        font-size: 0.68rem;
        letter-spacing: 0.28em;
        text-transform: uppercase;
        color: var(--argo-text-dim, rgba(255, 255, 255, 0.45));
    }

    .challenges-stage {
        position: relative;
        width: 100%;
        aspect-ratio: 1.6 / 1;
    }

    .challenges-map {
        position: absolute;
        left: 0;
        top: 0;
        width: 100%;
        height: 160%;
        transform-origin: top center;
        transform: scaleY(0.625);
    }

    .cells-svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        overflow: visible;
        pointer-events: none;
    }

    .cell-path {
        stroke: rgba(188, 216, 255, 0.22);
        stroke-width: 1;
        transition:
            stroke 300ms ease,
            opacity 300ms ease;
        opacity: 0.65;
    }

    .cell-path--hovered {
        stroke: var(--cell-accent, rgba(188, 216, 255, 0.9));
        opacity: 1;
    }

    .cell-bubble {
        position: absolute;
        cursor: pointer;
        outline: none;
    }

    .sonar {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 60%;
        height: 60%;
        border-radius: 50%;
        border: 1px solid rgba(188, 216, 255, 0.5);
        opacity: 0;
        transform: translate(-50%, -50%);
        pointer-events: none;
    }

    .cell-bubble:hover .sonar,
    .cell-bubble:focus-visible .sonar {
        opacity: 1;
        animation: sonar-ping 1.6s cubic-bezier(0, 0.2, 0.4, 1) infinite;
    }

    @keyframes sonar-ping {
        0% {
            transform: translate(-50%, -50%) scale(0.4);
            opacity: 0.9;
        }
        100% {
            transform: translate(-50%, -50%) scale(1.35);
            opacity: 0;
        }
    }

    .readout {
        min-height: 3.2rem;
        margin-top: 0.75rem;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.4rem;
        text-align: center;
        transition: opacity 240ms ease;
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

    .readout-hint {
        font-size: 0.7rem;
        letter-spacing: 0.2em;
        text-transform: uppercase;
        color: var(--argo-text-dim, rgba(255, 255, 255, 0.4));
    }

    /* Lightbox */
    .lightbox-header {
        position: fixed;
        top: 3rem;
        left: 50%;
        transform: translateX(-50%);
        z-index: 95;
        pointer-events: none;
    }

    .lightbox-header :global(a) {
        pointer-events: auto;
    }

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
        padding: 6rem 1rem;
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

        .lightbox-copy ul {
            text-align: left;
        }
    }
</style>
