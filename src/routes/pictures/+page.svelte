<script>
    import { fly, fade, crossfade, scale } from "svelte/transition";
    import { quintOut, cubicOut } from "svelte/easing";
    import { onMount, onDestroy } from "svelte";
    import { spring } from "svelte/motion";
    import BackButton from "$lib/components/BackButton.svelte";
    import { eclipseState } from "$lib/state.svelte.js";
    import StarField from "$lib/components/StarField.svelte";
    import Spinner from "$lib/components/loaders/Spinner.svelte";
    import BackLinkLoader from "$lib/components/loaders/BackLinkLoader.svelte";
    import GallerySkeleton from "$lib/components/loaders/GallerySkeleton.svelte";
    import SphereLayout from "./SphereLayout.svelte";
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

    // Scroll state for sticky header (from Projects page)
    let scrollY = $state(0);
    let headerElement = $state(null);
    let originalHeaderBottom = $state(0);
    let showStickyHeader = $state(false);
    let stickyOpacity = $state(0);
    let globalZIndex = $state(100);
    let itemZIndices = $state({});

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

    // Image aspect ratios and Loading State
    let imageAspectRatios = $state({});
    let loadedImages = $state(new Set());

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

    // Reactive Hover Stroke state
    let activeMouseX = $state(0.5); // Center normalized
    let activeMouseY = $state(0.5);
    const rotationSpring = spring(0, {
        stiffness: 0.05,
        damping: 0.15,
    });

    function handleItemMouseMove(e) {
        if (hoveredIndex === -1) return;
        const rect = e.currentTarget.getBoundingClientRect();
        activeMouseX = (e.clientX - rect.left) / rect.width;
        activeMouseY = (e.clientY - rect.top) / rect.height;

        // Calculate target angle
        const dx = activeMouseX - 0.5;
        const dy = activeMouseY - 0.5;
        const targetAngle = Math.atan2(dy, dx) * (180 / Math.PI) * 0.1;
        rotationSpring.set(targetAngle);
    }

    function handleLightboxMouseMove(e) {
        const rect = e.currentTarget.getBoundingClientRect();
        activeMouseX = (e.clientX - rect.left) / rect.width;
        activeMouseY = (e.clientY - rect.top) / rect.height;

        const dx = activeMouseX - 0.5;
        const dy = activeMouseY - 0.5;
        const targetAngle = Math.atan2(dy, dx) * (180 / Math.PI) * 0.1;
        rotationSpring.set(targetAngle);
    }

    // Theme color
    let themeColor = $derived(
        eclipseState.theme?.glowColor?.replace(/[\d.]+\)$/g, "0.8)") ||
            "rgba(255,255,255,0.8)",
    );

    const [send, receive] = crossfade({
        duration: 500,
        easing: cubicOut,
        fallback: fade,
    });

    function updateHeaderMetrics() {
        if (!headerElement) return;
        const rect = headerElement.getBoundingClientRect();
        originalHeaderBottom = rect.bottom + window.scrollY;
    }

    onMount(() => {
        setTimeout(() => (mounted = true), 50);

        // Start cycling
        cycler.start();

        // Simulate minimum loading time for effect (and to wait for layout)
        setTimeout(() => {
            pageLoading = false;
        }, 50);

        // Get original header position
        updateHeaderMetrics();

        const handleScroll = () => {
            scrollY = window.scrollY;
            const winHeight = window.innerHeight;
            const docHeight = document.documentElement.scrollHeight;
            if (docHeight > winHeight) {
                // scrollPercent logic moved to layout
            }
            updateStickyHeader();
        };

        window.addEventListener("scroll", handleScroll, { passive: true });
        window.addEventListener("resize", updateHeaderMetrics, {
            passive: true,
        });
        window.addEventListener("mousemove", resetIdleTimer);
        window.addEventListener("scroll", resetIdleTimer, { passive: true });
        window.addEventListener("mousedown", resetIdleTimer);
        window.addEventListener("keydown", resetIdleTimer);

        resetIdleTimer();

        return () => {
            cycler.stop();
            window.removeEventListener("scroll", handleScroll);
            window.removeEventListener("resize", updateHeaderMetrics);
            window.removeEventListener("mousemove", resetIdleTimer);
            window.removeEventListener("scroll", resetIdleTimer);
            window.removeEventListener("mousedown", resetIdleTimer);
            window.removeEventListener("keydown", resetIdleTimer);
            if (idleTimer) clearTimeout(idleTimer);
            if (hoverTimeout) clearTimeout(hoverTimeout);
        };
    });

    function updateStickyHeader() {
        if (scrollY > originalHeaderBottom) {
            showStickyHeader = true;
            const progressBeyond = scrollY - originalHeaderBottom;
            const maxProgress = 150;
            const t = Math.min(progressBeyond / maxProgress, 1);
            stickyOpacity = t * t; // Quadratic easing
        } else {
            showStickyHeader = false;
            stickyOpacity = 0;
        }
    }

    function handleClick(photo, index, event) {
        // Keep hover state open - the grid image stays expanded under the lightbox
        lightboxPhoto = photo;
        lightboxIndex = index;
        expandedHoverIndex = index;
        lightboxLoading = true;
        isTransitioning = true;
        showLightboxContent = false;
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
        const currentImages = cycler.currentImages;
        if (!currentImages || currentImages.length === 0) return;

        // Move the cycler
        if (direction > 0) {
            cycler.next();
        } else {
            cycler.prev();
        }

        // Update lightbox to show the center image (index 1 in the 5-image array)
        const newImages = cycler.currentImages;
        const centerIndex = Math.min(1, newImages.length - 1);
        const newPhoto = newImages[centerIndex];
        
        if (newPhoto) {
            lightboxLoading = true;
            lightboxPhoto = newPhoto;
            lightboxIndex = centerIndex;
            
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
        
        if (e.key === 'ArrowLeft') {
            navigateLightbox(-1);
            e.preventDefault();
        } else if (e.key === 'ArrowRight') {
            navigateLightbox(1);
            e.preventDefault();
        } else if (e.key === 'Escape') {
            closeLightbox();
            e.preventDefault();
        }
    }
</script>

<svelte:head>
    <!-- Preload critical images for better LCP -->
    <link
        rel="preload"
        as="image"
        href="/images/game_thumb.webp"
        fetchpriority="high"
    />
    <link
        rel="preload"
        as="image"
        href="/images/gallery_2_thumb.webp"
        fetchpriority="high"
    />
    <link
        rel="preload"
        as="image"
        href="/images/gallery_3_thumb.webp"
        fetchpriority="high"
    />
    <link
        rel="preload"
        as="image"
        href="/images/gallery_4_thumb.webp"
        fetchpriority="high"
    />
</svelte:head>

<!-- Content area -->
<!-- Sticky Header -->
{#if showStickyHeader}
    <div class="sticky-header" style="opacity: {stickyOpacity};">
        <div class="sticky-header-content">
            <div class="back-button-sticky">
                <BackButton />
            </div>
            <h1 class="sticky-title">PICTURES</h1>
        </div>
        <div class="sticky-shadow"></div>
    </div>
{/if}

<main class="h-screen px-0 bg-black overflow-hidden flex flex-col">
    <!-- Header with view transition name -->
    <header
        class="w-full mb-10 text-center px-6 pt-12 relative z-30 shrink-0"
        bind:this={headerElement}
    >
        <!-- Top Loader -->
        <div class="relative inline-block">
            {#if pageLoading}
                <div
                    class="absolute inset-0 flex items-center justify-center z-50"
                >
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
        <h1
            class="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-bold bg-gradient-to-b from-white via-white/80 to-white/40 bg-clip-text text-transparent uppercase text-center w-fit mx-auto"
            style="font-family: var(--heading-font, 'Italiana', serif); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); view-transition-name: page-header;"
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
            <!-- Sphere Layout -->
            {#key "layout"}
                <SphereLayout
                    images={cycler.currentImages}
                    mode="triangle"
                    freezeRotation={lightboxPhoto !== null}
                    lockedHoverIndex={lightboxPhoto ? lightboxIndex : -1}
                    onHoverChange={(hovered) => {
                        if (hovered) cycler.pause();
                        else if (!lightboxPhoto) cycler.resume();
                    }}
                    onScroll={(delta) => cycler.scroll(delta)}
                    onImageClick={(index) => {
                        // Current images are [0, 1, 2] from cycler
                        const photo = cycler.currentImages[index];
                        handleClick(photo, index);
                    }}
                />
            {/key}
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

        <!-- Desktop navigation arrows -->
        {#if !hasTouch && showLightboxContent}
            <button
                class="nav-arrow nav-arrow-left"
                onclick={(e) => { e.stopPropagation(); navigateLightbox(-1); }}
                aria-label="Previous image"
            >
                ‹
            </button>
            <button
                class="nav-arrow nav-arrow-right"
                onclick={(e) => { e.stopPropagation(); navigateLightbox(1); }}
                aria-label="Next image"
            >
                ›
            </button>
        {/if}

        <!-- Main image with transition -->
        <div
            class="lightbox-content-wrapper flex flex-col items-center justify-center min-h-full p-4 md:p-8"
            style="transform: translateX({isSwiping ? touchDeltaX * 0.3 : 0}px);"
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
                            <span>00{lightboxIndex + 1}</span>
                            <span>{lightboxPhoto.category}</span>
                        </div>
                    </div>
                {/if}
            </div>
        </div>
    </div>
{/if}

<StarField active={isIdle} />
<SettingsPanel />

<style>
    /* Sticky Header Styles */
    .sticky-header {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        z-index: 100;
        pointer-events: none;
    }

    .sticky-header-content {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        padding: 12px 24px;
        background: black;
        pointer-events: auto;
    }

    .back-button-sticky {
        transform: scale(0.7);
    }

    @media (max-width: 768px) {
        .back-button-sticky {
            transform: scale(0.9);
        }
    }

    .sticky-title {
        font-size: 1.5rem;
        font-weight: bold;
        background: linear-gradient(to top, white, rgba(255, 255, 255, 0.7));
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
        text-transform: uppercase;
        font-family: var(--heading-font, "Italiana", serif);
        letter-spacing: 0.1em;
        padding-left: 0.1em;
    }

    @media (max-width: 768px) {
        .sticky-title {
            font-size: 1.25rem;
        }
    }

    .sticky-shadow {
        height: 40px;
        background: linear-gradient(
            to bottom,
            rgba(0, 0, 0, 0.8) 0%,
            rgba(0, 0, 0, 0.4) 50%,
            transparent 100%
        );
        pointer-events: none;
    }

    /* Lightbox Styles */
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

    /* Navigation arrows for desktop */
    .nav-arrow {
        position: fixed;
        top: 50%;
        transform: translateY(-50%);
        z-index: 210;
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.2);
        color: white;
        font-size: 3rem;
        width: 60px;
        height: 80px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 0.2s ease;
        backdrop-filter: blur(10px);
        border-radius: 8px;
    }

    .nav-arrow:hover {
        background: rgba(255, 255, 255, 0.2);
        transform: translateY(-50%) scale(1.05);
    }

    .nav-arrow-left {
        left: 20px;
    }

    .nav-arrow-right {
        right: 20px;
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
        0%, 100% {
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
        0%, 100% {
            opacity: 0.5;
            transform: translateX(0);
        }
        50% {
            opacity: 1;
            transform: translateX(3px);
        }
    }
</style>
