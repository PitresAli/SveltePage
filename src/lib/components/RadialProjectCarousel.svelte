<script>
    import { onMount, onDestroy } from "svelte";
    import { goto } from "$app/navigation";
    import ProjectCover from "./ProjectCover.svelte";
    import {
        projectCoverSettings,
        getResponsiveDimensions,
    } from "$lib/projectCoverSettings.svelte.js";

    let {
        projects = [],
        onSpotlightChange = null,
        isFrozen = false, // Pass to ProjectCover to prevent reverse on navigation
        startExpanded = false, // Start spotlight cover in expanded/complete state
        initialIndex = 0,
        spotlightLimit = null, // Null = all projects spotlightable, number = limit (for BGCD)
        spotlightStart = 0, // First index that can be spotlighted
    } = $props();

    // Calculate effective spotlight range
    let effectiveSpotlightLimit = $derived(
        spotlightLimit !== null ? spotlightLimit : projects.length,
    );

    // Radial array configuration
    // Arc center is on the left edge, radius is less than page width
    // Spotlight position is at the rightmost point of the arc
    const ARC_CONFIG = {
        // Angle range: smaller for tighter clustering
        minAngle: -35,
        maxAngle: 35,
    };

    let containerRef;
    let scrollOffset = $state(initialIndex); // Initialize from prop immediately
    let targetScrollOffset = $state(initialIndex); // Initialize from prop immediately
    let isAnimating = $state(false);
    let spotlightIndex = $state(initialIndex); // Initialize from prop immediately
    let coverExpanded = $state(false); // Track when spotlight cover is expanded for spacing

    // Reactive viewport dimensions for responsive layout
    let windowWidth = $state(
        typeof window !== "undefined" ? window.innerWidth : 1920,
    );
    let windowHeight = $state(
        typeof window !== "undefined" ? window.innerHeight : 1080,
    );
    let isMobile = $derived(windowWidth < 768);

    // Get responsive dimensions based on viewport
    let responsiveSettings = $derived(
        getResponsiveDimensions(projectCoverSettings, windowWidth),
    );

    // Touch swipe navigation for mobile
    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;
    let isSwiping = false;

    // floaty smooth scroll interpolation
    let animationFrame;
    const SCROLL_SENSITIVITY = 0.006; // How much one scroll event moves (adjusted for floaty speed)

    // Initialize from prop on mount
    onMount(() => {
        scrollOffset = initialIndex;
        targetScrollOffset = initialIndex;
        spotlightIndex = initialIndex;

        // Update viewport dimensions
        const updateViewport = () => {
            windowWidth = window.innerWidth;
            windowHeight = window.innerHeight;
        };
        updateViewport();

        // Listen for resize events
        window.addEventListener("resize", updateViewport);

        // Listen on window to ensure scroll works
        window.addEventListener("wheel", handleWheel, { passive: false });

        // Initial spotlight notification
        if (onSpotlightChange && projects.length > 0) {
            onSpotlightChange(projects[spotlightIndex], spotlightIndex);
        }

        return () => {
            window.removeEventListener("resize", updateViewport);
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

        // Always use gap logic for spotlight
        // Gap logic: First neighbor is at coverSpacingExpanded
        // Subsequent neighbors add coverSpacing
        const firstGap = responsiveSettings.coverSpacingExpanded;
        const standardGap = responsiveSettings.coverSpacing;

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
        const angleRad = (angleDeg * Math.PI) / 180;
        // Arc center far left (off screen), radius adapts to viewport and mobile
        // Use settings value, with mobile adjustment
        const baseMultiplier = responsiveSettings.arcRadiusMultiplier ?? 0.55;
        const radiusMultiplier = isMobile
            ? baseMultiplier + 0.1
            : baseMultiplier;
        const radius = windowWidth * radiusMultiplier;
        const centerXMultiplier =
            responsiveSettings.arcCenterXMultiplier ?? -0.35;
        const centerX = radius * centerXMultiplier; // Move center further left/outside
        const centerY = windowHeight / 2;

        return {
            x: centerX + radius * Math.cos(angleRad),
            y: centerY - radius * Math.sin(angleRad), // Negative sin so positive angle = up
        };
    }

    function handleWheel(e) {
        e.preventDefault();
        e.stopPropagation();

        // Smooth multi-project scrolling (inverted)
        const delta = -e.deltaY * SCROLL_SENSITIVITY;
        const newTarget = targetScrollOffset + delta;

        // Clamp to valid range based on spotlight limits
        targetScrollOffset = Math.max(
            spotlightStart,
            Math.min(spotlightStart + effectiveSpotlightLimit - 1, newTarget),
        );

        // Start animation if not already running
        if (!isAnimating) {
            isAnimating = true;
            animateScroll();
        }
    }

    // Touch swipe handlers for mobile navigation
    function handleTouchStart(e) {
        // Only handle if not dragging on a project cover
        if (e.target.closest(".project-cover")) return;

        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        touchStartTime = Date.now();
        isSwiping = true;
    }

    function handleTouchMove(e) {
        if (!isSwiping || e.target.closest(".project-cover")) return;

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
        if (!isSwiping || e.target.closest(".project-cover")) return;

        const touchEndX = e.changedTouches[0].clientX;
        const touchEndY = e.changedTouches[0].clientY;
        const deltaX = touchStartX - touchEndX;
        const deltaY = touchStartY - touchEndY;
        const deltaTime = Date.now() - touchStartTime;

        // Only register as swipe if horizontal movement dominates
        if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 30) {
            // Calculate velocity for momentum
            const velocity = deltaX / deltaTime;
            const scrollAmount = velocity * 100; // Amplify the swipe

            targetScrollOffset += scrollAmount * 0.3;
            targetScrollOffset = Math.max(
                0,
                Math.min(projects.length - 1, targetScrollOffset),
            );

            if (!isAnimating) {
                isAnimating = true;
                animateScroll();
            }
        }

        isSwiping = false;
    }

    function animateScroll() {
        // Spring interpolation toward target
        const diff = targetScrollOffset - scrollOffset;

        if (Math.abs(diff) < 0.001) {
            scrollOffset = targetScrollOffset;
            isAnimating = false;
            updateSpotlight();
            return;
        }

        scrollOffset += diff * projectCoverSettings.scrollSmoothing;
        updateSpotlight();

        animationFrame = requestAnimationFrame(animateScroll);
    }

    function updateSpotlight() {
        // Determine which project should be in spotlight based on scroll
        const n = projects.length;
        if (n === 0) return;

        // Calculate new spotlight index (clamped, not wrapping)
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
            // Spotlight project clicked - navigate to project page
            // Store current state in session for smooth back transition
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
            // Non-spotlight clicked - only allow if within spotlight range
            const isInSpotlightRange =
                index >= spotlightStart &&
                index < spotlightStart + effectiveSpotlightLimit;

            if (isInSpotlightRange) {
                targetScrollOffset = index;

                if (!isAnimating) {
                    isAnimating = true;
                    animateScroll();
                }
            }
        }
    }

    // Handle expanded state changes from spotlight cover
    function handleExpandedChange(isExpanded) {
        coverExpanded = isExpanded;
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
>
    {#each projects as project, i}
        {@const angle = getProjectAngle(i)}
        {@const pos = angleToPosition(angle)}
        {@const isSpotlight = i === spotlightIndex}
        {@const tangentRotation = -angle}

        <div
            class="cover-wrapper"
            class:spotlight={isSpotlight}
            style="
                left: {pos.x}px;
                top: {pos.y}px;
                transform: translate(-50%, -50%) rotate({tangentRotation}deg) scale({isSpotlight
                ? projectCoverSettings.spotlightScale
                : 1});
                z-index: {isSpotlight ? 100 : 50 - Math.abs(angle)};
                --carousel-duration: {projectCoverSettings.carouselDuration}s;
            "
        >
            <ProjectCover
                {project}
                {isSpotlight}
                {isFrozen}
                startExpanded={isSpotlight && startExpanded}
                {angle}
                onclick={(e) => handleCoverClick(e, project, i)}
                onExpandedChange={isSpotlight ? handleExpandedChange : null}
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
    }

    .cover-wrapper {
        position: absolute;
        transition:
            left var(--carousel-duration, 0.8s) cubic-bezier(0.33, 1, 0.68, 1),
            top var(--carousel-duration, 0.8s) cubic-bezier(0.33, 1, 0.68, 1),
            transform var(--carousel-duration, 0.8s)
                cubic-bezier(0.33, 1, 0.68, 1),
            z-index 0.2s;
        pointer-events: auto;
    }

    .cover-wrapper.spotlight {
        transition:
            left calc(var(--carousel-duration, 0.8s) * 0.875)
                cubic-bezier(0.33, 1, 0.68, 1),
            top calc(var(--carousel-duration, 0.8s) * 0.875)
                cubic-bezier(0.33, 1, 0.68, 1),
            transform calc(var(--carousel-duration, 0.8s) * 0.875)
                cubic-bezier(0.33, 1, 0.68, 1),
            z-index 0s;
    }
</style>
