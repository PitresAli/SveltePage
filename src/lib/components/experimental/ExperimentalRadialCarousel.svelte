<script>
    import { onMount, onDestroy } from "svelte";
    import { browser } from "$app/environment";
    import { goto } from "$app/navigation";
    import ProjectCover from "./ExperimentalProjectCover.svelte";

    let {
        projects = [],
        onSpotlightChange = null,
        onSpotlightHover = null,
        initialIndex = 0,
        spotlightStart = 0,
        spotlightLimit = projects.length, // Limit how far we can scroll
    } = $props();

    // Radial array configuration
    // Arc center is on the left edge, radius is less than page width
    // Spotlight position is at the rightmost point of the arc
    const ARC_CONFIG = {
        // Angle range: smaller for tighter clustering
        minAngle: -35,
        maxAngle: 35,
        // Spacing between projects (degrees)
        spacing: 9.6,
    };

    let containerRef;
    let scrollOffset = $state(0);
    let targetScrollOffset = $state(0);
    let isAnimating = $state(false);
    let spotlightIndex = $state(0);
    let coverExpanded = $state(false); // Track if spotlight cover is expanded/hovering

    // Spring-like smooth scroll interpolation
    let animationFrame;
    const SCROLL_SPEED = 0.15; // How fast scroll catches up to target
    const SCROLL_SENSITIVITY = 0.008; // How much one scroll event moves

    // Initialize from prop on mount
    onMount(() => {
        scrollOffset = initialIndex;
        targetScrollOffset = initialIndex;
        spotlightIndex = initialIndex;

        // Listen on window to ensure scroll works
        window.addEventListener("wheel", handleWheel, { passive: false });

        // Initial spotlight notification
        if (onSpotlightChange && projects.length > 0) {
            onSpotlightChange(projects[spotlightIndex], spotlightIndex);
        }
    });

    // Calculate angle for each project based on scroll offset
    function getProjectAngle(projectIndex, expandedOffset = 0) {
        const n = projects.length;
        if (n === 0) return 0;

        // Linear arrangement: each project at a fixed angle offset from spotlight
        // Spotlight is always at angle 0 (rightmost)
        const distFromSpotlight = projectIndex - spotlightIndex;

        // Base angle = distance * spacing
        let baseAngle = distFromSpotlight * ARC_CONFIG.spacing;

        // Add extra spacing when expanded (push neighbors away significantly)
        if (expandedOffset > 0 && distFromSpotlight !== 0) {
            // Push neighbors away - 17.5 degrees per slot distance
            const pushAmount =
                expandedOffset *
                17.5 *
                Math.sign(distFromSpotlight) *
                Math.abs(distFromSpotlight);
            baseAngle += pushAmount;
        }

        return baseAngle;
    }

    // Convert angle to position on screen
    function angleToPosition(angleDeg) {
        const angleRad = (angleDeg * Math.PI) / 180;
        // Arc center far left (off screen), radius ~55% of viewport width
        const radius =
            typeof window !== "undefined" ? window.innerWidth * 0.55 : 600;
        const centerX = -radius * 0.35; // Move center further left/outside
        const centerY =
            typeof window !== "undefined" ? window.innerHeight / 2 : 400;

        return {
            x: centerX + radius * Math.cos(angleRad),
            y: centerY - radius * Math.sin(angleRad), // Negative sin so positive angle = up
        };
    }

    function handleWheel(e) {
        e.preventDefault();
        e.stopPropagation();

        queueTarget(targetScrollOffset - e.deltaY * SCROLL_SENSITIVITY);
    }

    function queueTarget(newTarget) {

        // Clamp to valid range (0 to n-1) - NOT infinite
        // Clamp to valid range (0 to spotlightLimit - 1)
        targetScrollOffset = Math.max(
            spotlightStart,
            Math.min(spotlightStart + spotlightLimit - 1, newTarget),
        );

        // Start animation if not already running
        if (!isAnimating) {
            isAnimating = true;
            animateScroll();
        }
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

        scrollOffset += diff * SCROLL_SPEED;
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
            coverExpanded = false; // Reset expanded state on spotlight change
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
            goto(`/projects/${project.slug || encodeURIComponent(project.title)}`);
        } else {
            // Non-spotlight clicked
            // Only allow scrolling to it if it's within the limit
            if (index >= spotlightStart && index < spotlightStart + spotlightLimit) {
                targetScrollOffset = index;

                if (!isAnimating) {
                    isAnimating = true;
                    animateScroll();
                }
            }
        }
    }

    // Handle hover state from spotlight cover
    function handleSpotlightHover(isHovering) {
        coverExpanded = isHovering;
        // Notify parent component
        if (onSpotlightHover) {
            onSpotlightHover(isHovering);
        }
    }

    onDestroy(() => {
        if (browser) {
            window.removeEventListener("wheel", handleWheel);
        }
        if (animationFrame) {
            cancelAnimationFrame(animationFrame);
        }
    });
</script>

<div class="radial-carousel" bind:this={containerRef}>
    <nav class="carousel-controls" aria-label="Project navigation">
        <button type="button" aria-label="Previous project" disabled={spotlightIndex <= spotlightStart} onclick={() => queueTarget(spotlightIndex - 1)}>‹</button>
        <button type="button" aria-label="Next project" disabled={spotlightIndex >= spotlightStart + spotlightLimit - 1} onclick={() => queueTarget(spotlightIndex + 1)}>›</button>
    </nav>
    {#each projects as project, i}
        {@const angle = getProjectAngle(i, coverExpanded ? 1 : 0)}
        {@const pos = angleToPosition(angle)}
        {@const isSpotlight = i === spotlightIndex}
        {@const tangentRotation = -angle}

        <div
            class="cover-wrapper"
            class:spotlight={isSpotlight}
            style="
                left: {pos.x}px;
                top: {pos.y}px;
                transform: translate(-50%, -50%) rotate({tangentRotation}deg);
                z-index: {isSpotlight ? 100 : 50 - Math.abs(angle)};
            "
        >
            <ProjectCover
                {project}
                {isSpotlight}
                {angle}
                onclick={(e) => handleCoverClick(e, project, i)}
                onHoverChange={isSpotlight ? handleSpotlightHover : undefined}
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

    .carousel-controls { position: absolute; inset: 50% 12px auto; display: flex; justify-content: space-between; pointer-events: none; z-index: 220; }
    .carousel-controls button { pointer-events: auto; width: 44px; height: 44px; border: 0; border-radius: 50%; color: white; background: #333b; font-size: 30px; line-height: 1; cursor: pointer; }
    .carousel-controls button:disabled { opacity: .3; cursor: default; }
    .carousel-controls button:focus-visible { outline: 2px solid white; outline-offset: 2px; }
    .cover-wrapper {
        position: absolute;
        transition:
            left 0.35s cubic-bezier(0.25, 0.1, 0.25, 1),
            top 0.35s cubic-bezier(0.25, 0.1, 0.25, 1),
            transform 0.35s cubic-bezier(0.25, 0.1, 0.25, 1),
            z-index 0.2s;
        pointer-events: auto;
    }

    .cover-wrapper.spotlight {
        transition:
            left 0.3s cubic-bezier(0.25, 0.1, 0.25, 1),
            top 0.3s cubic-bezier(0.25, 0.1, 0.25, 1),
            transform 0.3s cubic-bezier(0.25, 0.1, 0.25, 1),
            z-index 0s;
    }
</style>
