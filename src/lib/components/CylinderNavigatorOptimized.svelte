<script>
    import LiquidGlass from "./LiquidGlass.svelte";
    import { glassSettings } from "$lib/glassSettings.svelte.js";
    import { mobilePerformance } from "$lib/mobilePerformance.svelte.js";
    import { fade } from "svelte/transition";
    import { Spring } from "svelte/motion";
    import { onMount } from "svelte";

    let { onStepChange, onCylinderClick, isCellEntered = false } = $props();

    const baseSteps = [
        {
            id: 1,
            title: "inspired sketch",
            shortTitle: "sketch",
            description: "Initial creative exploration—capturing the essence.",
            images: ["/images/projects/projects/noid/1/step1.webp"],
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
            description: "Developmental sketches evolving into finalized concepts.",
            images: ["/images/projects/projects/noid/4/step4.webp"],
            bgColor: "#f5f5f0",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275Z" stroke-linecap="round" stroke-linejoin="round"/></svg>`
        },
        {
            id: 5,
            title: "sculpting",
            shortTitle: "sculpt",
            description: "Iterating and developing the design through digital sculpting.",
            images: ["/images/projects/projects/noid/5/step5.webp"],
            bgColor: "#f0e8f5",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.27 6.96 12 12.01l8.73-5.05M12 22.08V12" stroke-linecap="round" stroke-linejoin="round"/></svg>`
        },
        {
            id: 6,
            title: "optimizing",
            shortTitle: "optimize",
            description: "Optimizing the model and mechanisms for manufacturing.",
            images: ["/images/projects/projects/noid/6/step6.webp"],
            bgColor: "#e8f5f0",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M16 18a4 4 0 0 0-8 0" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 2v3M12 15v3M3 12h3M18 12h3" stroke-linecap="round" stroke-linejoin="round"/></svg>`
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
            images: ["/images/projects/projects/noid/8/step8.webp"],
            bgColor: "#f0f0f5",
            icon: `<svg class="step-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 3v1M12 20v1M3 12h1M20 12h1M18.364 5.636l-.707.707M6.343 17.657l-.707.707M5.636 5.636l.707.707M17.657 17.657l.707-.707" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
        },
    ];

    const processSteps = [...baseSteps];
    const N = processSteps.length;

    // Optimized settings for mobile
    const SLANT = 1600;
    const minHeight = 60;
    const maxHeight = 500;
    const decay = 0.5;

    function getCellHeightWhenFocused(j, k) {
        let d = Math.abs(j - k);
        let target = Math.pow(decay, d);
        return minHeight + target * (maxHeight - minHeight);
    }

    function getExpectedY(i, k) {
        let y = 0;
        for (let j = 0; j < i; j++) {
            y += getCellHeightWhenFocused(j, k);
        }
        return y;
    }

    const scrollTargets = (() => {
        const rawTargets = processSteps.map((_, k) => {
            const y = getExpectedY(k, k);
            const h = getCellHeightWhenFocused(k, k);
            return y + (h + SLANT) / 2;
        });
        const first = rawTargets[0];
        const last = rawTargets[rawTargets.length - 1];
        const step = (last - first) / (N - 1);
        return rawTargets.map((_, i) => first + i * step);
    })();

    const maxVirtualH = Math.max(...processSteps.map((_, k) => getExpectedY(N - 1, k) + getCellHeightWhenFocused(N - 1, k))) + SLANT;

    // Interaction state - simplified for mobile
    let scrollContainer = $state();
    let itemRefs = $state(Array(N).fill(null));
    let selectedIdx = $state(-1);
    let hoveredIdx = $state(-1);
    let innerWidth = $state(0);
    let showBottomGradient = $state(true);
    let pendingOpenIdx = $state(-1);
    let parallaxY = $state(0);
    const SCROLL_MULTIPLIER = 1.4;

    // Use lower spring damping for smoother animation on weak devices
    const springOpts = mobilePerformance.recommendedQuality === 'low' 
        ? { stiffness: 0.12, damping: 0.8, precision: 0.01 }
        : { stiffness: 0.08, damping: 1.0, precision: 0.001 };
    
    let floatIdxSpring = new Spring(0, springOpts);
    let hoverActivations = processSteps.map(() => new Spring(0, springOpts));

    $effect(() => {
        for (let i = 0; i < N; i++) {
            hoverActivations[i].target = hoveredIdx === i ? 1.0 : 0.0;
        }
    });

    let activeIdx = $derived(
        hoveredIdx !== -1 ? hoveredIdx : selectedIdx
    );

    // Throttled scroll handler (more efficient)
    let scrollTimeout = null;
    function handleScroll() {
        if (!scrollContainer) return;
        
        const wrapRect = scrollContainer.getBoundingClientRect();
        const windowH = window.innerHeight;
        const containerW = Math.min(window.innerWidth, 1600);
        const containerH = containerW * (maxVirtualH / 1600);
        const scrollableDistance = maxVirtualH * SCROLL_MULTIPLIER;

        let stickyProgress = -wrapRect.top / scrollableDistance;
        stickyProgress = Math.max(0, Math.min(1, stickyProgress));

        let easedProgress = stickyProgress;

        const targetVirtualY = scrollTargets[0] + easedProgress * (scrollTargets[N - 1] - scrollTargets[0]);

        const scale = containerH / maxVirtualH;
        const centerY = windowH * 0.58;
        const simulatedTop = centerY - targetVirtualY * scale;
        parallaxY = simulatedTop - (windowH / 2) + (containerH / 2);

        const virtualY = targetVirtualY;

        showBottomGradient = wrapRect.top < windowH && wrapRect.bottom > 0;

        let floatIdx = 0;
        if (virtualY <= scrollTargets[0]) {
            floatIdx = 0;
        } else if (virtualY >= scrollTargets[N - 1]) {
            floatIdx = N - 1;
        } else {
            for (let i = 0; i < N - 1; i++) {
                if (virtualY >= scrollTargets[i] && virtualY <= scrollTargets[i + 1]) {
                    let t = (virtualY - scrollTargets[i]) / (scrollTargets[i + 1] - scrollTargets[i]);
                    floatIdx = i + t;
                    break;
                }
            }
        }

        function getStaircaseFloat(x) {
            let i = Math.round(x);
            let r = x - i;
            let newR = Math.pow(Math.abs(r) * 2, 3) * 0.3 * Math.sign(r);
            return i + newR;
        }
        floatIdxSpring.target = getStaircaseFloat(floatIdx);
    }

    function scrollToCell(i) {
        if (!scrollContainer) return;
        const scrollableDistance = maxVirtualH * SCROLL_MULTIPLIER;
        const targetStickyProgress = (scrollTargets[i] - scrollTargets[0]) / (scrollTargets[N - 1] - scrollTargets[0]);
        const targetWrapTop = -targetStickyProgress * scrollableDistance;

        const wrapRect = scrollContainer.getBoundingClientRect();
        const targetScrollTop = (window.scrollY + wrapRect.top) - targetWrapTop;

        window.scrollTo({ top: targetScrollTop, behavior: "smooth" });
    }

    function handleInteraction(i) {
        if (i !== selectedIdx) {
            pendingOpenIdx = i;
            scrollToCell(i);
        } else {
            if (onStepChange) onStepChange(i, processSteps[i]);
            if (onCylinderClick) onCylinderClick(i, processSteps[i]);
        }
    }

    function handleHover(i) {
        hoveredIdx = i;
        if (!mobilePerformance.isMobile && onStepChange) onStepChange(i, processSteps[i]);
    }

    function handleHoverEnd() {
        hoveredIdx = -1;
    }

    let H = $derived.by(() => {
        let currentFloat = floatIdxSpring.current;
        return processSteps.map((_, i) => {
            let scrollAct = Math.pow(decay, Math.abs(i - currentFloat));
            let hoverAct = hoverActivations[i].current;
            let act = Math.max(scrollAct, hoverAct);
            return minHeight + act * (maxHeight - minHeight);
        });
    });

    let Y = $derived.by(() => {
        let yArr = [];
        let currentY = 0;
        for (let i = 0; i < N; i++) {
            yArr.push(currentY);
            currentY += H[i];
        }
        return yArr;
    });

    // Optimized SVG path generation - simplified for performance
    function getCellPath(cellH, hoverAct) {
        const r = 15 + Math.max(0, hoverAct) * 50;
        const hPrime = maxHeight + SLANT;
        
        // Simple parallelogram with rounded corners - reduced path complexity
        return `M 0,0 L 1600,${SLANT} L 1600,${SLANT + cellH} L 0,${cellH} Z`;
    }

    // Optimized polygon vertices (inline calculation)
    function computeVertices(i, cellH) {
        return [0, 0, 1600, SLANT, 1600, cellH + SLANT, 0, cellH];
    }

    onMount(() => {
        let ticking = false;
        
        const throttledScroll = () => {
            if (!ticking) {
                ticking = true;
                requestAnimationFrame(() => {
                    handleScroll();
                    ticking = false;
                });
            }
        };
        
        window.addEventListener("scroll", throttledScroll, { capture: true, passive: true });
        setTimeout(throttledScroll, 100);

        return () => {
            window.removeEventListener("scroll", throttledScroll, { capture: true });
        };
    });

    $effect(() => {
        const currentFloat = floatIdxSpring.current;
        if (pendingOpenIdx !== -1) {
            if (Math.abs(currentFloat - pendingOpenIdx) < 0.1) {
                const idx = pendingOpenIdx;
                pendingOpenIdx = -1;
                selectedIdx = idx;
                if (onStepChange) onStepChange(idx, processSteps[idx]);
                if (onCylinderClick) onCylinderClick(idx, processSteps[idx]);
            }
        }
    });

    $effect(() => {
        const currentFloat = floatIdxSpring.current;
        if (pendingOpenIdx === -1) {
            const nearestIdx = Math.round(currentFloat);
            if (selectedIdx !== nearestIdx && nearestIdx >= 0 && nearestIdx < N) {
                selectedIdx = nearestIdx;
                if (onStepChange) onStepChange(nearestIdx, processSteps[nearestIdx]);
            }
        }
    });
</script>

<svelte:window bind:innerWidth />

<!-- Global SVG definitions for gradients and masks -->
<svg style="position: absolute; width: 0; height: 0; overflow: hidden;" aria-hidden="true">
    <defs>
        <linearGradient id="white-border-grad-opt" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.9" />
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0.5" />
        </linearGradient>
    </defs>
</svg>

{#snippet rectScene(step, i)}
    {@const isActive = activeIdx === i}
    {@const cellH = H[i]}
    {@const vertices = computeVertices(i, cellH)}
    {@const center = [800, (SLANT + cellH) / 2]}
    {@const depth = cellH / 2}
    
    {@const currentFloat = floatIdxSpring.current}
    {@const scrollAct = Math.pow(decay, Math.abs(i - currentFloat))}
    {@const hoverAct = hoverActivations[i].current}
    {@const act = Math.max(scrollAct, hoverAct)}
    
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
        class="rect-scene-wrapper"
        class:active={isActive}
        bind:this={itemRefs[i]}
        onclick={() => handleInteraction(i)}
        onmouseenter={() => handleHover(i)}
        onmouseleave={handleHoverEnd}
        style:top="{(Y[i] / maxVirtualH) * 100}%"
        style:height="{((maxHeight + SLANT) / maxVirtualH) * 100}%"
        style:transform="scale({0.95 + Math.max(0, act) * 0.05})"
        style:transform-origin="center {cellH / 2 + SLANT / 2}px"
        style:z-index={isActive ? 10 : 1}
    >
        <div class="rect-container-outer">
            <LiquidGlass
                imageSrc={step.images[0]}
                isHovered={isActive}
                shapeMode="polygon"
                polygonVertices={vertices}
                cornerRadius={15 + Math.max(0, act) * 30}
                cellCenter={center}
                maxDepth={depth}
                baseStrength={0.4}
                hoverBoost={0.4}
                innerRadius={0.1}
                outerRadius={0.25}
                baseDispersion={0.3}
                hoverDispersion={0.8}
                blurRadius={mobilePerformance.recommendedQuality === 'low' ? 8 : 16}
                quality={mobilePerformance.recommendedQuality}
                refractionIOR_R={1.0}
                refractionIOR_G={1.0}
                refractionIOR_B={1.02}
                refThickness={20}
                refFactor={1.2}
                fresnelRange={50}
                fresnelHardness={0.5}
                fresnelFactor={0.4}
                shineStrength={0.15}
                lightingIntensity={0.2}
                tintColor={[1, 1, 1, Math.max(0, (1 - act) * 0.3)]}
            />
        </div>

        <!-- Simplified SVG border -->
        <svg class="rect-svg-overlay" viewBox="0 0 1600 {maxHeight + SLANT}" preserveAspectRatio="none">
            <path
                class="border-path"
                d={getCellPath(cellH, hoverAct)}
                fill="none"
                stroke="url(#white-border-grad-opt)"
                stroke-width="2"
            />
        </svg>

        {#if mobilePerformance.isMobile}
            <div class="mobile-text-overlay" class:active={isActive}>
                <div class="mobile-header">
                    <span class="step-number-glow">{String(step.id).padStart(2, '0')}</span>
                    <div class="title-wrap">
                        <span class="inline-icon">{@html step.icon}</span>
                        <h4 class="step-title">{step.title}</h4>
                    </div>
                </div>
                <p class="step-desc mobile-desc">{step.description}</p>
            </div>
        {/if}
    </div>
{/snippet}

<div class="rect-nav-wrap" bind:this={scrollContainer} style="height: calc({maxVirtualH * SCROLL_MULTIPLIER}px + 100vh);">
    <div class="sticky-viewport">
        <div class="stack-container" style:aspect-ratio="1600 / {maxVirtualH}" style:transform="translateY({parallaxY}px)">
            {#each processSteps as step, idx}
                {@render rectScene(step, idx)}
            {/each}
        </div>
    </div>
    
    <!-- Edge fades (simplified on mobile) -->
    {#if !mobilePerformance.isMobile}
        <div class="edge-fade edge-fade-left"></div>
        <div class="edge-fade edge-fade-right"></div>
    {/if}
    
    <!-- Triangular Info Box -->
    {#if selectedIdx !== -1 && pendingOpenIdx === -1 && !mobilePerformance.isMobile && showBottomGradient && !isCellEntered}
        <div class="triangle-info-wrapper" transition:fade={{ duration: 300 }}>
            <div class="triangle-bg"></div>

            {#key selectedIdx}
                {@const activeStep = processSteps[selectedIdx]}
                <div class="triangle-content" in:fade={{ duration: 250, delay: 200 }} out:fade={{ duration: 200 }}>
                    <div class="triangle-shape-float"></div>
                    <div class="info-header">
                        <span class="inline-icon info-logo">{@html activeStep.icon}</span>
                        <h3 class="info-title">
                            <span class="step-num">{String(activeStep.id).padStart(2, '0')}.</span>&nbsp;{activeStep.title}
                        </h3>
                    </div>
                    <p class="info-description">{activeStep.description}</p>
                </div>
            {/key}
        </div>
    {/if}
</div>

<style>
    .rect-nav-wrap {
        position: relative;
        width: 100%;
        overflow: visible;
        display: block;
    }

    .sticky-viewport {
        position: sticky;
        top: 0;
        height: 100vh;
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
    }

    .stack-container {
        position: relative;
        width: 100%;
        max-width: 1600px;
        margin: 0 auto;
    }

    .rect-scene-wrapper {
        position: absolute;
        left: 0;
        width: 100%;
        cursor: pointer;
        pointer-events: none;
        will-change: transform;
    }

    .rect-container-outer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        overflow: hidden;
        pointer-events: auto;
    }

    .rect-container-outer :global(.liquid-glass-container) {
        width: 100% !important;
        height: 100% !important;
        aspect-ratio: auto !important;
    }

    .rect-svg-overlay {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        z-index: 2;
        pointer-events: none;
        overflow: visible;
    }

    .border-path {
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    /* Edge fades */
    .edge-fade {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 30%;
        pointer-events: none;
        z-index: 99999;
    }

    .edge-fade-left {
        left: 0;
        background: linear-gradient(to right, rgba(255, 255, 255, 1.0) 0%, rgba(255, 255, 255, 0) 100%);
        mask-image: linear-gradient(to right, rgba(0, 0, 0, 1.0) 0%, rgba(0, 0, 0, 0) 100%);
        -webkit-mask-image: linear-gradient(to right, rgba(0, 0, 0, 1.0) 0%, rgba(0, 0, 0, 0) 100%);
    }

    .edge-fade-right {
        right: 0;
        background: linear-gradient(to left, rgba(255, 255, 255, 1.0) 0%, rgba(255, 255, 255, 0) 100%);
        mask-image: linear-gradient(to left, rgba(0, 0, 0, 1.0) 0%, rgba(0, 0, 0, 0) 100%);
        -webkit-mask-image: linear-gradient(to left, rgba(0, 0, 0, 1.0) 0%, rgba(0, 0, 0, 0) 100%);
    }

    /* Mobile text overlay */
    .mobile-text-overlay {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        padding: 30px;
        z-index: 10;
        opacity: 0.9;
        text-align: center;
        transition: opacity 0.4s ease, transform 0.4s ease;
        text-shadow: 0 2px 10px rgba(255, 255, 255, 0.7);
    }

    .mobile-text-overlay.active {
        opacity: 1;
        transform: scale(1.03);
    }

    .mobile-header {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        margin-bottom: 10px;
    }

    .step-number-glow {
        font-family: "NeueMetanaNext", sans-serif;
        font-size: 2.8rem;
        font-weight: 900;
        color: rgba(0, 0, 0, 0.4);
        line-height: 1;
    }

    .title-wrap {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .step-title {
        font-family: "Italiana", serif;
        font-size: 1.4rem;
        font-weight: 600;
        color: #111;
        margin: 0;
        text-transform: lowercase;
    }

    .inline-icon {
        display: inline-flex;
        align-items: center;
        color: rgba(0, 0, 0, 0.6);
        transform: scale(1.2);
    }

    .inline-icon :global(.step-icon) {
        width: 18px;
        height: 18px;
        stroke: currentColor;
    }

    .step-desc {
        font-family: "Ranade", sans-serif;
        font-size: 0.9rem;
        font-weight: 500;
        line-height: 1.4;
        color: rgba(0, 0, 0, 0.7);
        margin: 0;
        max-width: 85%;
    }

    /* Triangular info box */
    .triangle-info-wrapper {
        position: fixed;
        top: var(--header-height, 80px);
        right: 0;
        width: 600px;
        height: 600px;
        z-index: 100000;
        pointer-events: none;
    }

    .triangle-bg {
        position: absolute;
        inset: 0;
        mask-image: linear-gradient(225deg, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.8) 30%, rgba(0, 0, 0, 0) 50%);
        -webkit-mask-image: linear-gradient(225deg, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.8) 30%, rgba(0, 0, 0, 0) 50%);
        background: linear-gradient(to top, rgba(255, 255, 255, 0.7) 0%, rgba(255, 255, 255, 0.3) 100%);
        backdrop-filter: blur(5px);
        -webkit-backdrop-filter: blur(5px);
    }

    .triangle-content {
        position: absolute;
        inset: 0;
        box-sizing: border-box;
        padding-top: 50px;
        padding-right: 100px;
        text-align: right;
    }

    .triangle-shape-float {
        float: left;
        width: 500px;
        height: 500px;
        shape-outside: polygon(0 0, 100% 100%, 0 100%);
        margin-right: 20px;
    }

    .info-header {
        display: inline-flex;
        align-items: center;
        justify-content: flex-end;
        gap: 12px;
        margin-bottom: 10px;
    }

    .info-logo {
        display: inline-flex;
        align-items: center;
        color: rgba(0, 0, 0, 0.8);
    }

    .info-logo :global(svg) {
        width: 40px;
        height: 40px;
        stroke: currentColor;
    }

    .info-title {
        font-family: "Italiana", serif;
        font-size: 1.8rem;
        font-weight: 600;
        color: #111;
        margin: 0;
        text-transform: lowercase;
    }

    .info-title .step-num {
        opacity: 0.5;
    }

    .info-description {
        font-family: "Inter", system-ui, sans-serif;
        font-size: 1rem;
        line-height: 1.4;
        color: #444;
        margin: 0;
    }
</style>