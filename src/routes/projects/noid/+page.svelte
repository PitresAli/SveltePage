<script>
    import { onMount, onDestroy, tick } from "svelte";
    import { browser } from "$app/environment";
    import { fade, fly, scale } from "svelte/transition";
    import { cubicOut, quintOut } from "svelte/easing";
    import BackButton from "$lib/components/BackButton.svelte";
    import NoidProcessNavigator from "$lib/components/NoidProcessNavigator.svelte";
    import NoidSettingsPanel from "$lib/components/NoidSettingsPanel.svelte";
    import { noidSettings } from "$lib/noidSettings.svelte.js";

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
    let showControls = $state(true);
    let controlsTimeout = $state(null);
    let controlsEl = $state(null);
    let videoEnded = $state(false);
    let videoLoaded = $state(false);

    // Hero lightbox state
    let lightboxImage = $state(null);
    let lightboxLoading = $state(false);
    let heroButton = $state(null);
    let heroCloseButton = $state(null);
    let heroDialog = $state(null);
    let cellDialog = $state(null);
    let cellReturnFocus = null;

    // Cell lightbox — multi-image carousel state
    let lightboxOpen = $state(false);
    let activeCellStep = $state(null);
    let activeCellIdx = $state(-1);
    let activeCarouselIdx = $state(0);
    let expandedCellIdxState = $state(-1);

    // Lightbox image zoom & pan state
    let lbZoom = $state(1);
    let lbPanX = $state(0);
    let lbPanY = $state(0);
    let isLbPanning = $state(false);
    let lbPanStart = { x: 0, y: 0 };
    let lbPinchDist = 0;
    let lbStageEl = $state(null);

    // Derived: flat list of images across all groups in active cell
    let flatImages = $derived(
        activeCellStep
            ? activeCellStep.imageGroups.flatMap((g, gIdx) =>
                  g.images.map((src) => ({ src, gIdx }))
              )
            : []
    );
    let activeGroupIdx = $derived(
        flatImages.length > 0 && activeCarouselIdx < flatImages.length
            ? flatImages[activeCarouselIdx].gIdx
            : 0
    );
    let activeGroup = $derived(
        activeCellStep?.imageGroups?.[activeGroupIdx] ?? null
    );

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
        --noid-lightbox-bg: ${cs.lightbox.background};
        --noid-lightbox-stage: ${cs.lightbox.stageBackground};
        --noid-lightbox-panel-width: ${cs.lightbox.panelWidth}vw;
        --noid-lightbox-padding: ${cs.lightbox.stagePadding}vw;
        --noid-lightbox-title-size: ${cs.lightbox.titleSize}rem;
        --noid-lightbox-body-size: ${cs.lightbox.bodySize}rem;
        --noid-lightbox-mobile-height: ${cs.lightbox.mobileStageHeight}vh;
    `);

    // ============ DATA ============
    const projectData = $derived({
        title: "noid",
        subtitle: "robotic humanoid design",
        year: "2024",
        videoSrc: "/videos/projects/noid/FinalRender.webm",
        logoSrc: "/assets/projects/noid/Logo.svg",
        intro: cs.content.intro,
        tagline: cs.content.tagline,
        description: cs.content.description,
    });

    // ============ VIDEO CONTROLS ============
    function handleVideoTimeUpdate() {
        if (!videoRef) return;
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

    async function togglePlay() {
        if (!videoRef) return;
        if (isVideoPlaying) {
            videoRef.pause();
            isVideoPlaying = false;
        } else {
            try {
                await videoRef.play();
                videoEnded = false;
                isVideoPlaying = true;
            } catch {
                isVideoPlaying = false;
            }
        }
    }

    function updateScrubPosition(e) {
        const x = Math.max(0, Math.min(1, Number(e.currentTarget.value) / 100));
        if (videoRef && videoDuration > 0) {
            videoRef.currentTime = x * videoDuration;
            videoProgress = x * 100;
            videoCurrentTime = x * videoDuration;
            if (x < 1) videoEnded = false;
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
            if (isVideoPlaying && isVideoFullscreen && !controlsEl?.contains(document.activeElement)) {
                showControls = false;
            }
        }, 2500);
    }

    $effect(() => {
        showVideoPillInHeader =
            !isVideoFullscreen && videoLoaded && scrollY < 10;
    });

    // ============ LIGHTBOX ============
    async function openHeroLightbox() {
        lightboxLoading = true;
        lightboxImage = heroImages[currentHeroIndex];
        const img = new Image();
        img.src = heroImages[currentHeroIndex];
        img.onload = () => { lightboxLoading = false; };
        img.onerror = () => { lightboxLoading = false; };
        await tick();
        if (lightboxImage) heroCloseButton?.focus();
    }

    function closeLightbox() {
        lightboxImage = null;
        lightboxLoading = false;
        tick().then(() => heroButton?.focus());
    }

    function resetLbZoom() {
        lbZoom = 1;
        lbPanX = 0;
        lbPanY = 0;
        isLbPanning = false;
        lbPinchDist = 0;
    }

    function openCellLightbox(step, idx) {
        cellReturnFocus = document.activeElement?.closest?.('.rect-scene-wrapper') || null;
        activeCellStep = step;
        activeCellIdx = idx;
        activeCarouselIdx = 0;
        expandedCellIdxState = idx;
        resetLbZoom();
        lightboxOpen = true;
        tick().then(() => {
            if (lightboxOpen) cellDialog?.querySelector('[aria-label="Back"]')?.focus();
        });
    }

    function closeCellLightbox() {
        lightboxOpen = false;
        tick().then(() => { if (cellReturnFocus?.isConnected) cellReturnFocus.focus(); });
        expandedCellIdxState = -1;
        resetLbZoom();
        setTimeout(() => {
            activeCellStep = null;
            activeCellIdx = -1;
            activeCarouselIdx = 0;
        }, 350);
    }

    function nextCarouselImage() {
        if (activeCarouselIdx < flatImages.length - 1) {
            activeCarouselIdx++;
            resetLbZoom();
        }
    }

    function prevCarouselImage() {
        if (activeCarouselIdx > 0) {
            activeCarouselIdx--;
            resetLbZoom();
        }
    }

    function handleCarouselWheel(e) {
        e.preventDefault();
        const stage = e.currentTarget;
        const rect = stage.getBoundingClientRect();
        const cursorX = e.clientX - rect.left - rect.width / 2;
        const cursorY = e.clientY - rect.top - rect.height / 2;

        // Smooth exponential zoom scaling based on wheel delta
        const delta = Math.max(-100, Math.min(100, e.deltaY));
        const zoomFactor = Math.exp(-delta * 0.0035);
        const prevZoom = lbZoom;
        const newZoom = Math.min(8, Math.max(1, prevZoom * zoomFactor));

        if (newZoom <= 1.01) {
            lbZoom = 1;
            lbPanX = 0;
            lbPanY = 0;
            return;
        }

        const scaleChange = newZoom / prevZoom;
        lbPanX = cursorX - (cursorX - lbPanX) * scaleChange;
        lbPanY = cursorY - (cursorY - lbPanY) * scaleChange;
        lbZoom = newZoom;
    }

    function handleLbMouseDown(e) {
        if (lbZoom > 1) {
            isLbPanning = true;
            lbPanStart = { x: e.clientX - lbPanX, y: e.clientY - lbPanY };
            e.preventDefault();
        }
    }

    function handleLbMouseMove(e) {
        if (isLbPanning && lbZoom > 1) {
            lbPanX = e.clientX - lbPanStart.x;
            lbPanY = e.clientY - lbPanStart.y;
        }
    }

    function handleLbMouseUp() {
        isLbPanning = false;
    }

    function handleLbDoubleClick(e) {
        if (lbZoom > 1.05) {
            resetLbZoom();
        } else {
            const stage = e.currentTarget;
            const rect = stage.getBoundingClientRect();
            const cursorX = e.clientX - rect.left - rect.width / 2;
            const cursorY = e.clientY - rect.top - rect.height / 2;
            lbZoom = 2.5;
            lbPanX = -cursorX * 1.5;
            lbPanY = -cursorY * 1.5;
        }
    }

    let touchStartX = 0;
    let touchStartY = 0;
    let touchPanStartX = 0;
    let touchPanStartY = 0;

    function handleTouchStart(e) {
        if (e.touches.length === 2) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            lbPinchDist = Math.hypot(dx, dy);
        } else if (e.touches.length === 1) {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            touchPanStartX = lbPanX;
            touchPanStartY = lbPanY;
        }
    }

    function handleTouchMove(e) {
        if (e.touches.length === 2) {
            e.preventDefault();
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const newDist = Math.hypot(dx, dy);
            if (lbPinchDist > 0) {
                const factor = newDist / lbPinchDist;
                const newZoom = Math.min(8, Math.max(1, lbZoom * factor));
                lbZoom = newZoom;
                if (newZoom <= 1.01) {
                    lbPanX = 0;
                    lbPanY = 0;
                }
            }
            lbPinchDist = newDist;
        } else if (e.touches.length === 1 && lbZoom > 1) {
            e.preventDefault();
            const currentX = e.touches[0].clientX;
            const currentY = e.touches[0].clientY;
            lbPanX = touchPanStartX + (currentX - touchStartX);
            lbPanY = touchPanStartY + (currentY - touchStartY);
        }
    }

    function handleTouchEnd(e) {
        if (e.touches.length < 2) {
            lbPinchDist = 0;
        }
        if (e.touches.length === 0) {
            if (lbZoom <= 1.05) {
                resetLbZoom();
                const touchEndX = e.changedTouches[0].clientX;
                const diff = touchStartX - touchEndX;
                if (diff > 50) nextCarouselImage();
                else if (diff < -50) prevCarouselImage();
            }
        }
    }

    function openFullImage(src) {
        lightboxLoading = true;
        lightboxImage = src;
        const img = new Image();
        img.src = src;
        img.onload = () => { lightboxLoading = false; };
        img.onerror = () => { lightboxLoading = false; };
    }

    function handleLightboxKeydown(e) {
        const dialog = lightboxImage ? heroDialog : lightboxOpen ? cellDialog : null;
        if (dialog && e.key === "Tab") {
            const controls = [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
                .filter((el) => el.getClientRects().length > 0);
            if (controls.length === 0) {
                e.preventDefault();
                dialog.focus();
            } else if (!dialog.contains(document.activeElement) || (e.shiftKey && document.activeElement === controls[0])) {
                e.preventDefault();
                (e.shiftKey ? controls[controls.length - 1] : controls[0]).focus();
            } else if (!e.shiftKey && document.activeElement === controls[controls.length - 1]) {
                e.preventDefault();
                controls[0].focus();
            }
        }
        if (lightboxImage && e.key === "Escape") {
            closeLightbox();
            e.preventDefault();
        }
        if (lightboxOpen) {
            if (e.key === "Escape") { closeCellLightbox(); e.preventDefault(); }
            else if (e.key === "ArrowRight") { nextCarouselImage(); e.preventDefault(); }
            else if (e.key === "ArrowLeft") { prevCarouselImage(); e.preventDefault(); }
        }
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
        if (step && step.imageGroups && step.imageGroups.length > 0) {
            if (typeof document !== "undefined" && document.startViewTransition) {
                try {
                    const transition = document.startViewTransition(async () => {
                        openCellLightbox(step, stepIndex);
                        await tick();
                    });
                    // Browsers can abort a view transition during rapid scroll
                    // or another in-flight transition. The lightbox state is
                    // already correct, so suppress those cosmetic rejections.
                    transition.ready.catch(() => {});
                    transition.finished.catch(() => {});
                } catch {
                    openCellLightbox(step, stepIndex);
                }
            } else {
                openCellLightbox(step, stepIndex);
            }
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

        setTimeout(() => { pageReady = true; }, 100);

        const handleGlobalMouse = () => handleMouseActivity();
        window.addEventListener("mousemove", handleGlobalMouse);
        window.addEventListener("keydown", handleLightboxKeydown);

        return () => {
            window.removeEventListener("mousemove", handleGlobalMouse);
            window.removeEventListener("keydown", handleLightboxKeydown);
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
            onpointerdown={handleMouseActivity}
            onfocusin={handleMouseActivity}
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
                onplay={() => (isVideoPlaying = true)}
                onpause={() => (isVideoPlaying = false)}
                onended={handleVideoEnded}
                onloadedmetadata={handleVideoLoaded}
            >
                <source src={projectData.videoSrc} type="video/webm" />
            </video>

            <div class="video-controls-pill" class:visible={showControls} bind:this={controlsEl}>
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

                <div class="progress-bar-pill">
                    <div class="progress-bg-pill"></div>
                    <div
                        class="progress-fill-pill"
                        style="width: {videoProgress}%"
                    ></div>
                    <div
                        class="progress-handle-pill"
                        style="left: {videoProgress}%"
                    ></div>
                    <input class="seek-input" type="range" aria-label="Video position" min="0" max="100" step="0.1" value={videoProgress} disabled={!videoDuration} oninput={updateScrubPosition} />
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
            <button type="button" class="hero-image-wrapper" aria-label="Open NOID hero image" bind:this={heroButton} onclick={openHeroLightbox}>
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
            </button>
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

    <!-- Hero Lightbox -->
    {#if lightboxImage}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
            class="lightbox-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="NOID hero image"
            tabindex="-1"
            bind:this={heroDialog}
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
            <button class="lightbox-close" bind:this={heroCloseButton} onclick={closeLightbox} aria-label="Close">
                <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                </svg>
            </button>
        </div>
    {/if}

    <!-- Cell lightbox — dark/black themed -->
    {#if lightboxOpen && activeCellStep}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
            class="cell-lightbox-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={activeCellStep.title}
            tabindex="-1"
            bind:this={cellDialog}
            in:fade={{ duration: cs.lightbox.fadeInMs }}
            out:fade={{ duration: cs.lightbox.fadeOutMs }}
        >
            <!-- Top middle Back Button (white) -->
            <div class="lb-top-back">
                <BackButton onclick={closeCellLightbox} viewTransitionName="" />
            </div>

            <!-- Image stage -->
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div
                class="lb-carousel-area"
                class:is-zoomed={lbZoom > 1}
                class:is-panning={isLbPanning}
                onwheel={handleCarouselWheel}
                onmousedown={handleLbMouseDown}
                onmousemove={handleLbMouseMove}
                onmouseup={handleLbMouseUp}
                onmouseleave={handleLbMouseUp}
                ondblclick={handleLbDoubleClick}
                ontouchstart={handleTouchStart}
                ontouchmove={handleTouchMove}
                ontouchend={handleTouchEnd}
            >
                <div class="lb-carousel-stage">
                    {#if flatImages[activeCarouselIdx]}
                        <div class="lb-image-frame">
                            <img
                                src={flatImages[activeCarouselIdx].src}
                                alt="{activeCellStep.title} process detail {activeCarouselIdx + 1}"
                                class="lb-image"
                                draggable="false"
                                style="transform: translate({lbPanX}px, {lbPanY}px) scale({lbZoom}); transform-origin: center center;"
                            />
                        </div>
                    {/if}
                </div>
            </div>

            <!-- Information panel (Right) -->
            <div class="lb-text-panel">
                <div class="lb-panel-content">
                    <!-- Title -->
                    <h2 class="lb-cell-title" style="view-transition-name: noid-cell-title;">
                        {cs.content.steps[activeCellIdx]?.title ?? activeCellStep.title}
                    </h2>

                    <!-- Detailed explanation (scrollable with pill-based scrollbar) -->
                    {#key activeGroupIdx}
                        <div
                            class="lb-desc-scroll"
                            in:fade={{ duration: 250, delay: 40 }}
                            out:fade={{ duration: 120 }}
                        >
                            {#if (cs.content.steps[activeCellIdx]?.groups[activeGroupIdx]?.description ?? activeGroup?.description)}
                                <p class="lb-desc-text">
                                    {cs.content.steps[activeCellIdx]?.groups[activeGroupIdx]?.description ?? activeGroup.description}
                                </p>
                            {/if}
                            {#if (cs.content.steps[activeCellIdx]?.description ?? activeCellStep.description) && (cs.content.steps[activeCellIdx]?.description ?? activeCellStep.description) !== (cs.content.steps[activeCellIdx]?.groups[activeGroupIdx]?.description ?? activeGroup?.description)}
                                <p class="lb-desc-text lb-desc-secondary">
                                    {cs.content.steps[activeCellIdx]?.description ?? activeCellStep.description}
                                </p>
                            {/if}
                        </div>
                    {/key}

                    <!-- Thumbnails noting current image in sequence -->
                    <div class="lb-thumbnails">
                        {#each flatImages as item, i}
                            <button
                                class="lb-thumb-btn"
                                class:lb-thumb-active={i === activeCarouselIdx}
                                onclick={() => { activeCarouselIdx = i; resetLbZoom(); }}
                                aria-label="Image {i + 1}"
                            >
                                <img
                                    src={item.src}
                                    alt="Thumbnail {i + 1}"
                                    class="lb-thumb-img"
                                    loading="lazy"
                                />
                            </button>
                        {/each}
                    </div>
                </div>
            </div>
        </div>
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
        height: 44px;
        cursor: pointer;
        display: flex;
        align-items: center;
        position: relative;
    }

    .seek-input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
    .progress-bar-pill:focus-within { outline: 2px solid #111; outline-offset: 4px; border-radius: 4px; }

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
        padding: 0;
        border: 0;
        background: transparent;
    }

    .hero-image-wrapper:focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }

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

    /* ============ HERO LIGHTBOX ============ */
    .lightbox-overlay {
        position: fixed;
        inset: 0;
        background: #000;
        z-index: 5000;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
    }

    .lightbox-content {
        position: relative;
        width: 100vw;
        height: 100vh;
        cursor: default;
    }

    .lightbox-image {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
        opacity: 0;
        transition: opacity 0.3s;
        cursor: zoom-out;
    }

    .lightbox-image.loaded { opacity: 1; }

    .lightbox-loading {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        color: #111;
        font-size: 14px;
        font-family: "Inter", system-ui, sans-serif;
    }

    .lightbox-close {
        position: fixed;
        top: 24px;
        right: 24px;
        width: 44px;
        height: 44px;
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 50%;
        color: #fff;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: background 0.2s;
    }
    .lightbox-close:hover { background: rgba(255, 255, 255, 0.2); }
    .lightbox-close svg { width: 20px; height: 20px; }

    /* ============ CELL LIGHTBOX ============ */
    .cell-lightbox-overlay {
        position: fixed;
        inset: 0;
        z-index: 9999;
        display: block;
        background: #000000;
        color: #ffffff;
        overflow: hidden;
    }

    /* Top middle back button (white) */
    .lb-top-back {
        position: fixed;
        top: 28px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 10000;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        filter: brightness(1.6) contrast(1.1);
        transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), filter 0.3s ease;
    }

    .lb-top-back:hover {
        transform: translateX(-50%) scale(1.1);
        filter: brightness(2) contrast(1.2) drop-shadow(0 0 12px rgba(255, 255, 255, 0.6));
    }

    .lb-top-back :global(*) {
        view-transition-name: none !important;
    }

    /* Left/center: image carousel stage - extends across whole overlay and starts below back button */
    .lb-carousel-area {
        position: absolute;
        inset: 0;
        top: 86px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-width: 0;
        min-height: 0;
        padding: 24px clamp(24px, 4vw, 60px) clamp(24px, 3vh, 48px);
        padding-right: calc(clamp(340px, var(--noid-lightbox-panel-width, 34vw), 540px) + clamp(16px, 2vw, 32px));
        box-sizing: border-box;
        background: var(--noid-lightbox-stage, #000000);
        border-radius: 20px;
        corner-smoothing: 60%;
        overflow: hidden;
        margin: 0 clamp(16px, 2.5vw, 32px) clamp(16px, 2.5vh, 32px);
        touch-action: none;
        user-select: none;
    }

    .lb-carousel-stage {
        flex: 1;
        width: 100%;
        min-height: 0;
        display: grid;
        place-items: center;
    }

    .lb-image-frame {
        display: block;
        position: relative;
        width: 100%;
        height: 100%;
        max-width: 100%;
        max-height: 100%;
        padding: 0;
        border: 0;
        background: transparent;
        cursor: zoom-in;
    }

    .lb-image {
        display: block;
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        transition: transform 0.22s cubic-bezier(0.2, 0, 0, 1);
        will-change: transform;
    }

    /* Disable transition during active panning for 1:1 instant responsiveness */
    :global(.lb-carousel-area.is-panning) .lb-image {
        transition: none !important;
    }

    /* Right: text information panel - floats on the right over the image with true frosted glass */
    .lb-text-panel {
        position: absolute;
        top: 86px;
        right: clamp(16px, 2.5vw, 32px);
        bottom: clamp(16px, 2.5vh, 32px);
        width: clamp(340px, var(--noid-lightbox-panel-width, 34vw), 540px);
        max-width: calc(100vw - 32px);
        border-radius: 0 20px 20px 0;
        corner-smoothing: 60%;
        background: rgba(12, 12, 16, 0.45);
        backdrop-filter: blur(32px) saturate(180%);
        -webkit-backdrop-filter: blur(32px) saturate(180%);
        border: none;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.45);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        z-index: 10;
        pointer-events: auto;
    }

    .lb-panel-content {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        box-sizing: border-box;
        padding: clamp(52px, 8vh, 88px) clamp(28px, 3.5vw, 60px) clamp(28px, 4vh, 48px);
    }

    /* Title */
    .lb-cell-title {
        font-family: var(--noid-display-font, "Italiana"), serif;
        font-size: clamp(2.4rem, 3.6vw, 4.2rem);
        font-weight: 400;
        line-height: 1.0;
        letter-spacing: -0.025em;
        text-transform: lowercase;
        color: #ffffff;
        margin: 0 0 16px 0;
        word-break: break-word;
    }

    /* Subtitle */
    .lb-subtitle-wrap {
        margin-bottom: 20px;
    }

    .lb-group-title {
        font-family: var(--noid-display-font, "Italiana"), serif;
        font-size: clamp(1.2rem, 1.8vw, 1.6rem);
        font-weight: 400;
        color: rgba(255, 255, 255, 0.72);
        margin: 0;
        text-transform: lowercase;
        letter-spacing: 0.02em;
    }

    /* Detailed explanation with pill-based scrollbar */
    .lb-desc-scroll {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        padding-right: 16px;
        margin: 0 0 28px 0;
        display: flex;
        flex-direction: column;
        gap: 16px;
    }

    :global(.lb-desc-scroll::-webkit-scrollbar) {
        width: 6px !important;
        display: block !important;
    }

    :global(.lb-desc-scroll::-webkit-scrollbar-track) {
        background: rgba(255, 255, 255, 0.08) !important;
        border-radius: 9999px !important;
    }

    :global(.lb-desc-scroll::-webkit-scrollbar-thumb) {
        background: rgba(255, 255, 255, 0.5) !important;
        border-radius: 9999px !important;
    }

    :global(.lb-desc-scroll::-webkit-scrollbar-thumb:hover) {
        background: rgba(255, 255, 255, 0.8) !important;
    }

    .lb-desc-text {
        font-family: var(--noid-body-font, "Inter"), system-ui, sans-serif;
        font-size: clamp(0.88rem, 1.05vw, 0.96rem);
        line-height: 1.76;
        color: rgba(255, 255, 255, 0.88);
        margin: 0;
        white-space: pre-line;
    }

    .lb-desc-secondary {
        color: rgba(255, 255, 255, 0.52);
        font-size: clamp(0.84rem, 1vw, 0.9rem);
    }

    /* Bottom right image thumbnails selection */
    .lb-thumbnails {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-top: auto;
        padding-top: 18px;
        flex-wrap: wrap;
    }

    .lb-thumb-btn {
        width: 48px;
        height: 48px;
        aspect-ratio: 1 / 1;
        padding: 0;
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 10px;
        corner-smoothing: 60%;
        background: rgba(0, 0, 0, 0.4);
        cursor: pointer;
        overflow: hidden;
        position: relative;
        opacity: 0.5;
        box-shadow: 0 0 14px 2px rgba(255, 255, 255, 0.2), 0 2px 8px rgba(0, 0, 0, 0.5);
        transition: opacity 0.25s ease, transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s ease, filter 0.25s ease, border-color 0.25s ease;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .lb-thumb-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        transition: filter 0.25s ease, transform 0.25s ease;
    }

    /* Selected / active thumbnail is darkened, with 50% opacity and crisp white border */
    .lb-thumb-btn.lb-thumb-active {
        opacity: 0.5;
        border-color: rgba(255, 255, 255, 0.45);
        box-shadow: 0 0 18px 3px rgba(255, 255, 255, 0.25), 0 4px 12px rgba(0, 0, 0, 0.7);
        transform: scale(1.04);
    }

    .lb-thumb-btn.lb-thumb-active .lb-thumb-img {
        filter: brightness(0.65) contrast(1.1);
    }

    /* Unselected thumbnails are a bit more visible (clean, not darkened) with 50% opacity */
    .lb-thumb-btn:not(.lb-thumb-active) .lb-thumb-img {
        filter: brightness(1.05) contrast(1.02);
    }

    .lb-thumb-btn:hover {
        opacity: 0.85;
        transform: translateY(-2px) scale(1.06);
        box-shadow: 0 0 20px 4px rgba(255, 255, 255, 0.3), 0 6px 16px rgba(0, 0, 0, 0.6);
        border-color: rgba(255, 255, 255, 0.6);
    }

    @media (max-width: 800px) {
        .cell-lightbox-overlay {
            display: flex;
            flex-direction: column;
            overflow-y: auto;
        }

        .lb-top-back {
            top: 16px;
        }

        .lb-carousel-area {
            position: relative;
            top: auto;
            inset: auto;
            height: min(var(--noid-lightbox-mobile-height, 50vh), 500px);
            min-height: 250px;
            flex: none;
            margin: 72px 16px 0 16px;
            padding: 24px 16px 16px;
            padding-right: 16px;
            border-radius: 20px;
            corner-smoothing: 60%;
            overflow: hidden;
        }

        .lb-image-frame { min-height: 0; }
        .lb-image { width: 100%; height: 100%; }

        .lb-text-panel {
            position: relative;
            top: auto;
            right: auto;
            bottom: auto;
            width: auto;
            max-width: none;
            flex: 1;
            height: auto;
            margin: 16px;
            border: none;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.35);
        }

        .lb-panel-content {
            padding: 24px 20px 32px;
            height: auto;
        }

        .lb-cell-title {
            font-size: clamp(2rem, 8vw, 3rem);
            margin-bottom: 12px;
        }

        .lb-desc-scroll {
            max-height: 240px;
            margin-bottom: 20px;
        }
    }

    /* View transition: title morphs from navigator triangle to lightbox panel */
    :global(::view-transition-group(noid-cell-title)) {
        animation-duration: 0.55s;
        animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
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
            width: 44px;
            height: 44px;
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
