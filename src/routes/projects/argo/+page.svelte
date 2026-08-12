<script>
    import { onMount } from "svelte";
    import { fade } from "svelte/transition";
    import { argoChallenges, argoDesigns } from "$lib/argoContent.svelte.js";
    import { buildLog } from "$lib/changelogEntries.svelte.js";
    import { uiState, getGroup } from "$lib/argo/worldSettings.svelte.js";
    import LiquidGlass from "$lib/components/LiquidGlass.svelte";

    const LAST_SLIDE = 3;
    let slide = $state(0);
    let hoveredNav = $state(null);
    let locked = false;
    let wheelDistance = 0;
    let wheelReset;
    let pointerStartY = 0;
    const effectiveIsMobile = $derived(uiState.screenIsMobile || uiState.editMode === "mobile");

    const text = $derived(getGroup("text"));
    const navGlass = $derived(getGroup("navGlass"));
    const heroGlass = $derived(getGroup("heroGlass"));

    const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));
    const safeColor = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value ?? "") ? value : fallback;
    const svgData = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

    const heroSource = $derived(svgData(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 996 319" preserveAspectRatio="none"><defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${safeColor(heroGlass.sourceTopColor, '#f8fcff')}"/><stop offset=".52" stop-color="${safeColor(heroGlass.sourceMiddleColor, '#597d9b')}"/><stop offset="1" stop-color="${safeColor(heroGlass.sourceBottomColor, '#6f94b2')}"/></linearGradient><radialGradient id="l" cx="${clamp(heroGlass.sourceHighlightX, 0, 100)}%" cy="${clamp(heroGlass.sourceHighlightY, 0, 100)}%" r="${clamp(heroGlass.sourceHighlightRadius, 1, 200)}%"><stop offset="0" stop-color="${safeColor(heroGlass.sourceHighlightColor, '#ffffff')}" stop-opacity="${clamp(heroGlass.sourceHighlightOpacity, 0, 1)}"/><stop offset="1" stop-color="#071522" stop-opacity="0"/></radialGradient></defs><rect width="996" height="319" fill="url(#b)"/><rect width="996" height="319" fill="url(#l)"/></svg>`));

    const cylinderSource = $derived.by(() => {
        const center = clamp(navGlass.sourceHighlightPosition, 5, 95);
        const halfWidth = clamp(navGlass.sourceHighlightWidth, 1, 45) / 2;
        const left = clamp(center - halfWidth, 0, 100);
        const right = clamp(center + halfWidth, 0, 100);
        return svgData(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200" preserveAspectRatio="none"><defs><linearGradient id="c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${safeColor(navGlass.sourceEdgeColor, '#000000')}"/><stop offset=".18" stop-color="${safeColor(navGlass.sourceShadeColor, '#11283c')}"/><stop offset=".38" stop-color="${safeColor(navGlass.sourceMidColor, '#345f7c')}"/><stop offset="${left}%" stop-color="${safeColor(navGlass.sourceLightColor, '#f5fbff')}"/><stop offset="${center}%" stop-color="#ffffff"/><stop offset="${right}%" stop-color="${safeColor(navGlass.sourceLightColor, '#f5fbff')}"/><stop offset=".72" stop-color="${safeColor(navGlass.sourceMidColor, '#345f7c')}"/><stop offset=".88" stop-color="${safeColor(navGlass.sourceShadeColor, '#11283c')}"/><stop offset="1" stop-color="${safeColor(navGlass.sourceEdgeColor, '#000000')}"/></linearGradient><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="${clamp(navGlass.sourceVerticalShade, 0, 1)}"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${clamp(navGlass.sourceVerticalShade, 0, 1)}"/></linearGradient></defs><rect width="1200" height="1200" fill="url(#c)"/><rect width="1200" height="1200" fill="url(#d)"/></svg>`);
    });

    const entries = [
        { href: "/projects/argo/challenges", title: "Challenges", meta: `${argoChallenges.length}` },
        { href: "/projects/argo/designs", title: "Design", meta: `${argoDesigns.length}` },
        { href: "/projects/argo/log", title: "Log", meta: `${buildLog.iterationCount}` },
    ];

    function move(direction) {
        if (locked) return;
        const next = Math.max(0, Math.min(LAST_SLIDE, slide + direction));
        if (next === slide) return;
        slide = next;
        locked = true;
        setTimeout(() => (locked = false), 820);
    }

    function handleWheel(event) {
        event.preventDefault();
        wheelDistance += event.deltaY;
        clearTimeout(wheelReset);
        wheelReset = setTimeout(() => (wheelDistance = 0), 160);
        if (Math.abs(wheelDistance) < 42) return;
        move(wheelDistance > 0 ? 1 : -1);
        wheelDistance = 0;
    }

    function handleKey(event) {
        if (["ArrowDown", "ArrowRight", "PageDown", " "].includes(event.key)) {
            event.preventDefault(); move(1);
        } else if (["ArrowUp", "ArrowLeft", "PageUp"].includes(event.key)) {
            event.preventDefault(); move(-1);
        }
    }

    function handlePointerDown(event) { pointerStartY = event.clientY; }
    function handlePointerUp(event) {
        const distance = pointerStartY - event.clientY;
        if (Math.abs(distance) > 45) move(distance > 0 ? 1 : -1);
    }

    $effect(() => {
        if (typeof document === "undefined") return;
        document.dispatchEvent(new CustomEvent("argo-vehicle-stage", { detail: { exit: slide === LAST_SLIDE } }));
    });

    onMount(() => () => {
        clearTimeout(wheelReset);
        document.dispatchEvent(new CustomEvent("argo-vehicle-stage", { detail: { exit: false } }));
    });
</script>

<svelte:head><title>ARGO - Projects</title></svelte:head>
<svelte:window onkeydown={handleKey} />

<div
    class="presentation"
    class:force-mobile={effectiveIsMobile}
    role="region"
    aria-label="ARGO project presentation"
    onwheel={handleWheel}
    onpointerdown={handlePointerDown}
    onpointerup={handlePointerUp}
>
    {#if slide === 0}
        <section class="slide slide--hero" in:fade={{ duration: 700 }} out:fade={{ duration: 420 }} style="transform: translate({text.s0PosX}vw, {text.s0PosY}vh); --title-size: {text.s0TitleSize}; --title-spacing: {text.s0TitleSpacing}em; --subtitle-size: {text.s0SubtitleSize}; --subtitle-spacing: {text.s0SubtitleSpacing}em; --title-gap: {text.s0Gap}rem;">
            <div class="hero-logo" role="img" aria-label={text.s0Title} style:--hero-opacity={heroGlass.opacity} style:--hero-blend={heroGlass.blendMode} style:--hero-width-factor={heroGlass.logoWidthFactor} style:--hero-max-width={`${heroGlass.logoMaxWidthVw}vw`} style:--hero-shadow-y={`${heroGlass.shadowY}px`} style:--hero-shadow-blur={`${heroGlass.shadowBlur}px`} style:--hero-shadow-opacity={heroGlass.shadowOpacity}>
                <LiquidGlass
                    imageSrc={heroSource}
                    shapeMode="rectangle"
                    cornerRadius={heroGlass.borderRadius}
                    isHovered={true}
                    quality={heroGlass.quality}
                    pixelBudget={heroGlass.pixelBudget}
                    refThickness={heroGlass.refThickness}
                    refFactor={heroGlass.refFactor}
                    edgeRefraction={heroGlass.edgeRefraction}
                    borderShape={heroGlass.borderShape}
                    borderThickness={heroGlass.borderThickness}
                    borderSoftness={heroGlass.borderSoftness}
                    surfaceProfile={heroGlass.surfaceProfile}
                    surfaceFrequency={heroGlass.surfaceFrequency}
                    surfaceAmplitude={heroGlass.surfaceAmplitude}
                    surfaceSpeed={heroGlass.surfaceSpeed}
                    dispersionR={heroGlass.dispersionR}
                    dispersionG={heroGlass.dispersionG}
                    dispersionB={heroGlass.dispersionB}
                    baseDispersion={heroGlass.baseDispersion}
                    hoverDispersion={heroGlass.hoverDispersion}
                    blurRadius={heroGlass.blurRadius}
                    fresnelRange={heroGlass.fresnelRange}
                    fresnelHardness={heroGlass.fresnelHardness}
                    fresnelFactor={heroGlass.fresnelFactor}
                    glareAngle={heroGlass.glareAngle}
                    glareFactor={heroGlass.glareFactor}
                    glareConvergence={heroGlass.glareConvergence}
                    glareRange={heroGlass.glareRange}
                    glareHardness={heroGlass.glareHardness}
                    shineStrength={heroGlass.shineStrength}
                    lightingIntensity={heroGlass.lightingIntensity}
                    tintColor={[
                        heroGlass.tintColor[0],
                        heroGlass.tintColor[1],
                        heroGlass.tintColor[2],
                        heroGlass.tintAlpha
                    ]}
                    textSunEnabled={heroGlass.textSunEnabled}
                    textSunAngle={heroGlass.textSunAngle}
                    textSunPosition={heroGlass.textSunPosition}
                    textSunWidth={heroGlass.textSunWidth}
                    textSunIntensity={heroGlass.textSunIntensity}
                    textSunSpeed={heroGlass.textSunSpeed}
                    textSunColor={heroGlass.textSunColor}
                />
            </div>
            <p>{text.s0Subtitle}</p>
        </section>
    {:else if slide === 1}
        <section class="slide" in:fade={{ duration: 620 }} out:fade={{ duration: 420 }} style="transform: translate({text.s1PosX}vw, {text.s1PosY}vh); --statement-size: {text.s1Size}; --statement-spacing: {text.s1Spacing}em;">
            <p class="statement">{text.s1Text}</p>
        </section>
    {:else if slide === 2}
        <section class="slide" in:fade={{ duration: 620 }} out:fade={{ duration: 420 }} style="transform: translate({text.s2PosX}vw, {text.s2PosY}vh); --statement-size: {text.s2Size}; --statement-spacing: {text.s2Spacing}em;">
            <p class="statement">{text.s2Text}</p>
        </section>
    {:else}
        <section class="slide" in:fade={{ duration: 720 }} out:fade={{ duration: 380 }}>
            <nav class="destinations" aria-label="ARGO sections" style:--nav-idle-opacity={navGlass.idleOpacity} style:--nav-hover-opacity={navGlass.hoverOpacity} style:--nav-blend={navGlass.blendMode} style:--nav-idle-scale={navGlass.idleScaleX} style:--nav-hover-scale={navGlass.hoverScaleX} style:--nav-opacity-ms={`${navGlass.opacityTransitionMs}ms`} style:--nav-scale-ms={`${navGlass.scaleTransitionMs}ms`} style:--nav-mask-x={`${navGlass.maskInnerX}%`} style:--nav-mask-y={`${navGlass.maskInnerY}%`} style:--nav-mask-solid={`${navGlass.maskSolid}%`} style:--nav-mask-mid={`${navGlass.maskMid}%`} style:--nav-mask-alpha={navGlass.maskMidAlpha}>
                {#each entries as entry, i}
                    <a
                        href={entry.href}
                        class:hovered={hoveredNav === i}
                        onmouseenter={() => hoveredNav = i}
                        onmouseleave={() => hoveredNav = null}
                        onfocus={() => hoveredNav = i}
                        onblur={() => hoveredNav = null}
                    >
                        <span class="cylinder-glass" aria-hidden="true">
                            <LiquidGlass
                                imageSrc={cylinderSource}
                                shapeMode="rectangle"
                                cornerRadius={navGlass.borderRadius}
                                isHovered={hoveredNav === i}
                                quality={navGlass.quality}
                                pixelBudget={navGlass.pixelBudget}
                                refThickness={navGlass.refThickness}
                                refFactor={navGlass.refFactor}
                                edgeRefraction={navGlass.edgeRefraction}
                                borderShape={navGlass.borderShape}
                                borderThickness={navGlass.borderThickness}
                                borderSoftness={navGlass.borderSoftness}
                                surfaceProfile={navGlass.surfaceProfile}
                                surfaceFrequency={navGlass.surfaceFrequency}
                                surfaceAmplitude={navGlass.surfaceAmplitude}
                                surfaceSpeed={navGlass.surfaceSpeed}
                                dispersionR={navGlass.dispersionR}
                                dispersionG={navGlass.dispersionG}
                                dispersionB={navGlass.dispersionB}
                                baseDispersion={navGlass.baseDispersion}
                                hoverDispersion={navGlass.hoverDispersion}
                                blurRadius={navGlass.blurRadius}
                                fresnelRange={navGlass.fresnelRange}
                                fresnelHardness={navGlass.fresnelHardness}
                                fresnelFactor={navGlass.fresnelFactor}
                                glareAngle={navGlass.glareAngle}
                                glareFactor={navGlass.glareFactor}
                                glareConvergence={navGlass.glareConvergence}
                                glareRange={navGlass.glareRange}
                                glareHardness={navGlass.glareHardness}
                                shineStrength={navGlass.shineStrength}
                                lightingIntensity={navGlass.lightingIntensity}
                                tintColor={[navGlass.tintColor[0], navGlass.tintColor[1], navGlass.tintColor[2], navGlass.tintAlpha]}
                                textSunEnabled={navGlass.textSunEnabled}
                                textSunAngle={navGlass.textSunAngle}
                                textSunPosition={navGlass.textSunPosition}
                                textSunWidth={navGlass.textSunWidth}
                                textSunIntensity={navGlass.textSunIntensity}
                                textSunSpeed={navGlass.textSunSpeed}
                                textSunColor={navGlass.textSunColor}
                            />
                        </span>
                        <span>{entry.title}</span>
                    </a>
                {/each}
            </nav>
        </section>
    {/if}
</div>

<style>
    .presentation {
        position: fixed;
        inset: 0;
        z-index: 4;
        overflow: hidden;
        display: grid;
        place-items: center;
        box-sizing: border-box;
        padding: clamp(4.5rem, 9vh, 7rem) clamp(1.5rem, 6vw, 6rem);
        outline: none;
        touch-action: pan-x;
    }

    .slide {
        grid-area: 1 / 1;
        width: min(920px, 100%);
        text-align: center;
        display: grid;
        place-items: center;
        text-shadow: 0 4px 28px rgba(0, 2, 8, 0.96), 0 1px 4px #000;
    }

    .slide--hero { align-self: end; padding-bottom: clamp(2rem, 7vh, 5.5rem); }

    /* The real WebGL surface is clipped to the SVG's alpha silhouette. */
    .hero-logo {
        position: relative;
        width: min(calc(var(--title-size) * var(--hero-width-factor, 6.35) * 1rem), var(--hero-max-width, 78vw));
        aspect-ratio: 996 / 319;
        opacity: var(--hero-opacity, 0.82);
        mix-blend-mode: var(--hero-blend, screen);
        filter: drop-shadow(0 var(--hero-shadow-y, 8px) var(--hero-shadow-blur, 30px) rgba(134, 187, 235, var(--hero-shadow-opacity, 0.2)));
        -webkit-mask: url('/assets/projects/argo/argologo.svg') center / contain no-repeat;
        mask: url('/assets/projects/argo/argologo.svg') center / contain no-repeat;
    }

    .slide--hero p {
        margin: var(--title-gap, 1rem) 0 0;
        font-size: calc(var(--subtitle-size) * 1rem);
        font-weight: 600;
        letter-spacing: var(--subtitle-spacing);
        text-transform: uppercase;
        color: var(--argo-text-dim, rgba(255, 255, 255, 0.7));
    }

    .statement {
        max-width: 820px;
        margin: 0;
        font-family: var(--argo-display, "Syne", sans-serif);
        font-size: clamp(calc(var(--statement-size) * 0.5rem), 5.6vw, calc(var(--statement-size) * 1rem));
        font-weight: 560;
        line-height: 1.04;
        letter-spacing: var(--statement-spacing);
        color: rgba(255, 255, 255, 0.94);
    }

    /* ─── Slide 3 Navigation Columns ─── */
    .destinations {
        position: fixed;
        inset: 0;
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        padding-top: 0;
    }

    .destinations a {
        position: relative;
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.75rem;
        color: #fff;
        text-decoration: none;
        text-shadow: 0 3px 24px rgba(0, 2, 8, 0.98);
    }

    .cylinder-glass {
        position: absolute;
        inset: 0;
        display: block;
        opacity: var(--nav-idle-opacity, 0.045);
        mix-blend-mode: var(--nav-blend, screen);
        transform: scaleX(var(--nav-idle-scale, 0.985));
        transition: opacity var(--nav-opacity-ms, 520ms) ease, transform var(--nav-scale-ms, 700ms) cubic-bezier(0.22, 1, 0.36, 1);
        -webkit-mask-image: radial-gradient(ellipse var(--nav-mask-x, 72%) var(--nav-mask-y, 62%) at center, #000 0 var(--nav-mask-solid, 38%), rgba(0,0,0,var(--nav-mask-alpha, 0.72)) var(--nav-mask-mid, 60%), transparent 100%);
        mask-image: radial-gradient(ellipse var(--nav-mask-x, 72%) var(--nav-mask-y, 62%) at center, #000 0 var(--nav-mask-solid, 38%), rgba(0,0,0,var(--nav-mask-alpha, 0.72)) var(--nav-mask-mid, 60%), transparent 100%);
        pointer-events: none;
    }

    .destinations a.hovered .cylinder-glass,
    .destinations a:focus-visible .cylinder-glass {
        opacity: var(--nav-hover-opacity, 0.54);
        transform: scaleX(var(--nav-hover-scale, 1));
    }

    .destinations a:last-child { border-right: 0; }
    .destinations a:focus-visible { outline: none; }

    .destinations a > span:not(.cylinder-glass) {
        position: relative;
        z-index: 1;
        font-family: var(--argo-display, "Syne", sans-serif);
        font-size: clamp(1.35rem, 3.3vw, 3.2rem);
        font-weight: 620;
        text-transform: uppercase;
        letter-spacing: 0.025em;
    }

    .presentation.force-mobile { padding-inline: 1.25rem; }
    .presentation.force-mobile .destinations { grid-template-columns: 1fr; grid-template-rows: repeat(3, 1fr); }

    @media (max-width: 700px) {
        .presentation { padding-inline: 1.25rem; }
        .destinations { grid-template-columns: 1fr; grid-template-rows: repeat(3, 1fr); }
    }
</style>
