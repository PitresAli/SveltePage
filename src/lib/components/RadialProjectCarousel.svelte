<script>
    import { onMount, onDestroy } from "svelte";
    import { goto } from "$app/navigation";
    import ProjectCover from "./ProjectCover.svelte";
    import {
        projectCoverSettings,
        viewportLayoutSettings,
    } from "$lib/projectCoverSettings.svelte.js";
    import { ticker } from "$lib/ticker.js";

    let {
        projects = [],
        onSpotlightChange = null,
        isFrozen = false, // Pass to ProjectCover to prevent reverse on navigation
        startExpanded = false, // Start spotlight cover in expanded/complete state
        initialIndex = 0,
        spotlightLimit = null, // Null = all projects spotlightable, number = limit (for BGCD)
        spotlightStart = 0, // First index that can be spotlighted
        frameWidth = 0,
        frameHeight = 0,
        viewportMode = "widescreen",
        viewportScale = 1,
        effectiveFrameHeight = 0,
    } = $props();

    // Calculate effective spotlight range
    let effectiveSpotlightLimit = $derived(
        spotlightLimit !== null ? spotlightLimit : projects.length,
    );

    let containerRef;
    let scrollOffset = $state(0);
    let targetScrollOffset = $state(0);
    let isAnimating = $state(false);
    let spotlightIndex = $state(0);
    let activeLayout = $derived(viewportLayoutSettings[viewportMode]);
    let logicalWidth = $derived(frameWidth || 0);
    let logicalHeight = $derived(effectiveFrameHeight || frameHeight || 0);
    let isCompactLayout = $derived(viewportMode !== "widescreen");
    let allowManualSpin = $derived(viewportMode === "widescreen");

    // Touch swipe navigation for compact layouts
    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;
    let isSwiping = false;

    // floaty smooth scroll interpolation
    let animationFrame;
    const SCROLL_SENSITIVITY = 0.006;

    // Initialize from prop on mount
    onMount(() => {
        scrollOffset = initialIndex;
        targetScrollOffset = initialIndex;
        spotlightIndex = initialIndex;

        window.addEventListener("wheel", handleWheel, { passive: false });
        window.addEventListener("keydown", handleKeydown);

        if (onSpotlightChange && projects.length > 0) {
            onSpotlightChange(projects[spotlightIndex], spotlightIndex);
        }

        return () => {
            window.removeEventListener("wheel", handleWheel);
            window.removeEventListener("keydown", handleKeydown);
            ticker.remove("carousel-scroll");
        };
    });

    // Calculate angle for each project based on scroll offset
    function getProjectAngle(projectIndex) {
        const n = projects.length;
        if (n === 0) return 0;

        // Linear arrangement: each project at a fixed angle offset from spotlight
        // Spotlight is always at angle 0 (rightmost)
        const distFromSpotlight = projectIndex - spotlightIndex;

        let baseAngle;

        const firstGap = activeLayout.coverSpacingExpanded;
        const standardGap = activeLayout.coverSpacing;

        if (distFromSpotlight === 0) {
            baseAngle = 0;
        } else if (distFromSpotlight > 0) {
            // e.g. dist=1 -> firstGap
            // e.g. dist=2 -> firstGap + standardGap
            baseAngle = firstGap + (distFromSpotlight - 1) * standardGap;
        } else {
            // dist < 0
            // e.g. dist=-1 -> -firstGap
            // e.g. dist=-2 -> -(firstGap + standardGap)
            baseAngle = -(
                firstGap +
                (Math.abs(distFromSpotlight) - 1) * standardGap
            );
        }

        return baseAngle;
    }

    // Convert angle to position on screen
    function angleToPosition(angleDeg) {
        const width = logicalWidth || 0;
        const height = logicalHeight || 0;
        const activeX = width * (activeLayout.focusX ?? 0.333);
        const activeY = height * (activeLayout.focusY ?? 0.5);

        if (!isCompactLayout) {
            const radius = Math.max(
                1,
                width * (activeLayout.arcRadiusMultiplier ?? 0.3),
            );
            const centerX = activeX - radius;
            const centerY = activeY;
            const angleRad = (angleDeg * Math.PI) / 180;

            return {
                x: centerX + radius * Math.cos(angleRad),
                y: centerY - radius * Math.sin(angleRad),
            };
        }

        const radius = Math.max(
            1,
            height * (activeLayout.arcRadiusMultiplier ?? 0.34),
        );
        const centerX = activeX;
        const centerY = activeY + radius;
        const angleRad = ((angleDeg + 90) * Math.PI) / 180;

        return {
            x: centerX + radius * Math.cos(angleRad),
            y: centerY - radius * Math.sin(angleRad),
        };
    }

    function clampTarget(value) {
        return Math.max(
            spotlightStart,
            Math.min(spotlightStart + effectiveSpotlightLimit - 1, value),
        );
    }

    function queueScrollTarget(nextTarget) {
        targetScrollOffset = clampTarget(nextTarget);

        if (!isAnimating) {
            isAnimating = true;
            ticker.add("carousel-scroll", animateScroll);
        }
    }

    function handleKeydown(e) {
        if (e.target?.closest?.('input, textarea, select, button, a, [role="button"], [role="slider"], [role="spinbutton"], [contenteditable]:not([contenteditable="false"])')) return;
        if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
            e.preventDefault();
            stepSpotlight(-1);
        } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
            e.preventDefault();
            stepSpotlight(1);
        }
    }

    function handleWheel(e) {
        e.preventDefault();
        e.stopPropagation();

        const axisDelta = isCompactLayout
            ? Math.abs(e.deltaX) > 0.5
                ? e.deltaX
                : e.deltaY
            : e.deltaY;

        queueScrollTarget(targetScrollOffset - axisDelta * SCROLL_SENSITIVITY);
    }

    // Touch swipe handlers for mobile navigation
    function handleTouchStart(e) {
        if (!isCompactLayout) return;

        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        touchStartTime = Date.now();
        isSwiping = true;
    }

    function handleTouchMove(e) {
        if (!isCompactLayout) return;
        if (!isSwiping) return;

        const touchX = e.touches[0].clientX;
        const touchY = e.touches[0].clientY;
        const deltaX = touchStartX - touchX;
        const deltaY = touchStartY - touchY;

        // If horizontal swipe is more dominant than vertical, prevent default
        if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 10) {
            e.preventDefault();
        }
    }

    function handleTouchEnd(e) {
        if (!isCompactLayout) {
            isSwiping = false;
            return;
        }
        if (!isSwiping) return;

        const touchEndX = e.changedTouches[0].clientX;
        const touchEndY = e.changedTouches[0].clientY;
        const deltaX = touchStartX - touchEndX;
        const deltaY = touchStartY - touchEndY;

        if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 30) {
            // Deterministic one-step swipe for reliable mobile/tablet navigation.
            // deltaX > 0 means finger moved left; deltaX < 0 means finger moved right.
            if (deltaX > 0) {
                stepSpotlight(-1);
            } else {
                stepSpotlight(1);
            }
        }

        isSwiping = false;
    }

    // Position cache: avoid trig recomputation when scrollOffset rounds to same bucket
    let posCache = $state(new Map());
    const CACHE_BUCKET = 0.01;

    function getCachedAngleAndPos(projectIndex) {
        const key = projectIndex;
        const cached = posCache.get(key);
        const bucket = Math.round(scrollOffset / CACHE_BUCKET);
        if (cached && cached.bucket === bucket) return cached;
        const angle = getProjectAngle(projectIndex);
        const pos = angleToPosition(angle);
        const tangentRotation = -angle + (activeLayout.rotationOffset ?? 0);
        const entry = { angle, pos, tangentRotation, bucket };
        if (posCache.size > 200) posCache.clear();
        posCache.set(key, entry);
        return entry;
    }

    function animateScroll() {
        const diff = targetScrollOffset - scrollOffset;

        if (Math.abs(diff) < 0.001) {
            scrollOffset = targetScrollOffset;
            isAnimating = false;
            posCache.clear();
            updateSpotlight();
            return false;
        }

        scrollOffset += diff * projectCoverSettings.scrollSmoothing;
        posCache.clear();
        updateSpotlight();
    }

    function updateSpotlight() {
        const n = projects.length;
        if (n === 0) return;

        let newIndex = Math.round(scrollOffset);
        newIndex = Math.max(0, Math.min(n - 1, newIndex));

        if (newIndex !== spotlightIndex) {
            spotlightIndex = newIndex;
            if (onSpotlightChange) {
                onSpotlightChange(projects[spotlightIndex], spotlightIndex);
            }
        }
    }

    function handleCoverClick(e, project, index) {
        if (index === spotlightIndex) {
            if (typeof sessionStorage !== "undefined") {
                sessionStorage.setItem(
                    "projectReturnIndex",
                    spotlightIndex.toString(),
                );
            }
            const link = project.slug
                ? `/projects/${project.slug}`
                : `/projects/${encodeURIComponent(project.title)}`;
            goto(link);
        } else {
            const isInSpotlightRange =
                index >= spotlightStart &&
                index < spotlightStart + effectiveSpotlightLimit;

            if (isInSpotlightRange) {
                queueScrollTarget(index);
            }
        }
    }

    function stepSpotlight(step) {
        queueScrollTarget(spotlightIndex + step);
    }

    onDestroy(() => {
        window.removeEventListener("wheel", handleWheel);
        if (animationFrame) {
            cancelAnimationFrame(animationFrame);
        }
    });
</script>

<div
    class="radial-carousel"
    bind:this={containerRef}
    ontouchstart={handleTouchStart}
    ontouchmove={handleTouchMove}
    ontouchend={handleTouchEnd}
    ontouchcancel={handleTouchEnd}
    style={`transform: scale(${viewportScale}); transform-origin: center center;`}
>
    {#if effectiveSpotlightLimit > 1}
        {@const canGoPrev = spotlightIndex > spotlightStart}
        {@const canGoNext =
            spotlightIndex < spotlightStart + effectiveSpotlightLimit - 1}

        <div class={`nav-controls nav-controls-${viewportMode}`}>
            {#if viewportMode === "widescreen"}
                <button
                    class="nav-button"
                    class:disabled={!canGoPrev}
                    type="button"
                    aria-label="Previous project"
                    disabled={!canGoPrev}
                    onclick={() => stepSpotlight(-1)}
                >
                    <span class="material-symbols-rounded">keyboard_arrow_up</span>
                </button>
                <button
                    class="nav-button"
                    class:disabled={!canGoNext}
                    type="button"
                    aria-label="Next project"
                    disabled={!canGoNext}
                    onclick={() => stepSpotlight(1)}
                >
                    <span class="material-symbols-rounded">keyboard_arrow_down</span>
                </button>
            {:else}
                <button
                    class="nav-button nav-button-prev"
                    class:disabled={!canGoPrev}
                    type="button"
                    aria-label="Previous project"
                    disabled={!canGoPrev}
                    onclick={() => stepSpotlight(-1)}
                >
                    <span class="material-symbols-rounded">keyboard_arrow_left</span>
                </button>
                <button
                    class="nav-button nav-button-next"
                    class:disabled={!canGoNext}
                    type="button"
                    aria-label="Next project"
                    disabled={!canGoNext}
                    onclick={() => stepSpotlight(1)}
                >
                    <span class="material-symbols-rounded">keyboard_arrow_right</span>
                </button>
            {/if}
        </div>
    {/if}

    {#each projects as project, i}
        {@const data = getCachedAngleAndPos(i)}
        {@const isSpotlight = i === spotlightIndex}
        {@const pos = data.pos}
        {@const tangentRotation = data.tangentRotation}
        {@const rotDeg = data.angle}

        <div
            class="cover-wrapper"
            class:spotlight={isSpotlight}
            style="
                transform: translate({pos.x}px, {pos.y}px) translate(-50%, -50%) rotate({tangentRotation}deg) scale({isSpotlight
                ? activeLayout.spotlightScale
                : 1});
                z-index: {isSpotlight ? 100 : 50 - Math.abs(rotDeg)};
                --carousel-duration: {projectCoverSettings.carouselDuration}s;
            "
        >
            <ProjectCover
                {project}
                {isSpotlight}
                {isFrozen}
                startExpanded={isSpotlight && startExpanded}
                angle={rotDeg}
                onclick={(e) => handleCoverClick(e, project, i)}
                {allowManualSpin}
                transitionName={isSpotlight ? "project-cover" : ""}
            />
        </div>
    {/each}
</div>

<style>
    .radial-carousel {
        position: absolute;
        inset: 0;
        overflow: visible;
        pointer-events: none;
        transform-origin: center center;
        touch-action: none;
    }

    .cover-wrapper {
        position: absolute;
        left: 0;
        top: 0;
        transition:
            transform var(--carousel-duration, 0.8s)
                cubic-bezier(0.33, 1, 0.68, 1),
            z-index 0.2s;
        pointer-events: auto;
        will-change: transform;
    }

    .cover-wrapper.spotlight {
        transition:
            transform calc(var(--carousel-duration, 0.8s) * 0.875)
                cubic-bezier(0.33, 1, 0.68, 1),
            z-index 0s;
    }

    .nav-controls {
        position: absolute;
        inset: 0;
        pointer-events: none;
        z-index: 220;
    }

    .nav-controls-widescreen {
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: flex-start;
        gap: 14px;
        padding-left: 22px;
    }

    .nav-button {
        pointer-events: auto;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 42px;
        height: 42px;
        padding: 0;
        border: none;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.03);
        color: rgba(255, 255, 255, 0.72);
        backdrop-filter: blur(10px);
        cursor: pointer;
        transition:
            opacity 0.2s ease,
            color 0.2s ease,
            background 0.2s ease;
    }

    .nav-controls-square .nav-button,
    .nav-controls-mobile .nav-button {
        position: absolute;
        top: 25%;
        transform: translateY(-50%);
    }

    .nav-button-prev {
        left: 18px;
    }

    .nav-button-next {
        right: 18px;
    }

    .nav-button:hover:not(:disabled) {
        color: rgba(255, 255, 255, 0.96);
        background: rgba(255, 255, 255, 0.07);
    }

    .nav-button:disabled,
    .nav-button.disabled {
        opacity: 0.18;
        cursor: default;
    }

    .nav-button :global(.material-symbols-rounded) {
        font-size: 30px;
        line-height: 1;
        font-variation-settings:
            "FILL" 0,
            "wght" 200,
            "GRAD" -25,
            "opsz" 24;
    }
</style>
