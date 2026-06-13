<script>
    import LiquidGlass from "./LiquidGlass.svelte";
    import { glassSettings } from "$lib/glassSettings.svelte.js";
    import { fade } from "svelte/transition";

    let { onStepChange, onCylinderClick } = $props();

    // ── Data ──────────────────────────────────────────────────────────────
    const processSteps = [
        {
            id: 1,
            title: "inspired sketch",
            shortTitle: "sketch",
            description: "Initial creative exploration—capturing the essence.",
            images: [
                "/images/projects/projects/noid/1/step1.webp",
                "/images/projects/projects/noid/1/RobotPoseFirst.webp",
            ],
            bgColor: "#f5f0eb",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" stroke-linecap="round" stroke-linejoin="round"/></svg>`
        },
        {
            id: 2,
            title: "research",
            shortTitle: "research",
            description: "Deep-dive into humanoid robotics and designs.",
            images: ["/images/projects/projects/noid/2/step2.webp"],
            bgColor: "#e8f0f5",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8" stroke-linecap="round" stroke-linejoin="round"/><path d="m21 21-4.3-4.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`
        },
        {
            id: 3,
            title: "requirements",
            shortTitle: "specs",
            description: "Defining functional specifications and targets.",
            images: ["/images/projects/projects/noid/3/step3.webp"],
            bgColor: "#f0f5e8",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect width="18" height="18" x="3" y="3" rx="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 12h6M9 16h6M9 8h6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
        },
        {
            id: 4,
            title: "final sketches",
            shortTitle: "refine",
            description:
                "Developmental sketches evolving into finalized concepts.",
            images: ["/images/projects/projects/noid/4/step4.webp"],
            bgColor: "#f5f5f0",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275Z" stroke-linecap="round" stroke-linejoin="round"/></svg>`
        },
        {
            id: 5,
            title: "sculpting",
            shortTitle: "sculpt",
            description:
                "Iterating and developing the design through digital sculpting.",
            images: ["/images/projects/projects/noid/5/step5.webp"],
            bgColor: "#f0e8f5",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.27 6.96 12 12.01l8.73-5.05M12 22.08V12" stroke-linecap="round" stroke-linejoin="round"/></svg>`
        },
        {
            id: 6,
            title: "optimizing",
            shortTitle: "optimize",
            description:
                "Optimizing the model and mechanisms for manufacturing.",
            images: ["/images/projects/projects/noid/6/step6.webp"],
            bgColor: "#e8f5f0",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M16 18a4 4 0 0 0-8 0" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 2v3M12 15v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`
        },
        {
            id: 7,
            title: "materializing",
            shortTitle: "build",
            description: "Bringing the digital model into physical reality.",
            images: ["/images/projects/projects/noid/7/step7.webp"],
            bgColor: "#f5e8e8",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4.5 16.5c-1.5 1.26-2.5 3.19-2.5 5.5h20c0-2.31-1-4.24-2.5-5.5M12 2v12M12 14l4-4M12 14l-4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
        },
        {
            id: 8,
            title: "rendering",
            shortTitle: "render",
            description: "Animating and rendering the final humanoid.",
            images: [
                "/images/projects/projects/noid/8/step8.webp",
                "/images/projects/projects/noid/8/Obrázek1.webp",
                "/images/projects/projects/noid/8/Obrázek2.webp",
            ],
            bgColor: "#f0f0f5",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 3v1M12 20v1M3 12h1M20 12h1M18.364 5.636l-.707.707M6.343 17.657l-.707.707M5.636 5.636l.707.707M17.657 17.657l.707-.707" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
        },
    ];

    const N = processSteps.length;

    // ── Container sizing ────────────────────────────────────────────────
    let isMobile = $state(false);
    let innerWidth = $state(1200);

    // Cylinder dimensions - reduced by 50% for high elegance and compact layout
    let CYL_DIAMETER = $derived(
        isMobile
            ? Math.max(150, Math.min(innerWidth * 0.65, 350)) 
            : Math.max(180, Math.min(innerWidth * 0.20, 280)),
    );
    let CYL_HEIGHT = $derived(CYL_DIAMETER * 1.5);
    let CYL_RADIUS = $derived(CYL_DIAMETER / 2);

    // ── Interaction state ───────────────────────────────────────────────
    let hoveredIdx = $state(-1);
    let selectedIdx = $state(-1);
    
    let itemRefs = $state(Array(N).fill(null));
    let itemScales = $state(Array(N).fill(1));
    let showBottomGradient = $state(false);

    // Coordinates for floating tooltip
    let mouseX = $state(0);
    let mouseY = $state(0);

    // Dynamic top coordinate for sticky text centering
    let activeTextY = $state(250);

    $effect(() => {
        if (typeof window !== "undefined") {
            const update = () => {
                innerWidth = window.innerWidth;
                isMobile =
                    "ontouchstart" in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 850;
            };
            update();
            window.addEventListener("resize", update);

            let ticking = false;
            const handleScroll = () => {
                if (!ticking) {
                    requestAnimationFrame(() => {
                        if (window.scrollY < 80) {
                            if (selectedIdx !== -1 && hoveredIdx === -1) {
                                selectedIdx = -1;
                            }
                            ticking = false;
                            return;
                        }

                        const centerY = window.innerHeight / 2;
                        let closestIdx = -1;
                        let minDistance = Infinity;
 
                        const navWrap = document.querySelector('.cyl-nav-wrap');
                        if (navWrap) {
                            const navRect = navWrap.getBoundingClientRect();
                            showBottomGradient = navRect.top < window.innerHeight && navRect.bottom > 0;
                        }

                        itemRefs.forEach((ref, idx) => {
                            if (ref) {
                                const rect = ref.getBoundingClientRect();
                                const itemCenter = rect.top + rect.height / 2;
                                const dist = Math.abs(itemCenter - centerY);
                                
                                // Quadrant scaling: 25-75% viewport
                                const viewportPct = itemCenter / window.innerHeight;
                                let scale = 1;
                                if (viewportPct < 0.25) {
                                    scale = 0.5 + 0.5 * (viewportPct / 0.25);
                                } else if (viewportPct > 0.75) {
                                    scale = 1.0 - 0.5 * ((viewportPct - 0.75) / 0.25);
                                }
                                itemScales[idx] = Math.max(0.5, Math.min(1, scale));

                                if (dist < minDistance && dist < window.innerHeight * 0.4) {
                                    minDistance = dist;
                                    closestIdx = idx;
                                }
                            }
                        });

                        if (hoveredIdx === -1) {
                            if (selectedIdx !== closestIdx) {
                                selectedIdx = closestIdx;
                                if (closestIdx !== -1 && onStepChange) {
                                    onStepChange(closestIdx, processSteps[closestIdx]);
                                }
                            }
                        }
                        ticking = false;
                    });
                    ticking = true;
                }
            };

            window.addEventListener("scroll", handleScroll, { passive: true });
            setTimeout(handleScroll, 100);

            // Track cursor position when hovering to display cursor text tooltip
            const handleGlobalMouseMove = (e) => {
                if (hoveredIdx !== -1) {
                    mouseX = e.clientX;
                    mouseY = e.clientY;
                }
            };
            window.addEventListener("mousemove", handleGlobalMouseMove);

            return () => {
                window.removeEventListener("resize", update);
                window.removeEventListener("scroll", handleScroll);
                window.removeEventListener("mousemove", handleGlobalMouseMove);
            };
        }
    });

    let activeIdx = $derived(
        hoveredIdx !== -1 ? hoveredIdx : selectedIdx
    );

    // Track active cylinder position and calculate target Y for the central text
    $effect(() => {
        // Read innerWidth to trigger recalculation on window resize
        const _trigger = innerWidth;
        if (activeIdx !== -1 && itemRefs[activeIdx] && typeof window !== "undefined") {
            const activeEl = itemRefs[activeIdx];
            const parentEl = activeEl.closest('.desktop-layout');
            if (parentEl) {
                const activeRect = activeEl.getBoundingClientRect();
                const parentRect = parentEl.getBoundingClientRect();
                const y = (activeRect.top - parentRect.top) + (activeRect.height * 0.25);
                activeTextY = y;
            }
        }
    });

    // ── Handlers ────────────────────────────────────────────────────────
    function handleCylinderInteraction(i) {
        if (onStepChange) onStepChange(i, processSteps[i]);

        if (isMobile) {
            selectedIdx = i;
            if (onCylinderClick) {
                onCylinderClick(i, processSteps[i]);
            }
        } else {
            if (onCylinderClick) onCylinderClick(i, processSteps[i]);
        }
    }

    function handleHover(i) {
        hoveredIdx = i;
        if (!isMobile && onStepChange) onStepChange(i, processSteps[i]);
    }

    function handleHoverEnd() {
        hoveredIdx = -1;
    }
</script>

{#snippet cylinderScene(step, i, colType)}
    {@const isHov = hoveredIdx === i}
    {@const isSel = selectedIdx === i}
    {@const isActive = isHov || isSel}
    {@const yOffset = (isActive ? -15 : 0)}
    {@const rotZ = colType === 'left' ? 30 : colType === 'right' ? -30 : 30}
    {@const finalLightOp = 0.4}
    {@const scaleVal = isActive ? 1 : 0.6}

    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
        class="cylinder-scene"
        class:dimmed={hoveredIdx !== -1 && hoveredIdx !== i}
        data-idx={i}
        bind:this={itemRefs[i]}
        onmouseenter={() => handleHover(i)}
        onmouseleave={handleHoverEnd}
        onclick={() => handleCylinderInteraction(i)}
        style="--cyl-diam: {CYL_DIAMETER}px; --cyl-height: {CYL_HEIGHT}px; --rot-z-back: {-rotZ}deg"
    >
        {#if !isMobile}
            <div 
                class="cylinder-text-outer" 
                class:left={colType === 'left'} 
                class:right={colType === 'right'} 
                class:active={isActive}
            >
                <div class="text-content-inner">
                    {#if colType === 'left'}
                        <div class="shape-right"></div>
                    {:else if colType === 'right'}
                        <div class="shape-left"></div>
                    {/if}
                    <div class="title-wrap">
                        {#if colType === 'right'}
                            <span class="inline-icon">{@html step.icon}</span>
                        {/if}
                        <h4 class="step-title">{step.title}</h4>
                        {#if colType === 'left'}
                            <span class="inline-icon">{@html step.icon}</span>
                        {/if}
                    </div>
                    <p class="step-desc desktop-desc">{step.description}</p>
                </div>
            </div>
        {/if}
        <div class="scene-inner" style:transform="rotateZ({rotZ}deg) rotateX(-50deg) scale({itemScales[i]})">
            <div class="cylinder" class:active={isActive} style:transform="translate3d(0, {yOffset}px, 0)">
                <div class="cyl-body" style:transform-style="preserve-3d">
                    <!-- HOVER PIE PROJECTION (Sibling rendered underneath) -->
                    <div 
                        class="hover-pie-outer" 
                        style:opacity={isActive ? 0.95 : 0}
                        style:left="-300px"
                        style:top="-300px"
                        style:transform="rotateX(90deg) rotateZ({-rotZ}deg) translateZ({CYL_HEIGHT / 2 - 1}px) scale({scaleVal})"
                        style:filter="blur({isActive ? 1 : 12}px)"
                        style:mask-image="radial-gradient(circle, #000 0%, #000 15%, transparent 50%)"
                        style:-webkit-mask-image="radial-gradient(circle, #000 0%, #000 15%, transparent 50%)"
                    >
                        <div 
                            class="hover-pie-inner" 
                            style:background-image="url('/images/projects/projects/noid/noid_pie_texture.png')"
                            style:background-size="cover"
                        ></div>
                    </div>

                    <!-- TOP FACE -->
                    <div
                        class="cyl-top"
                        style:width="{CYL_DIAMETER}px"
                        style:height="{CYL_DIAMETER}px"
                        style:left="{-CYL_RADIUS}px"
                        style:top="{-CYL_RADIUS}px"
                        style:transform="rotateX(90deg) rotateZ({-rotZ}deg) translateZ({CYL_HEIGHT / 2}px)"
                    >
                        <div class="top-glass">
                            <LiquidGlass
                                imageSrc={step.images[0]}
                                isHovered={isActive}
                                shapeMode="circle"
                                maskRadius={0.5}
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
                            />
                        </div>
                        <svg viewBox="0 0 100 100" class="top-svg">
                            <text x="50" y="50" class="glow-text" class:active={isActive}>{step.id}</text>
                        </svg>
                    </div>

                    <!-- FAKE CYLINDER BODY -->
                    <div
                        class="cyl-fake-body"
                        style:width="{CYL_DIAMETER}px"
                        style:height="{CYL_HEIGHT + CYL_RADIUS}px"
                        style:left="{-CYL_RADIUS}px"
                        style:top="{-CYL_HEIGHT / 2}px"
                        style:border-bottom-left-radius="{CYL_RADIUS}px"
                        style:border-bottom-right-radius="{CYL_RADIUS}px"
                    >
                        <div class="fake-body-bg" style:background-image="url({step.images[0]})"></div>
                        <div class="fake-body-overlay"></div>
                        <div class="fake-body-center-light" style:--light-pos="50%" style:--light-op={finalLightOp}></div>
                        <div class="fake-body-glass"></div>
                        <div class="fake-body-color"></div>
                    </div>
                </div>
            </div>
        </div>
    </div>
{/snippet}

<div class="cyl-nav-wrap">
    {#if !isMobile}
        <!-- Desktop Grid Layout -->
        <div class="desktop-layout">
            <div class="col-left">
                {#each processSteps.filter((_, i) => i % 2 === 0) as step}
                    {@render cylinderScene(step, step.id - 1, 'left')}
                {/each}
            </div>
            
            <div class="col-right">
                {#each processSteps.filter((_, i) => i % 2 === 1) as step}
                    {@render cylinderScene(step, step.id - 1, 'right')}
                {/each}
            </div>
        </div>
    {:else}
        <!-- Mobile Layout -->
        <div class="mobile-layout">
            {#each processSteps as step, idx}
                <div class="mobile-row">
                    <div class="mobile-cyl">
                        {@render cylinderScene(step, idx, 'left')}
                    </div>
                    <div class="mobile-text" class:active={activeIdx === idx}>
                        <div class="mobile-icon-title">
                            {@html step.icon}
                            <h5>{step.title}</h5>
                        </div>
                        <p class="step-desc">{step.description}</p>
                    </div>
                </div>
            {/each}
        </div>
    {/if}
    
    <!-- Bottom Edge Gradient -->
    <div class="bottom-edge-gradient" class:active={showBottomGradient}></div>


</div>

<style>
    :root {
        --textbox-width: 320px;
    }

    .cyl-nav-wrap {
        position: relative;
        width: 100%;
        min-height: 100vh;
        padding-top: 80px;
        padding-bottom: 120px;
        overflow: hidden;
    }

    /* ── Desktop Layout ── */
    .desktop-layout {
        display: flex;
        flex-direction: row;
        justify-content: center;
        align-items: flex-start;
        /* Increased gap since we removed the center column */
        gap: calc(var(--textbox-width) * 1.375);
        width: 100%;
        margin: 0 auto;
        padding: 0 20px;
        box-sizing: border-box;
    }
 
    .col-left {
        display: flex;
        flex-direction: column;
        gap: 90px;
        z-index: 2;
    }
    
    .col-right {
        display: flex;
        flex-direction: column;
        gap: 90px;
        z-index: 2;
        margin-top: 145px; 
    }

    .title-wrap {
        display: block;
        margin-bottom: 6px;
    }

    .step-title {
        display: inline;
        font-family: "Italiana", serif;
        font-size: 1.2rem;
        font-weight: 600;
        color: #111;
        text-transform: lowercase;
    }

    .inline-icon {
        display: inline-flex;
        vertical-align: middle;
        margin: 0 8px;
        color: rgba(0, 0, 0, 0.45);
        transform: scale(1.5);
    }

    .inline-icon :global(.step-icon) {
        width: 24px;
        height: 24px;
        background: transparent !important;
    }

    :global(.step-icon) {
        width: 24px;
        height: 24px;
        stroke: currentColor;
    }



    /* Mobile Icon Title */
    .mobile-icon-title {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 6px;
        color: rgba(0, 0, 0, 0.8);
    }

    .mobile-icon-title h5 {
        font-family: "Italiana", serif;
        font-size: 1.2rem;
        font-weight: 600;
        margin: 0;
        text-transform: lowercase;
    }

    :global(.mobile-icon-title .step-icon) {
        width: 18px;
        height: 18px;
        color: rgba(0, 0, 0, 0.5);
    }

    /* ── Mobile Layout ── */
    .mobile-layout {
        display: flex;
        flex-direction: column;
        gap: 72px; 
        padding: 0 10px; 
    }

    .mobile-row {
        display: grid;
        grid-template-columns: 5fr 3fr;
        align-items: center;
        gap: 20px;
    }

    .mobile-cyl {
        display: flex;
        justify-content: center;
    }

    .mobile-text {
        opacity: 0.2;
        transition: opacity 0.4s ease;
        padding-right: 10px;
    }

    .mobile-text.active {
        opacity: 1;
    }

    .step-desc {
        font-family: "Ranade", sans-serif;
        font-weight: 500;
        line-height: 1.4;
        color: rgba(0, 0, 0, 0.6);
        margin: 0;
        font-size: 1.2rem;
    }

    .desktop-desc {
        font-size: 0.86rem; /* Reduced by 25% */
        font-weight: 500;
        line-height: 1.4;
        color: rgba(0, 0, 0, 0.55);
    }

    /* ── Cylinder Outer Text ── */
    .cylinder-text-outer {
        position: absolute;
        width: 280px;
        opacity: 0;
        pointer-events: none;
        transition: opacity 1.5s cubic-bezier(0.02, 0.9, 0.08, 1), transform 1.5s cubic-bezier(0.02, 0.9, 0.08, 1);
        z-index: 100;
    }

    .cylinder-text-outer.active {
        opacity: 1;
    }

    .cylinder-text-outer.left {
        right: 110%;
        text-align: right;
        top: calc(25% - 10px);
        transform: translateY(-50%) translateX(0);
        transform-origin: right center;
    }

    .cylinder-text-outer.left.active {
        transform: translateY(-50%) translateX(10px);
    }

    .cylinder-text-outer.right {
        left: 110%;
        text-align: left;
        top: calc(25% - 10px);
        transform: translateY(-50%) translateX(0);
        transform-origin: left center;
    }

    .cylinder-text-outer.right.active {
        transform: translateY(-50%) translateX(-10px);
    }

    /* Slanted text wrapping shapes */
    .shape-right {
        float: right;
        width: 100px; 
        height: 175px; 
        shape-outside: polygon(100% 0, 100% 100%, 0 100%);
    }

    .shape-left {
        float: left;
        width: 100px;
        height: 175px;
        shape-outside: polygon(0 0, 0 100%, 100% 100%);
    }

    .bottom-edge-gradient {
        position: fixed;
        bottom: 0;
        left: 0;
        width: 100%;
        height: 70px;
        background: linear-gradient(to top, rgba(255, 255, 255, 0.9) 0%, rgba(255, 255, 255, 0) 100%);
        pointer-events: none;
        z-index: 100;
        opacity: 0;
        transition: opacity 0.5s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .bottom-edge-gradient.active {
        opacity: 1;
    }

    /* ── Cylinder Scene ── */
    .cylinder-scene {
        position: relative;
        width: var(--cyl-diam);
        height: calc(var(--cyl-diam) * 0.9);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: opacity 1.5s cubic-bezier(0.02, 0.9, 0.08, 1);
    }

    .cylinder-scene.dimmed {
        opacity: 0.7;
    }

    .scene-inner {
        position: absolute;
        transform-style: preserve-3d;
    }

    /* Pie-slice flow projection */
    .hover-pie-outer {
        position: absolute;
        width: 600px;
        height: 600px;
        pointer-events: none;
        z-index: 3;
        overflow: visible;
        transition: 
            opacity 1.8s cubic-bezier(0.02, 0.9, 0.08, 1), 
            transform 1.8s cubic-bezier(0.02, 0.9, 0.08, 1),
            filter 1.8s cubic-bezier(0.02, 0.9, 0.08, 1);
    }

    .hover-pie-inner {
        width: 100%;
        height: 100%;
        background-position: center;
        background-repeat: no-repeat;
        background-color: rgba(255, 255, 255, 0.25);
        opacity: 0.95;
    }

    .cylinder {
        position: relative;
        transform-style: preserve-3d;
        transition: transform 1.5s cubic-bezier(0.02, 0.9, 0.08, 1);
        pointer-events: none;
    }

    .cyl-body {
        position: absolute;
        top: 0;
        left: 0;
        width: 0;
        height: 0;
        transform-style: preserve-3d;
    }

    .cyl-top {
        position: absolute;
        border-radius: 50%;
        transform-origin: 50% 50%;
        backface-visibility: hidden;
        z-index: 5;
        pointer-events: auto;
        border: 2px solid rgba(255, 255, 255, 0.4);
        box-sizing: border-box;
        overflow: visible !important;
    }

    .top-glass {
        position: absolute;
        inset: 0;
        transform: scale(1);
        z-index: 2;
    }

    .top-svg {
        position: absolute;
        inset: 0;
        z-index: 4;
        pointer-events: none;
        mix-blend-mode: difference;
    }
  
    .glow-text {
        font-family: "NeueMetanaNext", sans-serif;
        font-size: 38px;
        font-weight: 900;
        text-anchor: middle;
        dominant-baseline: central;
        fill: #ffffff;
        opacity: 0;
        transition: opacity 0.35s ease;
    }
  
    .glow-text.active {
        opacity: 0.9;
    }

    /* ── Fake Cylinder Body ───────────────────────────────────────── */
    .cyl-fake-body {
        position: absolute;
        overflow: hidden;
        isolation: isolate;
        border-left: 2px solid rgba(200, 230, 255, 0.4);
        border-right: 2px solid rgba(200, 230, 255, 0.4);
        border-bottom: 1px solid rgba(200, 230, 255, 0.2);
        box-sizing: border-box;
        -webkit-mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 1) 35%, rgba(0, 0, 0, 0) 88%);
        mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 1) 35%, rgba(0, 0, 0, 0) 88%);
    }

    .fake-body-bg {
        position: absolute;
        inset: 0;
        z-index: 0;
        background-size: cover;
        background-position: center;
        filter: blur(36px) brightness(1.1) saturate(1.8);
        opacity: 0.7;
        box-shadow:
            inset 40px 0 60px rgba(200, 230, 255, 1),
            inset -40px 0 60px rgba(200, 230, 255, 1);
        transition: box-shadow 0.5s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .fake-body-overlay {
        position: absolute;
        inset: 0;
        z-index: 1;
        background-color: rgba(162, 161, 161, 0.6);
    }

    .fake-body-center-light {
        position: absolute;
        inset: 0;
        z-index: 4; 
        background: linear-gradient(
            90deg,
            transparent calc(var(--light-pos) - 30%),
            rgba(255, 245, 230, var(--light-op)) var(--light-pos),
            transparent calc(var(--light-pos) + 30%)
        );
        mix-blend-mode: screen;
        pointer-events: none;
    }

    .fake-body-color {
        position: absolute;
        inset: 0;
        z-index: 3;
        background: linear-gradient(
            to top,
            rgba(255, 255, 255, 1) 0%,
            rgba(255, 255, 255, 0.4) 15%,
            rgba(255, 255, 255, 0) 30%
        );
        transition: background 0.5s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .fake-body-glass {
        position: absolute;
        inset: 0;
        z-index: 2;
        background: 
            linear-gradient(
                90deg,
                rgba(110, 134, 155, 0.2) 0%,
                rgba(180, 220, 255, 0) 8%,
                rgba(180, 220, 255, 0) 92%,
                rgba(110, 134, 155, 0.2) 100%
            ),
            linear-gradient(
                90deg,
                rgba(255, 255, 255, 0.45) 0%,
                rgba(255, 255, 255, 0.05) 15%,
                rgba(255, 255, 255, 0) 50%,
                rgba(255, 255, 255, 0.1) 85%,
                rgba(255, 255, 255, 0.5) 100%
            );
    }
</style>
