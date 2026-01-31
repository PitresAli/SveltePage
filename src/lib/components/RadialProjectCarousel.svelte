<script>
    import { onMount, onDestroy } from "svelte";
    import { goto } from "$app/navigation";
    import ProjectCover from "./ProjectCover.svelte";
    import { projectCoverSettings, getResponsiveDimensions } from "$lib/projectCoverSettings.svelte.js";

    let {
        projects = [],
        onSpotlightChange = null,
        isFrozen = false, // Pass to ProjectCover to prevent reverse on navigation
        startExpanded = false, // Start spotlight cover in expanded/complete state
        initialIndex = 0,
    } = $props();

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
    
    // Reactive viewport dimensions for responsive layout
    let windowWidth = $state(typeof window !== "undefined" ? window.innerWidth : 1920);
    let windowHeight = $state(typeof window !== "undefined" ? window.innerHeight : 1080);
    let isMobile = $derived(windowWidth < 768);
    
    // Get responsive dimensions based on viewport
    let responsiveSettings = $derived(getResponsiveDimensions(projectCoverSettings, windowWidth));
    
    // Touch swipe navigation for mobile
    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;
    let isSwiping = false;

    // Spring-like smooth scroll interpolation
    let animationFrame;
    const SCROLL_SPEED = 0.15; // How fast scroll catches up to target
    const SCROLL_SENSITIVITY = 0.008; // How much one scroll event moves
    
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
        
        // Base angle = distance * spacing (from responsive settings)
        let baseAngle = distFromSpotlight * responsiveSettings.coverSpacing;

        return baseAngle;
    }

    // Convert angle to position on screen
    function angleToPosition(angleDeg) {
        const angleRad = (angleDeg * Math.PI) / 180;
        // Arc center far left (off screen), radius adapts to viewport and mobile
        const radiusMultiplier = isMobile ? 0.65 : 0.55;
        const radius = windowWidth * radiusMultiplier;
        const centerXMultiplier = isMobile ? -0.25 : -0.35;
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
        
        // Clamp to valid range (0 to n-1) - NOT infinite
        const n = projects.length;
        targetScrollOffset = Math.max(0, Math.min(n - 1, newTarget));

        // Start animation if not already running
        if (!isAnimating) {
            isAnimating = true;
            animateScroll();
        }
    }
    
    // Touch swipe handlers for mobile navigation
    function handleTouchStart(e) {
        // Only handle if not dragging on a project cover
        if (e.target.closest('.project-cover')) return;
        
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        touchStartTime = Date.now();
        isSwiping = true;
    }
    
    function handleTouchMove(e) {
        if (!isSwiping || e.target.closest('.project-cover')) return;
        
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
        if (!isSwiping || e.target.closest('.project-cover')) return;
        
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
            if (onSpotlightChange) {
                onSpotlightChange(projects[spotlightIndex], spotlightIndex);
            }
        }
    }

    function handleCoverClick(e, project, index) {
        if (index === spotlightIndex) {
            // Spotlight project clicked - navigate to project page
            // Store current state in session for smooth back transition
            if (typeof sessionStorage !== 'undefined') {
                sessionStorage.setItem('projectReturnIndex', spotlightIndex.toString());
            }
            goto(`/projects/${encodeURIComponent(project.title)}`);
        } else {
            // Non-spotlight clicked - move it to spotlight (direct, no wrapping)
            targetScrollOffset = index;
            
            if (!isAnimating) {
                isAnimating = true;
                animateScroll();
            }
        }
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
                transform: translate(-50%, -50%) rotate({tangentRotation}deg);
                z-index: {isSpotlight ? 100 : 50 - Math.abs(angle)};
            "
        >
            <ProjectCover
                {project}
                {isSpotlight}
                {isFrozen}
                startExpanded={isSpotlight && startExpanded}
                angle={angle}
                onclick={(e) => handleCoverClick(e, project, i)}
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
