<script>
    import { onMount, onDestroy } from "svelte";
    import { browser } from "$app/environment";
    import { fade } from "svelte/transition";
    import { cubicOut } from "svelte/easing";
    import BackButton from "$lib/components/BackButton.svelte";
    import CommonLightbox from "$lib/components/CommonLightbox.svelte";
    import NoidProcessNavigator from "$lib/components/NoidProcessNavigator.svelte";
    import NoidSettingsPanel from "$lib/components/NoidSettingsPanel.svelte";
    import { noidSettings } from "$lib/noidSettings.svelte.js";
    import { publishedMediaPath } from "$lib/content/index.js";

    const cs = $derived(noidSettings.values);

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

    // Hero lightbox state
    let lightboxImage = $state(null);
    let heroLightboxOpen = $state(false);

    // Cell lightbox — multi-image carousel state
    let lightboxOpen = $state(false);
    let activeCellStep = $state(null);
    let activeCellIdx = $state(-1);
    let activeCarouselIdx = $state(0);
    let expandedCellIdxState = $state(-1);

    // Shared viewer metadata retains the navigator's per-group explanations.
    const flatImages = $derived(activeCellStep?.imageGroups.flatMap((group, groupIndex) =>
        group.images.map((src) => ({
            src,
            description: cs.content.steps[activeCellIdx]?.groups[groupIndex]?.description ?? group.description,
            secondaryDescription: cs.content.steps[activeCellIdx]?.description ?? activeCellStep.description,
        }))
    ) ?? []);
    let cellCloseTimer;
    onDestroy(() => clearTimeout(cellCloseTimer));

    // Mouse activity
    let mouseTimeout = $state(null);
    let lastMouseMove = $state(Date.now());

    // Scroll states
    let scrollY = $state(0);
    let scrollContainer = $state(null);
    let showBackToTop = $state(false);

    // Hero image cycling
    let heroImages = [
        "/images/projects/projects/noid/hero.webp",
        "/images/projects/projects/noid/hero2.webp",
        "/images/projects/projects/noid/hero3.webp",
    ].map(publishedMediaPath);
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

    let isDarkBg = $derived(isColorDark(cs.page.background));
    const pageStyle = $derived(`
        --header-height: ${headerHeight}px;
        --noid-bg: ${cs.page.background};
        --noid-text: ${cs.page.textColor};
        --noid-muted: ${cs.page.mutedColor};
        --noid-display-font: ${cs.page.displayFont};
        --noid-body-font: ${cs.page.bodyFont};
        --noid-header-opacity: ${cs.page.headerOpacity};
        --noid-header-fade: ${cs.page.headerFade}px;
        --noid-intro-width: ${cs.page.introMaxWidth}px;
        --noid-tagline-size: ${cs.page.taglineSize}rem;
        --noid-hero-overlap: ${cs.page.heroOverlap}px;
        --noid-hero-width: ${cs.page.heroMaxWidth}px;
        --noid-hero-fade: ${cs.page.heroFadeMs}ms;
        --noid-insight-width: ${cs.page.insightMaxWidth}px;
        --noid-insight-size: ${cs.page.insightSize}rem;
        --noid-insight-gap: ${cs.page.insightGap}px;
        --noid-closing-gap: ${cs.page.closingGap ?? cs.page.insightGap}px;
        --noid-gap-fade-start: ${cs.page.gapFadeStart ?? 75}%;
        --noid-closing-fade-end: ${cs.page.closingGap ?? cs.page.insightGap}px;
        --noid-gap-fade-bleed: ${cs.page.gapFadeBleed ?? 80}px;
    `);

    // ============ DATA ============
    const projectData = $derived({
        title: "noid",
        subtitle: "robotic humanoid design",
        year: "2024",
        videoSrc: publishedMediaPath("/videos/projects/noid/FinalRender.webm"),
        logoSrc: "/assets/projects/noid/Logo.svg",
        intro: cs.content.intro,
        tagline: cs.content.tagline,
        description: cs.content.description,
    });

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
        lightboxImage = heroImages[currentHeroIndex];
        heroLightboxOpen = true;
    }

    function closeLightbox() {
        heroLightboxOpen = false;
    }

    function openCellLightbox(step, idx) {
        clearTimeout(cellCloseTimer);
        activeCellStep = step;
        activeCellIdx = idx;
        activeCarouselIdx = 0;
        expandedCellIdxState = idx;
        lightboxOpen = true;
    }

    function closeCellLightbox() {
        lightboxOpen = false;
        expandedCellIdxState = -1;
        cellCloseTimer = setTimeout(() => {
            activeCellStep = null;
            activeCellIdx = -1;
            activeCarouselIdx = 0;
        }, 350);
    }

    // ============ SCROLL HANDLING ============
    function handleScroll(e) {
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

    }

    function cycleHeroImage() {
        if (heroTransitioning) return;
        heroTransitioning = true;

        // Quick crossfade - switch before visible
        const nextIndex = (currentHeroIndex + 1) % heroImages.length;
        currentHeroIndex = nextIndex;

        setTimeout(() => {
            heroTransitioning = false;
        }, cs.page.heroFadeMs);
    }

    function scrollToTop() {
        if (!scrollContainer) return;

        // Force reset background state immediately
        imageBgColor = "#ffffff";
        hasReachedBottom = true; // Trigger hero cycle on reaching top

        scrollContainer.scrollTo({ top: 0, behavior: "auto" });
    }

    function scaleX(node, { duration = 300, easing = cubicOut } = {}) {
        return {
            duration,
            easing,
            css: (t) =>
                `transform: scaleX(${t}); opacity: ${t}; transform-origin: center;`,
        };
    }

    // Handle process step change from NoidProcessNavigator
    function handleProcessStepChange(stepIndex, step) {
        currentProcessStep = step;
        // Background color change feature removed as requested
    }

    // Handle cylinder click → open multi-image carousel lightbox
    function handleCylinderClick(stepIndex, step) {
        if (step?.imageGroups?.length) {
            // The shared native dialog opens in the top layer. Snapshotting its
            // mount with a document view transition can leave its content blank.
            openCellLightbox(step, stepIndex);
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

        return () => {
            window.removeEventListener("mousemove", handleGlobalMouse);
            if (controlsTimeout) clearTimeout(controlsTimeout);
            if (wheelObserver && processWheelRef) {
                wheelObserver.unobserve(processWheelRef);
            }
        };
    });
</script>

<svelte:window bind:innerWidth />

<svelte:head>
    <title>{projectData.title} | Pitres</title>
    <!-- Preload the main hero image to crush the LCP score -->
    {#if heroImages && heroImages.length > 0}
        <link rel="preload" as="image" href={heroImages[0]} fetchpriority="high" />
    {/if}
</svelte:head>

<!-- Main Page Container -->
<div
    class="page-container"
    bind:this={scrollContainer}
    onscroll={handleScroll}
    style={pageStyle}
    class:dark-mode={isDarkBg}
>
    <NoidSettingsPanel />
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

            <div class="header-logo-desc-group">
                <img
                    src={projectData.logoSrc}
                    alt="NOID Logo"
                    class="project-logo"
                />
            </div>


        </div>
    </header>

    <!-- Main Content -->
    <main class="main-content">
        <!-- Intro Section -->
        <section class="intro-section">
            {#if projectData.intro}
                <span class="intro-label">{projectData.intro}</span>
            {/if}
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
                        class:hero-image--lower-framing={index === 1}
                        class:active={index === currentHeroIndex}
                        class:transitioning={heroTransitioning &&
                            index === currentHeroIndex}
                        loading={index === 0 ? "eager" : "lazy"}
                        fetchpriority={index === 0 ? "high" : "auto"}
                    />
                {/each}
            </div>
        </section>

        <!-- Gap between Hero Image and Navigator -->
        <div class="hero-navigator-gap">
            <div class="hero-gap-gradient" aria-hidden="true"></div>
            <!-- Key Insight -->
            <section class="insight-section">
                <p class="insight-text">{projectData.description}</p>
            </section>
        </div>

        <!-- Cylinder Navigator - Main Discovery Element -->
        <section class="process-wheel-section" bind:this={processWheelRef}>
            <NoidProcessNavigator
                onStepChange={handleProcessStepChange}
                onCylinderClick={handleCylinderClick}
                isCellEntered={lightboxOpen}
                expandedCellIdx={expandedCellIdxState}
            />
        </section>

        <!-- Gap between Navigator and Closing / Footer with Mirrored Gradient -->
        <div class="navigator-closing-gap">
            <div class="closing-gap-gradient" aria-hidden="true"></div>
            <section class="closing-section">
                <p class="closing-text">{cs.content.closingDescription}</p>
            </section>

            <!-- Footer Note -->
            {#if cs.content.footer}
                <footer class="project-footer">
                    <p>{cs.content.footer}</p>
                </footer>
            {/if}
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
        </div>
    </main>

    {#if heroLightboxOpen}
        <CommonLightbox images={[{ src: lightboxImage, alt: "NOID hero image" }]} title="NOID" displayFont={cs.page.displayFont} settings={cs.lightbox} onclose={closeLightbox} />
    {/if}

    {#if lightboxOpen && activeCellStep}
        <CommonLightbox
            images={flatImages}
            bind:index={activeCarouselIdx}
            title={cs.content.steps[activeCellIdx]?.title ?? activeCellStep.title}
            settings={cs.lightbox}
            displayFont={cs.page.displayFont}
            bodyFont={cs.page.bodyFont}
            onclose={closeCellLightbox}
        />
    {/if}

</div>

<style>
    /* ============ BASE STYLES ============ */
    .page-container {
        position: fixed;
        inset: 0;
        background: var(--noid-bg, #ffffff);
        color: var(--noid-text, #111);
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
        scroll-behavior: auto;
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
        font-family: var(--noid-body-font, "Inter"), system-ui, sans-serif;
        font-variant-numeric: tabular-nums;
        min-width: 40px;
    }

    /* ============ HEADER ============ */
    .page-header {
        position: sticky;
        top: 0;
        z-index: 3000;
        background: var(--noid-bg, #fff);
        border: 0;
        box-shadow: none;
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

    .page-header::after {
        content: "";
        position: absolute;
        top: 100%;
        left: 0;
        right: 0;
        height: var(--noid-header-fade, 36px);
        background: linear-gradient(to bottom, var(--noid-bg, #fff), transparent);
        opacity: var(--noid-header-opacity, 1);
        pointer-events: none;
    }

    .page-container.dark-mode .page-header {
        background: rgba(0, 0, 0, .94);
    }
    .page-container.dark-mode .page-header::after {
        background: linear-gradient(to bottom, rgba(0, 0, 0, .94), transparent);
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

    .header-logo-desc-group {
        display: flex;
        align-items: center;
        justify-content: center;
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
            max-width 0.4s cubic-bezier(0.16, 1, 0.3, 1),
            margin-left 0.4s cubic-bezier(0.16, 1, 0.3, 1),
            opacity 0.3s ease;
        pointer-events: none;
    }

    .header-step-info.visible {
        max-width: 600px;
        opacity: 1;
        margin-left: 16px;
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
        font-family: var(--noid-display-font, "Italiana"), serif;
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
        font-family: var(--noid-body-font, "Inter"), system-ui, sans-serif;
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
        padding-bottom: 0;
        width: 100%;
        max-width: 100vw;
        box-sizing: border-box;
    }

    /* ============ INTRO SECTION ============ */
    .intro-section {
        position: relative;
        z-index: 50;
        max-width: var(--noid-intro-width, 800px);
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
        color: var(--noid-muted, #888);
        margin-bottom: 12px;
        border-left: 2px solid #111;
        padding-left: 12px;
        transition: border-color 0.6s ease;
    }

    .page-container.dark-mode .intro-label {
        border-color: #fff;
    }

    .intro-tagline {
        font-family: var(--noid-display-font, "Italiana"), serif;
        font-size: var(--noid-tagline-size, 5.115rem);
        font-weight: 460;
        color: var(--noid-text, #111);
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
        position: relative;
        z-index: 40;
        width: 100%;
        margin-bottom: 0;
        margin-top: var(--noid-hero-overlap, -180px);
        display: flex;
        justify-content: center;
        align-items: center;
    }

    .hero-image-wrapper {
        position: relative;
        width: 100%;
        max-width: var(--noid-hero-width, 2000px);
        cursor: pointer;
        overflow: hidden;
        display: grid;
        place-items: center;
    }

    .hero-image {
        grid-area: 1 / 1;
        width: 100%;
        max-width: 100%;
        height: auto;
        display: block;
        opacity: 0;
        transition: opacity var(--noid-hero-fade, 150ms) ease-out;
        pointer-events: none;
    }

    /* hero2 is framed closer to the top than its neighboring hero images.
       Lower its artwork so its head clears the fixed tagline during crossfade. */
    .hero-image--lower-framing {
        transform: translateY(clamp(0px, 4.75vw, 68px));
    }

    .hero-image.active {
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
        .hero-image--lower-framing {
            transform: translateY(0);
        }

        .hero-image {
            clip-path: inset(0 20% 0 20%);
            width: 166.66%;
            max-width: none;
        }
    }

    /* ============ GAP BETWEEN HERO AND NAVIGATOR ============ */
    .hero-navigator-gap {
        position: relative;
        z-index: 40;
        width: 100%;
        padding-top: 60px;
        padding-bottom: var(--noid-insight-gap, 280px);
    }

    .hero-gap-gradient {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: calc(-1 * var(--noid-gap-fade-bleed, 80px));
        pointer-events: none;
        z-index: 20;
        background: linear-gradient(
            180deg,
            #ffffff 0%,
            #ffffff var(--noid-gap-fade-start, 75%),
            rgba(255, 255, 255, 0) 100%
        );
    }

    .page-container.dark-mode .hero-gap-gradient {
        background: linear-gradient(
            180deg,
            #111111 0%,
            #111111 var(--noid-gap-fade-start, 75%),
            rgba(17, 17, 17, 0) 100%
        );
    }

    /* ============ INSIGHT SECTION ============ */
    .insight-section {
        position: relative;
        z-index: 100;
        max-width: var(--noid-insight-width, 900px);
        width: 100%;
        margin: 0 auto;
        padding: 0 clamp(16px, 4vw, 32px);
        box-sizing: border-box;
    }

    .insight-text {
        position: relative;
        z-index: 100;
        font-family: "Inter", system-ui, sans-serif;
        font-size: var(--noid-insight-size, 1.5rem);
        color: var(--noid-muted, #333);
        line-height: 1.8;
        margin: 0 0 32px;
        text-indent: 3rem;
        transition: color 0.6s ease;
    }

    .page-container.dark-mode .insight-text {
        color: #ddd;
    }

    /* ============ PROCESS WHEEL SECTION ============ */
    .process-wheel-section {
        position: relative;
        z-index: 10;
        width: 100%;
        display: block;
        /* No vertical padding — the inner container manages its own height */
    }

    @media (max-width: 600px) {
        .process-wheel-section {
            padding: 0;
        }
    }

    /* ============ GAP BETWEEN NAVIGATOR AND CLOSING ============ */
    .navigator-closing-gap {
        position: relative;
        z-index: 40;
        width: 100%;
        min-height: 80vh;
        padding-top: var(--noid-closing-gap, var(--noid-insight-gap, 280px));
        padding-bottom: 60px;
        box-sizing: border-box;
    }

    .closing-gap-gradient {
        position: absolute;
        top: calc(-1 * var(--noid-gap-fade-bleed, 80px));
        left: 0;
        right: 0;
        bottom: 0;
        pointer-events: none;
        z-index: 20;
        background: linear-gradient(
            180deg,
            rgba(255, 255, 255, 0) 0%,
            #ffffff var(--noid-closing-fade-end, 280px),
            #ffffff 100%
        );
    }

    .page-container.dark-mode .closing-gap-gradient {
        background: linear-gradient(
            180deg,
            rgba(17, 17, 17, 0) 0%,
            #111111 var(--noid-closing-fade-end, 280px),
            #111111 100%
        );
    }

    .closing-section {
        position: relative;
        z-index: 100;
        max-width: var(--noid-insight-width, 900px);
        margin: 0 auto;
        padding: 0 clamp(16px, 4vw, 32px);
        box-sizing: border-box;
    }

    .closing-section p,
    .closing-text {
        position: relative;
        z-index: 100;
        margin: 0;
        color: var(--noid-muted, #333);
        font: 400 var(--noid-insight-size, 1.5rem)/1.8 var(--noid-body-font, "Inter"), system-ui, sans-serif;
        text-indent: 3rem;
        transition: color 0.6s ease;
    }

    .page-container.dark-mode .closing-section p,
    .page-container.dark-mode .closing-text {
        color: #ddd;
    }

    /* ============ FOOTER ============ */
    .project-footer {
        position: relative;
        z-index: 100;
        max-width: 1400px;
        margin: 60px auto 20px;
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
        position: relative;
        z-index: 100;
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
            font-size: var(--noid-tagline-size, 2rem);
            margin-bottom: -60px;
        }

        .hero-section {
            margin-top: var(--noid-hero-overlap, -80px);
        }

        .hero-navigator-gap {
            padding-bottom: var(--noid-insight-gap, 180px);
        }

        .navigator-closing-gap {
            padding-top: var(--noid-closing-gap, var(--noid-insight-gap, 180px));
        }

        .insight-section {
            margin-bottom: 0;
        }

        .closing-section {
            margin-bottom: 0;
        }

        .insight-text,
        .closing-section p,
        .closing-text {
            text-indent: 0;
            font-size: var(--noid-insight-size, 1.3rem);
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
            font-size: var(--noid-tagline-size, 2.5rem);
            margin: 15px auto -10px;
            max-width: 80%;
        }

        .hero-section {
            margin-top: var(--noid-hero-overlap, 20px);
        }

        .intro-label {
            font-size: 0.65rem;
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
