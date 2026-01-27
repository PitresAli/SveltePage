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

    let mounted = $state(false);
    let pageLoading = $state(true); // New page loading state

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
            }, 15000); // 15 seconds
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

    onMount(() => {
        setTimeout(() => (mounted = true), 50);

        // Simulate minimum loading time for effect (and to wait for layout)
        setTimeout(() => {
            pageLoading = false;
        }, 50);

        // Get original header position
        if (headerElement) {
            const rect = headerElement.getBoundingClientRect();
            originalHeaderBottom = rect.bottom + window.scrollY;
        }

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
        window.addEventListener("mousemove", resetIdleTimer);
        window.addEventListener("mousedown", resetIdleTimer);
        window.addEventListener("keydown", resetIdleTimer);

        resetIdleTimer();

        return () => {
            window.removeEventListener("scroll", handleScroll);
            window.removeEventListener("mousemove", resetIdleTimer);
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

    function handleMouseEnter(index) {
        if (leavingIndex === index) leavingIndex = -1;
        hoveredIndex = index;

        // Ranking system: Latest hovered is always on top
        globalZIndex += 1;
        itemZIndices[index] = globalZIndex;

        // Start 0.1s timeout for hover expansion
        if (hoverTimeout) clearTimeout(hoverTimeout);
        hoverTimeout = setTimeout(() => {
            expandedHoverIndex = index;
        }, 100);
    }

    function getTransformOrigin(index) {
        const isMobile = window.innerWidth < 768;
        const isTablet = window.innerWidth >= 768 && window.innerWidth < 1024;
        const cols = isMobile ? 1 : isTablet ? 3 : 5;
        const rows = Math.ceil(photos.length / cols);

        const col = index % cols;
        const row = Math.floor(index / cols);

        let x = "center";
        if (cols > 1) {
            if (col === 0) x = "left";
            else if (col === cols - 1) x = "right";
        }

        let y = "center";
        if (rows > 1) {
            if (row === 0) y = "top";
            else if (row === rows - 1) y = "bottom";
        }

        return `${x} ${y}`;
    }

    function getExpandScale() {
        const width = window.innerWidth;
        if (width < 640) return 1.32;
        return 1.5; // 20% bigger than previous 1.25
    }

    function getExpandedStyles(index) {
        const transformOrigin = getTransformOrigin(index);
        const scale = expandedHoverIndex === index ? getExpandScale() : 1;
        const zIndex = itemZIndices[index] || 1;
        return `transform-origin: ${transformOrigin}; transform: scale(${scale}); z-index: ${zIndex};`;
    }

    function getImageStyles(index) {
        if (expandedHoverIndex !== index) return "";
        // Removed contain to fix flicker; keeping cover for smooth circular expansion
        return "";
    }

    function getOverlayStyles(index) {
        return "";
    }

    function handleImageLoad(index, event) {
        const img = event.currentTarget;
        const ratio = img.naturalWidth / img.naturalHeight;
        imageAspectRatios[index] = ratio;
        loadedImages = new Set(loadedImages).add(index);
    }

    function handleMouseLeave(index) {
        if (lightboxPhoto) return; // Prevent closing hover state if lightbox is open
        if (hoveredIndex === index) {
            hoveredIndex = -1;
        }
        if (expandedHoverIndex === index) {
            expandedHoverIndex = -1;
            leavingIndex = index;
            // Clear leaving index after transition finishes (0.3s)
            setTimeout(() => {
                if (leavingIndex === index) leavingIndex = -1;
            }, 300);
        }
        if (hoverTimeout) {
            clearTimeout(hoverTimeout);
            hoverTimeout = null;
        }
    }

    function handleClick(photo, index, event) {
        // Keep hover state open - the grid image stays expanded under the lightbox
        lightboxPhoto = photo;
        lightboxIndex = index;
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
</script>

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

<main class="min-h-screen px-0 py-16 bg-black">
    <!-- Header with view transition name -->
    <header
        class="w-full mb-16 text-center px-6 relative"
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
            class="text-5xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl font-bold bg-gradient-to-b from-white via-white/80 to-white/40 bg-clip-text text-transparent uppercase text-center w-fit mx-auto"
            style="font-family: var(--heading-font, 'Italiana', serif); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); view-transition-name: page-header;"
        >
            PICTURES
        </h1>
    </header>

    <!-- Content area with view transition -->
    <div class="max-w-7xl mx-auto" style="view-transition-name: page-content;">
        {#if mounted}
            <!-- Photo grid - zero gap -->
            <div class="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-0">
                {#each photos as photo, i (photo.src + i)}
                    <div
                        class="photo-item group relative"
                        class:is-active-hover={hoveredIndex === i}
                        class:is-expanded={expandedHoverIndex === i}
                        class:is-leaving={leavingIndex === i}
                        class:is-dimmed={lightboxPhoto && lightboxIndex !== i}
                        style={getExpandedStyles(i)}
                        in:fly={{
                            y: 20,
                            duration: 400,
                            delay: 150 + i * 60,
                            easing: quintOut,
                        }}
                        onmouseenter={() => handleMouseEnter(i)}
                        onmouseleave={() => handleMouseLeave(i)}
                        onmousemove={handleItemMouseMove}
                        onclick={(e) => handleClick(photo, i, e)}
                        onkeydown={(e) =>
                            e.key === "Enter" && handleClick(photo, i)}
                        role="button"
                        tabindex="0"
                    >
                        <!-- NEW Edge Transparency Overlay (Fades image into background) -->
                        <div
                            class="absolute inset-0 z-10 pointer-events-none rounded-full transition-opacity duration-300"
                            class:opacity-0={hoveredIndex === i ||
                                expandedHoverIndex === i}
                            style="
                                background: radial-gradient(circle at center 40%, 
                                    rgba(0,0,0,0) 0%, 
                                    rgba(0,0,0,0.1) 50%, 
                                    rgba(0,0,0,0.45) 80%, 
                                    rgba(0,0,0,0.9) 100%);
                                box-shadow: inset 0 -9px 18px 5px rgba(0,0,0,0.9);
                            "
                        ></div>

                        <!-- Stroke: visible on hover, including expanded state -->
                        <div
                            class="absolute inset-0 pointer-events-none z-20 transition-opacity duration-300 rounded-full"
                            class:opacity-100={hoveredIndex === i}
                            class:opacity-0={hoveredIndex !== i}
                            style="
                                padding: 1px;
                                background: conic-gradient(from {$rotationSpring}deg, 
                                    transparent 0%, 
                                    rgba(255,255,255,0.5) 45deg, 
                                    transparent 135deg, 
                                    rgba(255,255,255,0.5) 225deg, 
                                    transparent 315deg, 
                                    transparent 100%) border-box;
                                -webkit-mask: 
                                    linear-gradient(#fff 0 0) content-box, 
                                    linear-gradient(#fff 0 0);
                                -webkit-mask-composite: xor;
                                mask-composite: exclude;
                            "
                        ></div>

                        <!-- Softened edge vignette overlay (darkening) for expanded state -->
                        <div
                            class="absolute inset-0 pointer-events-none z-20 transition-opacity duration-500"
                            class:opacity-100={expandedHoverIndex === i}
                            class:opacity-0={expandedHoverIndex !== i}
                            style="
                                background: radial-gradient(circle at 30% 30%, rgba(255,255,255,0.13) 0%, transparent 60%), 
                                            radial-gradient(circle at center 40%, transparent 40%, rgba(0,0,0,0.8) 100%);
                                border-radius: 50%;
                                box-shadow: inset 0 -8px 40px rgba(0,0,0,0.68);
                            "
                        ></div>
                        {#if !loadedImages.has(i)}
                            <div
                                class="absolute inset-0 flex items-center justify-center z-0"
                            >
                                <Spinner size="w-8 h-8" />
                            </div>
                        {/if}
                        <img
                            src={photo.src}
                            alt={photo.title}
                            class="photo-image w-full h-full transition-all duration-700"
                            class:expanded={expandedHoverIndex === i}
                            class:opacity-0={!loadedImages.has(i)}
                            class:opacity-100={loadedImages.has(i)}
                            style={getImageStyles(i)}
                            onload={(e) => handleImageLoad(i, e)}
                        />

                        <!-- Overlay on expansion (positioned bottom) -->
                        <div
                            class="absolute inset-0
                                    hover-overlay
                                    transition-opacity duration-500
                                    flex flex-col items-center justify-end text-center p-6 pb-12 z-40"
                            class:opacity-100={expandedHoverIndex === i}
                            class:opacity-0={expandedHoverIndex !== i}
                            style={getOverlayStyles(i)}
                        >
                            <h3
                                class="text-white text-sm md:text-base mb-0.5 font-medium drop-shadow-lg"
                            >
                                {photo.title}
                            </h3>
                        </div>
                    </div>
                {/each}
            </div>
        {/if}
    </div>
</main>

<!-- Lightbox Modal -->
{#if lightboxPhoto}
    <div
        class="lightbox-overlay fixed inset-0 z-[200]"
        onclick={closeLightbox}
        onkeydown={(e) =>
            (e.key === "Enter" || e.key === " " || e.key === "Escape") &&
            closeLightbox()}
        role="button"
        tabindex="0"
        in:fade={{ duration: 300 }}
        out:fade={{ duration: 300 }}
    >
        <!-- Background is now on the overlay itself -->

        <!-- Close button with gradient above -->

        <!-- Main image with transition -->
        <div
            class="lightbox-content-wrapper flex flex-col items-center justify-center min-h-full p-4 md:p-8"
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

<style>
    /* Photo Item Styles */
    .photo-item {
        aspect-ratio: 1 / 1;
        cursor: pointer;
        transition:
            transform 0.3s cubic-bezier(0.4, 0, 0.2, 1),
            box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1),
            z-index 0s 0.3s;
        box-shadow: 0 8px 16px rgba(0, 0, 0, 0.5);
        border-radius: 50%;
        position: relative;
    }

    /* Active hover and expanded/leaving states handle visibility and shadow */
    .photo-item.is-active-hover,
    .photo-item.is-expanded,
    .photo-item.is-leaving {
        transition:
            transform 0.3s cubic-bezier(0.4, 0, 0.2, 1),
            box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1),
            z-index 0s 0s;
    }

    .photo-item.is-expanded,
    .photo-item.is-leaving {
        box-shadow: 0 30px 50px rgba(0, 0, 0, 0.5);
    }
    .photo-image {
        object-fit: cover;
        filter: brightness(0.8);
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        border-radius: 50%;
    }

    .photo-item.is-active-hover .photo-image,
    .photo-item.is-expanded .photo-image {
        filter: brightness(1);
    }

    .photo-item.is-expanded {
        z-index: 1000 !important; /* Extremely high during expansion */
        overflow: visible;
        box-shadow: 0 30px 50px rgba(0, 0, 0, 0.5);
    }

    .photo-item.is-expanded .photo-image,
    .photo-item.is-expanded .hover-overlay {
        border-radius: 50%;
    }

    .photo-item.is-dimmed {
        opacity: 0.3;
        transition: opacity 0.3s ease;
    }

    /* Enhanced dimming with radial gradient effect */
    .photo-item.is-dimmed::after {
        content: "";
        position: absolute;
        inset: 0;
        background: radial-gradient(
            circle at center,
            transparent 0%,
            rgba(0, 0, 0, 0.1) 50%,
            rgba(0, 0, 0, 0.2) 100%
        );
        pointer-events: none;
        z-index: 5;
    }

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
</style>
