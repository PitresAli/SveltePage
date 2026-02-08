<script>
    import { fade, scale } from "svelte/transition";
    import { quintOut } from "svelte/easing";
    import { onMount } from "svelte";
    import BackButton from "$lib/components/BackButton.svelte";
    import { eclipseState } from "$lib/state.svelte.js";
    import StarField from "$lib/components/StarField.svelte";
    import Spinner from "$lib/components/loaders/Spinner.svelte";
    import BackLinkLoader from "$lib/components/loaders/BackLinkLoader.svelte";
    import GallerySkeleton from "$lib/components/loaders/GallerySkeleton.svelte";
    import VoronoiGallery from "./VoronoiGallery.svelte";
    import SettingsPanel from "$lib/components/SettingsPanel.svelte";
    import { mobilePerformance } from "$lib/mobilePerformance.svelte.js";

    let mounted = $state(false);
    let pageLoading = $state(true); // New page loading state

    // Mobile detection
    let isMobile = $derived(mobilePerformance.isMobile);
    let hasTouch = $derived(mobilePerformance.hasTouch);
    let screenSize = $derived(mobilePerformance.screenSize);

    // Touch/swipe state for lightbox navigation
    let touchStartX = $state(0);
    let touchStartY = $state(0);
    let touchDeltaX = $state(0);
    let isSwiping = $state(false);

    // Radial Gradient Settings (Temporary)
    // Radial Gradient Settings (Temporary)
    let showGradientControls = $state(false);
    let showGlassSettings = $state(false);
    let radialSettings = $state({
        inner: 79,
        outer: 100,
        opacity: 1.0, // Start opaque
        width: 75,
        height: 0, // Start closed (horizontal line)
    });

    // Target values for animation
    const targetGradient = {
        opacity: 0.8,
        height: 53,
    };

    // Scroll state (minimal, no sticky header needed - page doesn't scroll)
    let headerElement = $state(null);

    // Sample photo gallery data
    const photos = [
        {
            src: "/images/game_thumb.webp",
            fullSrc: "/images/game.jpeg",
            title: "Game Test",
            category: "Testing",
        },
        {
            src: "/images/gallery_2_thumb.webp",
            fullSrc: "/images/gallery_2.png",
            title: "Cyberpunk Night",
            category: "Futuristic",
        },
        {
            src: "/images/gallery_3_thumb.webp",
            fullSrc: "/images/gallery_3.png",
            title: "Vivid Parrot",
            category: "Nature",
        },
        {
            src: "/images/gallery_4_thumb.webp",
            fullSrc: "/images/gallery_4.png",
            title: "Molten Flow",
            category: "Volcanic",
        },
        {
            src: "/images/gallery_5_thumb.webp",
            fullSrc: "/images/gallery_5.png",
            title: "Coral Dream",
            category: "Underwater",
        },
        {
            src: "/images/gallery_6_thumb.webp",
            fullSrc: "/images/gallery_6.png",
            title: "Northern Lights",
            category: "Celestial",
        },
        {
            src: "/images/gallery_7_thumb.webp",
            fullSrc: "/images/gallery_7.png",
            title: "Color Explosion",
            category: "Action",
        },
        {
            src: "/images/gallery_8_thumb.webp",
            fullSrc: "/images/gallery_8.png",
            title: "Sunrise Ascent",
            category: "Adventure",
        },
        {
            src: "/images/gallery_9_thumb.webp",
            fullSrc: "/images/gallery_9.png",
            title: "Cosmic Nebula",
            category: "Deep Space",
        },
        {
            src: "/images/gallery_10_thumb.webp",
            fullSrc: "/images/gallery_10.png",
            title: "Neon Waves",
            category: "Abstract",
        },
        {
            src: "/images/gallery_11_thumb.webp",
            fullSrc: "/images/gallery_11.png",
            title: "Desert Bloom",
            category: "Nature",
        },
        {
            src: "/images/gallery_12_thumb.webp",
            fullSrc: "/images/gallery_12.png",
            title: "Crystal Cave",
            category: "Interior",
        },
        {
            src: "/images/gallery_13_thumb.webp",
            fullSrc: "/images/gallery_13.png",
            title: "Stellar Birth",
            category: "Space",
        },
        {
            src: "/images/gallery_14_thumb.webp",
            fullSrc: "/images/gallery_14.png",
            title: "Rainbow Fall",
            category: "Action",
        },
        {
            src: "/images/gallery_15_thumb.webp",
            fullSrc: "/images/gallery_15.png",
            title: "Micro World",
            category: "Scientific",
        },
    ];

    // Hover and expansion state
    let hoveredIndex = $state(-1);
    let hoverTimeout = $state(null);
    let expandedHoverIndex = $state(-1);

    // Transition state
    let transitioningImageRect = $state(null);
    let isTransitioning = $state(false);
    let showLightboxContent = $state(false);

    // Lightbox modal state
    let lightboxPhoto = $state(null);
    let lightboxIndex = $state(-1);
    let lightboxLoading = $state(false);
    let leavingIndex = $state(-1); // Tracks which image just stopped being hovered

    // Idle state
    let isIdle = $state(false);
    let idleTimer = null;

    function resetIdleTimer() {
        if (isIdle) isIdle = false;
        if (idleTimer) clearTimeout(idleTimer);

        // Only start idle timer if not in lightbox and not in expansion
        if (!lightboxPhoto && expandedHoverIndex === -1) {
            idleTimer = setTimeout(() => {
                isIdle = true;
            }, 30000); // 30 seconds
        }
    }

    // Theme color
    let themeColor = $derived(
        eclipseState.theme?.glowColor?.replace(/[\d.]+\)$/g, "0.8)") ||
            "rgba(255,255,255,0.8)",
    );

    onMount(() => {
        setTimeout(() => (mounted = true), 50);

        // Simulate minimum loading time for effect (and to wait for layout)
        setTimeout(() => {
            pageLoading = false;
        }, 600);

        // Smooth reveal animation
        // Target: height -> 53, opacity -> 0.8
        const startHeight = 0;
        const targetHeight = 53;
        const startOpacity = 1.0;
        const targetOpacity = 0.8;
        const duration = 1500;
        const startTime = performance.now();

        const animate = (time) => {
            const elapsed = time - startTime;
            const t = Math.min(elapsed / duration, 1);
            // Ease out cubic
            const ease = 1 - Math.pow(1 - t, 3);

            radialSettings.height =
                startHeight + (targetHeight - startHeight) * ease;
            radialSettings.opacity =
                startOpacity + (targetOpacity - startOpacity) * ease;

            if (t < 1) requestAnimationFrame(animate);
        };
        requestAnimationFrame(animate);

        // Expose debug commands to console
        window.debugSettings = (show = true) => {
            showGradientControls = show;
            showGlassSettings = show;
            console.log(show ? "Settings opened." : "Settings hidden.");
        };

        window.addEventListener("mousemove", resetIdleTimer);
        window.addEventListener("mousedown", resetIdleTimer);
        window.addEventListener("keydown", resetIdleTimer);

        resetIdleTimer();

        return () => {
            window.removeEventListener("mousemove", resetIdleTimer);
            window.removeEventListener("mousedown", resetIdleTimer);
            window.removeEventListener("keydown", resetIdleTimer);
            if (idleTimer) clearTimeout(idleTimer);
            if (hoverTimeout) clearTimeout(hoverTimeout);
            delete window.debugSettings;
        };
    });

    // Animate gradient entrance
    $effect(() => {
        if (mounted && !pageLoading) {
            // Start animation after a brief delay
            setTimeout(() => {
                radialSettings.height = targetGradient.height;
                radialSettings.opacity = targetGradient.opacity;
            }, 100);
        }
    });

    function handleClick(photo, index, event) {
        // Keep hover state open - the grid image stays expanded under the lightbox
        lightboxPhoto = photo;
        // Store the photo array index directly
        lightboxIndex = index;
        expandedHoverIndex = index;
        lightboxLoading = true;
        isTransitioning = true;
        showLightboxContent = false;
        document.body.style.overflow = "hidden"; // Lock page scroll

        // Preload image
        const img = new Image();
        img.src = photo.fullSrc;
        img.onload = () => {
            lightboxLoading = false;
            showLightboxContent = true;
        };
        // Fallback for error?
        img.onerror = () => {
            lightboxLoading = false;
            showLightboxContent = true;
        };
    }

    // Custom transition for radius reduction
    function radiusTransition(node, { duration }) {
        return {
            duration,
            css: (t) => {
                const eased = quintOut(t);
                // Use Math.round to avoid subpixel issues, min 0 at end
                const radius = Math.round(600 * (1 - eased));
                return `border-radius: ${radius}px;`;
            },
        };
    }

    function closeLightbox() {
        const prevIndex = lightboxIndex;
        showLightboxContent = false;
        lightboxLoading = false;
        lightboxPhoto = null;
        lightboxIndex = -1;
        expandedHoverIndex = -1;
        isTransitioning = false;
        transitioningImageRect = null;
        document.body.style.overflow = ""; // Unlock page scroll

        // Close the hover state after 0.5s delay when exiting lightbox
        setTimeout(() => {
            if (!lightboxPhoto) {
                if (hoveredIndex === prevIndex) hoveredIndex = -1;
                if (expandedHoverIndex === prevIndex) expandedHoverIndex = -1;

                if (prevIndex !== -1) {
                    leavingIndex = prevIndex;
                    setTimeout(() => {
                        if (leavingIndex === prevIndex) leavingIndex = -1;
                    }, 300);
                }
            }
        }, 150);

        if (hoverTimeout) {
            clearTimeout(hoverTimeout);
            hoverTimeout = null;
        }
    }

    // Touch handlers for lightbox swipe navigation
    function handleLightboxTouchStart(e) {
        if (!lightboxPhoto) return;
        const touch = e.touches[0];
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        touchDeltaX = 0;
        isSwiping = false;
    }

    function handleLightboxTouchMove(e) {
        if (!lightboxPhoto || !touchStartX) return;
        const touch = e.touches[0];
        const deltaX = touch.clientX - touchStartX;
        const deltaY = touch.clientY - touchStartY;

        // Only trigger horizontal swipe if movement is primarily horizontal
        if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 10) {
            isSwiping = true;
            touchDeltaX = deltaX;
            e.preventDefault(); // Prevent scroll
        }
    }

    function handleLightboxTouchEnd(e) {
        if (!lightboxPhoto || !isSwiping) {
            touchStartX = 0;
            touchStartY = 0;
            touchDeltaX = 0;
            isSwiping = false;
            return;
        }

        const threshold = 50; // Minimum swipe distance

        if (touchDeltaX > threshold) {
            // Swipe right - previous image
            navigateLightbox(-1);
        } else if (touchDeltaX < -threshold) {
            // Swipe left - next image
            navigateLightbox(1);
        }

        touchStartX = 0;
        touchStartY = 0;
        touchDeltaX = 0;
        isSwiping = false;
    }

    // Navigate between images in lightbox
    function navigateLightbox(direction) {
        if (lightboxIndex === -1) return;
        const len = photos.length;
        // Navigate through the full photo array using the stored original index
        const newIndex = (((lightboxIndex + direction) % len) + len) % len;
        const newPhoto = photos[newIndex];

        if (newPhoto) {
            lightboxLoading = true;
            lightboxPhoto = newPhoto;
            lightboxIndex = newIndex;

            // Preload new image
            const img = new Image();
            img.src = newPhoto.fullSrc;
            img.onload = () => {
                lightboxLoading = false;
            };
            img.onerror = () => {
                lightboxLoading = false;
            };
        }
    }

    // Keyboard navigation for lightbox
    function handleLightboxKeydown(e) {
        if (!lightboxPhoto) return;

        if (e.key === "ArrowLeft") {
            navigateLightbox(-1);
            e.preventDefault();
        } else if (e.key === "ArrowRight") {
            navigateLightbox(1);
            e.preventDefault();
        } else if (e.key === "Escape") {
            closeLightbox();
            e.preventDefault();
        }
    }
</script>

<svelte:head>
    <!-- Preload only the most critical images (first 2) for initial render -->
    <link
        rel="preload"
        as="image"
        href="/images/game_thumb.webp"
        fetchpriority="high"
        crossorigin="anonymous"
    />
    <link
        rel="preload"
        as="image"
        href="/images/gallery_2_thumb.webp"
        fetchpriority="high"
        crossorigin="anonymous"
    />
</svelte:head>

<!-- Content area -->

<main class="h-screen px-0 bg-black overflow-hidden flex flex-col">
    <!-- Header with glass effect and gradient -->
    <!-- Back button container (matches projects page positioning) -->
    <div class="back-button-container" bind:this={headerElement}>
        {#if pageLoading}
            <div class="absolute inset-0 flex items-center justify-center z-50">
                <BackLinkLoader />
            </div>
        {/if}
        <div
            class="transition-opacity duration-300"
            class:opacity-0={pageLoading}
        >
            <BackButton />
        </div>
    </div>

    <!-- Page title (matches projects page positioning and gradient) -->
    <header class="pictures-header">
        <h1
            class="page-title text-[2.81rem] sm:text-[3.375rem] md:text-[4.5rem] lg:text-[5.625rem] xl:text-[6.75rem] bg-gradient-to-b from-white via-white/80 to-white/40 bg-clip-text text-transparent text-center w-fit mx-auto"
            style="font-family: var(--heading-font, 'Italiana', serif); font-weight: var(--heading-weight, bold); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); view-transition-name: page-header;"
        >
            gallery
        </h1>
    </header>

    <!-- Content area with view transition -->
    <div
        class="w-full flex-1 relative overflow-hidden z-10"
        style="view-transition-name: page-content;"
    >
        {#if mounted && !pageLoading}
            <!-- Voronoi Balloon Gallery -->
            <VoronoiGallery
                images={photos}
                onHoverChange={(hovered) => {
                    // Could pause idle timer etc.
                }}
                onImageClick={(index) => {
                    const photo = photos[index];
                    handleClick(photo, index);
                }}
            />
        {/if}

        <!-- Radial Gradient Overlay -->
        <div
            class="radial-gradient-overlay"
            style="--inner: {radialSettings.inner}%; --outer: {radialSettings.outer}%; --opacity: {radialSettings.opacity}; --width: {radialSettings.width}; --height: {radialSettings.height};"
        ></div>

        <!-- Temporary Gradient Controls -->
        {#if showGradientControls}
            <div class="gradient-controls">
                <div class="control-header">
                    <span>gradient settings</span>
                    <button
                        onclick={() => (showGradientControls = false)}
                        class="close-btn">×</button
                    >
                </div>
                <div class="control-group">
                    <label>
                        inner: {radialSettings.inner}%
                        <input
                            type="range"
                            min="0"
                            max="100"
                            bind:value={radialSettings.inner}
                        />
                    </label>
                </div>
                <div class="control-group">
                    <label>
                        outer: {radialSettings.outer}%
                        <input
                            type="range"
                            min="0"
                            max="100"
                            bind:value={radialSettings.outer}
                        />
                    </label>
                </div>
                <div class="control-group">
                    <label>
                        opacity: {radialSettings.opacity}
                        <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.05"
                            bind:value={radialSettings.opacity}
                        />
                    </label>
                </div>
                <div class="control-group">
                    <label>
                        width: {radialSettings.width}%
                        <input
                            type="range"
                            min="10"
                            max="150"
                            bind:value={radialSettings.width}
                        />
                    </label>
                </div>
                <div class="control-group">
                    <label>
                        height: {radialSettings.height}%
                        <input
                            type="range"
                            min="10"
                            max="150"
                            bind:value={radialSettings.height}
                        />
                    </label>
                </div>
            </div>
        {/if}
    </div>
</main>

<!-- Lightbox Modal -->
{#if lightboxPhoto}
    <div
        class="lightbox-overlay fixed inset-0 z-[200]"
        onclick={closeLightbox}
        onkeydown={handleLightboxKeydown}
        ontouchstart={handleLightboxTouchStart}
        ontouchmove={handleLightboxTouchMove}
        ontouchend={handleLightboxTouchEnd}
        role="button"
        tabindex="0"
        in:fade={{ duration: 300 }}
        out:fade={{ duration: 300 }}
    >
        <!-- Background is now on the overlay itself -->

        <!-- Mobile swipe indicators -->
        {#if hasTouch && showLightboxContent}
            <div class="swipe-hint">
                <span class="swipe-arrow left">‹</span>
                <span class="swipe-text">Swipe to navigate</span>
                <span class="swipe-arrow right">›</span>
            </div>
        {/if}

        <!-- Main image with transition -->
        <div
            class="lightbox-content-wrapper flex flex-col items-center justify-center min-h-full p-4 md:p-8"
            style="transform: translateX({isSwiping
                ? touchDeltaX * 0.3
                : 0}px);"
        >
            <div
                class="lightbox-content flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-16 max-w-[95vw] lg:max-w-7xl mx-auto"
                role="none"
                in:scale={{
                    start: 0.9,
                    opacity: 0,
                    duration: 1100,
                    easing: quintOut,
                }}
            >
                <!-- Mobile Back Button (Above Image) -->
                {#if showLightboxContent}
                    <div class="lg:hidden w-full max-w-fit mb-4">
                        <BackButton
                            onclick={closeLightbox}
                            rippleOpacityFactor={0.4}
                        />
                    </div>
                {/if}

                <!-- Image Side -->
                <div
                    class="relative lightbox-image-wrapper shrink-0"
                    in:radiusTransition={{ duration: 1100 }}
                    onclick={(e) => e.stopPropagation()}
                    onkeydown={(e) =>
                        (e.key === "Enter" || e.key === " ") &&
                        e.stopPropagation()}
                    role="button"
                    tabindex="0"
                >
                    {#if lightboxLoading}
                        <div
                            class="absolute inset-0 flex items-center justify-center z-50"
                        >
                            <Spinner size="w-12 h-12" />
                        </div>
                    {/if}

                    <img
                        src={lightboxPhoto.fullSrc}
                        alt={lightboxPhoto.title}
                        class="lightbox-image transition-opacity duration-500"
                        class:opacity-0={lightboxLoading}
                        class:opacity-100={!lightboxLoading}
                    />
                    <!-- Inner glow overlay -->
                    <div
                        class="absolute inset-0 pointer-events-none"
                        style="box-shadow: inset 0 0 12px rgba(255, 255, 255, 0.08);"
                    ></div>
                </div>

                <!-- Content/Description Side -->
                {#if showLightboxContent && !lightboxLoading}
                    <div
                        class="flex flex-col items-center lg:items-start text-center lg:text-left w-full lg:min-w-[400px] lg:basis-1/3 max-w-md lg:pt-12"
                        in:fade={{ duration: 600, delay: 400 }}
                        onclick={(e) => e.stopPropagation()}
                        onkeydown={(e) =>
                            (e.key === "Enter" || e.key === " ") &&
                            e.stopPropagation()}
                        role="button"
                        tabindex="0"
                    >
                        <!-- Desktop Back Button (Above Title) -->
                        <div
                            class="hidden lg:flex justify-center lg:justify-start w-full mb-10"
                        >
                            <BackButton
                                onclick={closeLightbox}
                                rippleOpacityFactor={0.4}
                            />
                        </div>

                        <h2
                            class="text-3xl md:text-4xl lg:text-4xl font-bold text-white mb-4 tracking-[0.15em]"
                            style="font-family: var(--heading-font, 'Italiana', serif); text-transform: lowercase;"
                        >
                            {lightboxPhoto.title}
                        </h2>

                        <p
                            class="text-white/60 text-base md:text-lg leading-relaxed font-light mb-8"
                        >
                            A breathtaking capture showcasing the harmony
                            between light and shadow in a moment frozen in time,
                            revealing the subtle beauty of the world.
                        </p>

                        <div
                            class="flex items-center gap-4 text-[10px] tracking-[0.3em] font-semibold text-white/30"
                        >
                            <span
                                >{String(lightboxIndex + 1).padStart(
                                    3,
                                    "0",
                                )}</span
                            >
                            <span>{lightboxPhoto.category}</span>
                        </div>
                    </div>
                {/if}
            </div>
        </div>
    </div>
{/if}

<!-- <StarField active={isIdle} /> -->
<SettingsPanel forceOpen={showGlassSettings} />

<style>
    /* Lightbox Styles */
    /* ============ HEADER STYLES (Matches Projects Page) ============ */
    .back-button-container {
        position: absolute;
        top: 48px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 200;
        /* Massive shadow for visibility */
        filter: drop-shadow(0 0 20px rgba(0, 0, 0, 1))
            drop-shadow(0 0 40px rgba(0, 0, 0, 1))
            drop-shadow(0 0 60px rgba(0, 0, 0, 1));
    }

    .pictures-header {
        position: absolute;
        top: 48px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 200;
        pointer-events: none;
        padding-top: 60px; /* Space below back button */
    }

    .pictures-header h1 {
        margin: 0;
        /* Massive shadow stack for visibility over busy backgrounds */
        filter: drop-shadow(0 0 20px rgba(0, 0, 0, 1))
            drop-shadow(0 0 40px rgba(0, 0, 0, 1))
            drop-shadow(0 0 60px rgba(0, 0, 0, 1));
    }

    .back-button-container :global(img) {
        opacity: 1 !important;
    }

    @media (max-width: 640px) {
        .back-button-container {
            top: 16px;
        }

        .pictures-header {
            top: 16px;
            padding-top: 30px;
        }
    }

    /* Radial Shadow Gradient */
    .radial-gradient-overlay {
        position: fixed;
        /* Extend beyond viewport to account for mobile address bar scroll */
        inset: -20vh -20vw;
        pointer-events: none;
        z-index: 20;
        background: radial-gradient(
            ellipse calc(var(--width) * 1%) calc(var(--height) * 1%) at center,
            transparent 0%,
            transparent var(--inner),
            rgba(0, 0, 0, var(--opacity)) var(--outer)
        );
        transition:
            opacity 1.5s ease-out,
            background 1.5s ease-out;
    }

    .gradient-controls {
        position: fixed;
        top: 100px;
        left: 70px;
        z-index: 9999;
        background: rgba(0, 0, 0, 0.8);
        border: 1px solid rgba(255, 255, 255, 0.2);
        padding: 15px;
        border-radius: 8px;
        color: white;
        font-family: sans-serif;
        font-size: 12px;
        backdrop-filter: blur(5px);
        min-width: 200px;
    }
    .control-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 15px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        padding-bottom: 5px;
    }
    .close-btn {
        background: none;
        border: none;
        color: white;
        font-size: 16px;
        cursor: pointer;
        padding: 0 5px;
    }
    .control-group {
        display: flex;
        flex-direction: column;
        margin-bottom: 10px;
    }
    .control-group label {
        margin-bottom: 5px;
        opacity: 0.8;
    }
    .control-group input[type="range"] {
        width: 150px;
        cursor: pointer;
    }

    /* Existing styles continue... */
    .lightbox-overlay {
        cursor: pointer;
        overflow: hidden;
        position: fixed;
        inset: 0;
        z-index: 200;
        background: rgba(0, 0, 0, 0.98); /* Solid black to prevent flicker */
        backdrop-filter: blur(15px);
        display: flex;
        align-items: center;
        justify-content: center;
    }

    /* Scrollbar styles removed as checking overflow: hidden */

    /* Wrapper for centering content */
    .lightbox-content-wrapper {
        pointer-events: none;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
    }

    .lightbox-content-wrapper > * {
        pointer-events: auto;
    }

    .lightbox-content {
        position: relative;
        width: 100%;
        transform: translateZ(0); /* Prevent pixel snap on transition end */
        will-change: transform;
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
        transform: translateZ(0); /* Force GPU layering */
        backface-visibility: hidden;
    }

    .lightbox-image {
        max-height: 85vh;
        max-width: 95vw;
        width: auto;
        height: auto;
        display: block;
        border-radius: inherit;
        transform: translateZ(0); /* Stabilize subpixels */
        backface-visibility: hidden;
    }

    /* Mobile: smaller lightbox image for better fit */
    @media (max-width: 640px) {
        .lightbox-image {
            max-height: 60vh;
            max-width: 92vw;
        }
    }

    /* Swipe hint for mobile */
    .swipe-hint {
        position: fixed;
        bottom: 30px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 210;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 20px;
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.15);
        border-radius: 30px;
        backdrop-filter: blur(10px);
        animation: fadeInHint 0.5s ease 0.8s both;
    }

    .swipe-text {
        font-size: 0.75rem;
        color: rgba(255, 255, 255, 0.6);
        text-transform: uppercase;
        letter-spacing: 0.1em;
    }

    .swipe-arrow {
        font-size: 1.25rem;
        color: rgba(255, 255, 255, 0.5);
        animation: swipeArrowPulse 2s ease-in-out infinite;
    }

    .swipe-arrow.left {
        animation-delay: 0s;
    }

    .swipe-arrow.right {
        animation-delay: 1s;
    }

    @keyframes fadeInHint {
        from {
            opacity: 0;
            transform: translateX(-50%) translateY(20px);
        }
        to {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
        }
    }

    @keyframes swipeArrowPulse {
        0%,
        100% {
            opacity: 0.5;
            transform: translateX(0);
        }
        50% {
            opacity: 1;
            transform: translateX(-3px);
        }
    }

    .swipe-arrow.right {
        animation-name: swipeArrowPulseRight;
    }

    @keyframes swipeArrowPulseRight {
        0%,
        100% {
            opacity: 0.5;
            transform: translateX(0);
        }
        50% {
            opacity: 1;
            transform: translateX(3px);
        }
    }
</style>
