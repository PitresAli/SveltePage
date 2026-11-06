<script>
    import { fade } from "svelte/transition";
    import { argoDesigns } from "$lib/argoContent.svelte.js";
    import ArgoArrowControl from "$lib/components/ArgoArrowControl.svelte";

    let index = $state(0);
    let touchStart = $state(null);

    const total = $derived(argoDesigns.length);
    const active = $derived(argoDesigns[index]);

    function prev() {
        if (total === 0) return;
        index = (index - 1 + total) % total;
    }

    function next() {
        if (total === 0) return;
        index = (index + 1) % total;
    }

    function handleKeydown(e) {
        if (e.target?.closest?.('input, textarea, select, button, a, [role="button"], [role="slider"], [role="spinbutton"], [contenteditable]:not([contenteditable="false"])')) return;
        if (e.key === "ArrowLeft") {
            prev();
            e.preventDefault();
        } else if (e.key === "ArrowRight") {
            next();
            e.preventDefault();
        }
    }

    function handleTouchStart(e) {
        touchStart = e.touches?.[0]?.clientX ?? null;
    }

    function handleTouchEnd(e) {
        if (touchStart === null) return;
        const dx = (e.changedTouches?.[0]?.clientX ?? touchStart) - touchStart;
        if (dx < -40) next();
        else if (dx > 40) prev();
        touchStart = null;
    }
</script>

{#if total > 0}
    <div class="designs">
        <header class="designs-head">
            <h1>designs</h1>
            <span class="designs-count">{total} in order</span>
        </header>

        <div class="story">
            <ArgoArrowControl direction="prev" size={56} onclick={prev} label="Previous design" />

            <div
                class="design-viewport"
                ontouchstart={handleTouchStart}
                ontouchend={handleTouchEnd}
            >
                {#key active.basename}
                    <article class="design-card" in:fade={{ duration: 320 }}>
                        <div class="design-frame">
                            <img
                                class="design-image"
                                src={active.image}
                                alt={active.title}
                                loading="lazy"
                                decoding="async"
                            />
                        </div>
                        <div class="design-copy">
                            <span class="design-date">{active.dateLabel}</span>
                            <h2 class="design-title">{active.title}</h2>
                            {#if active.bodyHtml}
                                <div class="design-body">{@html active.bodyHtml}</div>
                            {/if}
                        </div>
                    </article>
                {/key}
            </div>

            <ArgoArrowControl direction="next" size={56} onclick={next} label="Next design" />
        </div>

        <div class="progress" aria-label="Select design">
            {#each argoDesigns as _, i}
                <button
                    type="button"
                    class="progress-seg"
                    class:progress-seg--active={i === index}
                    onmouseenter={() => (index = i)}
                    onclick={() => (index = i)}
                    aria-label={`Show design ${i + 1}`}
                    aria-current={i === index ? "true" : undefined}
                ></button>
            {/each}
        </div>

        <p class="hint">use arrows or swipe — chronological, oldest first</p>
    </div>
{/if}

<svelte:window onkeydown={handleKeydown} />

<style>
    .designs {
        width: 100%;
        max-width: 960px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        align-items: center;
    }

    .designs-head {
        width: 100%;
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        margin-bottom: 1.25rem;
    }

    .designs-head h1 {
        font-family: var(--argo-display, "Syne", sans-serif);
        font-weight: 700;
        font-size: clamp(1.7rem, 4vw, 2.5rem);
        text-transform: uppercase;
        letter-spacing: 0.02em;
        margin: 0;
        color: var(--argo-text, #fff);
    }

    .designs-count {
        font-size: 0.68rem;
        letter-spacing: 0.28em;
        text-transform: uppercase;
        color: var(--argo-text-dim, rgba(255, 255, 255, 0.45));
    }

    .story {
        width: 100%;
        display: grid;
        grid-template-columns: auto 1fr auto;
        align-items: center;
        gap: 1rem;
    }

    .design-viewport {
        min-width: 0;
        overflow: hidden;
    }

    .design-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1.1rem;
    }

    .design-frame {
        width: 100%;
        display: flex;
        justify-content: center;
    }

    .design-image {
        max-width: 100%;
        max-height: 64vh;
        object-fit: contain;
        display: block;
        border-radius: 6px;
        box-shadow: 0 24px 70px rgba(0, 0, 0, 0.55);
        border: 1px solid rgba(255, 255, 255, 0.08);
    }

    .design-copy {
        text-align: center;
        max-width: 620px;
    }

    .design-date {
        font-size: 0.64rem;
        letter-spacing: 0.32em;
        text-transform: uppercase;
        color: var(--argo-text-dim, rgba(255, 255, 255, 0.45));
    }

    .design-title {
        font-family: var(--argo-display, "Syne", sans-serif);
        font-weight: 600;
        font-size: clamp(1.3rem, 2.6vw, 1.9rem);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--argo-text, #fff);
        margin: 0.5rem 0 0;
    }

    .design-body :global(p) {
        color: var(--argo-text-dim, rgba(255, 255, 255, 0.68));
        font-size: 0.96rem;
        line-height: 1.7;
        margin: 0.6rem 0 0;
    }

    .progress {
        display: flex;
        gap: 0;
        justify-content: center;
        margin-top: 1.6rem;
    }

    .progress-seg {
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        background: transparent;
        border: 0;
        padding: 0;
        cursor: pointer;
    }

    .progress-seg::after {
        content: "";
        width: 34px;
        height: 2px;
        border-radius: 1px;
        background: rgba(255, 255, 255, 0.14);
        transition: background 260ms ease;
    }

    .progress-seg--active::after {
        background: var(--argo-caustic, #bcd8ff);
        box-shadow: 0 0 8px rgba(188, 216, 255, 0.5);
    }

    .progress-seg:focus-visible { outline: 2px solid white; outline-offset: -3px; }

    .hint {
        margin-top: 1rem;
        font-size: 0.68rem;
        letter-spacing: 0.22em;
        text-transform: uppercase;
        color: var(--argo-text-dim, rgba(255, 255, 255, 0.35));
    }

    @media (max-width: 768px) {
        .story {
            grid-template-columns: 1fr;
            gap: 0.8rem;
        }

        .story > :global(button) {
            justify-self: center;
        }

        .design-image {
            max-height: 56vh;
        }
    }
</style>
