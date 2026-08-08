<script>
    import { onMount } from "svelte";
    import OrganicGlass from "$lib/components/OrganicGlass.svelte";
    import { glassSettings } from "$lib/glassSettings.svelte.js";
    import { mobilePerformance } from "$lib/mobilePerformance.svelte.js";
    import { computeVoronoiLayout } from "./voronoiLayout.js";

    const readyImageCache =
        globalThis.__picturesReadyImageCache ||
        (globalThis.__picturesReadyImageCache = new Set());

    let {
        images = [],
        onHoverChange = () => {},
        onImageClick = () => {},
    } = $props();

    // Container measurements
    let containerEl = $state(null);
    let containerSize = $state({ width: 0, height: 0 });

    // Touch state for tap-to-preview → tap-to-open
    let previewIndex = $state(-1);
    let previewTimeout = $state(null);

    // Hover state (desktop)
    let hoveredIndex = $state(-1);

    // Layout data
    let layoutData = $state({
        cells: [],
        allCenters: [],
        gap: 0,
        smoothness: 0,
    });
    let lastLayoutKey = $state("");
    let cellLoadState = $state(new Map());

    // DPR for coordinate scaling
    let currentDPR = $state(1);

    function getCellKey(index, src) {
        return `${index}|${src ?? ""}`;
    }

    function getCurrentSrc(index) {
        return images[index]?.src ?? "";
    }

    function isCellReady(index) {
        const src = getCurrentSrc(index);
        return cellLoadState.get(getCellKey(index, src)) === "ready";
    }

    function handleCellReady(index, src) {
        if (!src || src !== getCurrentSrc(index)) return;

        readyImageCache.add(src);
        const key = getCellKey(index, src);
        if (cellLoadState.get(key) === "ready") return;

        const next = new Map(cellLoadState);
        next.set(key, "ready");
        cellLoadState = next;
    }

    function handleCellError(index, src, reason) {
        if (!src || src !== getCurrentSrc(index)) return;

        const key = getCellKey(index, src);
        const current = cellLoadState.get(key);
        if (current === "ready") return;

        const next = new Map(cellLoadState);
        next.set(key, reason === "timeout" ? "timeout" : "failed");
        cellLoadState = next;
    }

    $effect(() => {
        const signature = images.map((img) => img?.src ?? "").join("|");
        void signature;

        const next = new Map();
        for (let i = 0; i < images.length; i++) {
            const src = images[i]?.src ?? "";
            const key = getCellKey(i, src);
            next.set(key, src && readyImageCache.has(src) ? "ready" : "pending");
        }
        cellLoadState = next;
    });

    function generateLayout() {
        const w = containerSize.width;
        const h = containerSize.height;
        if (!w || !h || images.length === 0) return;

        // Cache key to avoid recalculating on tiny resizes
        const layoutKey = `${Math.round(w / 8)}_${Math.round(h / 8)}_${images.length}`;
        if (layoutKey === lastLayoutKey) return;
        lastLayoutKey = layoutKey;

        layoutData = computeVoronoiLayout(w, h, images.length);
    }

    /**
     * Get all cell centers scaled by DPR for shader use
     */
    function getScaledAllCenters() {
        const dpr = currentDPR;
        return layoutData.allCenters.map((v) => v * dpr);
    }

    /**
     * Get bounds offset scaled by DPR for shader use
     */
    function getScaledBoundsOffset(cell) {
        const dpr = currentDPR;
        return [cell.boundsOffset[0] * dpr, cell.boundsOffset[1] * dpr];
    }

    // ─── Interaction Logic (Organic Hitbox) ───

    function smin(a, b, k) {
        if (k < 0.001) return Math.min(a, b);
        const h = Math.max(k - Math.abs(a - b), 0.0) / k;
        return Math.min(a, b) - h * h * k * 0.25;
    }

    function getHitCell(x, y) {
        const { allCenters } = layoutData;
        const gap = layoutData.gap || 0;
        const smoothness =
            layoutData.smoothness <= 0 ? 30 : layoutData.smoothness;

        const count = allCenters.length / 2;
        if (count === 0) return -1;

        // Find closest cell using organic distance (SDF)
        for (let i = 0; i < count; i++) {
            const cx = allCenters[i * 2];
            const cy = allCenters[i * 2 + 1];

            // Optimization: Quick bounding box check first (with margin)
            if (Math.abs(x - cx) > 400 || Math.abs(y - cy) > 400) continue;

            const distToThis = Math.hypot(x - cx, y - cy);

            // Check against all others
            let distToOthers = Infinity;

            // Optimization: If simple radial check passes deep inside, return early?
            // Better to be accurate.

            let foundOther = false;
            for (let j = 0; j < count; j++) {
                if (i === j) continue;
                const ox = allCenters[j * 2];
                const oy = allCenters[j * 2 + 1];

                // Only consider neighbors within range?
                // For simplicity, check all. JS is fast.
                const distToOther = Math.hypot(x - ox, y - oy);

                if (!foundOther) {
                    distToOthers = distToOther;
                    foundOther = true;
                } else {
                    distToOthers = smin(distToOthers, distToOther, smoothness);
                }
            }

            // Fallback for single cell
            if (!foundOther) {
                // If only 1 cell, hit if within some radius?
                // Or just always hit relative to center?
                // Let's assume standard voronoi logic: if distToThis is small enough
                if (distToThis < 500) return i;
                continue;
            }

            // SDF Formula (must match shader):
            // Inside: distToThis < distToOthers
            // Boundary: distToThis - distToOthers + gap = 0
            // Inside: (distToThis - distToOthers) * 0.5 + gap * 0.5 < 0
            // => distToThis - distToOthers + gap < 0

            const sdf = distToThis - distToOthers + gap;

            if (sdf < 0) {
                return i;
            }
        }
        return -1;
    }

    function handleInteraction(e, type) {
        if (!containerEl) return;
        const rect = containerEl.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const hitIndex = getHitCell(x, y);

        if (type === "move") {
            if (hitIndex !== hoveredIndex) {
                hoveredIndex = hitIndex;
                onHoverChange(hitIndex !== -1);
            }
        } else if (type === "click") {
            if (hitIndex !== -1) {
                handleCellClick(hitIndex, e);
            } else {
                // Background click
                if (previewIndex !== -1) {
                    previewIndex = -1;
                    onHoverChange(false);
                    if (previewTimeout) clearTimeout(previewTimeout);
                }
            }
        }
    }

    $effect(() => {
        if (containerSize.width && containerSize.height && images.length) {
            generateLayout();
        }
    });

    $effect(() => {
        if (!containerEl) return;
        const updateSize = () => {
            currentDPR = Math.min(
                window.devicePixelRatio,
                mobilePerformance.maxDPR,
            );
            containerSize = {
                width: containerEl.clientWidth,
                height: containerEl.clientHeight,
            };
        };
        updateSize();
        const observer = new ResizeObserver(updateSize);
        observer.observe(containerEl);
        return () => observer.disconnect();
    });

    // Touch: tap-to-preview → tap-to-open
    function handleCellClick(index, e) {
        // Explicitly check for mouse input to support hybrid devices
        const isMouse = e && e.pointerType === "mouse";

        if (!isMouse && mobilePerformance.hasTouch) {
            if (previewIndex === index) {
                // Second tap: open lightbox
                previewIndex = -1;
                if (previewTimeout) clearTimeout(previewTimeout);
                onImageClick(index);
            } else {
                // First tap: preview
                previewIndex = index;
                onHoverChange(true);

                if (previewTimeout) clearTimeout(previewTimeout);
                previewTimeout = setTimeout(() => {
                    if (previewIndex === index) {
                        previewIndex = -1;
                        onHoverChange(false);
                    }
                }, 3000);
            }
        } else {
            // Desktop (or mouse): direct click opens lightbox
            onImageClick(index);
        }
    }

    /**
     * Determine tint color based on hover state.
     * On hover: slightly increased tint alpha for subtle glow.
     */
    function getTintColor(index) {
        const gs = glassSettings.values;
        const isActive = hoveredIndex === index || previewIndex === index;
        const alpha = isActive ? Math.max(gs.tintA + 0.12, 0.15) : gs.tintA;
        return [gs.tintR, gs.tintG, gs.tintB, alpha];
    }

    onMount(() => {
        return () => {
            if (previewTimeout) clearTimeout(previewTimeout);
        };
    });

    // Compute random delays for staggered entrance
    let randomDelays = $derived.by(() => {
        if (!images || images.length === 0) return [];
        // Use a simple seeded random or just Math.random() if chaos is desired.
        // User asked for "randomly in time".
        return images.map(() => Math.random() * 800);
    });
</script>

<div
    class="voronoi-gallery-container"
    bind:this={containerEl}
    onclick={(e) => handleInteraction(e, "click")}
    onmousemove={(e) => handleInteraction(e, "move")}
    onmouseleave={() => {
        hoveredIndex = -1;
        onHoverChange(false);
    }}
    role="presentation"
>
    {#each layoutData.cells as cell, i (cell.photoIndex)}
        <div
            class="voronoi-cell"
            class:is-hovered={hoveredIndex === cell.photoIndex}
            class:is-preview={previewIndex === cell.photoIndex}
            class:is-ready={isCellReady(cell.photoIndex)}
            style="
                left: {cell.x}px;
                top: {cell.y}px;
                width: {cell.width}px;
                height: {cell.height}px;
            "
        >
            <div class="cell-glass-wrapper">
                <OrganicGlass
                    imageSrc={images[cell.photoIndex]?.src ?? ""}
                    initiallyVisible={isCellReady(cell.photoIndex)}
                    loadTimeoutMs={5000}
                    onReady={({ src }) =>
                        handleCellReady(cell.photoIndex, src)}
                    onError={({ src, reason }) =>
                        handleCellError(
                            cell.photoIndex,
                            src,
                            reason,
                        )}
                    isHovered={hoveredIndex === cell.photoIndex ||
                        previewIndex === cell.photoIndex}
                    highlightBias={0.5}
                    transitionDelay={randomDelays[cell.photoIndex] || 0}
                    allCenters={getScaledAllCenters()}
                    cellCount={images.length}
                    thisCellIndex={cell.photoIndex}
                    boundsOffset={getScaledBoundsOffset(cell)}
                    gap={layoutData.gap * currentDPR}
                    smoothness={layoutData.smoothness * currentDPR}
                    refThickness={glassSettings.values.refThickness}
                    refFactor={glassSettings.values.refFactor}
                    dispersionR={glassSettings.values.dispersionR}
                    dispersionG={glassSettings.values.dispersionG}
                    dispersionB={glassSettings.values.dispersionB}
                    baseDispersion={glassSettings.values.baseDispersion}
                    hoverDispersion={glassSettings.values.hoverDispersion}
                    blurRadius={glassSettings.values.blurRadius}
                    fresnelRange={glassSettings.values.fresnelRange}
                    fresnelHardness={glassSettings.values.fresnelHardness}
                    fresnelFactor={glassSettings.values.fresnelFactor}
                    glareAngle={glassSettings.values.glareAngle}
                    glareFactor={glassSettings.values.glareFactor}
                    glareConvergence={glassSettings.values.glareConvergence}
                    glareRange={glassSettings.values.glareRange}
                    glareHardness={glassSettings.values.glareHardness}
                    shineStrength={glassSettings.values.shineStrength}
                    lightingIntensity={glassSettings.values.lightingIntensity}
                    tintColor={getTintColor(cell.photoIndex)}
                />
            </div>
        </div>
    {/each}

    {#if previewIndex !== -1}
        <div class="preview-indicator">
            <span>Tap to view</span>
        </div>
    {/if}
</div>

<style>
    .voronoi-gallery-container {
        width: 100%;
        height: 100%;
        position: relative;
        overflow: hidden;
        /* Ensure touch actions work */
        touch-action: pan-y;
        user-select: none;
        -webkit-user-select: none;
    }

    .voronoi-cell {
        position: absolute;
        pointer-events: none; /* KEY: Let clicks pass through to container */
        opacity: 0;
        transition:
            filter 0.3s ease,
            opacity 520ms cubic-bezier(0.22, 0.61, 0.36, 1);
        z-index: 1;
    }

    .voronoi-cell.is-ready {
        opacity: 1;
    }

    .voronoi-cell:hover,
    .voronoi-cell.is-hovered {
        z-index: 2;
        filter: brightness(1.05);
    }

    .voronoi-cell.is-preview {
        z-index: 10;
        filter: brightness(1.1);
    }

    .cell-glass-wrapper {
        width: 100%;
        height: 100%;
        position: relative;
    }

    .preview-indicator {
        position: fixed;
        bottom: 30px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 30000;
        pointer-events: none;
        background: rgba(0, 0, 0, 0.6);
        backdrop-filter: blur(2px);
        padding: 8px 16px;
        border-radius: 20px;
    }

    .preview-indicator span {
        font-size: 1rem;
        color: rgba(255, 255, 255, 1);
        text-transform: uppercase;
        letter-spacing: 0.15em;
        white-space: nowrap;
    }
</style>
