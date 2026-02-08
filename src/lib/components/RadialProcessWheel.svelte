<script>
    import { onMount, onDestroy } from "svelte";
    import { fade, scale, fly } from "svelte/transition";
    import { cubicOut, quintOut, backOut } from "svelte/easing";

    // Props
    let { onStepChange = () => {}, initialStep = 0 } = $props();

    // Process steps data with placeholder icons (will be replaced with custom SVGs)
    const processSteps = [
        {
            id: 1,
            title: "inspired sketch",
            shortTitle: "sketch",
            description:
                "Initial creative exploration—capturing the essence of humanoid form through rapid ideation and expressive line work.",
            icon: "M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5", // Layers icon placeholder
            images: [
                "/images/projects/projects/noid/1/step1.webp",
                "/images/projects/projects/noid/1/RobotPoseFirst.webp",
            ],
            bgColor: "#f5f0eb",
        },
        {
            id: 2,
            title: "research",
            shortTitle: "research",
            description:
                "Deep-dive into humanoid robotics, existing designs, and emerging technologies to inform design decisions.",
            icon: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z", // Search icon placeholder
            images: ["/images/projects/projects/noid/2/step2.webp"],
            bgColor: "#e8f0f5",
        },
        {
            id: 3,
            title: "requirements",
            shortTitle: "specs",
            description:
                "Defining functional specifications, constraints, and performance targets for the humanoid system.",
            icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4", // Clipboard check placeholder
            images: ["/images/projects/projects/noid/3/step3.webp"],
            bgColor: "#f0f5e8",
        },
        {
            id: 4,
            title: "final sketches",
            shortTitle: "refine",
            description:
                "Developmental sketches evolving into finalized concepts—refining proportions, joints, and aesthetic language.",
            icon: "M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z", // Pencil icon placeholder
            images: ["/images/projects/projects/noid/4/step4.webp"],
            bgColor: "#f5f5f0",
        },
        {
            id: 5,
            title: "sculpting",
            shortTitle: "sculpt",
            description:
                "Iterating and developing the design through digital sculpting—exploring form, surface, and mechanical integration.",
            icon: "M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z", // Flask/sculpt placeholder
            images: ["/images/projects/projects/noid/5/step5.webp"],
            bgColor: "#f0e8f5",
        },
        {
            id: 6,
            title: "optimizing",
            shortTitle: "optimize",
            description:
                "Optimizing the model and mechanisms for manufacturing feasibility, structural integrity, and kinetic performance.",
            icon: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z", // Gear icon placeholder
            images: ["/images/projects/projects/noid/6/step6.webp"],
            bgColor: "#e8f5f0",
        },
        {
            id: 7,
            title: "materializing",
            shortTitle: "build",
            description:
                "Bringing the digital model into physical reality—material selection, prototyping, and assembly verification.",
            icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4", // Cube icon placeholder
            images: ["/images/projects/projects/noid/7/step7.webp"],
            bgColor: "#f5e8e8",
        },
        {
            id: 8,
            title: "rendering",
            shortTitle: "render",
            description:
                "Animating and rendering the final humanoid—creating cinematic visualizations that showcase the design's potential.",
            icon: "M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z", // Video icon placeholder
            images: [
                "/images/projects/projects/noid/8/step8.webp",
                "/images/projects/projects/noid/8/Obrázek1.webp",
                "/images/projects/projects/noid/8/Obrázek2.webp",
            ],
            bgColor: "#f0f0f5",
        },
    ];

    // State - initialize with 0, will be set on mount if initialStep is different
    let activeStep = $state(0);
    let rotationAngle = $state(0);
    let isDragging = $state(false);
    let dragStartAngle = $state(0);
    let dragStartRotation = $state(0);
    let wheelRef = $state(null);
    let centerRef = $state(null);
    let showLightbox = $state(false);
    let lightboxImageIndex = $state(0);
    let isTransitioning = $state(false);
    let sphereScale = $state(1);
    let satelliteSpheres = $state([]);
    let preloadedImages = $state(new Set());

    // Derived
    let currentStep = $derived(processSteps[activeStep]);
    let normalizedRotation = $derived(((rotationAngle % 360) + 360) % 360);

    // Preload all step images
    $effect(() => {
        if (typeof window !== "undefined") {
            processSteps.forEach((step) => {
                step.images.forEach((src) => {
                    if (!preloadedImages.has(src)) {
                        const img = new Image();
                        img.src = src;
                        img.onload = () => {
                            preloadedImages.add(src);
                            preloadedImages = new Set(preloadedImages);
                        };
                    }
                });
            });
        }
    });

    // Notify parent of step change
    $effect(() => {
        onStepChange(activeStep, processSteps[activeStep]);
    });

    // Calculate angle from center
    function getAngleFromCenter(e, element) {
        const rect = element.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const x = (e.clientX || e.touches?.[0]?.clientX) - centerX;
        const y = (e.clientY || e.touches?.[0]?.clientY) - centerY;
        return Math.atan2(y, x) * (180 / Math.PI);
    }

    // Drag handlers
    function handleDragStart(e) {
        if (showLightbox) return;
        isDragging = true;
        const target = centerRef || wheelRef;
        if (target) {
            dragStartAngle = getAngleFromCenter(e, target);
            dragStartRotation = rotationAngle;
        }
        e.preventDefault();
    }

    function handleDragMove(e) {
        if (!isDragging) return;
        const target = centerRef || wheelRef;
        if (target) {
            const currentAngle = getAngleFromCenter(e, target);
            const angleDiff = currentAngle - dragStartAngle;
            rotationAngle = dragStartRotation + angleDiff;

            // Calculate which step we're closest to
            const normalizedAngle = ((-rotationAngle % 360) + 360) % 360;
            const newStep = Math.round(normalizedAngle / 45) % 8;
            if (newStep !== activeStep) {
                activeStep = newStep;
            }
        }
        e.preventDefault();
    }

    function handleDragEnd(e) {
        if (!isDragging) return;
        isDragging = false;

        // Snap to nearest step
        const targetAngle = activeStep * -45;
        rotationAngle = targetAngle;
    }

    // Click on step to rotate
    function handleStepClick(index) {
        if (showLightbox) return;
        activeStep = index;
        rotationAngle = index * -45;
    }

    // Offset circle click - rotate by one step
    function handleOffsetClick(e) {
        e.stopPropagation();
        if (showLightbox) return;
        activeStep = (activeStep + 1) % 8;
        rotationAngle = activeStep * -45;
    }

    // Center button - open lightbox
    function handleCenterButtonClick(e) {
        e.stopPropagation();
        openLightbox();
    }

    // Lightbox functions
    function openLightbox() {
        isTransitioning = true;
        lightboxImageIndex = 0;

        // Generate satellite sphere positions
        const numSatellites = Math.min(currentStep.images.length - 1, 5);
        const newSatellites = [];
        for (let i = 0; i < numSatellites; i++) {
            const angle = (i / numSatellites) * Math.PI * 2 - Math.PI / 2;
            const radius = 180 + Math.random() * 40;
            newSatellites.push({
                x: Math.cos(angle) * radius,
                y: Math.sin(angle) * radius,
                size: 60 + Math.random() * 40,
                delay: i * 80,
                imageIndex: i + 1,
            });
        }
        satelliteSpheres = newSatellites;

        // Transition sequence
        sphereScale = 0;
        setTimeout(() => {
            showLightbox = true;
            setTimeout(() => {
                sphereScale = 1;
                isTransitioning = false;
            }, 50);
        }, 300);
    }

    function closeLightbox() {
        isTransitioning = true;
        sphereScale = 0;
        setTimeout(() => {
            showLightbox = false;
            satelliteSpheres = [];
            setTimeout(() => {
                sphereScale = 1;
                isTransitioning = false;
            }, 50);
        }, 300);
    }

    function handleLightboxKeydown(e) {
        if (!showLightbox) return;
        if (e.key === "Escape") {
            closeLightbox();
            e.preventDefault();
        } else if (e.key === "ArrowLeft") {
            lightboxImageIndex = Math.max(0, lightboxImageIndex - 1);
        } else if (e.key === "ArrowRight") {
            lightboxImageIndex = Math.min(
                currentStep.images.length - 1,
                lightboxImageIndex + 1,
            );
        }
    }

    function selectSatelliteImage(index) {
        lightboxImageIndex = index;
    }

    onMount(() => {
        // Set initial step from prop
        if (initialStep > 0 && initialStep < 8) {
            activeStep = initialStep;
            rotationAngle = initialStep * -45;
        }

        window.addEventListener("keydown", handleLightboxKeydown);
        return () => {
            window.removeEventListener("keydown", handleLightboxKeydown);
        };
    });
</script>

<div class="radial-wheel-container">
    <!-- Background Sphere with Image -->
    <div
        class="background-sphere"
        style:transform="scale({sphereScale})"
        style:background-image="url({currentStep.images[0]})"
    >
        <div class="sphere-overlay"></div>
    </div>

    <!-- Process Title (above wheel) -->
    <div class="process-header">
        <span class="step-number">0{activeStep + 1}</span>
        <h2 class="step-title" style="text-transform: lowercase;">
            {currentStep.title}
        </h2>
    </div>

    <!-- Main Wheel Assembly -->
    <div
        class="wheel-assembly"
        bind:this={wheelRef}
        onmousedown={handleDragStart}
        onmousemove={handleDragMove}
        onmouseup={handleDragEnd}
        onmouseleave={handleDragEnd}
        ontouchstart={handleDragStart}
        ontouchmove={handleDragMove}
        ontouchend={handleDragEnd}
        role="slider"
        aria-valuenow={activeStep}
        aria-valuemin={0}
        aria-valuemax={7}
        tabindex="0"
    >
        <!-- Radial Steps -->
        <div class="radial-steps" style:transform="rotate({rotationAngle}deg)">
            {#each processSteps as step, index}
                {@const stepAngle = index * 45}
                {@const isActive = index === activeStep}
                {@const distance = Math.abs(((activeStep - index + 4) % 8) - 4)}
                <button
                    class="step-item"
                    class:active={isActive}
                    style:--step-angle="{stepAngle}deg"
                    style:--opacity={isActive
                        ? 1
                        : Math.max(0.15, 1 - distance * 0.25)}
                    style:--scale={isActive
                        ? 1.15
                        : Math.max(0.7, 1 - distance * 0.1)}
                    onclick={() => handleStepClick(index)}
                >
                    <div
                        class="step-icon-wrapper"
                        style:transform="rotate({-rotationAngle -
                            stepAngle}deg)"
                    >
                        <svg
                            class="step-icon"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.5"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        >
                            <path d={step.icon} />
                        </svg>
                        <span class="step-label">{step.shortTitle}</span>
                    </div>
                </button>
            {/each}
        </div>

        <!-- Center Control Assembly -->
        <div class="center-assembly" bind:this={centerRef}>
            <!-- Main Draggable Circle -->
            <div class="main-circle" class:dragging={isDragging}>
                <!-- Offset Inner Circle (rotates with wheel) -->
                <button
                    class="offset-circle"
                    style:transform="rotate({rotationAngle}deg) translateX(18px)"
                    onclick={handleOffsetClick}
                    aria-label="Next step"
                >
                    <div class="offset-highlight"></div>
                </button>

                <!-- Center Button -->
                <button
                    class="center-button"
                    onclick={handleCenterButtonClick}
                    aria-label="View details"
                >
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                    >
                        <circle cx="12" cy="12" r="3" />
                        <path
                            d="M12 2v4m0 12v4m10-10h-4M6 12H2m15.07-5.07l-2.83 2.83m-4.48 4.48l-2.83 2.83m0-10.14l2.83 2.83m4.48 4.48l2.83 2.83"
                        />
                    </svg>
                </button>
            </div>
        </div>
    </div>

    <!-- Process Description (below wheel) -->
    <div class="process-description">
        <p>{currentStep.description}</p>
    </div>
</div>

<!-- Lightbox -->
{#if showLightbox}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
        class="lightbox-backdrop"
        onclick={closeLightbox}
        transition:fade={{ duration: 300 }}
    >
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="lightbox-content" onclick={(e) => e.stopPropagation()}>
            <!-- Back Button -->
            <button class="lightbox-back" onclick={closeLightbox}>
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                >
                    <path d="M19 12H5m7-7l-7 7 7 7" />
                </svg>
                <span>back</span>
            </button>

            <!-- Title -->
            <h2 class="lightbox-title" style="text-transform: lowercase;">
                {currentStep.title}
            </h2>

            <!-- Main Sphere -->
            <div
                class="lightbox-main-sphere"
                style:transform="scale({sphereScale})"
                transition:scale={{ duration: 400, easing: backOut }}
            >
                <img
                    src={currentStep.images[lightboxImageIndex]}
                    alt={currentStep.title}
                    class="lightbox-image"
                />
            </div>

            <!-- Satellite Spheres -->
            {#each satelliteSpheres as satellite, i}
                {#if currentStep.images[satellite.imageIndex]}
                    <button
                        class="satellite-sphere"
                        class:active={lightboxImageIndex ===
                            satellite.imageIndex}
                        style:--x="{satellite.x}px"
                        style:--y="{satellite.y}px"
                        style:--size="{satellite.size}px"
                        style:--delay="{satellite.delay}ms"
                        onclick={() =>
                            selectSatelliteImage(satellite.imageIndex)}
                        transition:scale={{
                            duration: 300,
                            delay: satellite.delay,
                            easing: backOut,
                        }}
                    >
                        <img
                            src={currentStep.images[satellite.imageIndex]}
                            alt="{currentStep.title} detail {i + 1}"
                        />
                    </button>
                {/if}
            {/each}

            <!-- Description -->
            <p class="lightbox-description">{currentStep.description}</p>
        </div>
    </div>
{/if}

<style>
    .radial-wheel-container {
        position: relative;
        width: 100%;
        min-height: 100vh;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 60px 20px;
        box-sizing: border-box;
        overflow: hidden;
    }

    /* Background Sphere */
    .background-sphere {
        position: absolute;
        width: min(90vw, 800px);
        height: min(90vw, 800px);
        border-radius: 50%;
        background-size: cover;
        background-position: center;
        filter: blur(0px);
        transition:
            transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1),
            background-image 0.3s ease;
        z-index: 0;
        overflow: hidden;
    }

    .sphere-overlay {
        position: absolute;
        inset: 0;
        background: radial-gradient(
            circle at center,
            transparent 30%,
            rgba(255, 255, 255, 0.4) 60%,
            rgba(255, 255, 255, 0.95) 100%
        );
        border-radius: 50%;
    }

    /* Process Header */
    .process-header {
        position: relative;
        z-index: 10;
        text-align: center;
        margin-bottom: 40px;
    }

    .step-number {
        display: block;
        font-family: monospace;
        font-size: 0.75rem;
        letter-spacing: 0.3em;
        color: #888;
        margin-bottom: 8px;
    }

    .step-title {
        font-family: "Italiana", serif;
        font-size: clamp(2rem, 5vw, 3.5rem);
        font-weight: 400;
        color: #111;
        margin: 0;
        transition: opacity 0.2s ease;
    }

    /* Wheel Assembly */
    .wheel-assembly {
        position: relative;
        width: min(400px, 85vw);
        height: min(400px, 85vw);
        z-index: 10;
        cursor: grab;
        touch-action: none;
        user-select: none;
    }

    .wheel-assembly:active {
        cursor: grabbing;
    }

    /* Radial Steps */
    .radial-steps {
        position: absolute;
        inset: 0;
        transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    .step-item {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 80px;
        height: 80px;
        margin: -40px;
        background: none;
        border: none;
        cursor: pointer;
        transform: rotate(var(--step-angle)) translateY(-140px)
            rotate(calc(-1 * var(--step-angle)));
        opacity: var(--opacity);
        transition:
            opacity 0.3s ease,
            transform 0.3s ease;
    }

    .step-item.active {
        z-index: 5;
    }

    .step-icon-wrapper {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 6px;
        transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    .step-icon {
        width: 32px;
        height: 32px;
        color: #333;
        transition:
            color 0.3s ease,
            transform 0.3s ease;
    }

    .step-item.active .step-icon {
        color: #000;
        transform: scale(var(--scale));
    }

    .step-label {
        font-family: system-ui, sans-serif;
        font-size: 0.7rem;
        font-weight: 500;
        color: #666;
        text-transform: lowercase;
        letter-spacing: 0.05em;
        white-space: nowrap;
        transition:
            color 0.3s ease,
            opacity 0.3s ease;
    }

    .step-item.active .step-label {
        color: #111;
        font-weight: 600;
    }

    .step-item:not(.active) .step-label {
        opacity: 0.6;
    }

    /* Center Assembly */
    .center-assembly {
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: 100px;
        height: 100px;
        z-index: 20;
    }

    .main-circle {
        position: relative;
        width: 100%;
        height: 100%;
        border-radius: 50%;
        background: linear-gradient(
            145deg,
            #f8f8f8 0%,
            #e8e8e8 50%,
            #d8d8d8 100%
        );
        box-shadow:
            0 4px 20px rgba(0, 0, 0, 0.1),
            0 8px 40px rgba(0, 0, 0, 0.05),
            inset 0 2px 4px rgba(255, 255, 255, 0.8),
            inset 0 -2px 4px rgba(0, 0, 0, 0.05);
        transition:
            transform 0.2s ease,
            box-shadow 0.2s ease;
    }

    .main-circle:hover {
        box-shadow:
            0 6px 24px rgba(0, 0, 0, 0.12),
            0 12px 48px rgba(0, 0, 0, 0.08),
            inset 0 2px 4px rgba(255, 255, 255, 0.9),
            inset 0 -2px 4px rgba(0, 0, 0, 0.05);
    }

    .main-circle.dragging {
        transform: scale(0.98);
    }

    /* Offset Circle */
    .offset-circle {
        position: absolute;
        left: 50%;
        top: 50%;
        margin: -16px;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: none;
        background: linear-gradient(145deg, #fff 0%, #e0e0e0 100%);
        box-shadow:
            0 2px 8px rgba(0, 0, 0, 0.15),
            inset 0 1px 2px rgba(255, 255, 255, 0.9);
        cursor: pointer;
        transition:
            transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1),
            box-shadow 0.2s ease,
            background 0.2s ease;
        z-index: 5;
    }

    .offset-circle:hover {
        background: linear-gradient(145deg, #fff 0%, #d0d0d0 100%);
        box-shadow:
            0 3px 12px rgba(0, 0, 0, 0.2),
            inset 0 1px 2px rgba(255, 255, 255, 1);
    }

    .offset-circle:active {
        transform: rotate(var(--rotation, 0deg)) translateX(18px) scale(0.9);
    }

    .offset-highlight {
        position: absolute;
        top: 3px;
        left: 3px;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: radial-gradient(
            circle at 30% 30%,
            rgba(255, 255, 255, 0.9),
            transparent 70%
        );
    }

    /* Center Button */
    .center-button {
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: 44px;
        height: 44px;
        border-radius: 50%;
        border: none;
        background: linear-gradient(145deg, #222 0%, #111 50%, #000 100%);
        color: #fff;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow:
            0 4px 16px rgba(0, 0, 0, 0.3),
            inset 0 1px 2px rgba(255, 255, 255, 0.1);
        transition:
            transform 0.2s ease,
            box-shadow 0.2s ease;
        z-index: 10;
    }

    .center-button:hover {
        transform: translate(-50%, -50%) scale(1.08);
        box-shadow:
            0 6px 24px rgba(0, 0, 0, 0.4),
            inset 0 1px 2px rgba(255, 255, 255, 0.15);
    }

    .center-button:active {
        transform: translate(-50%, -50%) scale(0.95);
    }

    .center-button svg {
        width: 20px;
        height: 20px;
    }

    /* Process Description */
    .process-description {
        position: relative;
        z-index: 10;
        max-width: 500px;
        text-align: center;
        margin-top: 40px;
        padding: 0 20px;
    }

    .process-description p {
        font-size: 1.1rem;
        line-height: 1.7;
        color: #444;
        margin: 0;
    }

    /* Lightbox */
    .lightbox-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.92);
        backdrop-filter: blur(20px);
        z-index: 5000;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
    }

    .lightbox-content {
        position: relative;
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        cursor: default;
        padding: 40px;
        box-sizing: border-box;
    }

    .lightbox-back {
        position: absolute;
        top: 24px;
        left: 24px;
        display: flex;
        align-items: center;
        gap: 8px;
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 100px;
        padding: 10px 20px;
        color: #fff;
        font-size: 0.9rem;
        cursor: pointer;
        transition: background 0.2s ease;
    }

    .lightbox-back:hover {
        background: rgba(255, 255, 255, 0.2);
    }

    .lightbox-back svg {
        width: 20px;
        height: 20px;
    }

    .lightbox-title {
        position: absolute;
        top: 80px;
        font-family: "Italiana", serif;
        font-size: clamp(1.5rem, 4vw, 2.5rem);
        font-weight: 400;
        color: #fff;
        margin: 0;
        text-align: center;
    }

    .lightbox-main-sphere {
        width: min(60vw, 500px);
        height: min(60vw, 500px);
        border-radius: 50%;
        overflow: hidden;
        box-shadow: 0 20px 80px rgba(0, 0, 0, 0.5);
        transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    .lightbox-image {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }

    .satellite-sphere {
        position: absolute;
        left: 50%;
        top: 50%;
        width: var(--size);
        height: var(--size);
        margin-left: calc(var(--x) - var(--size) / 2);
        margin-top: calc(var(--y) - var(--size) / 2);
        border-radius: 50%;
        overflow: hidden;
        border: none;
        background: none;
        cursor: pointer;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.4);
        transition:
            transform 0.3s ease,
            box-shadow 0.3s ease;
        padding: 0;
    }

    .satellite-sphere:hover {
        transform: scale(1.1);
        box-shadow: 0 15px 50px rgba(0, 0, 0, 0.5);
    }

    .satellite-sphere.active {
        box-shadow:
            0 0 0 3px rgba(255, 255, 255, 0.8),
            0 15px 50px rgba(0, 0, 0, 0.5);
    }

    .satellite-sphere img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }

    .lightbox-description {
        position: absolute;
        bottom: 60px;
        max-width: 600px;
        text-align: center;
        font-size: 1rem;
        line-height: 1.6;
        color: rgba(255, 255, 255, 0.8);
        padding: 0 20px;
    }

    /* Responsive */
    @media (max-width: 768px) {
        .wheel-assembly {
            width: min(320px, 80vw);
            height: min(320px, 80vw);
        }

        .step-item {
            width: 60px;
            height: 60px;
            margin: -30px;
            transform: rotate(var(--step-angle)) translateY(-110px)
                rotate(calc(-1 * var(--step-angle)));
        }

        .step-icon {
            width: 24px;
            height: 24px;
        }

        .step-label {
            font-size: 0.6rem;
        }

        .center-assembly {
            width: 80px;
            height: 80px;
        }

        .center-button {
            width: 36px;
            height: 36px;
        }

        .center-button svg {
            width: 16px;
            height: 16px;
        }

        .offset-circle {
            width: 26px;
            height: 26px;
            margin: -13px;
        }

        .process-description p {
            font-size: 1rem;
        }

        .lightbox-main-sphere {
            width: min(70vw, 350px);
            height: min(70vw, 350px);
        }

        .satellite-sphere {
            --size: calc(var(--size) * 0.7) !important;
            --x: calc(var(--x) * 0.6) !important;
            --y: calc(var(--y) * 0.6) !important;
        }
    }

    @media (max-width: 480px) {
        .radial-wheel-container {
            padding: 40px 16px;
        }

        .step-item {
            transform: rotate(var(--step-angle)) translateY(-90px)
                rotate(calc(-1 * var(--step-angle)));
        }

        .step-label {
            display: none;
        }

        .lightbox-back {
            top: 16px;
            left: 16px;
            padding: 8px 16px;
        }

        .lightbox-title {
            top: 60px;
            font-size: 1.3rem;
        }

        .lightbox-description {
            bottom: 40px;
            font-size: 0.9rem;
        }
    }
</style>
