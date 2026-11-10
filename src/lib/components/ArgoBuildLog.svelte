<script>
    import LiquidGlass from "$lib/components/LiquidGlass.svelte";
    import { buildLog } from "$lib/changelogEntries.svelte.js";
    import { argoPageTitles } from "$lib/content/index.js";
    import { world, getGroup } from "$lib/argo/worldSettings.svelte.js";

    const glass = $derived(getGroup("glass"));

    let hoveredIndex = $state(-1);

    const DEFAULT_IMAGE = "/images/gallery/gallery_1_thumb.webp";

    const lastUpdatedLabel = $derived(
        buildLog.lastUpdated
            ? buildLog.lastUpdated
                  .toLocaleDateString("en-US", {
                      month: "short",
                      day: "2-digit",
                      year: "numeric",
                      timeZone: "UTC",
                  })
                  .toUpperCase()
                  .replace(",", "")
            : "never",
    );
</script>

{#if buildLog.entries.length > 0}
    <div class="log">
        <header class="log-head">
            <h1>{(argoPageTitles.log ?? "Log").toLowerCase()}</h1>
            <span class="log-count">
                {buildLog.iterationCount}
                {buildLog.iterationCount === 1 ? "iteration" : "iterations"}
                · last updated {lastUpdatedLabel}
            </span>
        </header>

        <div class="log-entries">
            {#each buildLog.entries as entry, index (entry.basename)}
                <article class="log-entry">
                    <div class="log-thumb">
                        <LiquidGlass
                            imageSrc={entry.image || DEFAULT_IMAGE}
                            isHovered={hoveredIndex === index}
                            highlightBias={0.75}
                            refThickness={glass.refThickness}
                            refFactor={glass.refFactor}
                            dispersionR={glass.dispersionR}
                            dispersionG={glass.dispersionG}
                            dispersionB={glass.dispersionB}
                            baseDispersion={glass.baseDispersion}
                            hoverDispersion={glass.hoverDispersion}
                            blurRadius={glass.blurRadius}
                            fresnelFactor={glass.fresnelFactor}
                            glareFactor={glass.glareFactor}
                            shineStrength={glass.shineStrength}
                        />
                    </div>

                    <div
                        class="log-copy"
                        onmouseenter={() => (hoveredIndex = index)}
                        onmouseleave={() => (hoveredIndex = -1)}
                        role="group"
                    >
                        <span class="log-date">{entry.dateLabel}</span>
                        <h2 class="log-title">{entry.title}</h2>
                        {@html entry.bodyHtml}
                    </div>
                </article>
            {/each}
        </div>
    </div>
{/if}

<style>
    .log {
        width: 100%;
        max-width: 920px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
    }

    .log-head {
        width: 100%;
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        margin-bottom: 1.25rem;
    }

    .log-head h1 {
        font-family: var(--argo-display, "Syne", sans-serif);
        font-weight: 700;
        font-size: clamp(1.7rem, 4vw, 2.5rem);
        text-transform: uppercase;
        letter-spacing: 0.02em;
        margin: 0;
        color: var(--argo-text, #fff);
    }

    .log-count {
        font-size: 0.68rem;
        letter-spacing: 0.28em;
        text-transform: uppercase;
        color: var(--argo-text-dim, rgba(255, 255, 255, 0.45));
    }

    .log-entries {
        display: flex;
        flex-direction: column;
    }

    .log-entry {
        display: grid;
        grid-template-columns: 190px 1fr;
        gap: clamp(1.5rem, 4vw, 3rem);
        align-items: start;
        padding: 2.2rem 0;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
    }

    .log-entry:first-of-type {
        border-top: none;
    }

    .log-thumb {
        width: 190px;
        height: 190px;
    }

    .log-copy {
        min-width: 0;
        padding-top: 0.2rem;
        cursor: default;
    }

    .log-date {
        display: block;
        font-size: 0.64rem;
        letter-spacing: 0.32em;
        text-transform: uppercase;
        color: var(--argo-text-dim, rgba(255, 255, 255, 0.45));
        margin-bottom: 0.7rem;
    }

    .log-title {
        font-family: var(--argo-display, "Syne", sans-serif);
        font-weight: 600;
        font-size: clamp(1.25rem, 2.6vw, 1.8rem);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--argo-text, #fff);
        margin: 0 0 0.9rem;
    }

    .log-copy :global(p) {
        color: var(--argo-text-dim, rgba(255, 255, 255, 0.68));
        font-size: 0.97rem;
        line-height: 1.75;
        margin: 0 0 0.8rem;
    }

    .log-copy :global(ul) {
        margin: 0 0 0.8rem;
        padding-left: 1.2rem;
    }

    .log-copy :global(li) {
        color: var(--argo-text-dim, rgba(255, 255, 255, 0.68));
        font-size: 0.97rem;
        line-height: 1.7;
        margin: 0.3rem 0;
    }

    .log-copy :global(h3) {
        font-family: var(--argo-display, "Syne", sans-serif);
        font-weight: 600;
        font-size: 1.05rem;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: var(--argo-text, rgba(255, 255, 255, 0.92));
        margin: 1.5rem 0 0.6rem;
    }

    .log-copy :global(code) {
        font-family: "Space Grotesk", monospace;
        font-size: 0.85em;
        color: rgba(255, 255, 255, 0.85);
        background: rgba(255, 255, 255, 0.07);
        padding: 0.1rem 0.35rem;
        border-radius: 3px;
    }

    .log-copy :global(a) {
        color: var(--argo-text, #fff);
        text-decoration: underline;
        text-underline-offset: 3px;
        text-decoration-color: rgba(255, 255, 255, 0.35);
    }

    @media (max-width: 640px) {
        .log-head {
            flex-direction: column;
            align-items: flex-start;
            gap: 0.5rem;
        }

        .log-entry {
            grid-template-columns: 1fr;
            gap: 1.2rem;
            padding: 1.8rem 0;
        }

        .log-thumb {
            width: 130px;
            height: 130px;
        }
    }
</style>
