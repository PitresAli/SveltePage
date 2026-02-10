<script>
    import { onMount, onDestroy } from "svelte";
    import { browser } from "$app/environment";
    import { fade, fly, scale } from "svelte/transition";
    import { cubicOut, quintOut } from "svelte/easing";
    import BackButton from "$lib/components/BackButton.svelte";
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
    let showControls = $state(false); // Start hidden
    let controlsTimeout = $state(null);
    let isScrubbing = $state(false);
    let videoEnded = $state(false);
    let videoLoaded = $state(false);

    // Lightbox states (for hero and group images)
    let lightboxImage = $state(null);
    let lightboxLoading = $state(false);

    // Mouse activity
    let mouseTimeout = $state(null);
    let lastMouseMove = $state(Date.now());

    // Scroll states
    let scrollY = $state(0);
    let scrollContainer = $state(null);
    let showBackToTop = $state(false);
    let activeIndices = $state({}); // Track active image index per group
    // Track playing state for group videos (by source URL)
    let playingVideos = $state(new Set());

    // Focus state
    let focusedImageKey = $state(null); // "groupIndex-imgIndex"
    let imageBgColor = $state(null);
    let showFocusEffect = $state(true); // Always active when scrolling elements are in view
    let snapTimeout = $state(null);
    let isSnapping = $state(false);
    let lenisInstance = null;
    let showVideoPillInHeader = $state(false);
    let colorResetTimeout = null;

    let innerWidth = $state(0);
    let isNarrow = $derived(innerWidth < 1300);
    let headerHeight = $state(0);

    // Helper to detect if a hex color is dark
    function isColorDark(hex) {
        if (!hex || hex === "transparent" || hex === "#ffffff") return false;
        // Basic luminance calculation
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        if (isNaN(r) || isNaN(g) || isNaN(b)) return false;
        const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        return luminance < 0.45; // Threshold for "dark"
    }

    let isDarkBg = $derived(isColorDark(imageBgColor));

    // ============ DATA ============
    const projectData = {
        title: "NOID",
        subtitle: "Robotic Humanoid Design",
        year: "2024",
        description:
            "A fully articulated humanoid robot design featuring advanced mechanical systems and futuristic aesthetics.",
        videoSrc: "/videos/projects/noid/FinalRender.webm",
        logoSrc: "/assets/projects/noid/Logo.svg",
        heroSrc: "/images/projects/projects/noid/hero.webp",
        // Contextual story pieces from thesis
        intro: "Thesis Project — S4C Class",
        tagline: "Intent, finally liberated from effort.",
        designValues: [
            "Products as artwork",
            "Futuristic form",
            "Simplicity over complexity",
        ],
        inspirations: ["ATLAS", "TESLA BOT", "PHOENIX", "NOID"],
        description:
            "NOID is a masterclass in 'Synthetic Nature' — an exploration of humanoid form that rejects biological imitation in favor of deliberate, high-fidelity abstraction. Drawing inspiration from the fluid curves of Porsche’s automotive heritage and the minimalist materiality of modern high-tech ecosystems, NOID is designed to bridge the gap between industrial utility and premium product design. It represents a future where robots are not just tools, but iconic architectural elements of the domestic and professional landscape.",
        groups: [
            {
                title: "Form in Context",
                note: "A silhouette defined by restraint. NOID rejects biological mimicry to embrace a singular, architectural identity that seamlessly integrates into both commercial and private landscapes.",
                images: [
                    {
                        src: "/images/projects/projects/noid/group1/Obr%C3%A1zek1.webp",
                        desc: "Domestic and Commercial presence. NOID at work in high-end retail, demonstrating refined interaction in social spaces.",
                        bgColor: "#fff4df",
                    },
                    {
                        src: "/images/projects/projects/noid/group1/Obr%C3%A1zek2.webp",
                        desc: "Empathetic precision. Navigating the delicate requirements of healthcare and personal assistance with silent, high-finesse awareness.",
                        bgColor: "#dee3f7",
                    },
                    {
                        src: "/images/projects/projects/noid/group1/PlakatRobotaNoid_optimized.webp",
                        desc: "The final celebratory stance. A study in obsidian finish and kinetic potential—where machine form meets high-product aesthetic.",
                        bgColor: "#030003",
                    },
                ],
            },
            {
                title: "Kinetic Integrity",
                note: "The anatomy of precision. Every component is a harmony of pulleys and sculpted surfaces, engineered for silent, organic motion.",
                images: [
                    {
                        src: "/images/projects/projects/noid/group2/HandPictureHD3.webp",
                        desc: "Tactile intelligence. Multi-segmented manipulators with high-friction pads, designed for the 'Soft Grip' protocol.",
                        bgColor: "#eee5e1",
                    },
                    {
                        src: "/images/projects/projects/noid/group2/Insideglassheadcover.webp",
                        desc: "The cognitive window. A close-up of the sensor housing (The Face)—a cinematic interface that distills complex data into human-legible intent.",
                        bgColor: "#e6ebf0",
                    },
                    {
                        src: "/images/projects/projects/noid/group2/Feet31.webp",
                        desc: "Foundation of mobility. Aerodynamic, bipedal architecture with articulated joints designed for a stable, mammalian gait.",
                        bgColor: "#fff6fb",
                    },
                ],
            },
            {
                title: "The Architecture of Intelligence",
                note: "Iterative sculpting. From the first digital stroke to physical fact—revealing the hard-surface engineering behind the form.",
                images: [
                    {
                        src: "/images/projects/projects/noid/group3/NacrtyHrudniku.webp",
                        desc: "Thoracic volume studies. Defining the primary sensor housing and thermal management corridors.",
                        bgColor: "#f7f2f5",
                    },
                    {
                        src: "/images/projects/projects/noid/group3/PrvniNactryHrudniku.webp",
                        desc: "Developmental anchors. Establishing the visual weight and primary geometry of the upper chassis.",
                        bgColor: "#f5f5f5",
                    },
                    {
                        src: "/images/projects/projects/noid/group3/RobotPoseFirst.webp",
                        desc: "Defining the posture. Full-body kinematic analysis to ensure a non-threatening, balanced presence.",
                        bgColor: "#f0f0f0",
                    },
                    {
                        src: "/images/projects/projects/noid/group3/ChestinterationBeforeLast.webp",
                        desc: "Chest shell iteration. Optimizing structural rigidity while reducing mass through topological refinement.",
                        bgColor: "#f2f2f7",
                    },
                    {
                        src: "/images/projects/projects/noid/group3/BackinterationBeforeLast.webp",
                        desc: "Dorsal ventilation. Sculpting the ventilation corridors along the spine to ensure silent thermal dissipation.",
                        bgColor: "#f4f4f4",
                    },
                    {
                        src: "/images/projects/projects/noid/group3/VariantyHlavRobota.webp",
                        desc: "Face unit variants. Iterating on the acoustic and optical transparency of the head-mounted grilles.",
                        bgColor: "#f9f5f7",
                    },
                    {
                        src: "/images/projects/projects/noid/group3/Obr%C3%A1zek12.webp",
                        desc: "Joint boundary analysis. Ensuring the internal mechanics respect the flow and clearance of the external shell.",
                        bgColor: "#f5eff2",
                    },
                    {
                        src: "/images/projects/projects/noid/group3/RobotPoseFinal.webp",
                        desc: "Kinematic capability. Verifying the final range of motion against the finalized high-fidelity casing.",
                        bgColor: "#eeeeee",
                    },
                ],
            },
            {
                title: "The Pulse of the Machine",
                description:
                    "The internal clockwork, revealed. High-torque radial motors meeting linear pistons in a dual-power profile of absolute precision.",
                videos: [
                    {
                        src: "/videos/projects/noid/group4/Mechanism.mp4",
                        bgColor: "#f5f7f2",
                    },
                    {
                        src: "/videos/projects/noid/group4/Mechanism2.mp4",
                        bgColor: "#f8faf5",
                    },
                    {
                        src: "/videos/projects/noid/group4/Untitled%20video%20-%20Made%20with%20Clipchamp.mp4",
                        bgColor: "#c6c9c9",
                    },
                ],
            },
        ],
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
        // Don't auto-maximize when video ends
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

            // If user scrubs to end, trigger transition to pill
            if (x >= 0.98) {
                handleVideoEnded();
            }
        }
    }

    function toggleFullscreen() {
        if (isVideoFullscreen) {
            isVideoFullscreen = false;
            // Pause video when minimizing to pill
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
        // Pause video when exiting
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

    // Show/hide controls based on mouse activity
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

    // Keep header video pill visibility in sync with scroll + video state
    $effect(() => {
        showVideoPillInHeader =
            !isVideoFullscreen && videoLoaded && scrollY < 10;
    });

    // ============ LIGHTBOX (Hero Image) ============
    function openHeroLightbox() {
        lightboxLoading = true;
        lightboxImage = projectData.heroSrc;

        const img = new Image();
        img.src = projectData.heroSrc;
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

    // ============ IMAGE LIGHTBOX (Group Images) ============
    function handleImageClick(imageSrc, e) {
        lightboxImage = imageSrc;
        lightboxLoading = true;

        const img = new Image();
        img.src = imageSrc;
        img.onload = () => {
            lightboxLoading = false;
        };
    }

    // Handle group video click (play/pause toggle)
    // Handle group video click (play/pause toggle)
    function handleGroupVideoClick(videoSrc, e) {
        // e.currentTarget is the container, we find the video inside
        const video = e.currentTarget.querySelector("video");
        if (!video) return;

        if (video.paused) {
            video.play();
            playingVideos.add(videoSrc);
            // Force reactivity
            playingVideos = new Set(playingVideos);
        } else {
            video.pause();
            playingVideos.delete(videoSrc);
            playingVideos = new Set(playingVideos);
        }
    }

    function handleGroupVideoEnded(videoSrc) {
        playingVideos.delete(videoSrc);
        playingVideos = new Set(playingVideos);
    }

    // ============ SCROLL HANDLING ============
    function handleScroll(e) {
        if (isSnapping) return; // Ignore scroll events triggered by our own snap

        scrollY = e.target.scrollTop;
        const scrollHeight = e.target.scrollHeight;
        const clientHeight = e.target.clientHeight;

        // Show back to top when near bottom
        showBackToTop = scrollY > scrollHeight - clientHeight - 200;

        // Force white background when near top (Intro/Hero section)
        if (scrollY < 800) {
            imageBgColor = "#ffffff";
            focusedImageKey = null;
        }

        // Extra safety: reset to white if no image is in focus for a while
        clearTimeout(colorResetTimeout);
        colorResetTimeout = setTimeout(() => {
            if (focusedImageKey === null && imageBgColor !== "#ffffff") {
                imageBgColor = "#ffffff";
            }
        }, 500);

        // Hide fullscreen video on scroll
        if (scrollY > 50 && isVideoFullscreen) {
            isVideoFullscreen = false;
        }

        handleMouseActivity();

        // Delayed Snap Logic
        if (snapTimeout) clearTimeout(snapTimeout);
        snapTimeout = setTimeout(snapToNearestImage, 3000); // 3s delay
    }

    function snapToNearestImage() {
        if (!scrollContainer || isVideoFullscreen || !lenisInstance) return;

        // Don't snap if we are at the very top or bottom to avoid annoying the user
        const maxScroll =
            scrollContainer.scrollHeight - scrollContainer.clientHeight;
        if (scrollY < 200 || scrollY > maxScroll - 200) return;

        const targetCards = scrollContainer.querySelectorAll(
            ".image-card, .video-card",
        );
        if (!targetCards.length) return;

        const containerRect = scrollContainer.getBoundingClientRect();
        const viewportCenter = containerRect.top + containerRect.height / 2;
        const isNarrowView = innerWidth < 1300;

        let closestCard = null;
        let minDistance = Infinity;

        targetCards.forEach((card) => {
            const rect = card.getBoundingClientRect();
            // Use center distance for finding closest card regardless of mode
            const cardCenter = rect.top + rect.height / 2;
            const distance = Math.abs(cardCenter - viewportCenter);

            if (distance < minDistance) {
                minDistance = distance;
                closestCard = card;
            }
        });

        // Only snap if we are reasonably close (don't scroll halfway across the page)
        // and if it's not already centered (small tolerance)
        if (
            closestCard &&
            minDistance < containerRect.height * 0.35 &&
            minDistance > 5
        ) {
            let offset = 0;

            if (isNarrowView) {
                // Mobile/Tablet: Snap top of card to below the sticky pill
                const groupText = closestCard
                    .closest(".image-group")
                    ?.querySelector(".group-text");
                const pillHeight = groupText ? groupText.offsetHeight : 80;
                // Calculate overhead: Header (~80px) + Gap (20px) + Pill Height + Gap (20px)
                // Note: headerHeight var is bound to the actual header element height
                const overhead = (headerHeight || 80) + 20 + pillHeight + 20;

                const rect = closestCard.getBoundingClientRect();
                // Target is ensuring rect.top is at 'overhead' position relative to viewport top
                // Since scrollY adds to current position: targetScroll = scrollY + (rect.top - overhead)
                offset = rect.top - overhead;
            } else {
                // Desktop: Center snap
                const rect = closestCard.getBoundingClientRect();
                const cardCenter = rect.top + rect.height / 2;
                offset = cardCenter - viewportCenter;
            }

            isSnapping = true;
            const targetScroll = scrollY + offset;
            lenisInstance.scrollTo(targetScroll, {
                duration: 0.8,
            });

            // Re-enable user scroll detection after animation
            setTimeout(() => {
                isSnapping = false;
            }, 1000);
        }
    }

    let lastColorExtractTime = 0;

    // Color extraction helper - Disabled in favor of constant projectData colors
    function extractImageColor(imgElement) {
        // Dynamic extraction disabled per user request
        return;
    }

    function scrollToTop() {
        if (!scrollContainer) return;

        // Force reset background state immediately
        imageBgColor = "#ffffff";
        focusedImageKey = null;

        scrollContainer.scrollTo({
            top: 0,
            behavior: "smooth",
        });
    }

    function scaleX(node, { duration = 300, easing = cubicOut } = {}) {
        return {
            duration,
            easing,
            css: (t) => `
                transform: scaleX(${t});
                opacity: ${t};
                transform-origin: center;
            `,
        };
    }

    // ============ LIFECYCLE ============
    onMount(() => {
        mounted = true;

        // Pre-init canvas for color extraction
        colorCanvas = document.createElement("canvas");
        colorCtx = colorCanvas.getContext("2d", { willReadFrequently: true });
        colorCanvas.width = 1;
        colorCanvas.height = 1;

        // Delay to show video fullscreen initially
        setTimeout(() => {
            pageReady = true;
            if (videoRef) {
                videoRef.play().catch(() => {
                    // Autoplay blocked, user needs to click
                    isVideoPlaying = false;
                });
                isVideoPlaying = true;
            }
        }, 100);

        // Global mouse move listener for controls
        const handleGlobalMouse = () => handleMouseActivity();
        window.addEventListener("mousemove", handleGlobalMouse);
        window.addEventListener("keydown", handleLightboxKeydown);

        // Handle tab visibility change
        const handleVisibilityChange = () => {
            if (document.hidden) {
                // Optionally pause video
            } else {
                // When tab comes back, force re-check
                // to correct background color if it glitched
                if (scrollY < 800) {
                    imageBgColor = "#ffffff";
                    focusedImageKey = null;
                } else {
                    // Check if we are stuck on a weird color?
                    // Force an intersection check via scroll event
                    // small timeout to allow layout to settle
                    setTimeout(() => {
                        handleScroll({ target: scrollContainer });
                    }, 100);
                }
            }
        };
        document.addEventListener("visibilitychange", handleVisibilityChange);

        // Observer for image focus and active group
        const visibleElements = new Set();
        const checkFocus = () => {
            if (document.hidden) return;

            // Strict guard: ignore focus updates at top of page
            if (scrollY < 800) {
                imageBgColor = "#ffffff";
                focusedImageKey = null;
                return;
            }

            if (visibleElements.size === 0) return;

            let bestEl = null;
            let minDistance = Infinity;
            const viewportCenter = window.innerHeight / 2;

            visibleElements.forEach((el) => {
                const rect = el.getBoundingClientRect();
                const center = rect.top + rect.height / 2;
                const distance = Math.abs(center - viewportCenter);

                if (distance < minDistance) {
                    minDistance = distance;
                    bestEl = el;
                }
            });

            if (bestEl) {
                const gIdx = bestEl.getAttribute("data-group-index");
                const iIdx = bestEl.getAttribute("data-image-index");

                if (gIdx && iIdx) {
                    const group = projectData.groups[parseInt(gIdx, 10)];
                    const itemIdx = parseInt(iIdx, 10);
                    let itemColor = "#ffffff";

                    if (group.images && group.images[itemIdx]) {
                        itemColor = group.images[itemIdx].bgColor || "#ffffff";
                    } else if (group.videos && group.videos[itemIdx]) {
                        itemColor = group.videos[itemIdx].bgColor || "#ffffff";
                    }

                    // Update active group index for text description
                    activeIndices[gIdx] = itemIdx;

                    // Update focused image key
                    const key = `${gIdx}-${iIdx}`;
                    if (focusedImageKey !== key) {
                        focusedImageKey = key;
                        imageBgColor = itemColor;
                    }
                }
            } else {
                // Fallback if we have visible elements but somehow none selected (rare)
                // or all are far away (unlikely with visibleElements check)
            }
        };

        const observer = new IntersectionObserver(
            (entries) => {
                if (document.hidden) return;

                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        visibleElements.add(entry.target);
                    } else {
                        visibleElements.delete(entry.target);
                    }
                });

                checkFocus();
            },
            {
                root: scrollContainer,
                // Granular thresholds to trigger checkFocus frequently as elements move
                threshold: [
                    0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0,
                ],
                rootMargin: "-10% 0px -10% 0px", // Focusing area
            },
        );

        document
            .querySelectorAll(".image-card, .video-card")
            .forEach((card) => {
                observer.observe(card);
            });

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

        // Hook Lenis raf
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
            observer.disconnect();
            if (lenisInstance) {
                lenisInstance.destroy();
                lenisInstance = null;
            }
            document.removeEventListener(
                "visibilitychange",
                handleVisibilityChange,
            );
        };
    });
</script>

<svelte:window bind:innerWidth />

<svelte:head>
    <title>NOID - Robot Project</title>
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
    style:background-color={showFocusEffect && imageBgColor
        ? imageBgColor
        : "#ffffff"}
    style:--header-height="{headerHeight}px"
    class:focused={showFocusEffect && focusedImageKey !== null}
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
                <source src={projectData.videoFallback} type="video/mp4" />
            </video>

            <!-- Video Controls - Pill Style -->
            <div class="video-controls-pill" class:visible={showControls}>
                <!-- Play/Pause -->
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

                <!-- Progress Bar -->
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

                <!-- Time Display -->
                <span class="time-display-pill">
                    {formatTime(videoCurrentTime)}
                </span>

                <!-- Exit Fullscreen (combined skip) -->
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

    <!-- Header Section - Only Back Button scrolls with page -->
    <header
        class="page-header"
        bind:clientHeight={headerHeight}
        class:header-hidden={playingVideos.size > 0 || isVideoFullscreen}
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
        </div>
    </header>

    <!-- Main Content -->
    <main class="main-content">
        <!-- Intro Section - Before Hero -->
        <section class="intro-section">
            <span class="intro-label">{projectData.intro}</span>
            <p class="intro-tagline">{projectData.tagline}</p>
        </section>

        <!-- Hero Image Section -->
        <section class="hero-section">
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="hero-image-wrapper" onclick={openHeroLightbox}>
                <img
                    src={projectData.heroSrc}
                    alt="NOID Hero"
                    class="hero-image"
                />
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
            <p class="insight-text">{projectData.keyInsight}</p>
            <div class="design-values">
                {#each projectData.designValues as value, i}
                    <span class="value-tag">{value}</span>
                {/each}
            </div>
        </section>

        <!-- Image Groups -->
        {#each projectData.groups as group, groupIndex}
            <section
                class="image-group"
                class:blurred={showFocusEffect && focusedImageKey !== null}
                class:active-group={showFocusEffect &&
                    focusedImageKey &&
                    focusedImageKey.startsWith(groupIndex.toString() + "-")}
            >
                <div class="group-content">
                    <h2 class="mobile-group-title">{group.title}</h2>
                    <div class="group-text">
                        <h2>{group.title}</h2>
                        {#if group.note}
                            <p class="group-note">{group.note}</p>
                        {/if}
                        <p class="group-desc">
                            {group.images
                                ? group.images[activeIndices[groupIndex] || 0]
                                      .desc
                                : group.description}
                        </p>
                    </div>

                    <div class="group-media" class:videos={group.videos}>
                        {#if group.images}
                            {#each group.images as image, imgIndex}
                                <!-- svelte-ignore a11y_click_events_have_key_events -->
                                <!-- Image Card -->
                                <div
                                    class="image-card"
                                    class:focused={showFocusEffect &&
                                        focusedImageKey ===
                                            `${groupIndex}-${imgIndex}`}
                                    data-group-index={groupIndex}
                                    data-image-index={imgIndex}
                                    onclick={(e) =>
                                        handleImageClick(image.src, e)}
                                    onkeydown={(e) =>
                                        e.key === "Enter" &&
                                        handleImageClick(image.src, e)}
                                    role="button"
                                    tabindex="0"
                                >
                                    <div class="card-content-clipper">
                                        <img
                                            src={image.src}
                                            alt={image.desc}
                                            class="card-image"
                                            loading="lazy"
                                        />
                                    </div>
                                </div>
                            {/each}
                        {:else if group.videos}
                            {#each group.videos as video, vidIndex}
                                <!-- svelte-ignore a11y_click_events_have_key_events -->
                                <!-- svelte-ignore a11y_no_static_element_interactions -->
                                <!-- Video Card -->
                                <div
                                    class="video-card"
                                    class:focused={showFocusEffect &&
                                        focusedImageKey ===
                                            `${groupIndex}-${vidIndex}`}
                                    data-group-index={groupIndex}
                                    data-image-index={vidIndex}
                                    onclick={(e) =>
                                        handleGroupVideoClick(video.src, e)}
                                    onkeydown={(e) =>
                                        e.key === "Enter" &&
                                        handleGroupVideoClick(video.src, e)}
                                    role="button"
                                    tabindex="0"
                                >
                                    <div class="card-content-clipper">
                                        <!-- svelte-ignore a11y_media_has_caption -->
                                        <video
                                            src={video.src}
                                            class="card-video"
                                            loop
                                            muted
                                            playsinline
                                            onended={() =>
                                                handleGroupVideoEnded(
                                                    video.src,
                                                )}
                                        ></video>
                                        <div
                                            class="video-click-overlay"
                                            class:playing={playingVideos.has(
                                                video.src,
                                            )}
                                        >
                                            {#if playingVideos.has(video.src)}
                                                <div
                                                    class="group-pause-icon"
                                                    transition:scale={{
                                                        duration: 200,
                                                        start: 0.8,
                                                    }}
                                                >
                                                    <svg
                                                        viewBox="0 0 24 24"
                                                        width="32"
                                                        height="32"
                                                        fill="currentColor"
                                                    >
                                                        <path
                                                            d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"
                                                        />
                                                    </svg>
                                                </div>
                                            {:else}
                                                <div class="play-pause-icon">
                                                    <svg
                                                        viewBox="0 0 24 24"
                                                        fill="currentColor"
                                                    >
                                                        <path
                                                            d="M8 5v14l11-7z"
                                                        />
                                                    </svg>
                                                </div>
                                            {/if}
                                        </div>
                                    </div>
                                </div>
                            {/each}
                        {/if}
                    </div>
                </div>
            </section>
        {/each}

        <!-- Footer Note -->
        <footer class="project-footer">
            <p>Graduation Thesis 2023/2024 — SPŠ a VOŠ Brno, Sokolská</p>
        </footer>

        <!-- Back to Top Button - Centered, inline at bottom -->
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

    <!-- Zoom Overlay (for group images) -->

    <!-- Bottom Gradient -->
    <div class="bottom-gradient"></div>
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
        /* Scroll snap removed for JS implementation */
    }

    /* Text Selection Customization */
    :global(::selection) {
        background: #000;
        color: #fff;
    }
    :global(::-moz-selection) {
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

    /* Video Controls - Pill Style */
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
        z-index: 3000; /* Above focused images */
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
        will-change: gap;
    }

    .header-content.compact {
        gap: 4px;
    }

    .header-content.compact .header-pill-slot {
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
        height: 42px; /* Reduced by 0.8x */
        width: auto;
        filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.1));
        transition: opacity 0.3s ease;
    }

    .page-container.dark-mode .project-logo {
        filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.1)) brightness(0)
            invert(1);
    }
    .header-pill-slot {
        opacity: 0;
        width: 0; /* Star collapsed */
        transform: translateY(8px);
        transition:
            width 0.4s cubic-bezier(0.4, 0, 0.2, 1),
            opacity 0.25s ease,
            transform 0.25s ease,
            box-shadow 0.4s ease;
        pointer-events: none;
        overflow: hidden; /* Ensure content clip */
        /* Smooth edge glow for transition - visible shade on BOTH sides */
        box-shadow:
            -15px 0 25px 5px rgba(255, 255, 255, 0.8),
            15px 0 25px 5px rgba(255, 255, 255, 0.8);
    }

    .header-pill-slot.visible {
        opacity: 1;
        width: 152px; /* Full width */
        transform: translateY(0);
        pointer-events: auto;
        /* Subtle glow even when visible to blend edges symmetrically */
        box-shadow:
            -5px 0 10px 0 rgba(255, 255, 255, 0.3),
            5px 0 10px 0 rgba(255, 255, 255, 0.3);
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
        box-shadow: none;
        transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);

        /* Edge Smoothing Fixes */
        transform: translateZ(0);
        will-change: transform;
        -webkit-mask-image: -webkit-radial-gradient(white, black);
        mask-image: radial-gradient(white, black);
    }

    .video-pill::before {
        display: none; /* Remove the glow effect */
    }

    .video-pill:hover {
        transform: scale(0.97); /* Reduce scale on hover */
    }

    .video-pill:active {
        transform: scale(1.08); /* Enlarge on click */
    }

    .pill-video {
        width: 100%;
        height: 100%;
        object-fit: cover;
        transform: translateZ(0); /* Hardware acceleration for smooth edges */
    }

    .pill-inner-shadow {
        position: absolute;
        inset: 0;
        border: 1px solid rgba(255, 255, 255, 0.2); /* Stroke instead of shadow */
        border-radius: 37px; /* Matches pill radius */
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
        padding-top: 30px; /* Moved up by 20px */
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
        display: block;
        font-family: monospace;
        font-size: 0.75rem;
        text-transform: uppercase;
        letter-spacing: 0.2em;
        color: #888;
        margin-bottom: 12px; /* Reduced from 24px */
        border-left: 2px solid #111;
        padding-left: 12px;
        display: inline-block;
    }

    .intro-tagline {
        font-family: "Italiana", serif;
        font-size: clamp(2.1rem, 5.46vw, 3.41rem); /* Increased by 5% */
        font-weight: 460; /* Adjusted to ~15% increase from 400 */
        color: #111;
        line-height: 1.1;
        margin: 15px 0 -80px;
        position: relative;
        z-index: 20;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
        text-rendering: optimizeLegibility;
        -webkit-text-stroke: 0.25px currentColor; /* Bolster thin strokes */
    }

    /* ============ HERO SECTION ============ */
    .hero-section {
        width: 100%;
        margin-bottom: 40px;
        margin-top: -180px; /* Increased overlap further */
        display: flex;
        justify-content: center;
        align-items: center;
    }

    .hero-image-wrapper {
        position: relative;
        width: 100%;
        max-width: 2000px; /* Maximum size for hero */
        cursor: pointer;
        overflow: hidden; /* Crop when > 1000px */
        display: flex;
        justify-content: center;
        align-items: center;
    }

    .hero-image {
        /* Stay same size and crop until 1000px, then scale down */
        width: 2000px; /* Fixed width for cropping phase */
        max-width: none; /* Allow width to exceed container */
        height: auto;
        display: block;
        transition: transform 0.5s ease;
    }

    .hero-image-wrapper:hover .hero-image {
        transform: none;
    }

    /* At 1000px and below, switch to responsive scaling */
    @media (max-width: 1000px) {
        .hero-image {
            width: 100%; /* Now scale with container */
            max-width: 100%;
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
        transition: color 0.3s;
    }

    .marquee-item.outlined {
        color: transparent;
        -webkit-text-stroke: 1px #111;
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
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: #555;
        padding: 8px 16px;
        border: 1px solid rgba(0, 0, 0, 0.1);
        border-radius: 100px;
    }

    /* ============ IMAGE GROUPS ============ */
    .image-group {
        max-width: 1400px;
        width: 100%;
        margin: 0 auto clamp(80px, 15vw, 150px);
        padding: 0 clamp(16px, 4vw, 32px);
        transition: filter 0.4s ease;
        position: relative; /* Needed for z-index */
        z-index: 10; /* Default z-index */
        box-sizing: border-box;
    }

    /* Ensure active group is on top */
    .image-group:has(.focused) {
        z-index: 100;
    }

    .image-group.blurred .image-card:not(.focused),
    .image-group.blurred .video-card:not(.focused) {
        filter: blur(12px) grayscale(0.5);
        opacity: 0.3;
        transition:
            filter 0.8s ease,
            opacity 0.8s ease;
    }

    .group-content {
        display: flex;
        gap: clamp(40px, 8vw, 80px);
        align-items: flex-start;
        flex-wrap: wrap;
        width: 100%;
    }

    .group-media {
        flex: 1;
        display: flex;
        flex-wrap: wrap;
        gap: 24px;
        margin-bottom: 80px;
    }

    .group-media.videos {
        flex-direction: column;
    }

    .group-text {
        flex: 0 0 clamp(280px, 30vw, 320px);
        position: sticky;
        top: 120px;
        padding-top: 20px;
        margin-right: clamp(20px, 6vw, 80px);
        transition:
            filter 0.3s ease,
            opacity 0.3s ease;
    }

    .page-container.focused .group-text {
        opacity: 1;
        filter: none;
    }

    .group-text h2,
    .group-text p {
        mix-blend-mode: normal;
    }

    .group-text h2 {
        font-family: "Italiana", serif;
        font-size: 2.5rem;
        font-weight: 600;
        color: #111;
        margin: 0 0 12px;
        transition: color 0.6s ease;
    }

    .page-container.dark-mode .group-text h2 {
        color: #ffffff;
    }

    .group-note {
        font-family: monospace;
        font-size: 0.8rem;
        color: #666; /* Changed from rgba(255, 255, 255, 0.8) */
        line-height: 1.6;
        margin: 0 0 20px;
        padding-left: 12px;
        border-left: 2px solid #ccc; /* Changed from rgba(255, 255, 255, 0.5) */
        transition:
            color 0.6s ease,
            border-color 0.6s ease;
    }

    .page-container.dark-mode .group-note {
        color: #aaa;
        border-color: #555;
    }

    .group-desc {
        font-size: 1.5rem;
        color: #333;
        margin: 0;
        line-height: 1.7;
        transition: color 0.6s ease;
    }

    .page-container.dark-mode .group-desc {
        color: #f0f0f0;
    }

    .image-card,
    .image-card,
    .video-card {
        position: relative;
        border-radius: 44px;
        overflow: visible;
        cursor: zoom-in;
        background: transparent;
        transition:
            transform 0.5s cubic-bezier(0.16, 1, 0.3, 1),
            filter 0.4s ease,
            box-shadow 0.3s ease;
        flex: 0 1 auto;
        max-width: 100%;
        transform-origin: center center;
        image-rendering: high-quality;
        will-change: transform, filter;
        display: block; /* Changed from flex to ensure tight wrapping */
        padding: 0;
        box-sizing: border-box;
        box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);
    }

    .image-card {
        max-height: calc(100vh - 140px);
    }

    .video-card {
        max-height: none;
    }

    .image-card:hover,
    .video-card:hover {
        box-shadow: 0 15px 45px rgba(0, 0, 0, 0.15); /* Shadow on hover */
    }

    .image-card.focused,
    .video-card.focused {
        transform: scale(1.02); /* Even subtler weightless-style scale */
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2); /* Strong shadow when focused */
        z-index: 2000;
        filter: blur(0) brightness(1.01) !important;
        opacity: 1 !important;
    }

    /* Inner Clipper for Image Content */
    .card-content-clipper {
        position: relative;
        width: 100%;
        height: 100%;
        border-radius: 44px;
        overflow: hidden;
        background: #f5f5f5;
        border: 2px solid rgba(215, 210, 212, 0.4);
        will-change: transform;
        transform: translateZ(0);
        box-sizing: border-box; /* Added to ensure border relates correctly to content */
    }

    .image-card.focused .card-content-clipper,
    .video-card.focused .card-content-clipper {
        border-color: rgba(0, 0, 0, 0.1);
    }

    .image-card::before,
    .video-card::before {
        content: "";
        position: absolute;
        inset: -3px; /* Tighter fit for frosted stroke */
        border-radius: 47px; /* Card radius + inset */
        pointer-events: none;
        border: 2px solid rgba(255, 255, 255, 0.5);
        background: transparent;
        backdrop-filter: blur(12px); /* Frosted blur */
        z-index: -1;
    }

    .image-card::after,
    .video-card::after {
        display: none; /* Removed duplicate pseudo-element */
    }

    .card-image {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: top center;
        display: block;
        transition: transform 0.15s ease-out;
        transform: translateZ(0);
        will-change: transform;
    }

    .card-video {
        width: 100%;
        height: auto; /* Changed to auto to respect natural height */
        object-fit: cover;
        display: block;
        transition: transform 0.15s ease-out;
        transform: translateZ(0);
        will-change: transform;
    }

    .video-card {
        width: 100%;
        max-width: 800px;
        height: auto;
        background: transparent;
        margin: 0 auto; /* Center as block */
    }

    .video-card .card-content-clipper {
        width: 100%;
        height: auto;
    }

    .video-click-overlay {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(0, 0, 0, 0.3);
        opacity: 0;
        transition: opacity 0.2s ease;
        cursor: pointer;
    }

    .video-card:hover .video-click-overlay {
        opacity: 1;
    }

    /* Keep overlay visible when paused is unlikely, but when playing we hide it unless hovered */
    .video-click-overlay.playing {
        opacity: 0;
    }
    .video-card:hover .video-click-overlay.playing {
        opacity: 1;
    }

    .play-pause-icon {
        width: 84px;
        height: 84px;
        color: white;
        background: rgba(255, 255, 255, 0.15);
        backdrop-filter: blur(8px);
        padding: 16px;
        border-radius: 32px;
        filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.2));
    }

    .group-pause-icon {
        width: 84px;
        height: 84px;
        color: white;
        background: rgba(255, 255, 255, 0.15);
        backdrop-filter: blur(8px);
        padding: 20px;
        border-radius: 32px;
        display: flex;
        align-items: center;
        justify-content: center;
        filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.2));
    }

    /* ============ LIGHTBOX ============ */
    .lightbox-overlay {
        position: fixed;
        inset: 0;
        background: rgba(255, 255, 255, 0.95); /* White background */
        backdrop-filter: blur(20px);
        z-index: 4000; /* Above header (3000) */
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
    }

    .lightbox-content {
        position: relative;
        max-width: 95vw;
        max-height: 85vh; /* Reduced height to avoid clipping */
        cursor: default;
    }

    .lightbox-image {
        max-width: 95vw;
        max-height: 85vh; /* Reduced height */
        width: auto;
        height: auto;
        display: block;
        border-radius: 44px; /* Matched to cards */
        opacity: 0;
        transition: opacity 0.3s;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1); /* Increased shadow by 50%+ */
    }

    .lightbox-image.loaded {
        opacity: 1;
    }

    .lightbox-loading {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        color: #111; /* Dark text for white bg */
        font-size: 14px;
    }

    .lightbox-close {
        position: fixed;
        top: 24px;
        right: 24px;
        width: 48px;
        height: 48px;
        background: rgba(0, 0, 0, 0.05); /* Subtle dark bg */
        border: 1px solid rgba(0, 0, 0, 0.1);
        border-radius: 50%;
        color: #111; /* Dark icon */
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: background 0.2s;
    }

    .lightbox-close:hover {
        background: rgba(0, 0, 0, 0.1);
    }

    .lightbox-close:hover {
        background: rgba(255, 255, 255, 0.2);
    }

    .lightbox-close svg {
        width: 24px;
        height: 24px;
    }

    /* ============ ZOOM OVERLAY ============ */

    /* ============ FOOTER ============ */
    .project-footer {
        max-width: 1400px;
        margin: 100px auto 40px;
        padding: 40px 32px 0;
        border-top: 1px solid rgba(0, 0, 0, 0.06);
        text-align: center;
    }

    .project-footer p {
        font-family: monospace;
        font-size: 0.75rem;
        text-transform: uppercase;
        letter-spacing: 0.15em;
        color: #999;
        margin: 0;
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
        transform: scale(1);
        transition:
            color 0.3s ease,
            transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
    }

    .back-to-top:hover {
        color: #888;
        transform: scale(1.02);
    }

    .back-to-top svg {
        width: 100%;
        max-width: 600px;
        height: 18px;
    }

    /* ============ BOTTOM GRADIENT REMOVED ============ */
    .bottom-gradient {
        display: none;
    }

    /* ============ RESPONSIVE ============ */
    @media (max-width: 1300px) {
        .group-content {
            flex-direction: column;
        }

        .group-text {
            flex: none;
            position: sticky;
            top: calc(
                var(--header-height, 80px) + 20px
            ); /* Dynamic offset based on header height */
            order: -1;
            margin: 0 auto 32px;
            width: fit-content;
            max-width: 90%;
            z-index: 2500; /* Above focused images (2000) */
            background: rgba(255, 255, 255, 0.7); /* Slightly reduced opacity */
            backdrop-filter: blur(20px) saturate(180%);
            -webkit-backdrop-filter: blur(20px) saturate(180%);
            border-radius: 100px;
            padding: 10px 48px; /* Increased side padding to narrow the text inside */
            box-shadow:
                0 4px 12px rgba(0, 0, 0, 0.05),
                inset 0 1px 1px rgba(255, 255, 255, 0.3); /* Subtle top edge stroke highlight */
            border: 1px solid rgba(255, 255, 255, 0.15); /* Very thin edge stroke */
            text-align: center;
            pointer-events: auto; /* Allow interaction if needed */
            transition:
                background 0.6s ease,
                box-shadow 0.6s ease,
                border-color 0.6s ease;
        }

        .page-container.dark-mode .group-text {
            background: rgba(0, 0, 0, 0.5);
            box-shadow:
                0 4px 12px rgba(0, 0, 0, 0.2),
                inset 0 1px 1px rgba(255, 255, 255, 0.1);
            border-color: rgba(255, 255, 255, 0.1);
        }

        .group-text h2 {
            display: none; /* Hide header in pill to save space */
        }

        .group-note {
            display: none; /* Hide note in pill to save space */
        }

        .group-desc {
            font-size: clamp(0.9rem, 1.8vw, 1.1rem);
            line-height: 1.4;
            color: #111;
        }

        .group-media {
            transform: scale(1);
            margin-bottom: 0;
            width: 100%;
        }

        .image-card,
        .video-card {
            scroll-margin-top: 180px; /* Increased scroll margin for larger sticky header */
        }

        .hero-section {
            margin-top: -120px; /* Reduced overlap on tablets */
        }
    }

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
            margin-top: -80px; /* Further reduced on mobile */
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

        .image-group {
            padding: 0 16px;
            margin-bottom: 50px;
        }

        .image-card,
        .video-card {
            border-radius: 36px;
            max-height: 80vh;
        }

        .card-content-clipper {
            border-radius: 36px;
        }

        .image-card::before,
        .video-card::before {
            border-radius: 39px;
        }

        .group-text h2 {
            font-size: clamp(1.8rem, 5vw, 2.5rem);
        }

        .group-text {
            top: calc(var(--header-height, 80px) + 20px) !important;
            padding: 14px 48px; /* Maintain narrowed text for elegance */
        }

        .group-desc {
            font-size: clamp(1rem, 2.5vw, 1.3rem);
        }

        .group-note {
            font-size: 0.7rem;
        }

        .back-to-top {
            width: 90%;
        }

        .back-to-top svg {
            height: 14px;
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

        /* Touch-friendly improvements */
        .image-card,
        .video-card {
            cursor: pointer;
        }

        .video-click-overlay {
            opacity: 0.8; /* More visible on mobile */
        }

        .play-pause-icon,
        .group-pause-icon {
            width: 64px;
            height: 64px;
            padding: 12px;
        }
    }

    /* Extra small devices */
    /* Extra small devices and narrow windows */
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
            font-size: 2.5rem; /* Increased size for impact */
            margin: 15px auto -10px;
            max-width: 80%;
        }

        .group-text {
            top: calc(var(--header-height, 80px) + 20px) !important;
            padding: 12px 32px; /* Balanced side padding for very narow screens */
            border-radius: 100px; /* Keep pill shape consistent */
        }

        .hero-section {
            margin-top: 20px; /* Added gap between top elements and hero */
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

        .image-card,
        .video-card {
            /* radius inherited from 768px query (36px) */
        }

        .card-content-clipper {
            /* radius inherited from 768px query (36px) */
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

        /* Relaxed hero image crop: 20% left + 20% right = center 60% visible */
        /* To make 60% fill 100% width, image must be 166.66% wide */
        .hero-image {
            clip-path: inset(0 20% 0 20%);
            width: 166.66%;
            max-width: none;
        }
    }

    /* ============ MOBILE TITLE RESTORATION ============ */
    .mobile-group-title {
        display: none; /* Hidden on desktop */
        font-family: "Italiana", serif;
        font-size: 2.5rem;
        font-weight: 600;
        color: #111;
        text-align: center;
        margin-bottom: 24px;
        width: 100%;
        order: -2; /* Ensure it's above the pill (order -1) */
        transition: color 0.6s ease;
    }

    /* Mobile media query to show the title */
    @media (max-width: 1300px) {
        .mobile-group-title {
            display: block;
        }
    }

    /* Dark mode support */
    .page-container.dark-mode .mobile-group-title {
        color: #ffffff;
    }
</style>
