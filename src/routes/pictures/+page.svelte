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
    import PackedGallery from "./PackedGallery.svelte";
    import { ImageCycler } from "./imageCycler.svelte.js";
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

    // Image Cycler
    const cycler = new ImageCycler(photos);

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

        // Start cycling
        cycler.start();

        // Simulate minimum loading time for effect (and to wait for layout)
        setTimeout(() => {
            pageLoading = false;
        }, 50);

        window.addEventListener("mousemove", resetIdleTimer);
        window.addEventListener("mousedown", resetIdleTimer);
        window.addEventListener("keydown", resetIdleTimer);

        resetIdleTimer();

        return () => {
            cycler.stop();
            window.removeEventListener("mousemove", resetIdleTimer);
            window.removeEventListener("mousedown", resetIdleTimer);
            window.removeEventListener("keydown", resetIdleTimer);
            if (idleTimer) clearTimeout(idleTimer);
            if (hoverTimeout) clearTimeout(hoverTimeout);
        };
    });

    function handleClick(photo, index, event) {
        // Keep hover state open - the grid image stays expanded under the lightbox
        lightboxPhoto = photo;
        // Store the original photo array index for reliable tracking
        lightboxIndex = cycler.activeIndices[index];
        expandedHoverIndex = index;
        lightboxLoading = true;
        isTransitioning = true;
        showLightboxContent = false;
        cycler.pause();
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
        cycler.resume();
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
    <header class="pictures-header" style="view-transition-name: page-header;">
        <h1
            class="page-title"
            style="font-family: var(--heading-font, 'Italiana', serif); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em);"
        >
            PICTURES
        </h1>
    </header>

    <!-- Content area with view transition -->
    <div
        class="w-full flex-1 relative overflow-hidden z-10"
        style="view-transition-name: page-content;"
    >
        {#if mounted && !pageLoading}
            <!-- Packed Gallery (Universal) -->
            <PackedGallery
                images={cycler.currentImages}
                allPhotos={photos}
                onHoverChange={(hovered) => {
                    if (hovered) cycler.pause();
                    else if (!lightboxPhoto) cycler.resume();
                }}
                onScroll={(delta) => cycler.scroll(delta)}
                onImageClick={(index) => {
                    const photo = photos[index];
                    handleClick(photo, index);
                }}
            />

            <!-- Side Shadow Gradients (Desktop) -->
            <div class="side-gradient side-gradient-left"></div>
            <div class="side-gradient side-gradient-right"></div>

            <!-- Vertical Shadow Gradients (Mobile) -->
            <div class="vertical-gradient vertical-gradient-top"></div>
            <div class="vertical-gradient vertical-gradient-bottom"></div>
        {:else}
            <GallerySkeleton count={photos.length} />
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
                            class="text-3xl md:text-4xl lg:text-4xl font-bold text-white mb-4 uppercase tracking-[0.15em]"
                            style="font-family: var(--heading-font, 'Italiana', serif)"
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
                            class="flex items-center gap-4 text-[10px] uppercase tracking-[0.3em] font-semibold text-white/30"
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
<SettingsPanel />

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
            drop-shadow(0 0 40px rgba(0, 0, 0, 1));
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
        font-size: clamp(1.5rem, 5vw, 3.5rem);
        font-weight: 700;
        background: linear-gradient(
            to bottom,
            white,
            rgba(255, 255, 255, 0.8),
            rgba(255, 255, 255, 0.4)
        );
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
        text-transform: uppercase;
        margin: 0;
        /* Massive shadow stack for visibility over busy backgrounds */
        filter: drop-shadow(0 0 20px rgba(0, 0, 0, 1))
            drop-shadow(0 0 40px rgba(0, 0, 0, 1));
    }

    .back-button-container :global(img) {
        opacity: 1 !important;
    }

    @media (max-width: 640px) {
        .back-button-container {
            top: 32px;
        }

        .pictures-header {
            top: 32px;
        }

        .pictures-header h1 {
            font-size: clamp(1.25rem, 8vw, 2.5rem);
        }
    }

    /* Side Shadow Gradients for Desktop */
    .side-gradient {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 20%;
        pointer-events: none;
        z-index: 20000;
    }

    .side-gradient-left {
        left: 0;
        /* Increased strength by ~40% (added density stop) */
        background: linear-gradient(
            to right,
            rgba(0, 0, 0, 1) 0%,
            rgba(0, 0, 0, 0.7) 40%,
            transparent 100%
        );
    }

    .side-gradient-right {
        right: 0;
        /* Increased strength by ~40% */
        background: linear-gradient(
            to left,
            rgba(0, 0, 0, 1) 0%,
            rgba(0, 0, 0, 0.7) 40%,
            transparent 100%
        );
    }

    /* Vertical Shadow Gradients for Mobile */
    .vertical-gradient {
        display: none; /* Hidden by default (desktop) */
        position: absolute;
        left: 0;
        right: 0;
        height: 25%;
        pointer-events: none;
        z-index: 20000;
    }

    .vertical-gradient-top {
        top: 0;
        background: linear-gradient(
            to bottom,
            rgba(0, 0, 0, 1) 0%,
            rgba(0, 0, 0, 0.7) 40%,
            transparent 100%
        );
    }

    .vertical-gradient-bottom {
        bottom: 0;
        background: linear-gradient(
            to top,
            rgba(0, 0, 0, 1) 0%,
            rgba(0, 0, 0, 0.7) 40%,
            transparent 100%
        );
    }

    @media (max-width: 640px) {
        .side-gradient {
            display: none;
        }

        .vertical-gradient {
            display: block;
        }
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
