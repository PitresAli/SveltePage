<script>
    import { onMount } from "svelte";
    import { spring } from "svelte/motion";
    import LiquidGlass from "$lib/components/LiquidGlass.svelte";
    import { glassSettings } from "$lib/glassSettings.svelte.js";
    import { mobilePerformance } from "$lib/mobilePerformance.svelte.js";

    let {
        images = [], // Expecting array of 3 image objects: [Small, Medium, Large]
        mode = "triangle", // 'triangle' | 'spiral'
        onHoverChange = () => {},
        onScroll = () => {},
        onImageClick = () => {},
        freezeRotation = false,
        lockedHoverIndex = -1,
    } = $props();

    // Mobile detection
    let isMobile = $derived(mobilePerformance.isMobile);
    let hasTouch = $derived(mobilePerformance.hasTouch);
    let screenSize = $derived(mobilePerformance.screenSize);

    // Touch state for swipe navigation
    let touchStartX = $state(0);
    let touchStartY = $state(0);
    let touchStartTime = $state(0);

    // Configuration
    // Base radii for 5 spheres (3 main + 2 small outer) - responsive
    const DESKTOP_RADI = [86, 115, 158, 58, 58];
    const TABLET_RADI = [68, 92, 126, 46, 46];
    const MOBILE_RADI = [52, 70, 96, 36, 36];
    const SMALL_MOBILE_RADI = [42, 56, 78, 28, 28];

    // Responsive base radii based on screen size
    let BASE_RADI = $derived.by(() => {
        switch (screenSize) {
            case 'small-mobile':
                return SMALL_MOBILE_RADI;
            case 'mobile':
                return MOBILE_RADI;
            case 'tablet':
                return TABLET_RADI;
            default:
                return DESKTOP_RADI;
        }
    });

    // Scale factor for the whole group
    let scale = $state(1);

    // Rotation state
    let rotation = $state(0);

    // Hover state
    let hoveredIndex = $state(-1);
    let wasLocked = $state(false);

    // Layout measurements
    let containerEl = $state(null);
    let containerSize = $state({ width: 0, height: 0 });

    // Spring for smooth radius transitions for POSITIONS
    const springConfig = { stiffness: 0.1, damping: 0.4 };
    let radii = spring(BASE_RADI, springConfig);

    // Derived positions based on radii
    // We need to calculate circle centers such that they are mutually tangent.
    let positions = $derived.by(() => {
        const r0 = $radii[0];
        const r1 = $radii[1];
        const r2 = $radii[2];
        const r3 = $radii[3];
        const r4 = $radii[4];

        const circleIntersection = (c0, r0i, c1, r1i, prefer = "left") => {
            const dx = c1.x - c0.x;
            const dy = c1.y - c0.y;
            const d = Math.sqrt(dx * dx + dy * dy) || 1;
            const a = (r0i * r0i - r1i * r1i + d * d) / (2 * d);
            const h = Math.sqrt(Math.max(0, r0i * r0i - a * a));
            const x2 = c0.x + (a * dx) / d;
            const y2 = c0.y + (a * dy) / d;
            const rx = (-dy * h) / d;
            const ry = (dx * h) / d;
            const pA = { x: x2 + rx, y: y2 + ry };
            const pB = { x: x2 - rx, y: y2 - ry };
            if (prefer === "left") return pA.x < pB.x ? pA : pB;
            if (prefer === "right") return pA.x > pB.x ? pA : pB;
            return pA.y > pB.y ? pA : pB;
        };

        if (mode === "spiral") {
            // Spiral / Helix Mode (non-overlapping, 5 spheres)
            const gap = 18 + glassSettings.values.sphereGap;
            const y1 = 0;
            const y0 = y1 - (r0 + r1 + gap);
            const y2 = y1 + (r1 + r2 + gap);
            const y3 = y0 - (r0 + r3 + gap);
            const y4 = y2 + (r2 + r4 + gap);

            const t = (rotation * Math.PI) / 180;
            const wobble = Math.sin(t) * 22;
            const wobble2 = Math.cos(t * 0.9) * 18;

            return [
                { x: -(r0 * 0.35) + wobble, y: y0 },
                { x: r1 * 0.35 - wobble, y: y1 },
                { x: -(r2 * 0.35) + wobble2, y: y2 },
                { x: r3 * 0.6 - wobble2, y: y3 },
                { x: -r4 * 0.6 + wobble, y: y4 },
            ];
        }

        // Triangle Mode (Default)
        const gap = glassSettings.values.sphereGap;
        // Place Circle 0 at origin temporarily: (0, 0)
        // Place Circle 1 on X axis: (r0 + r1 + gap, 0)
        const p0 = { x: 0, y: 0 };
        const p1 = { x: r0 + r1 + gap, y: 0 };

        const d02 = r0 + r2 + gap;
        const d12 = r1 + r2 + gap;
        const d01 = r0 + r1 + gap; // Base distance

        // Intersection of two circles
        // x = (d01^2 - d12^2 + d02^2) / (2 * d01)
        const x2 = (d01 * d01 - d12 * d12 + d02 * d02) / (2 * d01);
        const y2 = Math.sqrt(Math.max(0, d02 * d02 - x2 * x2)); // Triangle implies positive y

        const p2 = { x: x2, y: y2 };

        // Find Centroid
        const cx = (p0.x + p1.x + p2.x) / 3;
        const cy = (p0.y + p1.y + p2.y) / 3;

        // Two outer small spheres touching the main cluster
        const p3 = circleIntersection(
            p0,
            r0 + r3 + gap,
            p2,
            r2 + r3 + gap,
            "left",
        );
        const p4 = circleIntersection(
            p1,
            r1 + r4 + gap,
            p2,
            r2 + r4 + gap,
            "right",
        );

        return [
            { x: p0.x - cx, y: p0.y - cy },
            { x: p1.x - cx, y: p1.y - cy },
            { x: p2.x - cx, y: p2.y - cy },
            { x: p3.x - cx, y: p3.y - cy },
            { x: p4.x - cx, y: p4.y - cy },
        ];
    });

    // Animation Loop
    let rafId;
    let lastTime = 0;

    function animate(time) {
        if (!lastTime) lastTime = time;
        const delta = time - lastTime;

        if (!freezeRotation) {
            const speed = mode === "spiral" ? 0.005 : 0.01;
            rotation += speed * (delta / 16);
        }

        lastTime = time;
        rafId = requestAnimationFrame(animate);
    }

    onMount(() => {
        rafId = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(rafId);
    });

    // Hover Logic
    function handleMouseEnter(i) {
        hoveredIndex = i;
        onHoverChange(true);

        const newRadii = BASE_RADI.map((r, idx) => {
            if (idx === i) return r * 1.12;
            return r * 0.92;
        });
        radii.set(newRadii);
    }

    function handleMouseLeave() {
        if (lockedHoverIndex !== -1) return;
        hoveredIndex = -1;
        onHoverChange(false);
        radii.set(BASE_RADI);
    }

    $effect(() => {
        if (lockedHoverIndex !== -1) {
            wasLocked = true;
            hoveredIndex = lockedHoverIndex;
            const lockedRadii = BASE_RADI.map((r, idx) =>
                idx === lockedHoverIndex ? r * 1.12 : r * 0.92,
            );
            radii.set(lockedRadii);
        } else if (wasLocked) {
            hoveredIndex = -1;
            onHoverChange(false);
            radii.set(BASE_RADI);
            wasLocked = false;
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

    // Update spring when BASE_RADI changes (responsive resize)
    $effect(() => {
        // Only update if not hovering
        if (hoveredIndex === -1 && lockedHoverIndex === -1) {
            radii.set(BASE_RADI);
        }
    });

    // Touch handlers for mobile swipe navigation
    function handleTouchStart(e) {
        if (e.touches.length !== 1) return;
        const touch = e.touches[0];
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        touchStartTime = Date.now();
    }

    function handleTouchMove(e) {
        // Allow default scrolling on mobile
    }

    function handleTouchEnd(e) {
        if (!touchStartX || !touchStartY) return;
        
        const touch = e.changedTouches[0];
        const deltaX = touch.clientX - touchStartX;
        const deltaY = touch.clientY - touchStartY;
        const deltaTime = Date.now() - touchStartTime;
        
        // Detect swipe (min 50px, max 300ms)
        const isSwipe = Math.abs(deltaX) > 50 && deltaTime < 300;
        const isHorizontal = Math.abs(deltaX) > Math.abs(deltaY);
        
        if (isSwipe && isHorizontal) {
            // Swipe detected - navigate images
            onScroll(deltaX > 0 ? -100 : 100); // negative = prev, positive = next
        }
        
        touchStartX = 0;
        touchStartY = 0;
        touchStartTime = 0;
    }

    // Handle tap on sphere for mobile (replaces hover)
    function handleSphereInteraction(i, event) {
        if (hasTouch) {
            // On touch devices, tap directly opens the image
            onImageClick(i);
        } else {
            // Desktop: normal click behavior
            onImageClick(i);
        }
    }

    // Mouse Edge Effect (Reactive Stroke)
    let activeMouse = $state({ x: 0, y: 0, cx: 0, cy: 0 });

    function handleMouseMove(e) {
        if (!e.currentTarget) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        activeMouse = {
            x: mouseX,
            y: mouseY,
            cx: rect.width / 2,
            cy: rect.height / 2,
        };
    }

    function getEdgeStyle(i) {
        const r = BASE_RADI[i];
        return `--mouse-x: ${r}px; --mouse-y: ${r}px;`;
    }

    function getHighlightBias(i) {
        const pos = positions[i];
        const rad = (rotation * Math.PI) / 180;
        const x = pos.x * Math.cos(rad) - pos.y * Math.sin(rad);
        const y = pos.x * Math.sin(rad) + pos.y * Math.cos(rad);
        const maxDist = 350;
        const raw = (-x + y) / maxDist;
        return Math.min(1, Math.max(0, 0.5 + raw));
    }

    let layoutScale = $derived.by(() => {
        if (!containerSize.width || !containerSize.height) return 1;

        const bounds = positions.map((pos, i) => ({
            minX: pos.x - BASE_RADI[i],
            maxX: pos.x + BASE_RADI[i],
            minY: pos.y - BASE_RADI[i],
            maxY: pos.y + BASE_RADI[i],
        }));

        const minX = Math.min(...bounds.map((b) => b.minX));
        const maxX = Math.max(...bounds.map((b) => b.maxX));
        const minY = Math.min(...bounds.map((b) => b.minY));
        const maxY = Math.max(...bounds.map((b) => b.maxY));

        const groupWidth = maxX - minX;
        const groupHeight = maxY - minY;
        const pad = 0.92;
        const scaleX = (containerSize.width * pad) / groupWidth;
        const scaleY = (containerSize.height * pad) / groupHeight;

        return Math.min(1, scaleX, scaleY);
    });

    function getTransitionDelay(i) {
        const sizeRanking = BASE_RADI.map((r, idx) => ({ idx, r }))
            .sort((a, b) => b.r - a.r)
            .map((item) => item.idx);
        const rank = sizeRanking.indexOf(i);
        return rank * 120;
    }
</script>

<div
    class="sphere-layout-container"
    class:touch-device={hasTouch}
    bind:this={containerEl}
    onwheel={(e) => {
        e.preventDefault();
        onScroll(e.deltaY);
    }}
    ontouchstart={handleTouchStart}
    ontouchmove={handleTouchMove}
    ontouchend={handleTouchEnd}
    onmousemove={handleMouseMove}
    role="presentation"
>
    <!-- Mobile swipe hint -->
    {#if hasTouch && !freezeRotation}
        <div class="mobile-hint">
            <span class="hint-text">Swipe to browse • Tap to view</span>
        </div>
    {/if}

    <!-- Centered rotating group -->
    <!-- Move up by ~15vh -->
    <div
        class="rotation-group"
        style="
            transform: translateY(calc(-4vh - 20px)) scale({layoutScale}) rotate({rotation}deg); 
        "
    >
        {#each positions as pos, i}
            <!-- Each Sphere -->
            <!-- 
                optimization: Fixed width/height to prevent Canvas resize flicker.
                Visual scaling done via transform.
             -->
            <div
                class="sphere-wrapper"
                style="
                    transform: translate({pos.x}px, {pos.y}px) translate(-50%, -50%) scale({$radii[
                    i
                ] / BASE_RADI[i]});
                    width: {BASE_RADI[i] * 2}px;
                    height: {BASE_RADI[i] * 2}px;
                  "
                onmouseenter={() => handleMouseEnter(i)}
                onmouseleave={handleMouseLeave}
                role="button"
                tabindex="0"
                onclick={() => onImageClick(i)}
                onkeydown={(e) => e.key === "Enter" && onImageClick(i)}
            >
                <div
                    class="counter-rotator"
                    style="transform: rotate({-rotation}deg);"
                >
                    {#if images[i]}
                        <div class="liquid-glass-wrapper">
                            <LiquidGlass
                                imageSrc={images[i].src}
                                isHovered={hoveredIndex === i}
                                highlightBias={getHighlightBias(i)}
                                transitionDelay={getTransitionDelay(i)}
                                baseStrength={glassSettings.values.baseStrength}
                                hoverBoost={glassSettings.values.hoverBoost}
                                innerRadius={glassSettings.values.innerRadius}
                                outerRadius={glassSettings.values.outerRadius}
                                baseDispersion={glassSettings.values
                                    .baseDispersion}
                                hoverDispersion={glassSettings.values
                                    .hoverDispersion}
                                refractionIOR_R={glassSettings.values
                                    .refractionIOR_R}
                                refractionIOR_G={glassSettings.values
                                    .refractionIOR_G}
                                refractionIOR_B={glassSettings.values
                                    .refractionIOR_B}
                                shineStrength={glassSettings.values
                                    .shineStrength}
                                lightingIntensity={glassSettings.values
                                    .lightingIntensity}
                            />
                        </div>

                        <div
                            class="edge-highlight"
                            class:is-hovered={hoveredIndex === i}
                            style={getEdgeStyle(i)}
                        ></div>
                    {/if}
                </div>
            </div>
        {/each}
    </div>
</div>

<style>
    .sphere-layout-container {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        position: relative;
    }

    .rotation-group {
        position: relative;
        width: 0;
        height: 0;
        /* Rotation handled inline */
    }

    /* Wait, inline style is easier: transform: translate(pos.x - r, ...) */

    .sphere-wrapper {
        /* Reset defaults */
        position: absolute;
        top: 0;
        left: 0;
        display: block;
        border-radius: 50%;
        /* transform handled inline */
        cursor: pointer;
    }

    .counter-rotator {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        position: relative;
        overflow: visible; /* For glow outside */
        transform-origin: center;
    }

    .liquid-glass-wrapper {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        overflow: hidden;
        box-shadow:
            0 18px 45px rgba(0, 0, 0, 0.8),
            0 0 35px rgba(0, 0, 0, 0.6),
            inset 0 12px 24px rgba(0, 0, 0, 0.35);
    }

    .edge-highlight {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        padding: 2px;
        background: radial-gradient(
                circle at 50% 50%,
                transparent 97%,
                rgba(255, 255, 255, 0.3) 98%,
                rgba(255, 255, 255, 1) 100%
            ),
            conic-gradient(
                from 225deg at 50% 50%,
                rgba(255, 255, 255, 0.6) 0deg,
                rgba(255, 255, 255, 0.45) 45deg,
                rgba(255, 255, 255, 0) 90deg,
                rgba(255, 255, 255, 0) 135deg,
                rgba(255, 255, 255, 0.45) 180deg,
                rgba(255, 255, 255, 0.6) 225deg,
                rgba(255, 255, 255, 0.45) 270deg,
                rgba(255, 255, 255, 0) 315deg,
                rgba(255, 255, 255, 0.6) 360deg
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
        opacity: 0.25;
    }

    .edge-highlight.is-hovered {
        opacity: 0.6;
        box-shadow:
            0 0 10px rgba(255, 238, 170, 0.45),
            0 0 18px rgba(255, 238, 170, 0.3);
        filter: drop-shadow(0 0 6px rgba(255, 238, 170, 0.35));
    }
</style>
