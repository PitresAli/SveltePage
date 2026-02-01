<script>
    import { onMount, onDestroy } from "svelte";
    import { projectCoverSettings } from "$lib/projectCoverSettings.svelte.js";

    let {
        project,
        isSpotlight = false,
        isFrozen = false, // When true, don't play reverse on losing spotlight
        startExpanded = false, // Start in expanded/complete state (returning from detail)
        angle = 0,
        onclick = null,
        onExpandedChange = null, // Callback when cover expands/collapses
        transitionName = "",
    } = $props();

    // Check if this is a BGCD background tile
    let isBgcd = $derived(project?.isBgcd === true);

    let videoForward = $state();
    let videoReverse = $state();
    let isExpanded = $state(false); // Now based on spotlight, not hover
    let isTransitionComplete = $state(false);
    let showGlassOverlay = $state(false);

    // Handle initial state from props
    $effect(() => {
        if (startExpanded && isSpotlight) {
            isTransitionComplete = true;
            showGlassOverlay = true;
        }
    });
    let lastFrameImage = $state(""); // Last frame of video as static image
    let firstFrame = $state(""); // First frame for project page
    let isMovingToSpotlight = $state(false);
    let rotation = $state(0);
    let rotationTimeout;

    // Drag-to-spin (DJ turntable) state
    let isDragging = $state(false);
    let dragStartX = 0;
    let dragStartY = 0;
    let lastDragX = 0;
    let lastDragY = 0;
    let rotationVelocity = $state(0); // Current spin momentum
    let lastDragTime = 0;

    // Extract project properties with defaults
    let videoSrc = $derived(
        project?.videoSrc || "/videos/0001-0150-trans-opt.webm",
    );
    let videoReverseSrc = $derived(
        project?.videoReverseSrc || "/videos/0001-0150-r-trans-opt.webm",
    );
    let hueRotate = $derived(project?.hueRotate || 0);
    let glowColor = $derived(project?.glowColor || "rgba(139, 0, 0, 0.6)");

    let hueFilter = $derived(
        hueRotate !== 0 ? `hue-rotate(${hueRotate}deg)` : "none",
    );

    // Combined CSS filter from settings
    let combinedFilter = $derived.by(() => {
        const s = projectCoverSettings;
        let filters = [];
        if (s.brightness !== 1) filters.push(`brightness(${s.brightness})`);
        if (s.contrast !== 1) filters.push(`contrast(${s.contrast})`);
        if (s.saturation !== 1) filters.push(`saturate(${s.saturation})`);
        if (hueRotate !== 0 || s.hue !== 0)
            filters.push(`hue-rotate(${hueRotate + s.hue}deg)`);
        return filters.length > 0 ? filters.join(" ") : "none";
    });

    // Notify parent when expanded state changes
    $effect(() => {
        if (onExpandedChange && !isBgcd) {
            const expanded = isExpanded || isTransitionComplete;
            onExpandedChange(expanded);
        }
    });

    // Capture video frame to data URL
    function captureFrame(video) {
        if (!video) return "";
        try {
            const canvas = document.createElement("canvas");
            canvas.width = video.videoWidth || 640;
            canvas.height = video.videoHeight || 360;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            return canvas.toDataURL("image/png");
        } catch (e) {
            console.error("Failed to capture video frame:", e);
            return "";
        }
    }

    // Sync videos helper
    function syncVideos(source, target, invert = false) {
        if (
            !source ||
            !target ||
            !Number.isFinite(source.duration) ||
            !Number.isFinite(target.duration)
        )
            return;

        let time = source.currentTime;
        let progress = time / source.duration;

        if (invert) {
            progress = 1 - progress;
        }

        progress = Math.max(0, Math.min(1, progress));
        target.currentTime = progress * target.duration;
    }

    // Play forward video when becoming spotlight
    async function playForward() {
        if (!videoForward) return;

        // Stop any reverse playback immediately
        if (videoReverse) {
            videoReverse.pause();
        }

        // If transition was already complete, don't restart
        if (isTransitionComplete) return;

        isExpanded = true;
        isTransitionComplete = false;
        showGlassOverlay = false;

        // Start rotation immediately when becoming spotlight
        if (rotationTimeout) clearTimeout(rotationTimeout);
        startRotation();

        // Sync from reverse video if it was playing (pick up where reverse left off)
        if (videoReverse && videoReverse.duration && !videoReverse.paused) {
            syncVideos(videoReverse, videoForward, true);

            if (videoForward.seeking) {
                await new Promise((r) =>
                    videoForward.addEventListener("seeked", r, { once: true }),
                );
            }
        }

        videoForward.style.opacity = "1";
        if (videoReverse) videoReverse.style.opacity = "0";

        videoForward.playbackRate = projectCoverSettings.playbackSpeed;
        videoForward.play().catch(() => {});
    }

    // Play reverse video when losing spotlight
    async function playReverse() {
        if (!videoForward || !videoReverse) return;

        isExpanded = false;
        showGlassOverlay = false;
        isTransitionComplete = false;

        if (rotationTimeout) clearTimeout(rotationTimeout);
        stopRotation();

        videoForward.pause();

        // Only play reverse if video had progressed significantly
        if (videoForward.currentTime > 0.1) {
            syncVideos(videoForward, videoReverse, true);

            if (videoReverse.seeking) {
                await new Promise((r) =>
                    videoReverse.addEventListener("seeked", r, { once: true }),
                );
            }

            videoReverse.style.opacity = "1";
            videoForward.style.opacity = "0";

            videoReverse.playbackRate = projectCoverSettings.reverseSpeed;
            videoReverse.play().catch(() => {});
        } else {
            // Reset to start without playing reverse
            resetToStart();
        }
    }

    // Called when reverse video finishes - reset everything to initial state
    function handleReverseEnded() {
        resetToStart();
    }

    // Reset videos to initial state
    function resetToStart() {
        if (videoForward) {
            videoForward.pause();
            videoForward.currentTime = 0;
            videoForward.style.opacity = "1";
        }
        if (videoReverse) {
            videoReverse.pause();
            if (videoReverse.duration) {
                videoReverse.currentTime = videoReverse.duration;
            }
            videoReverse.style.opacity = "0";
        }
        isExpanded = false;
        isTransitionComplete = false;
        showGlassOverlay = false;
        lastFrameImage = "";
        rotation = 0;
    }

    function handleForwardEnded() {
        // Capture the LAST frame when video ends
        lastFrameImage = captureFrame(videoForward);
        isTransitionComplete = true;
        showGlassOverlay = true;
    }

    let rotationAnimationId;
    const FRICTION = 0.985; // How quickly momentum decays (closer to 1 = slower decay)
    const MIN_VELOCITY = 0.01; // Stop spinning below this threshold

    function startRotation() {
        if (rotationAnimationId) return;

        function animate() {
            // Apply base rotation speed plus any momentum from dragging
            const baseSpeed = projectCoverSettings.rotationSpeed;
            rotation += baseSpeed + rotationVelocity;

            // Apply friction to momentum when not dragging
            if (!isDragging && Math.abs(rotationVelocity) > MIN_VELOCITY) {
                rotationVelocity *= FRICTION;
            } else if (
                !isDragging &&
                Math.abs(rotationVelocity) <= MIN_VELOCITY
            ) {
                rotationVelocity = 0;
            }

            // Normalize rotation
            if (rotation >= 360) rotation -= 360;
            if (rotation < 0) rotation += 360;

            rotationAnimationId = requestAnimationFrame(animate);
        }
        rotationAnimationId = requestAnimationFrame(animate);
    }

    function stopRotation() {
        if (rotationAnimationId) {
            cancelAnimationFrame(rotationAnimationId);
            rotationAnimationId = null;
        }
        rotation = 0;
        rotationVelocity = 0;
    }

    // Drag-to-spin handlers (DJ turntable effect)
    function handleDragStart(e) {
        if (!isSpotlight || !isTransitionComplete) return;

        e.preventDefault();
        isDragging = true;

        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;

        dragStartX = clientX;
        dragStartY = clientY;
        lastDragX = clientX;
        lastDragY = clientY;
        lastDragTime = performance.now();

        // Add global listeners for drag
        window.addEventListener("mousemove", handleDragMove);
        window.addEventListener("mouseup", handleDragEnd);
        window.addEventListener("touchmove", handleDragMove, {
            passive: false,
        });
        window.addEventListener("touchend", handleDragEnd);
    }

    function handleDragMove(e) {
        if (!isDragging) return;

        e.preventDefault();

        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;

        // Calculate drag delta (using horizontal movement primarily)
        const deltaX = clientX - lastDragX;
        const deltaY = clientY - lastDragY;
        const now = performance.now();
        const deltaTime = Math.max(now - lastDragTime, 1); // Prevent division by zero

        // Convert drag distance to rotation velocity
        // Horizontal drag = primary rotation, vertical adds some influence
        const dragDistance = deltaX + deltaY * 0.3;
        const instantVelocity = (dragDistance * 0.5) / (deltaTime / 16); // Normalize to ~60fps

        // Apply drag directly to velocity for immediate response
        rotationVelocity = instantVelocity;

        lastDragX = clientX;
        lastDragY = clientY;
        lastDragTime = now;
    }

    function handleDragEnd(e) {
        if (!isDragging) return;

        isDragging = false;

        // Remove global listeners
        window.removeEventListener("mousemove", handleDragMove);
        window.removeEventListener("mouseup", handleDragEnd);
        window.removeEventListener("touchmove", handleDragMove);
        window.removeEventListener("touchend", handleDragEnd);

        // Velocity is already set from last drag move, momentum will carry through
    }

    function handleClick(e) {
        if (!isSpotlight) {
            isMovingToSpotlight = true;
            if (videoForward) videoForward.pause();
            if (videoReverse) videoReverse.pause();
        } else {
            if (typeof sessionStorage !== "undefined" && firstFrame) {
                sessionStorage.setItem("projectCoverFrame", firstFrame);
            }
        }
        if (onclick) {
            onclick(e, project);
        }
    }

    onMount(() => {
        // If starting in expanded state (returning from project detail), set up immediately
        if (startExpanded && isSpotlight) {
            isExpanded = true;
            isTransitionComplete = true;
            showGlassOverlay = true;
            startRotation();

            // Seek video to end frame
            if (videoForward) {
                videoForward.load();
                const seekToEnd = () => {
                    if (videoForward.duration) {
                        videoForward.currentTime = videoForward.duration;
                        lastFrameImage = captureFrame(videoForward);
                    }
                };
                if (videoForward.readyState >= 2) {
                    seekToEnd();
                } else {
                    videoForward.addEventListener("loadeddata", seekToEnd, {
                        once: true,
                    });
                }
            }
            return; // Skip normal initialization
        }

        // Preload both videos immediately for smooth transitions
        if (videoForward) {
            // Force load the forward video
            videoForward.load();

            const initForward = () => {
                videoForward.currentTime = 0;
                const captureFirstFrame = () => {
                    firstFrame = captureFrame(videoForward);
                    videoForward.removeEventListener(
                        "seeked",
                        captureFirstFrame,
                    );
                };
                videoForward.addEventListener("seeked", captureFirstFrame, {
                    once: true,
                });
            };
            if (videoForward.readyState >= 2) {
                initForward();
            } else {
                videoForward.addEventListener("loadeddata", initForward, {
                    once: true,
                });
            }
        }

        if (videoReverse) {
            // Force load the reverse video
            videoReverse.load();

            const initRev = () => {
                videoReverse.currentTime = videoReverse.duration;
                videoReverse.removeEventListener("loadedmetadata", initRev);
            };
            if (videoReverse.readyState >= 1) {
                initRev();
            } else {
                videoReverse.addEventListener("loadedmetadata", initRev);
            }
        }
    });

    onDestroy(() => {
        if (rotationTimeout) clearTimeout(rotationTimeout);
        if (rotationAnimationId) cancelAnimationFrame(rotationAnimationId);
        if (pendingSpotlightTimeout) clearTimeout(pendingSpotlightTimeout);
    });

    // Track previous spotlight state for transitions
    let prevSpotlight = $state(false);
    let pendingSpotlightTimeout = null;

    // Main effect: handle spotlight changes - trigger video based on spotlight, not hover
    $effect(() => {
        const currentIsSpotlight = isSpotlight;
        const wasSpotlightBefore = prevSpotlight;

        if (currentIsSpotlight && !wasSpotlightBefore) {
            // Clear any pending timeout from previous rapid changes
            if (pendingSpotlightTimeout) {
                clearTimeout(pendingSpotlightTimeout);
                pendingSpotlightTimeout = null;
            }

            // GAINED spotlight - play forward (small delay for position transition)
            // But skip if we started in expanded state (returning from detail)
            if (isTransitionComplete) {
                // Already in complete state, just ensure rotation is running
                isMovingToSpotlight = false;
                if (!rotationAnimationId) startRotation();
                prevSpotlight = true; // Update immediately
            } else {
                isMovingToSpotlight = false;
                // Only update prevSpotlight after we actually start the transition
                pendingSpotlightTimeout = setTimeout(() => {
                    if (isSpotlight) {
                        // Check still spotlight after delay
                        playForward();
                        prevSpotlight = true; // Update after starting transition
                    }
                    pendingSpotlightTimeout = null;
                }, 100);
            }
        } else if (!currentIsSpotlight && wasSpotlightBefore) {
            // Clear any pending timeout - we're losing spotlight before transition started
            if (pendingSpotlightTimeout) {
                clearTimeout(pendingSpotlightTimeout);
                pendingSpotlightTimeout = null;
            }

            // LOST spotlight
            if (isFrozen) {
                // Frozen state - don't reverse, just pause where we are
                if (videoForward) videoForward.pause();
                if (rotationTimeout) clearTimeout(rotationTimeout);
                stopRotation();
            } else {
                // Normal state - play reverse
                playReverse();
            }
            
            // Update tracker immediately when losing spotlight
            prevSpotlight = false;
        } else if (!currentIsSpotlight && !wasSpotlightBefore) {
            // Not spotlight and wasn't before - clear any pending timeouts
            if (pendingSpotlightTimeout) {
                clearTimeout(pendingSpotlightTimeout);
                pendingSpotlightTimeout = null;
            }
        }
    });
</script>

<button
    class="project-cover"
    class:spotlight={isSpotlight}
    class:expanded={isExpanded || isTransitionComplete}
    class:dragging={isDragging}
    style="
        --glow-color: {glowColor};
        --angle: {angle}deg;
        --transition-duration: {projectCoverSettings.transitionDuration}s;
        --cover-width: {projectCoverSettings.coverWidth}px;
        --collapsed-height: {projectCoverSettings.collapsedHeight}px;
        --expanded-height: {projectCoverSettings.expandedHeight}px;
        --glow-opacity: {projectCoverSettings.glowOpacity};
        --glow-blur: {projectCoverSettings.glowBlur}px;
        {transitionName ? `view-transition-name: ${transitionName};` : ''}
    "
    onclick={handleClick}
    onmousedown={handleDragStart}
    ontouchstart={handleDragStart}
>
    {#if isBgcd}
        <!-- BGCD Background Tile - Static Image -->
        <div class="bgcd-content">
            <img
                src={project.image || "/images/BGCD.png"}
                alt=""
                class="bgcd-image"
            />
        </div>
    {:else}
        <!-- Glow effect underneath -->
        <div class="cover-glow"></div>

        <!-- Rotating content container -->
        <div
            class="rotating-content"
            class:rotating={rotation > 0}
            style="--rotation: {rotation}deg;"
        >
            <!-- Video container -->
            <div class="video-container" style="filter: {combinedFilter};">
                <!-- svelte-ignore a11y_media_has_caption -->
                <video
                    bind:this={videoForward}
                    src={videoSrc}
                    muted
                    playsinline
                    preload="auto"
                    class="cover-video forward"
                    onended={handleForwardEnded}
                ></video>

                <!-- svelte-ignore a11y_media_has_caption -->
                <video
                    bind:this={videoReverse}
                    src={videoReverseSrc}
                    muted
                    playsinline
                    preload="auto"
                    class="cover-video reverse"
                    onended={handleReverseEnded}
                ></video>
            </div>
        </div>
    {/if}
</button>

<style>
    .project-cover {
        position: relative;
        cursor: pointer;
        background: transparent;
        border: none;
        padding: 0;
        transform-origin: center center;
        transition:
            width var(--transition-duration, 0.25s)
                cubic-bezier(0.33, 1, 0.68, 1),
            height var(--transition-duration, 0.25s)
                cubic-bezier(0.33, 1, 0.68, 1);
        width: var(--cover-width, 500px);
        height: var(--collapsed-height, 137.5px);
        overflow: visible;
    }

    .project-cover.spotlight {
        z-index: 10;
    }

    .project-cover.expanded {
        /* Expanded state - full video height */
        height: var(--expanded-height, 750px);
        cursor: grab; /* Show grab cursor when spinnable */
    }

    .project-cover.dragging {
        cursor: grabbing; /* Show grabbing cursor while dragging */
    }

    /* Rotating content wrapper */
    .rotating-content {
        position: absolute;
        inset: 0;
        transform: rotate(var(--rotation, 0deg));
        transition: transform 0.8s cubic-bezier(0.33, 1, 0.68, 1);
        transform-origin: center center;
    }

    .rotating-content.rotating {
        transition: transform 0s; /* No transition while actively rotating */
    }

    .cover-glow {
        position: absolute;
        inset: -60px;
        background: radial-gradient(
            circle at center,
            var(--glow-color) 0%,
            transparent 60%
        );
        opacity: 0;
        transition: opacity 0.3s ease;
        pointer-events: none;
        z-index: -1;
        filter: blur(var(--glow-blur, 30px));
    }

    .project-cover.spotlight .cover-glow {
        opacity: var(--glow-opacity, 0.5);
    }

    .video-container {
        position: relative;
        width: 100%;
        height: 100%;
        overflow: visible;
        border-radius: 8px;
        background: transparent;
    }

    .cover-video {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        min-width: 100%;
        min-height: 100%;
        width: auto;
        height: auto;
        object-fit: contain;
        transition: opacity 0s;
        background: transparent;
    }

    .cover-video.forward {
        opacity: 1;
    }

    .cover-video.reverse {
        opacity: 0;
    }

    /* BGCD Background Tile Styles */
    .bgcd-content {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
    }

    .bgcd-image {
        width: 100%;
        height: 100%;
        object-fit: cover;
        opacity: 0.5;
        filter: grayscale(0.2);
    }

    /* BGCD tiles should not use pointer-events:none on the button itself if set via :has */
    .project-cover:has(.bgcd-content) {
        cursor: default;
    }

    .bgcd-content {
        pointer-events: none;
    }
</style>
