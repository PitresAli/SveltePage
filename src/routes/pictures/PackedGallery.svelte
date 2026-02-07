<script>
    import { onMount } from "svelte";
    import LiquidGlass from "$lib/components/LiquidGlass.svelte";
    import { glassSettings } from "$lib/glassSettings.svelte.js";
    import { mobilePerformance } from "$lib/mobilePerformance.svelte.js";

    let {
        images = [],
        allPhotos = [],
        onHoverChange = () => {},
        onImageClick = () => {},
        onScroll = () => {},
    } = $props();

    // Container measurements
    let containerEl = $state(null);
    let containerSize = $state({ width: 0, height: 0 });

    // Touch state
    let previewIndex = $state(-1);
    let previewTimeout = $state(null);
    let touchStartX = $state(0);
    let touchStartY = $state(0);
    let touchStartTime = $state(0);

    // Use allPhotos if available, otherwise use images
    let displayImages = $derived(allPhotos.length > 0 ? allPhotos : images);

    // Dynamic sphere generation based on container size
    let sphereData = $state([]);

    // Layout caching to prevent unnecessary recalculations
    let lastLayoutKey = $state("");

    // Seeded random for consistent layout (per session)
    const SEED = Math.floor(Math.random() * 10000);
    function seededRandom(seed) {
        const x = Math.sin(seed) * 10000;
        return x - Math.floor(x);
    }

    // Physics constants
    const PHYSICS_STEPS = 50;
    const OVERLAP_ALLOWED = 0.08;
    const CENTER_PULL = 0.005;

    function generateLayout() {
        const w = containerSize.width;
        const h = containerSize.height;
        if (!w || !h || displayImages.length === 0) return;

        // Create a cache key to avoid recalculating on every tiny resize
        const layoutKey = `${Math.round(w / 10)}_${Math.round(h / 10)}_${displayImages.length}`;
        if (layoutKey === lastLayoutKey) return;
        lastLayoutKey = layoutKey;

        const minDim = Math.min(w, h);

        // Determine constraint factors based on device/width
        const isMobileLayout = mobilePerformance.isMobile || w < 768;

        // Target ideal base radius (increased by ~40% for mobile as requested)
        // Mobile: 0.27 -> ~0.38
        // Desktop: 0.22 (unchanged)
        const idealRadiusMult = isMobileLayout ? 0.38 : 0.22;
        let baseRadius = minDim * idealRadiusMult;

        // Dynamic Sizing: Prevent overcrowding
        // Calculate max radius if we want spheres to cover at most 60% of screen area
        const totalArea = w * h;
        const maxCoverage = 0.6; // 60% coverage max
        const count = displayImages.length;
        if (count > 0) {
            const maxDensityRadius = Math.sqrt(
                (totalArea * maxCoverage) / (count * Math.PI),
            );
            // If ideal radius would cause overcrowding, shrink it
            if (baseRadius > maxDensityRadius) {
                baseRadius = maxDensityRadius;
            }
        }

        // Shared Overlap Setting: 10% allowed overlap for tighter packing
        const overlapAllowed = 0.1;

        const spheres = [];
        const totalImages = displayImages.length;

        // Create spheres with seeded random variation (20% range)
        for (let i = 0; i < totalImages; i++) {
            // Use seeded random for consistent layout per session
            const randomScale = 0.9 + seededRandom(SEED + i * 100) * 0.2;
            const radius = baseRadius * randomScale;

            // Start at seeded random positions near center
            spheres.push({
                x: w / 2 + (seededRandom(SEED + i * 200) - 0.5) * w * 0.5,
                y: h / 2 + (seededRandom(SEED + i * 300) - 0.5) * h * 0.5,
                radius: radius,
                image: displayImages[i],
                index: i,
                vx: 0,
                vy: 0,
            });
        }

        // Mobile: looser boundaries (especially vertical), stricter collision
        // Desktop: strict boundaries, allow some artistic overlap
        const paddingX = isMobileLayout ? 0.6 : 1.0;
        const paddingY = isMobileLayout ? 0.2 : 1.0; // Allow filling top/bottom on mobile
        const clampFactor = isMobileLayout ? 0.5 : 0.9;

        // Header repulsion settings
        const headerRepelX = w / 2;
        const headerRepelY = isMobileLayout ? 40 : 60; // Approximate header UI Y position
        const headerRepelRadius = isMobileLayout ? 150 : 200; // Radius to keep clear

        // Run force-directed simulation (Reduce steps on mobile for speed)
        const steps = mobilePerformance.isMobile ? 15 : PHYSICS_STEPS;
        for (let step = 0; step < steps; step++) {
            for (let i = 0; i < spheres.length; i++) {
                const a = spheres[i];

                // Force 1: Attraction to center (Gravity)
                const dxCenter = w / 2 - a.x;
                const dyCenter = h / 2 - a.y;
                a.x += dxCenter * (CENTER_PULL * 1.5);
                a.y += dyCenter * (CENTER_PULL * 1.5);

                // Force 4: Header Clearance (Repel from top center UI area)
                const dxHeader = a.x - headerRepelX;
                const dyHeader = a.y - headerRepelY;
                const distHeader = Math.sqrt(
                    dxHeader * dxHeader + dyHeader * dyHeader,
                );

                if (distHeader < headerRepelRadius && distHeader > 0) {
                    const repelStrength =
                        (headerRepelRadius - distHeader) / headerRepelRadius;
                    const force = repelStrength * 0.8; // Strong repulsion
                    a.x += (dxHeader / distHeader) * force * a.radius * 0.1;
                    a.y += (dyHeader / distHeader) * force * a.radius * 0.1;
                }

                // Force 2: Repulsion from other spheres (Collision)
                for (let j = 0; j < spheres.length; j++) {
                    if (i === j) continue;
                    const b = spheres[j];

                    const dx = a.x - b.x;
                    const dy = a.y - b.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);

                    const minDist =
                        (a.radius + b.radius) * (1 - overlapAllowed);

                    if (dist < minDist && dist > 0) {
                        const overlap = minDist - dist;
                        const nx = dx / dist;
                        const ny = dy / dist;

                        const force = overlap * 0.15;
                        a.x += nx * force;
                        a.y += ny * force;
                    }
                }

                // Force 3: Boundary containment (Dynamic based on layout)
                const pX = a.radius * paddingX;
                const pY = a.radius * paddingY;

                if (a.x < pX) a.x += (pX - a.x) * 0.1;
                if (a.x > w - pX) a.x -= (a.x - (w - pX)) * 0.1;
                if (a.y < pY) a.y += (pY - a.y) * 0.1;
                if (a.y > h - pY) a.y -= (a.y - (h - pY)) * 0.1;
            }
        }

        // Post-Simulation: Global Centering (Drift entire cluster to center)
        let avgX = 0;
        let avgY = 0;
        spheres.forEach((s) => {
            avgX += s.x;
            avgY += s.y;
        });
        avgX /= spheres.length;
        avgY /= spheres.length;

        const driftX = w / 2 - avgX;
        const driftY = h / 2 - avgY;

        spheres.forEach((s) => {
            s.x += driftX;
            s.y += driftY;
        });

        // Final pass: ensure strict bounds
        spheres.forEach((s) => {
            const minX = s.radius * clampFactor;
            const maxX = w - s.radius * clampFactor;
            // Mobile vertical clamp is very loose (0.2) to match padding
            const clampY = isMobileLayout ? 0.2 : clampFactor;
            const minY = s.radius * clampY;
            const maxY = h - s.radius * clampY;

            s.x = Math.max(minX, Math.min(maxX, s.x));
            s.y = Math.max(minY, Math.min(maxY, s.y));
        });

        sphereData = spheres;
    }

    $effect(() => {
        if (
            containerSize.width &&
            containerSize.height &&
            displayImages.length
        ) {
            generateLayout();
        }
    });

    $effect(() => {
        if (!containerEl) return;
        const updateSize = () => {
            containerSize = {
                width: containerEl.clientWidth,
                height: containerEl.clientHeight,
            };
        };
        updateSize();
        const observer = new ResizeObserver(updateSize);
        observer.observe(containerEl);
        return () => observer.disconnect();
    });

    function handleSphereClick(i) {
        if (previewIndex === i) {
            previewIndex = -1;
            if (previewTimeout) clearTimeout(previewTimeout);
            onImageClick(i);
        } else {
            previewIndex = i;
            onHoverChange(true);

            if (previewTimeout) clearTimeout(previewTimeout);
            previewTimeout = setTimeout(() => {
                if (previewIndex === i) {
                    previewIndex = -1;
                    onHoverChange(false);
                }
            }, 3000);
        }
    }

    function handleContainerTap(e) {
        if (previewIndex !== -1 && e.target === containerEl) {
            previewIndex = -1;
            onHoverChange(false);
            if (previewTimeout) clearTimeout(previewTimeout);
        }
    }

    function handleTouchStart(e) {
        if (e.touches.length !== 1) return;
        const touch = e.touches[0];
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        touchStartTime = Date.now();
    }

    function handleTouchEnd(e) {
        if (!touchStartX || !touchStartY) return;

        const touch = e.changedTouches[0];
        const deltaX = touch.clientX - touchStartX;
        const deltaY = touch.clientY - touchStartY;
        const deltaTime = Date.now() - touchStartTime;

        const isSwipe = Math.abs(deltaX) > 50 && deltaTime < 300;
        const isHorizontal = Math.abs(deltaX) > Math.abs(deltaY);

        if (isSwipe && isHorizontal) {
            onScroll(deltaX > 0 ? -100 : 100);
        }

        touchStartX = 0;
        touchStartY = 0;
        touchStartTime = 0;
    }

    onMount(() => {
        return () => {
            if (previewTimeout) clearTimeout(previewTimeout);
        };
    });
</script>

<div
    class="mobile-gallery-container"
    bind:this={containerEl}
    onclick={handleContainerTap}
    ontouchstart={handleTouchStart}
    ontouchend={handleTouchEnd}
    role="presentation"
>
    {#each sphereData as sphere, i}
        <div
            class="sphere-item"
            class:is-preview={previewIndex === sphere.index}
            style="
                left: {sphere.x}px;
                top: {sphere.y}px;
                width: {sphere.radius * 2}px;
                height: {sphere.radius * 2}px;
                z-index: {Math.floor(
                sphere.y,
            )}; /* Simple z-index based on vertical position */
            "
            onclick={(e) => {
                e.stopPropagation();
                handleSphereClick(sphere.index);
            }}
            onkeydown={(e) =>
                e.key === "Enter" && handleSphereClick(sphere.index)}
            role="button"
            tabindex="0"
        >
            <div class="liquid-glass-wrapper">
                <LiquidGlass
                    imageSrc={sphere.image.src}
                    isHovered={previewIndex === sphere.index}
                    highlightBias={0.5}
                    transitionDelay={i * 50}
                    baseStrength={glassSettings.values.baseStrength}
                    hoverBoost={glassSettings.values.hoverBoost}
                    innerRadius={glassSettings.values.innerRadius}
                    outerRadius={glassSettings.values.outerRadius}
                    baseDispersion={glassSettings.values.baseDispersion}
                    hoverDispersion={glassSettings.values.hoverDispersion}
                    refractionIOR_R={glassSettings.values.refractionIOR_R}
                    refractionIOR_G={glassSettings.values.refractionIOR_G}
                    refractionIOR_B={glassSettings.values.refractionIOR_B}
                    shineStrength={glassSettings.values.shineStrength}
                    lightingIntensity={glassSettings.values.lightingIntensity}
                    refThickness={glassSettings.values.refThickness}
                    refFactor={glassSettings.values.refFactor}
                    dispersionR={glassSettings.values.dispersionR}
                    dispersionG={glassSettings.values.dispersionG}
                    dispersionB={glassSettings.values.dispersionB}
                    blurRadius={glassSettings.values.blurRadius}
                    fresnelRange={glassSettings.values.fresnelRange}
                    fresnelHardness={glassSettings.values.fresnelHardness}
                    fresnelFactor={glassSettings.values.fresnelFactor}
                    glareAngle={glassSettings.values.glareAngle}
                    glareFactor={glassSettings.values.glareFactor}
                    glareConvergence={glassSettings.values.glareConvergence}
                    glareRange={glassSettings.values.glareRange}
                    glareHardness={glassSettings.values.glareHardness}
                    tintColor={[
                        glassSettings.values.tintR,
                        glassSettings.values.tintG,
                        glassSettings.values.tintB,
                        glassSettings.values.tintA,
                    ]}
                />
            </div>

            <div
                class="edge-highlight"
                class:is-hovered={previewIndex === sphere.index}
            ></div>
        </div>
    {/each}

    {#if previewIndex !== -1}
        <div class="preview-indicator">
            <span>Tap to view</span>
        </div>
    {/if}
</div>

<style>
    .mobile-gallery-container {
        width: 100%;
        height: 100%;
        position: relative;
        overflow: hidden;
        touch-action: pan-y;
    }

    .sphere-item {
        position: absolute;
        transform: translate(-50%, -50%);
        border-radius: 50%;
        cursor: pointer;
        transition: transform 0.3s ease;
    }

    .sphere-item.is-preview {
        transform: translate(-50%, -50%) scale(1.15);
        z-index: 10000 !important;
    }

    .liquid-glass-wrapper {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        overflow: hidden;
        box-shadow:
            0 12px 30px rgba(0, 0, 0, 0.7),
            0 0 20px rgba(0, 0, 0, 0.5),
            inset 0 8px 16px rgba(0, 0, 0, 0.3);
    }

    .edge-highlight {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        padding: 2px;
        background: radial-gradient(
                circle at 50% 50%,
                transparent 97%,
                rgba(255, 255, 255, 0.15) 98%,
                rgba(255, 255, 255, 0.5) 100%
            ),
            conic-gradient(
                from 225deg at 50% 50%,
                rgba(255, 255, 255, 0.3) 0deg,
                rgba(255, 255, 255, 0.2) 45deg,
                rgba(255, 255, 255, 0) 90deg,
                rgba(255, 255, 255, 0) 135deg,
                rgba(255, 255, 255, 0.2) 180deg,
                rgba(255, 255, 255, 0.3) 225deg,
                rgba(255, 255, 255, 0.2) 270deg,
                rgba(255, 255, 255, 0) 315deg,
                rgba(255, 255, 255, 0.3) 360deg
            );
        -webkit-mask:
            linear-gradient(#fff 0 0) content-box,
            linear-gradient(#fff 0 0);
        mask:
            linear-gradient(#fff 0 0) content-box,
            linear-gradient(#fff 0 0);
        -webkit-mask-composite: xor;
        mask-composite: exclude;
        pointer-events: none;
        z-index: 100;
        opacity: 0.12;
    }

    .edge-highlight.is-hovered {
        opacity: 0.35;
    }

    .preview-indicator {
        position: fixed;
        bottom: 30px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 30000;
        pointer-events: none;
        background: rgba(0, 0, 0, 0.6);
        backdrop-filter: blur(2px);
        padding: 8px 16px;
        border-radius: 20px;
    }

    .preview-indicator span {
        font-size: 1rem;
        color: rgba(255, 255, 255, 1);
        text-transform: uppercase;
        letter-spacing: 0.15em;
        white-space: nowrap;
    }
</style>
