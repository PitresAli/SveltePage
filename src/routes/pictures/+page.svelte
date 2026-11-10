<script>
    import { onMount } from "svelte";
    import CommonLightbox from "$lib/components/CommonLightbox.svelte";
    import { galleryItems } from "$lib/content/index.js";
    import PageHeader from "$lib/components/PageHeader.svelte";
    import { eclipseState } from "$lib/state.svelte.js";
    import StarField from "$lib/components/StarField.svelte";
    import VoronoiGallery from "./VoronoiGallery.svelte";
    import SettingsPanel from "$lib/components/SettingsPanel.svelte";

    let mounted = $state(false);
    let pageLoading = $state(false);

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

    const photos = galleryItems;

    // Hover and expansion state
    let hoveredIndex = $state(-1);
    let hoverTimeout = $state(null);
    let expandedHoverIndex = $state(-1);

    // Transition state

    // Lightbox modal state
    let lightboxPhoto = $state(null);
    let lightboxIndex = $state(-1);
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
        lightboxPhoto = photo;
        lightboxIndex = index;
        expandedHoverIndex = index;
    }

    function closeLightbox() {
        const prevIndex = lightboxIndex;
        lightboxPhoto = null;
        expandedHoverIndex = -1;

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

<svelte:head>
    <!-- Preload only the most critical images (first 2) for initial render -->
    <link
        rel="preload"
        as="image"
        href="/images/gallery/game_thumb.webp"
        fetchpriority="high"
        crossorigin="anonymous"
    />
    <link
        rel="preload"
        as="image"
        href="/images/gallery/gallery_2_thumb.webp"
        fetchpriority="high"
        crossorigin="anonymous"
    />
</svelte:head>

<!-- Content area -->

<main class="h-screen px-0 bg-black overflow-hidden flex flex-col">
    <!-- Header with glass effect and gradient -->
    <!-- Back button container (matches projects page positioning) -->
    <PageHeader title="gallery" />

    <!-- Content area with view transition -->
    <div
        class="w-full flex-1 relative overflow-hidden z-10"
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

{#if lightboxPhoto}
    <CommonLightbox
        images={photos.map(photo => ({ src: photo.fullSrc, thumbnail: photo.src, title: photo.title, subtitle: photo.subtitle, description: photo.description, secondaryDescription: photo.secondaryDescription }))}
        bind:index={lightboxIndex}
        title="Pictures"
        displayFont="var(--heading-font, NeueMetana)"
        loop={true}
        onclose={closeLightbox}
    />
{/if}

<!-- <StarField active={isIdle} /> -->
<SettingsPanel forceOpen={showGlassSettings} />

<style>
    /* Lightbox Styles */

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

</style>
