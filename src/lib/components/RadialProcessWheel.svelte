<script>
    import { onMount } from "svelte";
    import { fade, scale } from "svelte/transition";
    import { backOut } from "svelte/easing";
    import { spring } from "svelte/motion";
    import PetalGlass from "$lib/components/PetalGlass.svelte";

    let {
        onStepChange = () => {},
        initialStep = 0,
        bgColor = "#ffffff",
    } = $props();

    const processSteps = [
        {
            id: 1,
            title: "inspired sketch",
            shortTitle: "sketch",
            description: "Initial creative exploration—capturing the essence.",
            icon: "M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5",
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
            description: "Deep-dive into humanoid robotics and designs.",
            icon: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z",
            images: ["/images/projects/projects/noid/2/step2.webp"],
            bgColor: "#e8f0f5",
        },
        {
            id: 3,
            title: "requirements",
            shortTitle: "specs",
            description: "Defining functional specifications and targets.",
            icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4",
            images: ["/images/projects/projects/noid/3/step3.webp"],
            bgColor: "#f0f5e8",
        },
        {
            id: 4,
            title: "final sketches",
            shortTitle: "refine",
            description:
                "Developmental sketches evolving into finalized concepts.",
            icon: "M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z",
            images: ["/images/projects/projects/noid/4/step4.webp"],
            bgColor: "#f5f5f0",
        },
        {
            id: 5,
            title: "sculpting",
            shortTitle: "sculpt",
            description:
                "Iterating and developing the design through digital sculpting.",
            icon: "M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z",
            images: ["/images/projects/projects/noid/5/step5.webp"],
            bgColor: "#f0e8f5",
        },
        {
            id: 6,
            title: "optimizing",
            shortTitle: "optimize",
            description:
                "Optimizing the model and mechanisms for manufacturing.",
            icon: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z",
            images: ["/images/projects/projects/noid/6/step6.webp"],
            bgColor: "#e8f5f0",
        },
        {
            id: 7,
            title: "materializing",
            shortTitle: "build",
            description: "Bringing the digital model into physical reality.",
            icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
            images: ["/images/projects/projects/noid/7/step7.webp"],
            bgColor: "#f5e8e8",
        },
        {
            id: 8,
            title: "rendering",
            shortTitle: "render",
            description: "Animating and rendering the final humanoid.",
            icon: "M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z",
            images: [
                "/images/projects/projects/noid/8/step8.webp",
                "/images/projects/projects/noid/8/Obrázek1.webp",
                "/images/projects/projects/noid/8/Obrázek2.webp",
            ],
            bgColor: "#f0f0f5",
        },
    ];

    // -1 = nothing selected on initial load
    let activeStep = $state(-1);
    let controlRotation = $state(-90);
    let isDragging = $state(false);
    let isSnapping = $state(false);
    let dragStartAngle = $state(0);
    let dragStartRotation = $state(0);
    let containerRef = $state(null);
    let svgRef = $state(null);
    let showLightbox = $state(false);
    let lightboxImageIndex = $state(0);
    let sphereScale = $state(1);
    let satelliteSpheres = $state([]);
    let preloadedImages = $state(new Set());
    let innerWidth = $state(1200);
    let innerHeight = $state(800);
    let hoveredSlice = $state(-1);

    // Per-petal polygon data for WebGL glass (canvas pixel coords)
    let petalPolygons = $state(/** @type {number[][]}} */(Array(8).fill(null).map(() => [])));
    let petalCenters  = $state(/** @type {number[][]} */(Array(8).fill(null).map(() => [0, 0])));
    let petalMaxDepths = $state(/** @type {number[]} */(Array(8).fill(80)));

    // Ballooning Animation State
    let isBallooned = $state(false);
    let balloonSpring = spring(0, { stiffness: 0.05, damping: 0.6 });
    let hasSnapped = false;

    $effect(() => {
        balloonSpring.set(isBallooned ? 1 : 0);
    });

    const headerHeight = 80;
    const CX = 400,
        CY = 400;
    const PETAL_R = 350;
    const INNER_GAP = 80;
    const ICON_DIST = 420;

    // Gracefully fallback to step 0 for display when nothing is selected
    let currentStep = $derived(activeStep >= 0 ? processSteps[activeStep] : processSteps[0]);

    // Uniform scale — preserves petal shape and fills the screen as much as possible
    let isMobile = $derived(innerWidth < 600);
    let isPortrait = $derived(innerHeight > innerWidth);
    let availW = $derived(innerWidth);
    let availH = $derived(innerHeight - headerHeight);
    // On portrait mobile, allow the flower to be taller (fill vertical space),
    // constrained only by whichever axis would overflow first.
    let scaleByW = $derived((availW * (isMobile ? 0.96 : 0.88)) / 800);
    let scaleByH = $derived((availH * (isMobile ? 0.92 : 0.88)) / 800);
    let sBase = $derived(
        isMobile && isPortrait
            // Portrait mobile: fill height, but never clip the width
            ? Math.min(scaleByH, scaleByW * 1.08, 1.05)
            // Desktop / landscape: use the tighter constraint
            : Math.min(scaleByW, scaleByH, 2.0)
    );

    // Both axes use the same scale so petals stay circular/organic
    let sX = $derived(sBase * (0.35 + 0.65 * $balloonSpring));
    let sY = $derived(sBase * (0.35 + 0.65 * $balloonSpring));

    function vAngle(stepIdx) {
        const a = ((stepIdx * 45 - 90) * Math.PI) / 180;
        return (Math.atan2(sY * Math.sin(a), sX * Math.cos(a)) * 180) / Math.PI;
    }

    // ── Petal polygon sampling ─────────────────────────────────────────────────
    // Uses SVGPathElement.getPointAtLength() to sample bezier curves as polygons.
    // Returns flat [x0,y0, x1,y1,...] in canvas-local pixel space.
    function computePetalPolygons() {
        if (!svgRef || !containerRef) return;
        const containerRect = containerRef.getBoundingClientRect();
        const cCX = containerRect.left + containerRect.width  / 2;
        const cCY = containerRect.top  + containerRect.height / 2;

        const N = 28; // sample points per petal — must be ≤ MAX_POLY_VERTS (32) in shader
        const newPolygons = [];
        const newCenters  = [];
        const newMaxDepths = [];

        // Gap between petals: shrink each polygon toward its centroid by this many px
        // This creates a clean visual separation even though SVG hit paths are unchanged
        const GAP_PX = 14;

        for (let i = 0; i < 8; i++) {
            const pathD = petalPath(i);

            // Create a temporary SVG path for measurement
            const tmpPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
            tmpPath.setAttribute("d", pathD);
            svgRef.appendChild(tmpPath);
            const totalLen = tmpPath.getTotalLength();

            const rawPts = [];
            let sumX = 0, sumY = 0;

            for (let k = 0; k < N; k++) {
                const pt = tmpPath.getPointAtLength((k / N) * totalLen);
                // Transform from SVG viewBox to screen, then to canvas-local
                const sx = cCX + (pt.x - 400) * sX;
                const sy = cCY + (pt.y - 400) * sY;
                const lx = sx - containerRect.left;
                const ly = sy - containerRect.top;
                rawPts.push(lx, ly);
                sumX += lx;
                sumY += ly;
            }
            svgRef.removeChild(tmpPath);

            const cxLocal = sumX / N;
            const cyLocal = sumY / N;

            // Shrink each vertex toward centroid to create a clean gap
            const pts = [];
            for (let k = 0; k < N; k++) {
                const dx = rawPts[k * 2]     - cxLocal;
                const dy = rawPts[k * 2 + 1] - cyLocal;
                const len = Math.sqrt(dx * dx + dy * dy);
                const shrink = len > GAP_PX + 0.5 ? (len - GAP_PX) / len : 0;
                pts.push(cxLocal + dx * shrink, cyLocal + dy * shrink);
            }

            newPolygons.push(pts);
            newCenters.push([cxLocal, cyLocal]);

            // maxDepth: half of the petal's inscribed width after shrinking
            const petalLen = (PETAL_R - INNER_GAP) * sX;
            const petalWidth = petalLen * 0.36;
            newMaxDepths.push(Math.max(20, petalWidth * 0.5 - GAP_PX));
        }

        petalPolygons  = newPolygons;
        petalCenters   = newCenters;
        petalMaxDepths = newMaxDepths;
    }

    // Recompute whenever scale or container changes
    $effect(() => {
        const _ = { sX, sY };
        if (svgRef && containerRef) {
            requestAnimationFrame(computePetalPolygons);
        }
    });

    function stepFromAngle(angleDeg) {
        let best = 0,
            minD = Infinity;
        for (let i = 0; i < 8; i++) {
            let d = angleDeg - vAngle(i);
            while (d > 180) d -= 360;
            while (d < -180) d += 360;
            if (Math.abs(d) < minD) {
                minD = Math.abs(d);
                best = i;
            }
        }
        return best;
    }

    $effect(() => {
        if (typeof window !== "undefined") {
            processSteps.forEach((s) =>
                s.images.forEach((src) => {
                    if (!preloadedImages.has(src)) {
                        const img = new Image();
                        img.src = src;
                        img.onload = () => {
                            preloadedImages.add(src);
                            preloadedImages = new Set(preloadedImages);
                        };
                    }
                }),
            );
        }
    });

    $effect(() => {
        // Don't fire callback until user has actually selected a step
        if (activeStep >= 0) {
            onStepChange(activeStep, processSteps[activeStep]);
        }
    });

    function getAngle(e, el) {
        const r = el.getBoundingClientRect();
        const x = (e.clientX || e.touches?.[0]?.clientX) - r.left - r.width / 2;
        const y = (e.clientY || e.touches?.[0]?.clientY) - r.top - r.height / 2;
        return (Math.atan2(y, x) * 180) / Math.PI;
    }

    function handleDragStart(e) {
        if (showLightbox) return;
        isDragging = true;
        isSnapping = false;
        if (containerRef) {
            dragStartAngle = getAngle(e, containerRef);
            dragStartRotation = controlRotation;
        }
        e.preventDefault();
    }

    function handleDragMove(e) {
        if (!isDragging || !containerRef) return;
        let diff = getAngle(e, containerRef) - dragStartAngle;
        if (diff > 180) diff -= 360;
        if (diff < -180) diff += 360;
        controlRotation = dragStartRotation + diff;
        activeStep = stepFromAngle(controlRotation);
        e.preventDefault();
    }

    function handleDragEnd() {
        if (!isDragging) return;
        isDragging = false;
        snapTo(activeStep);
    }

    function snapTo(idx) {
        const target = vAngle(idx);
        let diff = target - controlRotation;
        while (diff > 180) diff -= 360;
        while (diff < -180) diff += 360;
        isSnapping = true;
        controlRotation += diff;
        setTimeout(() => {
            isSnapping = false;
        }, 450);
    }

    function handleSliceClick(index) {
        if (showLightbox) return;
        activeStep = index;
        snapTo(index);
    }

    function handleOffsetClick(e) {
        e.stopPropagation();
        if (showLightbox) return;
        // If nothing selected yet, start from 0; otherwise advance
        activeStep = activeStep < 0 ? 0 : (activeStep + 1) % 8;
        snapTo(activeStep);
    }

    function handleCenterClick(e) {
        e.stopPropagation();
        openLightbox();
    }

    // ─── ROSE PETAL PATH ───
    // Creates wide, rounded petals like in the reference flower image.
    // Each petal is a rounded leaf shape: narrow at the base (near center),
    // swells into a wide rounded lobe, then comes to a soft rounded tip.
    function petalPath(i) {
        const centerDeg = i * 45 - 90;
        const centerRad = (centerDeg * Math.PI) / 180;

        // Axis direction (radial from center)
        const ax = Math.cos(centerRad);
        const ay = Math.sin(centerRad);
        // Perpendicular direction
        const px = -ay;
        const py = ax;

        const length = PETAL_R - INNER_GAP; // total petal length along axis

        // Key distances along the petal axis (as fractions of length)
        const baseD = INNER_GAP; // where petal starts
        const bulgeD = INNER_GAP + length * 0.5; // widest point
        const tipD = PETAL_R; // tip of petal

        // Width at key points (half-width, perpendicular to axis)
        const baseW = length * 0.1; // narrow at base
        const bulgeW = length * (0.1 + 0.26 * $balloonSpring); // animates from narrow to wide rounded lobes
        const tipW = length * 0.02; // almost closed at tip (rounded)

        // Base point
        const bx = CX + baseD * ax;
        const by = CY + baseD * ay;

        // Tip point
        const tx = CX + tipD * ax;
        const ty = CY + tipD * ay;

        // Left side points
        const bL = { x: bx + baseW * px, y: by + baseW * py }; // base left
        const mL = {
            x: CX + bulgeD * ax + bulgeW * px,
            y: CY + bulgeD * ay + bulgeW * py,
        }; // max width left

        // Right side points
        const bR = { x: bx - baseW * px, y: by - baseW * py }; // base right
        const mR = {
            x: CX + bulgeD * ax - bulgeW * px,
            y: CY + bulgeD * ay - bulgeW * py,
        }; // max width right

        // Control points for smooth, round curves
        // Left side: base → bulge
        const lcp1 = {
            x: bL.x + length * 0.15 * ax + bulgeW * 0.6 * px,
            y: bL.y + length * 0.15 * ay + bulgeW * 0.6 * py,
        };
        const lcp2 = {
            x: mL.x - length * 0.2 * ax,
            y: mL.y - length * 0.2 * ay,
        };

        // Left side: bulge → tip
        const lcp3 = {
            x: mL.x + length * 0.22 * ax,
            y: mL.y + length * 0.22 * ay,
        };
        const lcp4 = {
            x: tx + bulgeW * 0.25 * px - length * 0.05 * ax,
            y: ty + bulgeW * 0.25 * py - length * 0.05 * ay,
        };

        // Right side: tip → bulge
        const rcp1 = {
            x: tx - bulgeW * 0.25 * px - length * 0.05 * ax,
            y: ty - bulgeW * 0.25 * py - length * 0.05 * ay,
        };
        const rcp2 = {
            x: mR.x + length * 0.22 * ax,
            y: mR.y + length * 0.22 * ay,
        };

        // Right side: bulge → base
        const rcp3 = {
            x: mR.x - length * 0.2 * ax,
            y: mR.y - length * 0.2 * ay,
        };
        const rcp4 = {
            x: bR.x + length * 0.15 * ax - bulgeW * 0.6 * px,
            y: bR.y + length * 0.15 * ay - bulgeW * 0.6 * py,
        };

        return [
            `M ${bL.x} ${bL.y}`,
            // Left edge: base → widest point
            `C ${lcp1.x} ${lcp1.y}, ${lcp2.x} ${lcp2.y}, ${mL.x} ${mL.y}`,
            // Left edge: widest → tip (rounded outer edge)
            `C ${lcp3.x} ${lcp3.y}, ${lcp4.x} ${lcp4.y}, ${tx} ${ty}`,
            // Right edge: tip → widest (mirror)
            `C ${rcp1.x} ${rcp1.y}, ${rcp2.x} ${rcp2.y}, ${mR.x} ${mR.y}`,
            // Right edge: widest → base
            `C ${rcp3.x} ${rcp3.y}, ${rcp4.x} ${rcp4.y}, ${bR.x} ${bR.y}`,
            // Close at base with a small arc for rounded base
            `A ${baseW} ${baseW} 0 0 1 ${bL.x} ${bL.y}`,
            `Z`,
        ].join(" ");
    }

    // Image transform: position image at petal center, square dimensions
    function getImageTransform(i) {
        const centerRad = ((i * 45 - 90) * Math.PI) / 180;
        const imgDist = INNER_GAP + (PETAL_R - INNER_GAP) * 0.48;
        const imgCX = CX + imgDist * Math.cos(centerRad);
        const imgCY = CY + imgDist * Math.sin(centerRad);
        const imgSize = PETAL_R * 0.95;
        return {
            x: imgCX - imgSize / 2,
            y: imgCY - imgSize / 2,
            w: imgSize,
            h: imgSize,
        };
    }

    function getGlassGradientAngle(i) {
        return i * 45 - 90;
    }

    // Lightbox
    function openLightbox() {
        lightboxImageIndex = 0;
        const n = Math.min(currentStep.images.length - 1, 5),
            sats = [];
        for (let j = 0; j < n; j++) {
            const a = (j / n) * Math.PI * 2 - Math.PI / 2,
                r = 180 + Math.random() * 40;
            sats.push({
                x: Math.cos(a) * r,
                y: Math.sin(a) * r,
                size: 60 + Math.random() * 40,
                delay: j * 80,
                imageIndex: j + 1,
            });
        }
        satelliteSpheres = sats;
        sphereScale = 0;
        setTimeout(() => {
            showLightbox = true;
            setTimeout(() => {
                sphereScale = 1;
            }, 50);
        }, 300);
    }
    function closeLightbox() {
        sphereScale = 0;
        setTimeout(() => {
            showLightbox = false;
            satelliteSpheres = [];
            setTimeout(() => {
                sphereScale = 1;
            }, 50);
        }, 300);
    }
    function handleKey(e) {
        if (!showLightbox) return;
        if (e.key === "Escape") closeLightbox();
        else if (e.key === "ArrowLeft")
            lightboxImageIndex = Math.max(0, lightboxImageIndex - 1);
        else if (e.key === "ArrowRight")
            lightboxImageIndex = Math.min(
                currentStep.images.length - 1,
                lightboxImageIndex + 1,
            );
    }

    onMount(() => {
        if (initialStep > 0 && initialStep < 8) {
            activeStep = initialStep;
        }
        requestAnimationFrame(() => {
            controlRotation = vAngle(activeStep);
        });
        window.addEventListener("keydown", handleKey);

        let observer;
        if (containerRef) {
            observer = new IntersectionObserver(
                (entries) => {
                    const entry = entries[0];
                    if (entry.isIntersecting && !hasSnapped) {
                        isBallooned = true;
                        hasSnapped = true;
                        containerRef.scrollIntoView({
                            behavior: "smooth",
                            block: "center",
                        });
                        // Wait for the balloon spring to fully settle before sampling
                        // Spring (stiffness 0.05, damping 0.6) takes ~1.8s
                        setTimeout(computePetalPolygons, 2000);
                        setTimeout(computePetalPolygons, 3500); // fallback recompute
                    }
                },
                { threshold: 0.3 },
            );
            observer.observe(containerRef);
        }

        // Also recompute on window resize
        const onResize = () => requestAnimationFrame(computePetalPolygons);
        window.addEventListener("resize", onResize);

        return () => {
            window.removeEventListener("keydown", handleKey);
            window.removeEventListener("resize", onResize);
            if (observer) observer.disconnect();
        };
    });
</script>

<svelte:window bind:innerWidth bind:innerHeight />

<div
    class="container"
    bind:this={containerRef}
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
    <!-- Elliptical flower wrapper -->
    <div class="pie-wrap" style:transform="scale({sX},{sY})">
        <!-- Shadow behind the flower -->
        <div class="flower-shadow"></div>

        <svg viewBox="0 0 800 800" class="pie-svg" bind:this={svgRef}>
            <!-- No defs needed — all glass rendering is done by WebGL canvases outside this SVG -->

            {#each processSteps as step, i}
                {@const isActive = i === activeStep}
                {@const isHovered = i === hoveredSlice}
                <!-- svelte-ignore a11y_click_events_have_key_events -->
                <!-- svelte-ignore a11y_no_static_element_interactions -->
                <!-- svelte-ignore a11y_interactive_supports_focus -->
                <g
                    role="button"
                    class="petal-group"
                    class:active={isActive}
                    class:hovered={isHovered}
                    onclick={() => handleSliceClick(i)}
                    onmouseenter={() => (hoveredSlice = i)}
                    onmouseleave={() => (hoveredSlice = -1)}
                    style="cursor:pointer"
                >
                    <!-- Hit-test path only — transparent, no fill, just for pointer events -->
                    <path
                        d={petalPath(i)}
                        fill="rgba(0,0,0,0)"
                        stroke="none"
                    />
                </g>
            {/each}
        </svg>
    </div>

    <!-- WebGL liquid glass canvases — one per petal, stacked full-container -->
    {#each processSteps as step, i}
        <PetalGlass
            imageSrc={step.images[0]}
            isHovered={hoveredSlice === i}
            isActive={i === activeStep}
            petalIndex={i}
            polygonVertices={petalPolygons[i] ?? []}
            cellCenter={petalCenters[i] ?? [0, 0]}
            maxDepth={petalMaxDepths[i] ?? 80}
        />
    {/each}

    <!-- Sphere center control —— no outer dial, just the handle and center button -->
    <div
        class="ctrl"
        class:snapping={isSnapping}
        style:transform="rotate({controlRotation}deg)"
    >
        <div class="dial">
            <button
                class="handle"
                style:transform="translateX(168px)"
                onclick={handleOffsetClick}
                aria-label="Next step"
            >
                <div class="handle-dot"></div>
            </button>
            <button
                class="cbtn"
                style:transform="rotate({-controlRotation}deg)"
                onclick={handleCenterClick}
                aria-label="View details"
            >
                <div class="cbtn-highlight"></div>
                {#key currentStep.id}
                    <svg
                        class="cbtn-icon"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.5"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        in:scale={{ duration: 300, start: 0.5 }}
                        out:scale={{ duration: 300, start: 0.5 }}
                    >
                        <path d={currentStep.icon} />
                    </svg>
                {/key}
            </button>
        </div>
    </div>
</div>

{#if showLightbox}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
        class="lb-bg"
        onclick={closeLightbox}
        transition:fade={{ duration: 300 }}
    >
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="lb-content" onclick={(e) => e.stopPropagation()}>
            <button class="lb-back" onclick={closeLightbox}>
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"><path d="M19 12H5m7-7l-7 7 7 7" /></svg
                >
                <span>back</span>
            </button>
            <h2 class="lb-title">{currentStep.title}</h2>
            <div
                class="lb-sphere"
                style:transform="scale({sphereScale})"
                transition:scale={{ duration: 400, easing: backOut }}
            >
                <img
                    src={currentStep.images[lightboxImageIndex]}
                    alt={currentStep.title}
                    class="lb-img"
                />
            </div>
            {#each satelliteSpheres as sat, si}
                {#if currentStep.images[sat.imageIndex]}
                    <button
                        class="lb-sat"
                        style:--x="{sat.x}px"
                        style:--y="{sat.y}px"
                        style:--size="{sat.size}px"
                        onclick={() => {
                            lightboxImageIndex = sat.imageIndex;
                        }}
                        transition:scale={{
                            duration: 300,
                            delay: sat.delay,
                            easing: backOut,
                        }}
                    >
                        <img src={currentStep.images[sat.imageIndex]} alt="" />
                    </button>
                {/if}
            {/each}
            <p class="lb-desc">{currentStep.description}</p>
        </div>
    </div>
{/if}

<style>
    .container {
        position: relative;
        width: 100%;
        /* dvh = dynamic viewport height (excludes mobile browser chrome) */
        height: calc(100dvh - 80px);
        min-height: 400px;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: visible;
        cursor: grab;
        user-select: none;
    }
    .container:active {
        cursor: grabbing;
    }

    .pie-wrap {
        position: absolute;
        width: 800px;
        height: 800px;
        pointer-events: none;
        overflow: visible;
    }

    .flower-shadow {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 740px;
        height: 740px;
        transform: translate(-50%, -50%);
        border-radius: 50%;
        background: radial-gradient(
            ellipse at center,
            rgba(0, 0, 0, 0.14) 0%,
            rgba(0, 0, 0, 0.08) 35%,
            rgba(0, 0, 0, 0.03) 60%,
            transparent 100%
        );
        pointer-events: none;
        z-index: 0;
        filter: blur(20px);
    }

    .pie-svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: all;
        overflow: visible;
        /* SVG must be on top of WebGL canvases so transparent hit-test paths catch events */
        z-index: 3;
    }
    .pie-svg g {
        pointer-events: all;
    }

    .petal-group {
        /* No visual styling — just an invisible hit-test target */
        cursor: pointer;
    }

    .ctrl {
        position: absolute;
        top: 50%;
        left: 50%;
        width: 0;
        height: 0;
        z-index: 10;
    }
    .ctrl.snapping {
        transition: transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
    }

    .dial {
        position: absolute;
        /* Transparent — just a container for the handle and center button */
        width: 280px;
        height: 280px;
        transform: translate(-50%, -50%);
        border-radius: 50%;
        background: transparent;
        overflow: visible;
    }

    .handle {
        position: absolute;
        top: 50%;
        left: 50%;
        margin: -14px;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background: radial-gradient(circle at 35% 30%, #fff 0%, #e0e0e0 100%);
        border: 1px solid rgba(0, 0, 0, 0.08);
        box-shadow:
            0 3px 10px rgba(0, 0, 0, 0.2),
            inset 0 1px 4px rgba(255, 255, 255, 0.8);
        cursor: pointer;
        z-index: 5;
    }
    .handle-dot {
        position: absolute;
        top: 3px;
        left: 3px;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: radial-gradient(
            circle at 40% 35%,
            rgba(255, 255, 255, 0.95),
            transparent 70%
        );
    }

    .cbtn {
        position: absolute;
        top: 50%;
        left: 50%;
        width: 130px;
        height: 130px;
        margin: -65px;
        border-radius: 50%;
        border: none;
        background: radial-gradient(
            circle at 40% 35%,
            #444 0%,
            #1a1a1a 45%,
            #000 100%
        );
        color: #fff;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow:
            0 6px 24px rgba(0, 0, 0, 0.35),
            0 2px 6px rgba(0, 0, 0, 0.2),
            inset 0 -2px 8px rgba(0, 0, 0, 0.3),
            inset 0 2px 10px rgba(255, 255, 255, 0.08);
        z-index: 20;
        overflow: hidden;
    }
    .cbtn-highlight {
        position: absolute;
        top: 6%;
        left: 18%;
        width: 50%;
        height: 35%;
        border-radius: 50%;
        background: radial-gradient(
            ellipse at 50% 40%,
            rgba(255, 255, 255, 0.18) 0%,
            rgba(255, 255, 255, 0.04) 60%,
            transparent 100%
        );
        pointer-events: none;
    }
    .cbtn-icon {
        position: absolute;
        width: 38px;
        height: 38px;
        color: rgba(255, 255, 255, 0.9);
        z-index: 10;
        filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.35));
    }

    .lb-bg {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.9);
        z-index: 5000;
        display: flex;
        align-items: center;
        justify-content: center;
    }
    .lb-content {
        position: relative;
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
    }
    .lb-back {
        position: absolute;
        top: 24px;
        left: 24px;
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.2);
        padding: 10px 20px;
        border-radius: 50px;
        color: #fff;
        display: flex;
        gap: 8px;
        cursor: pointer;
    }
    .lb-back svg {
        width: 20px;
    }
    .lb-title {
        color: #fff;
        font-family: "Italiana", serif;
        font-size: 2.5rem;
        position: absolute;
        top: 80px;
    }
    .lb-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        border-radius: 50%;
    }
    .lb-sphere {
        width: 500px;
        height: 500px;
        border-radius: 50%;
        overflow: hidden;
        box-shadow: 0 20px 80px black;
    }
    .lb-sat {
        position: absolute;
        top: 50%;
        left: 50%;
        margin-left: calc(var(--x) - var(--size) / 2);
        margin-top: calc(var(--y) - var(--size) / 2);
        width: var(--size);
        height: var(--size);
        border-radius: 50%;
        overflow: hidden;
        border: none;
        padding: 0;
        background: none;
        cursor: pointer;
    }
    .lb-sat img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }
    .lb-desc {
        color: #ccc;
        position: absolute;
        bottom: 60px;
        max-width: 600px;
        text-align: center;
    }

    @media (max-width: 850px) {
        .dial {
            width: 190px;
            height: 190px;
        }
        .cbtn {
            width: 90px;
            height: 90px;
            margin: -45px;
        }
        .cbtn svg {
            width: 26px;
            height: 26px;
        }
        /* Handle offset is controlled by inline style:transform="translateX({n}px)" */
        /* The 168px value in the template is tuned for full-size; mobile scaling
           is handled by the overall sX/sY transforms on .pie-wrap */
    }

    @media (max-width: 480px) {
        .cbtn {
            width: 72px;
            height: 72px;
            margin: -36px;
        }
        .cbtn-icon {
            width: 28px;
            height: 28px;
        }
    }
</style>
