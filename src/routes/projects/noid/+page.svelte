<script>
    import { onMount, onDestroy } from "svelte";
    import { browser } from "$app/environment";
    import { fade, fly, scale } from "svelte/transition";
    import { cubicOut, quintOut } from "svelte/easing";
    import BackButton from "$lib/components/BackButton.svelte";
    import CylinderNavigator from "$lib/components/CylinderNavigator.svelte";
    import Lenis from "lenis";

    // ============ STATE ============
    let mounted = $state(false);
    let pageReady = $state(false);

    // Video states
    let videoRef = $state(null);
    let isVideoFullscreen = $state(true);
    let isVideoPlaying = $state(false);
    let colorCanvas;
    let colorCtx;
    let videoProgress = $state(0);
    let videoDuration = $state(0);
    let videoCurrentTime = $state(0);
    let showControls = $state(false);
    let controlsTimeout = $state(null);
    let isScrubbing = $state(false);
    let videoEnded = $state(false);
    let videoLoaded = $state(false);

    // Lightbox states
    let lightboxImage = $state(null);
    let lightboxLoading = $state(false);

    // Mouse activity
    let mouseTimeout = $state(null);
    let lastMouseMove = $state(Date.now());

    // Scroll states
    let scrollY = $state(0);
    let scrollContainer = $state(null);
    let showBackToTop = $state(false);
    let lenisInstance = null;
    let isSnapping = $state(false);
    let snapTimeout = $state(null);
    let snapSafetyTimeout = $state(null); // Safety timeout to prevent stuck state

    // Hero image cycling
    let heroImages = [
        "/images/projects/projects/noid/hero.webp",
        "/images/projects/projects/noid/hero2.webp",
        "/images/projects/projects/noid/hero3.webp",
    ];
    let currentHeroIndex = $state(0);
    let hasReachedBottom = $state(false);
    let heroTransitioning = $state(false);
    let preloadedHeroImages = $state(new Set());

    // Background color states
    let imageBgColor = $state("#ffffff");
    let showVideoPillInHeader = $state(false);

    let innerWidth = $state(0);
    let isNarrow = $derived(innerWidth < 1300);
    let headerHeight = $state(0);

    // Process wheel state
    let currentProcessStep = $state(null);
    let processWheelRef = $state(null);
    let isProcessWheelVisible = $state(false);

    // Helper to detect if a hex color is dark
    function isColorDark(hex) {
        if (!hex || hex === "transparent" || hex === "#ffffff") return false;
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        if (isNaN(r) || isNaN(g) || isNaN(b)) return false;
        const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        return luminance < 0.45;
    }

    let isDarkBg = $derived(isColorDark(imageBgColor));

    // ============ DATA ============
    const projectData = {
        title: "noid",
        subtitle: "robotic humanoid design",
        year: "2024",
        videoSrc: "/videos/projects/noid/FinalRender.webm",
        logoSrc: "/assets/projects/noid/Logo.svg",
        intro: "Thesis Project — S4C Class",
        tagline: "Intent, finally liberated from effort.",
        designValues: [
            "Products as artwork",
            "Futuristic form",
            "Simplicity over complexity",
        ],
        inspirations: ["atlas", "tesla bot", "phoenix", "noid"],
        description:
            "NOID is a masterclass in 'Synthetic Nature' — an exploration of humanoid form that rejects biological imitation in favor of deliberate, high-fidelity abstraction. Drawing inspiration from the fluid curves of Porsche's automotive heritage and the minimalist materiality of modern high-tech ecosystems, NOID is designed to bridge the gap between industrial utility and premium product design.",
    };

    // ============ VIDEO CONTROLS ============
    function handleVideoTimeUpdate() {
        if (!videoRef || isScrubbing) return;
        videoCurrentTime = videoRef.currentTime;
        videoDuration = videoRef.duration || 0;
        videoProgress =
            videoDuration > 0 ? (videoCurrentTime / videoDuration) * 100 : 0;
    }

    function handleVideoEnded() {
        videoEnded = true;
        isVideoPlaying = false;
    }

    function handleVideoLoaded() {
        videoLoaded = true;
        videoDuration = videoRef?.duration || 0;
    }

    function togglePlay() {
        if (!videoRef) return;
        if (isVideoPlaying) {
            videoRef.pause();
        } else {
            videoRef.play();
            videoEnded = false;
        }
        isVideoPlaying = !isVideoPlaying;
    }

    function handleScrubStart(e) {
        isScrubbing = true;
        updateScrubPosition(e);
    }

    function handleScrubMove(e) {
        if (!isScrubbing) return;
        updateScrubPosition(e);
    }

    function handleScrubEnd() {
        isScrubbing = false;
    }

    function updateScrubPosition(e) {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = Math.max(
            0,
            Math.min(1, (e.clientX - rect.left) / rect.width),
        );
        if (videoRef && videoDuration > 0) {
            videoRef.currentTime = x * videoDuration;
            videoProgress = x * 100;
            videoCurrentTime = x * videoDuration;
            if (x >= 0.98) {
                handleVideoEnded();
            }
        }
    }

    function toggleFullscreen() {
        if (isVideoFullscreen) {
            isVideoFullscreen = false;
            if (videoRef && isVideoPlaying) {
                videoRef.pause();
                isVideoPlaying = false;
            }
        } else {
            isVideoFullscreen = true;
            if (videoRef && videoEnded) {
                videoRef.currentTime = 0;
                videoEnded = false;
            }
        }
    }

    function exitFullscreen() {
        isVideoFullscreen = false;
        if (videoRef && isVideoPlaying) {
            videoRef.pause();
            isVideoPlaying = false;
        }
    }

    function formatTime(seconds) {
        if (!seconds || isNaN(seconds)) return "0:00";
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, "0")}`;
    }

    function handleMouseActivity() {
        showControls = true;
        lastMouseMove = Date.now();
        if (controlsTimeout) clearTimeout(controlsTimeout);
        controlsTimeout = setTimeout(() => {
            if (isVideoPlaying && isVideoFullscreen) {
                showControls = false;
            }
        }, 2500);
    }

    $effect(() => {
        showVideoPillInHeader =
            !isVideoFullscreen && videoLoaded && scrollY < 10;
    });

    // ============ LIGHTBOX ============
    function openHeroLightbox() {
        lightboxLoading = true;
        lightboxImage = heroImages[currentHeroIndex];
        const img = new Image();
        img.src = heroImages[currentHeroIndex];
        img.onload = () => {
            lightboxLoading = false;
        };
        img.onerror = () => {
            lightboxLoading = false;
        };
    }

    function closeLightbox() {
        lightboxImage = null;
        lightboxLoading = false;
    }

    function handleLightboxKeydown(e) {
        if (!lightboxImage) return;
        if (e.key === "Escape") {
            closeLightbox();
            e.preventDefault();
        }
    }

    // ============ SCROLL HANDLING ============
    function handleScroll(e) {
        // Safety: if isSnapping is stuck for too long, reset it
        if (isSnapping) {
            if (snapSafetyTimeout) clearTimeout(snapSafetyTimeout);
            snapSafetyTimeout = setTimeout(() => {
                isSnapping = false;
            }, 1500);
            return;
        }

        scrollY = e.target.scrollTop;
        const scrollHeight = e.target.scrollHeight;
        const clientHeight = e.target.clientHeight;
        const maxScroll = scrollHeight - clientHeight;

        // Show back to top when near bottom
        showBackToTop = scrollY > maxScroll - 200;

        // Track if user reached bottom (for hero cycling)
        if (scrollY > maxScroll - 100) {
            hasReachedBottom = true;
        }

        // Hero cycling: when scrolling back to top after reaching bottom
        if (hasReachedBottom && scrollY < 400 && !heroTransitioning) {
            cycleHeroImage();
            hasReachedBottom = false;
        }

        // Background reset when near top
        if (scrollY < 600) {
            imageBgColor = "#ffffff";
        }

        // Hide fullscreen video on scroll
        if (scrollY > 50 && isVideoFullscreen) {
            isVideoFullscreen = false;
        }

        handleMouseActivity();
    }

    function cycleHeroImage() {
        if (heroTransitioning) return;
        heroTransitioning = true;

        // Quick crossfade - switch before visible
        const nextIndex = (currentHeroIndex + 1) % heroImages.length;
        currentHeroIndex = nextIndex;

        setTimeout(() => {
            heroTransitioning = false;
        }, 150);
    }

    // FIX: Use Lenis for smooth scroll to top instead of native
    function scrollToTop() {
        if (!scrollContainer) return;

        // Force reset background state immediately
        imageBgColor = "#ffffff";
        hasReachedBottom = true; // Trigger hero cycle on reaching top

        if (lenisInstance) {
            lenisInstance.scrollTo(0, {
                duration: 1.2,
                easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
                onComplete: () => {
                    // Ensure background is white when animation completes
                    imageBgColor = "#ffffff";
                },
            });
        } else {
            scrollContainer.scrollTo({ top: 0, behavior: "smooth" });
        }
    }

    function scaleX(node, { duration = 300, easing = cubicOut } = {}) {
        return {
            duration,
            easing,
            css: (t) =>
                `transform: scaleX(${t}); opacity: ${t}; transform-origin: center;`,
        };
    }

    // Handle process step change from CylinderNavigator
    function handleProcessStepChange(stepIndex, step) {
        currentProcessStep = step;
        // Background color change feature removed as requested
    }

    // Handle cylinder click → open lightbox with the step's image
    function handleCylinderClick(stepIndex, step) {
        if (step && step.images && step.images.length > 0) {
            lightboxLoading = true;
            lightboxImage = step.images[0];
            const img = new Image();
            img.src = step.images[0];
            img.onload = () => { lightboxLoading = false; };
            img.onerror = () => { lightboxLoading = false; };
        }
    }

    // ============ LIFECYCLE ============
    onMount(() => {
        mounted = true;

        // Preload hero images
        heroImages.forEach((src) => {
            const img = new Image();
            img.src = src;
            img.onload = () => {
                preloadedHeroImages.add(src);
                preloadedHeroImages = new Set(preloadedHeroImages);
            };
        });

        // Observer for process wheel section to show header text
        const wheelObserver = new IntersectionObserver(
            (entries) => {
                isProcessWheelVisible = entries[0].isIntersecting;
            },
            { threshold: 0.1 }, // Trigger when 10% is visible
        );

        requestAnimationFrame(() => {
            if (processWheelRef) {
                wheelObserver.observe(processWheelRef);
            }
        });

        setTimeout(() => {
            pageReady = true;
            if (videoRef) {
                videoRef.play().catch(() => {
                    isVideoPlaying = false;
                });
                isVideoPlaying = true;
            }
        }, 100);

        const handleGlobalMouse = () => handleMouseActivity();
        window.addEventListener("mousemove", handleGlobalMouse);
        window.addEventListener("keydown", handleLightboxKeydown);

        // Initialize Lenis Smooth Scroll
        lenisInstance = new Lenis({
            wrapper: scrollContainer,
            duration: 0.8,
            easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            orientation: "vertical",
            gestureOrientation: "vertical",
            smoothWheel: true,
            wheelMultiplier: 1.1,
            touchMultiplier: 2,
        });

        function raf(time) {
            if (!lenisInstance) return;
            lenisInstance.raf(time);
            requestAnimationFrame(raf);
        }
        requestAnimationFrame(raf);

        return () => {
            window.removeEventListener("mousemove", handleGlobalMouse);
            window.removeEventListener("keydown", handleLightboxKeydown);
            if (controlsTimeout) clearTimeout(controlsTimeout);
            if (snapTimeout) clearTimeout(snapTimeout);
            if (snapSafetyTimeout) clearTimeout(snapSafetyTimeout);
            if (lenisInstance) {
                lenisInstance.destroy();
                lenisInstance = null;
            }
            if (wheelObserver && processWheelRef) {
                wheelObserver.unobserve(processWheelRef);
            }
        };
    });
</script>

<svelte:window bind:innerWidth />

<svelte:head>
    <title>noid - robot project</title>
    <meta
        name="description"
        content="NOID - A fully articulated humanoid robot design project"
    />
</svelte:head>

<!-- Main Page Container -->
<div
    class="page-container"
    bind:this={scrollContainer}
    onscroll={handleScroll}
    style:background-color={imageBgColor || "#ffffff"}
    style:--header-height="{headerHeight}px"
    class:dark-mode={isDarkBg}
>
    <!-- Fullscreen Video Overlay -->
    {#if isVideoFullscreen && pageReady}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
            class="video-fullscreen-overlay"
            onmousemove={handleMouseActivity}
            transition:fade={{ duration: 400 }}
        >
            <!-- svelte-ignore a11y_media_has_caption -->
            <video
                bind:this={videoRef}
                class="fullscreen-video"
                src={projectData.videoSrc}
                playsinline
                muted
                autoplay
                ontimeupdate={handleVideoTimeUpdate}
                onended={handleVideoEnded}
                onloadedmetadata={handleVideoLoaded}
            >
                <source src={projectData.videoSrc} type="video/webm" />
            </video>

            <div class="video-controls-pill" class:visible={showControls}>
                <button
                    class="control-btn-pill"
                    onclick={togglePlay}
                    aria-label={isVideoPlaying ? "Pause" : "Play"}
                >
                    {#if isVideoPlaying}
                        <svg viewBox="0 0 24 24" fill="currentColor">
                            <rect x="6" y="4" width="4" height="16" rx="1" />
                            <rect x="14" y="4" width="4" height="16" rx="1" />
                        </svg>
                    {:else}
                        <svg viewBox="0 0 24 24" fill="currentColor">
                            <path d="M8 5v14l11-7z" />
                        </svg>
                    {/if}
                </button>

                <!-- svelte-ignore a11y_no_static_element_interactions -->
                <div
                    class="progress-bar-pill"
                    onmousedown={handleScrubStart}
                    onmousemove={handleScrubMove}
                    onmouseup={handleScrubEnd}
                    onmouseleave={handleScrubEnd}
                    role="slider"
                    aria-valuenow={videoProgress}
                    aria-valuemin="0"
                    aria-valuemax="100"
                    tabindex="0"
                >
                    <div class="progress-bg-pill"></div>
                    <div
                        class="progress-fill-pill"
                        style="width: {videoProgress}%"
                    ></div>
                    <div
                        class="progress-handle-pill"
                        style="left: {videoProgress}%"
                    ></div>
                </div>

                <span class="time-display-pill"
                    >{formatTime(videoCurrentTime)}</span
                >

                <button
                    class="control-btn-pill"
                    onclick={exitFullscreen}
                    aria-label="Exit Fullscreen"
                >
                    <svg viewBox="0 0 24 24" fill="currentColor">
                        <path
                            d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"
                        />
                    </svg>
                </button>
            </div>
        </div>
    {/if}

    <!-- Header Section -->
    <header
        class="page-header"
        bind:clientHeight={headerHeight}
        class:header-hidden={isVideoFullscreen}
    >
        <div class="header-content" class:compact={!showVideoPillInHeader}>
            <div class="back-btn-wrapper">
                <BackButton href="/projects" />
            </div>

            {#if !isVideoFullscreen && videoLoaded}
                <div
                    class="header-pill-slot"
                    class:visible={showVideoPillInHeader}
                    transition:scaleX={{ duration: 300, easing: cubicOut }}
                >
                    <button
                        class="video-pill"
                        onclick={toggleFullscreen}
                        aria-label="Expand video to fullscreen"
                    >
                        <!-- svelte-ignore a11y_media_has_caption -->
                        <video
                            src={projectData.videoSrc}
                            class="pill-video"
                            muted
                            loop
                            playsinline
                            autoplay
                        >
                            <source
                                src={projectData.videoSrc}
                                type="video/webm"
                            />
                        </video>
                        <div class="pill-inner-shadow"></div>
                        <div class="pill-overlay">
                            <svg
                                viewBox="0 0 24 24"
                                fill="currentColor"
                                class="expand-icon"
                            >
                                <path
                                    d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"
                                />
                            </svg>
                        </div>
                    </button>
                </div>
            {/if}

            <img
                src={projectData.logoSrc}
                alt="NOID Logo"
                class="project-logo"
            />

            <div
                class="header-step-info"
                class:visible={currentProcessStep && isProcessWheelVisible}
            >
                <span class="header-step-divider">|</span>
                <div class="header-step-text">
                    {#if currentProcessStep}
                        <div class="header-step-title-group">
                            {#key currentProcessStep.id}
                                <div
                                    class="header-step-title"
                                    transition:fade={{ duration: 250 }}
                                >
                                    <span class="step-num"
                                        >0{currentProcessStep.id} /&nbsp;</span
                                    >
                                    <span>{currentProcessStep.title}</span>
                                </div>
                            {/key}
                        </div>
                    {/if}
                </div>
            </div>
        </div>
    </header>der>

    <!-- Main Content -->
    <main class="main-content">
        <!-- Intro Section -->
        <section class="intro-section">
            <span class="intro-label">{projectData.intro}</span>
            <p class="intro-tagline">{projectData.tagline}</p>
        </section>

        <!-- Hero Image Section with Crossfade -->
        <section class="hero-section">
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="hero-image-wrapper" onclick={openHeroLightbox}>
                {#each heroImages as heroSrc, index}
                    <img
                        src={heroSrc}
                        alt="NOID Hero"
                        class="hero-image"
                        class:active={index === currentHeroIndex}
                        class:transitioning={heroTransitioning &&
                            index === currentHeroIndex}
                    />
                {/each}
            </div>
        </section>

        <!-- Inspirations Marquee -->
        <div class="marquee-container">
            <div class="marquee-content">
                {#each [...projectData.inspirations, ...projectData.inspirations, ...projectData.inspirations] as name, i}
                    <span class="marquee-item" class:outlined={i % 2 === 0}
                        >{name}</span
                    >
                {/each}
            </div>
        </div>

        <!-- Key Insight -->
        <section class="insight-section">
            <p class="insight-text">{projectData.description}</p>
            <div class="design-values">
                {#each projectData.designValues as value}
                    <span class="value-tag">{value}</span>
                {/each}
            </div>
        </section>

        <!-- Cylinder Navigator - Main Discovery Element -->
        <section class="process-wheel-section" bind:this={processWheelRef}>
            <CylinderNavigator
                onStepChange={handleProcessStepChange}
                onCylinderClick={handleCylinderClick}
            />
        </section>

        <!-- Footer Note -->
        <footer class="project-footer">
            <p>Graduation Thesis 2023/2024 — SPŠ a VOŠ Brno, Sokolská</p>
        </footer>

        <!-- Back to Top Button -->
        <button
            class="back-to-top"
            onclick={scrollToTop}
            aria-label="Back to top"
        >
            <svg
                viewBox="0 0 100 30"
                fill="none"
                stroke="currentColor"
                stroke-width="3"
                stroke-linecap="round"
                stroke-linejoin="round"
            >
                <polyline points="10,25 50,5 90,25" />
            </svg>
        </button>
    </main>

    <!-- Hero Lightbox -->
    {#if lightboxImage}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
            class="lightbox-overlay"
            onclick={closeLightbox}
            transition:fade={{ duration: 300 }}
        >
            <div class="lightbox-content" onclick={(e) => e.stopPropagation()}>
                {#if lightboxLoading}
                    <div class="lightbox-loading">Loading...</div>
                {/if}
                <img
                    src={lightboxImage}
                    alt="NOID Hero - Full View"
                    class="lightbox-image"
                    class:loaded={!lightboxLoading}
                />
            </div>
            <button
                class="lightbox-close"
                onclick={closeLightbox}
                aria-label="Close"
            >
                <svg viewBox="0 0 24 24" fill="currentColor">
                    <path
                        d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"
                    />
                </svg>
            </button>
        </div>
    {/if}
</div>

<style>
    /* ============ BASE STYLES ============ */
    .page-container {
        position: fixed;
        inset: 0;
        background: #ffffff;
        overflow-y: auto;
        overflow-x: hidden;
        width: 100vw;
        height: 100vh;
        transition: background-color 0.6s cubic-bezier(0.4, 0, 0.2, 1);
        box-sizing: border-box;
    }

    :global(::selection) {
        background: #000;
        color: #fff;
    }

    :global(html) {
        scroll-behavior: smooth;
    }

    /* ============ FULLSCREEN VIDEO ============ */
    .video-fullscreen-overlay {
        position: fixed;
        inset: 0;
        background: #000;
        z-index: 1000;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .fullscreen-video {
        width: 100%;
        height: 100%;
        object-fit: cover;
        background: #000;
    }

    .video-controls-pill {
        position: absolute;
        bottom: 40px;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 8px 16px;
        background: rgba(255, 255, 255, 0.95);
        border-radius: 50px;
        box-shadow: 0 4px 24px rgba(0, 0, 0, 0.3);
        opacity: 0;
        transition: opacity 0.3s ease;
        pointer-events: none;
    }

    .video-controls-pill.visible {
        opacity: 1;
        pointer-events: auto;
    }

    .control-btn-pill {
        width: 48px;
        height: 48px;
        background: transparent;
        border: none;
        color: #111;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 12px;
        transition: background 0.2s;
    }

    .control-btn-pill:hover {
        background: rgba(0, 0, 0, 0.08);
    }

    .control-btn-pill svg {
        width: 28px;
        height: 28px;
    }

    .progress-bar-pill {
        width: 200px;
        height: 20px;
        cursor: pointer;
        display: flex;
        align-items: center;
        position: relative;
    }

    .progress-bg-pill {
        position: absolute;
        left: 0;
        right: 0;
        height: 4px;
        background: rgba(0, 0, 0, 0.15);
        border-radius: 2px;
    }

    .progress-fill-pill {
        position: absolute;
        left: 0;
        height: 4px;
        background: #111;
        border-radius: 2px;
        transition: width 0.1s linear;
    }

    .progress-handle-pill {
        position: absolute;
        width: 12px;
        height: 12px;
        background: #111;
        border-radius: 50%;
        transform: translateX(-50%);
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
    }

    .time-display-pill {
        color: #333;
        font-size: 12px;
        font-family: "Inter", system-ui, sans-serif;
        font-variant-numeric: tabular-nums;
        min-width: 40px;
    }

    /* ============ HEADER ============ */
    .page-header {
        position: sticky;
        top: 0;
        z-index: 3000;
        background: linear-gradient(
            to top,
            rgba(255, 255, 255, 0.8) 0%,
            rgba(255, 255, 255, 0.4) 100%
        );
        border-bottom: 2px solid rgba(255, 255, 255, 0.5);
        box-shadow: 0 4px 20px rgba(255, 255, 255, 0.15);
        backdrop-filter: blur(7px);
        padding: clamp(12px, 2vw, 16px) clamp(16px, 3vw, 26px);
        transition:
            transform 0.6s cubic-bezier(0.4, 0, 0.2, 1),
            background 0.6s ease,
            border-bottom 0.6s ease,
            box-shadow 0.6s ease,
            opacity 0.6s ease;
        pointer-events: auto;
        width: 100%;
        box-sizing: border-box;
    }

    .page-container.dark-mode .page-header {
        background: linear-gradient(
            to top,
            rgba(0, 0, 0, 0.7) 0%,
            rgba(0, 0, 0, 0.3) 100%
        );
        border-bottom: 2px solid rgba(255, 255, 255, 0.1);
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
    }

    .page-header.header-hidden {
        transform: translateY(-100%);
        opacity: 0;
        pointer-events: none;
    }

    .header-content {
        max-width: 1400px;
        margin: 0 auto;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 32px;
        transition: gap 0.4s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .header-content.compact {
        gap: 4px;
    }

    .compact .header-pill-slot {
        width: 0;
        margin: 0;
        padding: 0;
    }

    .back-btn-wrapper {
        filter: brightness(0) contrast(6.5);
        transition: filter 0.6s ease;
    }

    .page-container.dark-mode .back-btn-wrapper {
        filter: invert(1) brightness(1.5);
    }

    .project-logo {
        height: 42px;
        width: auto;
        filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.1));
        transition: opacity 0.3s ease;
    }

    .page-container.dark-mode .project-logo {
        filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.1)) brightness(0)
            invert(1);
    }

    .header-step-info {
        display: flex;
        align-items: center;
        min-width: 0;
        max-width: 0;
        opacity: 0;
        overflow: hidden;
        margin-left: 0;
        transition:
            max-width 0.3s linear,
            margin-left 0.3s linear,
            opacity 0.3s linear;
        pointer-events: none;
    }

    .header-step-info.visible {
        max-width: 600px;
        opacity: 1;
        margin-left: 0px; /* Using parent gap instead */
        pointer-events: auto;
    }

    .header-step-divider {
        font-size: 1.5rem;
        color: rgba(0, 0, 0, 0.15);
        font-weight: 200;
        flex-shrink: 0;
        margin-right: 14px;
    }

    .page-container.dark-mode .header-step-divider {
        color: rgba(255, 255, 255, 0.2);
    }

    .header-step-text {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 320px; /* Prevent shrinking during crossfade */
    }

    .header-step-title-group, .header-step-desc-group {
        display: grid;
        grid-template-areas: "stack";
        align-items: center;
    }

    .header-step-title, .header-step-desc {
        grid-area: stack;
    }

    .header-step-title {
        display: flex;
        font-family: "Italiana", serif;
        font-size: 1.44rem; /* 1.2x of 1.2rem */
        font-weight: 600;
        color: #222;
        text-transform: lowercase;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        transition: color 0.4s ease;
    }

    .step-num {
        opacity: 0.6;
    }

    .page-container.dark-mode .header-step-title {
        color: #eee;
    }

    .header-step-desc {
        font-family: "Inter", system-ui, sans-serif;
        font-size: 1.0rem; /* ~1.2x of 0.84rem */
        color: #333; /* Darker secondary text */
        line-height: 1.25;
        white-space: normal;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 380px;
        transition: color 0.4s ease;
    }

    .page-container.dark-mode .header-step-desc {
        color: #aaa;
    }

    .header-pill-slot {
        opacity: 0;
        width: 0;
        transform: translateY(8px);
        transition:
            width 0.4s cubic-bezier(0.4, 0, 0.2, 1),
            opacity 0.25s ease,
            transform 0.25s ease;
        pointer-events: none;
        overflow: hidden;
    }

    .header-pill-slot.visible {
        opacity: 1;
        width: 152px;
        transform: translateY(0);
        pointer-events: auto;
    }

    .video-pill {
        width: 152px;
        height: 74px;
        border-radius: 37px;
        overflow: hidden;
        background: #000;
        border: none;
        cursor: pointer;
        position: relative;
        transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        transform: translateZ(0);
        will-change: transform;
    }

    .video-pill:hover {
        transform: scale(0.97);
    }

    .video-pill:active {
        transform: scale(1.08);
    }

    .pill-video {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }

    .pill-inner-shadow {
        position: absolute;
        inset: 0;
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 37px;
        pointer-events: none;
        z-index: 2;
    }

    .pill-overlay {
        position: absolute;
        inset: 0;
        background: rgba(0, 0, 0, 0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0;
        transition: opacity 0.2s;
        z-index: 3;
    }

    .video-pill:hover .pill-overlay {
        opacity: 1;
    }

    .expand-icon {
        width: 28px;
        height: 28px;
        color: #fff;
    }

    /* ============ MAIN CONTENT ============ */
    .main-content {
        padding-top: 30px;
        padding-bottom: 100px;
        width: 100%;
        max-width: 100vw;
        box-sizing: border-box;
    }

    /* ============ INTRO SECTION ============ */
    .intro-section {
        max-width: 800px;
        width: 100%;
        margin: 0 auto 60px;
        padding: 0 clamp(16px, 4vw, 32px);
        text-align: center;
        box-sizing: border-box;
    }

    .intro-label {
        display: inline-block;
        font-family: monospace;
        font-size: 0.75rem;
        text-transform: lowercase;
        letter-spacing: 0.2em;
        color: #888;
        margin-bottom: 12px;
        border-left: 2px solid #111;
        padding-left: 12px;
        transition: border-color 0.6s ease;
    }

    .page-container.dark-mode .intro-label {
        border-color: #fff;
    }

    .intro-tagline {
        font-family: "Italiana", serif;
        font-size: clamp(3.15rem, 8.19vw, 5.115rem);
        font-weight: 460;
        color: #111;
        line-height: 1.1;
        margin: 15px 0 -80px;
        position: relative;
        z-index: 20;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
        text-rendering: optimizeLegibility;
        -webkit-text-stroke: 0.25px currentColor;
        transition: color 0.6s ease;
    }

    .page-container.dark-mode .intro-tagline {
        color: #fff;
    }

    /* ============ HERO SECTION WITH CROSSFADE ============ */
    .hero-section {
        width: 100%;
        margin-bottom: 40px;
        margin-top: -180px;
        display: flex;
        justify-content: center;
        align-items: center;
    }

    .hero-image-wrapper {
        position: relative;
        width: 100%;
        max-width: 2000px;
        cursor: pointer;
        overflow: hidden;
        display: flex;
        justify-content: center;
        align-items: center;
    }

    .hero-image {
        position: absolute;
        width: 2000px;
        max-width: none;
        height: auto;
        display: block;
        opacity: 0;
        transition: opacity 0.15s ease-out;
        pointer-events: none;
    }

    .hero-image.active {
        position: relative;
        opacity: 1;
        pointer-events: auto;
    }

    .hero-image.transitioning {
        transition: opacity 0.08s ease-out;
    }

    @media (max-width: 1000px) {
        .hero-image {
            width: 100%;
            max-width: 100%;
        }
    }

    @media (max-width: 550px) {
        .hero-image {
            clip-path: inset(0 20% 0 20%);
            width: 166.66%;
            max-width: none;
        }
    }

    /* ============ MARQUEE ============ */
    .marquee-container {
        width: 100%;
        overflow: hidden;
        white-space: nowrap;
        padding: clamp(20px, 4vw, 40px) 0;
        border-top: 1px solid rgba(0, 0, 0, 0.06);
        border-bottom: 1px solid rgba(0, 0, 0, 0.06);
        margin-bottom: clamp(30px, 6vw, 60px);
        box-sizing: border-box;
        transition: border-color 0.6s ease;
    }

    .page-container.dark-mode .marquee-container {
        border-color: rgba(255, 255, 255, 0.1);
    }

    .marquee-content {
        display: inline-block;
        animation: marquee 25s linear infinite;
    }

    .marquee-item {
        font-family: "Italiana", serif;
        font-size: clamp(2rem, 6vw, 4rem);
        font-weight: 400;
        margin: 0 2rem;
        color: #111;
        transition: color 0.6s ease;
    }

    .page-container.dark-mode .marquee-item {
        color: #fff;
    }

    .marquee-item.outlined {
        color: transparent;
        -webkit-text-stroke: 1px #111;
    }

    .page-container.dark-mode .marquee-item.outlined {
        -webkit-text-stroke-color: #fff;
    }

    @keyframes marquee {
        0% {
            transform: translateX(0);
        }
        100% {
            transform: translateX(-33.333%);
        }
    }

    /* ============ INSIGHT SECTION ============ */
    .insight-section {
        max-width: 900px;
        width: 100%;
        margin: 0 auto clamp(50px, 10vw, 100px);
        padding: 0 clamp(16px, 4vw, 32px);
        box-sizing: border-box;
    }

    .insight-text {
        font-size: clamp(1.1rem, 2.5vw, 1.5rem);
        color: #333;
        line-height: 1.8;
        margin: 0 0 32px;
        text-indent: 3rem;
        transition: color 0.6s ease;
    }

    .page-container.dark-mode .insight-text {
        color: #ddd;
    }

    .design-values {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        justify-content: flex-start;
    }

    .value-tag {
        font-family: monospace;
        font-size: 0.75rem;
        text-transform: lowercase;
        letter-spacing: 0.1em;
        color: #555;
        padding: 8px 16px;
        border: 1px solid rgba(0, 0, 0, 0.1);
        border-radius: 100px;
        transition:
            color 0.6s ease,
            border-color 0.6s ease;
    }

    .page-container.dark-mode .value-tag {
        color: #aaa;
        border-color: rgba(255, 255, 255, 0.2);
    }

    /* ============ PROCESS WHEEL SECTION ============ */
    .process-wheel-section {
        width: 100%;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        /* No vertical padding — the inner container manages its own height */
    }
    @media (max-width: 600px) {
        .process-wheel-section {
            min-height: 100dvh;
            padding: 0;
        }
    }

    /* ============ FOOTER ============ */
    .project-footer {
        max-width: 1400px;
        margin: 100px auto 40px;
        padding: 40px 32px 0;
        border-top: 1px solid rgba(0, 0, 0, 0.06);
        text-align: center;
        transition: border-color 0.6s ease;
    }

    .page-container.dark-mode .project-footer {
        border-color: rgba(255, 255, 255, 0.1);
    }

    .project-footer p {
        font-family: monospace;
        font-size: 0.75rem;
        text-transform: lowercase;
        letter-spacing: 0.15em;
        color: #999;
        margin: 0;
        transition: color 0.6s ease;
    }

    .page-container.dark-mode .project-footer p {
        color: #666;
    }

    /* ============ BACK TO TOP ============ */
    .back-to-top {
        position: static;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 80%;
        max-width: 800px;
        margin: 20px auto 10px;
        padding: 4px 0;
        background: transparent;
        color: #bbb;
        border: none;
        cursor: pointer;
        transition:
            color 0.3s ease,
            transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
    }

    .back-to-top:hover {
        color: #888;
        transform: scale(1.02);
    }

    .page-container.dark-mode .back-to-top {
        color: #555;
    }

    .page-container.dark-mode .back-to-top:hover {
        color: #888;
    }

    .back-to-top svg {
        width: 100%;
        max-width: 600px;
        height: 18px;
    }

    /* ============ LIGHTBOX ============ */
    .lightbox-overlay {
        position: fixed;
        inset: 0;
        background: rgba(255, 255, 255, 0.95);
        backdrop-filter: blur(20px);
        z-index: 4000;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
    }

    .lightbox-content {
        position: relative;
        max-width: 95vw;
        max-height: 85vh;
        cursor: default;
    }

    .lightbox-image {
        max-width: 95vw;
        max-height: 85vh;
        width: auto;
        height: auto;
        display: block;
        border-radius: 44px;
        opacity: 0;
        transition: opacity 0.3s;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
    }

    .lightbox-image.loaded {
        opacity: 1;
    }

    .lightbox-loading {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        color: #111;
        font-size: 14px;
    }

    .lightbox-close {
        position: fixed;
        top: 24px;
        right: 24px;
        width: 48px;
        height: 48px;
        background: rgba(0, 0, 0, 0.05);
        border: 1px solid rgba(0, 0, 0, 0.1);
        border-radius: 50%;
        color: #111;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: background 0.2s;
    }

    .lightbox-close:hover {
        background: rgba(0, 0, 0, 0.1);
    }

    .lightbox-close svg {
        width: 24px;
        height: 24px;
    }

    /* ============ RESPONSIVE ============ */
    @media (max-width: 768px) {
        .page-header {
            padding: 12px 16px;
        }

        .header-content {
            gap: 16px;
        }

        .project-logo {
            height: 36px;
        }

        .intro-section {
            margin-bottom: 30px;
        }

        .intro-tagline {
            font-size: clamp(1.5rem, 5vw, 2rem);
            margin-bottom: -60px;
        }

        .hero-section {
            margin-top: -80px;
        }

        .marquee-container {
            padding: 20px 0;
        }

        .marquee-item {
            font-size: clamp(1.5rem, 5vw, 3rem);
            margin: 0 1rem;
        }

        .insight-section {
            margin-bottom: 50px;
        }

        .insight-text {
            text-indent: 0;
            font-size: clamp(1rem, 2.2vw, 1.3rem);
        }

        .video-pill {
            width: 120px;
            height: 68px;
        }

        .header-pill-slot.visible {
            width: 120px;
        }

        .video-controls-pill {
            padding: 6px 12px;
            gap: 8px;
            bottom: 20px;
        }

        .control-btn-pill {
            width: 40px;
            height: 40px;
        }

        .control-btn-pill svg {
            width: 22px;
            height: 22px;
        }

        .progress-bar-pill {
            width: 100px;
        }

        .lightbox-image {
            max-height: 90vh;
            border-radius: 24px;
        }
    }

    @media (max-width: 550px) {
        .page-header {
            padding: 10px 12px;
        }

        .header-content {
            gap: 12px;
        }

        .project-logo {
            height: 32px;
        }

        .intro-tagline {
            font-size: 2.5rem;
            margin: 15px auto -10px;
            max-width: 80%;
        }

        .hero-section {
            margin-top: 20px;
        }

        .intro-label {
            font-size: 0.65rem;
        }

        .design-values {
            gap: 8px;
        }

        .value-tag {
            font-size: 0.65rem;
            padding: 6px 12px;
        }

        .video-pill {
            width: 100px;
            height: 56px;
        }

        .header-pill-slot.visible {
            width: 100px;
        }

        .progress-bar-pill {
            width: 80px;
        }

        .time-display-pill {
            font-size: 10px;
        }
    }
</style>
