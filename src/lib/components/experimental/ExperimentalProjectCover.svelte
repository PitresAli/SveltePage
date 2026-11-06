<script>
    import { onMount, onDestroy } from "svelte";

    let {
        project,
        isSpotlight = false,
        angle = 0,
        onclick = null,
        onHoverChange = null,
        transitionName = "",
        distanceFromSpotlight = 0,
    } = $props();

    let videoForward = $state();
    let videoReverse = $state();
    let isHovering = $state(false);
    let isTransitionComplete = $state(false);
    let isMovingToSpotlight = $state(false);
    let rotation = $state(0);
    let rotationTimeout;
    let videoReady = $state(false);

    // Speed Tuning - Turbo Mode
    const FORWARD_SPEED = 11.7;
    const REVERSE_SPEED = 18.7; // 1.6x faster reverse

    // Use the original clean video assets
    const SRC_FORWARD = "/assets/experimental/forward.webm";
    const SRC_REVERSE = "/assets/experimental/reverse.webm";
    const SRC_PLACEHOLDER = "/assets/experimental/first-frame.png";

    // Extract project properties with defaults
    let hueRotate = $derived(project?.hueRotate || 0);
    let glowColor = $derived(project?.glowColor || "rgba(139, 0, 0, 0.6)");
    let hueFilter = $derived(
        hueRotate !== 0 ? `hue-rotate(${hueRotate}deg)` : "none",
    );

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

    async function handleMouseEnter() {
        if (!isSpotlight || isMovingToSpotlight) return;
        if (isTransitionComplete) return;
        isHovering = true;
        isTransitionComplete = false;

        // Start rotation after 0.2s delay
        if (rotationTimeout) clearTimeout(rotationTimeout);
        rotationTimeout = setTimeout(() => {
            startRotation();
        }, 200);

        if (onHoverChange) onHoverChange(true);

        if (videoForward) {
            if (videoReverse && videoReverse.duration) {
                syncVideos(videoReverse, videoForward, true);

                if (videoForward.seeking) {
                    await new Promise((r) =>
                        videoForward.addEventListener("seeked", r, {
                            once: true,
                        }),
                    );
                }
            }

            videoForward.style.opacity = "1";
            if (videoReverse) videoReverse.style.opacity = "0";

            videoForward.playbackRate = FORWARD_SPEED;
            videoForward.play().catch(() => {});
        }
    }

    async function handleMouseLeave() {
        if (!isSpotlight) return;
        isHovering = false;
        isTransitionComplete = false;

        if (rotationTimeout) clearTimeout(rotationTimeout);
        stopRotation();

        if (onHoverChange) onHoverChange(false);

        if (videoForward) {
            videoForward.pause();
        }

        if (videoReverse) {
            if (videoForward && videoForward.duration) {
                syncVideos(videoForward, videoReverse, true);

                if (videoReverse.seeking) {
                    await new Promise((r) =>
                        videoReverse.addEventListener("seeked", r, {
                            once: true,
                        }),
                    );
                }
            }

            videoReverse.style.opacity = "1";
            videoForward.style.opacity = "0";

            // Turbo Reverse Speed
            videoReverse.playbackRate = REVERSE_SPEED;
            videoReverse.play().catch(() => {});
        }
    }

    function handleForwardEnded() {
        isTransitionComplete = true;
    }

    function handleForwardCanPlay() {
        videoReady = true;
    }

    let rotationAnimationId;
    function startRotation() {
        if (rotationAnimationId) return;

        function animate() {
            rotation += 0.2;
            if (rotation >= 360) rotation -= 360;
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
    }

    function handleClick(e) {
        if (!isSpotlight) {
            isMovingToSpotlight = true;
            isHovering = false;
            if (videoForward) videoForward.pause();
            if (videoReverse) videoReverse.pause();
        }
        if (onclick) {
            onclick(e, project);
        }
    }

    onMount(() => {
        // Check if video is already cached
        if (videoForward && videoForward.readyState >= 3) {
            handleForwardCanPlay();
        }

        if (videoReverse) {
            const initRev = () => {
                videoReverse.currentTime = videoReverse.duration;
            };
            if (videoReverse.readyState >= 1) {
                initRev();
            } else {
                videoReverse.addEventListener("loadedmetadata", initRev, {
                    once: true,
                });
            }
        }
    });

    onDestroy(() => {
        if (rotationTimeout) clearTimeout(rotationTimeout);
        if (rotationAnimationId) cancelAnimationFrame(rotationAnimationId);
    });

    // Reset state when spotlight changes
    $effect(() => {
        if (!isSpotlight) {
            isHovering = false;
            isTransitionComplete = false;
            isMovingToSpotlight = false;
            rotation = 0;
            if (rotationTimeout) clearTimeout(rotationTimeout);
            if (rotationAnimationId) {
                cancelAnimationFrame(rotationAnimationId);
                rotationAnimationId = null;
            }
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
        } else {
            setTimeout(() => {
                isMovingToSpotlight = false;
            }, 400);
        }
    });
</script>

<button
    class="project-cover"
    aria-label={isSpotlight ? `Open ${project.title}` : undefined}
    aria-hidden={!isSpotlight}
    tabindex={isSpotlight ? 0 : -1}
    class:spotlight={isSpotlight}
    class:expanded={isHovering || isTransitionComplete}
    class:bgcd={project.isBgcd}
    style="
        --glow-color: {glowColor};
        --angle: {angle}deg;
        {transitionName ? `view-transition-name: ${transitionName};` : ''}
    "
    onclick={handleClick}
    onmouseenter={handleMouseEnter}
    onmouseleave={handleMouseLeave}
>
    {#if project.isBgcd}
        <div class="bgcd-content">
            <img src={project.image} alt="" class="bgcd-image" />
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
            <div class="video-container" style="filter: {hueFilter};">
                <!-- Static Placeholder for Instant Load -->
                <img
                    src={SRC_PLACEHOLDER}
                    alt=""
                    class="placeholder"
                    class:hidden={videoReady}
                />

                <!-- svelte-ignore a11y_media_has_caption -->
                <video
                    bind:this={videoForward}
                    src={SRC_FORWARD}
                    muted
                    playsinline
                    preload="auto"
                    class="cover-video forward"
                    onended={handleForwardEnded}
                    oncanplay={handleForwardCanPlay}
                ></video>

                <!-- svelte-ignore a11y_media_has_caption -->
                <video
                    bind:this={videoReverse}
                    src={SRC_REVERSE}
                    muted
                    playsinline
                    preload="auto"
                    class="cover-video reverse"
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
            width 0.25s cubic-bezier(0.25, 0.1, 0.25, 1),
            height 0.25s cubic-bezier(0.25, 0.1, 0.25, 1);
        width: 500px;
        height: 137.5px;
        overflow: visible;
    }

    .project-cover.bgcd {
        cursor: default;
        pointer-events: none; /* Make non-interactive */
    }

    .bgcd-content {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .bgcd-image {
        width: 100%;
        height: 100%;
        object-fit: contain;
        opacity: 0.6; /* Dim slightly to indicate background status */
    }

    .project-cover.spotlight {
        z-index: 10;
    }

    .project-cover.expanded {
        height: 750px;
    }

    /* Rotating content wrapper */
    .rotating-content {
        position: absolute;
        inset: 0;
        transform: rotate(var(--rotation, 0deg));
        transition: transform 0.6s cubic-bezier(0.25, 0.1, 0.25, 1);
        transform-origin: center center;
    }

    .rotating-content.rotating {
        transition: transform 0s;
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
        filter: blur(30px);
    }

    .project-cover.spotlight:hover .cover-glow {
        opacity: 0.5;
    }

    .video-container {
        position: relative;
        width: 100%;
        height: 100%;
        overflow: visible;
        border-radius: 8px;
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
        pointer-events: none;
    }

    .cover-video.forward {
        opacity: 1;
    }

    .cover-video.reverse {
        opacity: 0;
    }

    .placeholder {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        min-width: 100%;
        min-height: 100%;
        width: auto;
        height: auto;
        object-fit: contain;
        transition: opacity 0.5s ease;
        opacity: 1;
        z-index: 5;
        pointer-events: none;
    }

    .placeholder.hidden {
        opacity: 0;
    }
</style>
