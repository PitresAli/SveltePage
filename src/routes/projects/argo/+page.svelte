<script>
    import { onMount, untrack } from "svelte";
    import { fade } from "svelte/transition";
    import { page } from "$app/state";
    import { goto, replaceState } from "$app/navigation";
    import { argoChallenges, argoDesigns } from "$lib/argoContent.svelte.js";
    import { buildLog } from "$lib/changelogEntries.svelte.js";
    import { uiState, getGroup } from "$lib/argo/worldSettings.svelte.js";
    import LiquidGlass from "$lib/components/LiquidGlass.svelte";

    const LAST_SLIDE = 3;
    const COLUMN_EXIT_DURATION = 420;

    function getSlideFromUrl(url) {
        if (!url) return null;
        const param = url.searchParams?.get("slide");
        if (param !== null && param !== undefined && !Number.isNaN(Number(param))) {
            return Math.max(0, Math.min(LAST_SLIDE, parseInt(param, 10)));
        }
        if (url.hash === "#slide-3" || url.hash === "#3") return 3;
        if (url.hash === "#slide-2" || url.hash === "#2") return 2;
        if (url.hash === "#slide-1" || url.hash === "#1") return 1;
        if (url.hash === "#slide-0" || url.hash === "#0") return 0;
        return null;
    }

    let slide = $state(getSlideFromUrl(page.url) ?? 0);
    let locked = false;
    let wheelDistance = 0;
    let wheelReset;
    let pointerStartY = 0;
    let tugStartX = 0;
    let tugStartY = 0;
    let tugging = false;
    let navigatingToColumn = $state(false);

    function syncUrl(targetSlide) {
        if (typeof window === "undefined") return;
        try {
            const url = new URL(window.location.href);
            if (targetSlide === 0) {
                if (url.searchParams.has("slide")) {
                    url.searchParams.delete("slide");
                    replaceState(url, page.state);
                }
            } else {
                url.searchParams.set("slide", String(targetSlide));
                replaceState(url, page.state);
            }
        } catch {
            /* ignore */
        }
    }

    function dispatchTug(detail) {
        if (typeof document === "undefined") return;
        document.dispatchEvent(new CustomEvent("argo-vehicle-tug", { detail }));
    }
    function hoverColumn(index) {
        if (typeof document === "undefined") return;
        document.dispatchEvent(new CustomEvent("argo-column-hover", { detail: { index } }));
    }
    async function navigateColumn(event, href) {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (navigatingToColumn) return;
        navigatingToColumn = true;
        hoverColumn(-1);
        document.dispatchEvent(new CustomEvent("argo-column-navigate"));
        // Navigation begins only after the current slide has finished leaving,
        // so outgoing and incoming content never occupy the scene together.
        await new Promise((resolve) => setTimeout(resolve, COLUMN_EXIT_DURATION));
        await goto(href);
    }
    const effectiveIsMobile = $derived(uiState.screenIsMobile || uiState.editMode === "mobile");

    const text = $derived(getGroup("text"));
    const navGlass = $derived(getGroup("navGlass"));
    const heroGlass = $derived(getGroup("heroGlass"));

    const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));
    const safeColor = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value ?? "") ? value : fallback;
    const svgData = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

    const heroSource = $derived(svgData(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 996 319" preserveAspectRatio="none"><defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${safeColor(heroGlass.sourceTopColor, '#f8fcff')}"/><stop offset=".52" stop-color="${safeColor(heroGlass.sourceMiddleColor, '#597d9b')}"/><stop offset="1" stop-color="${safeColor(heroGlass.sourceBottomColor, '#6f94b2')}"/></linearGradient><radialGradient id="l" cx="${clamp(heroGlass.sourceHighlightX, 0, 100)}%" cy="${clamp(heroGlass.sourceHighlightY, 0, 100)}%" r="${clamp(heroGlass.sourceHighlightRadius, 1, 200)}%"><stop offset="0" stop-color="${safeColor(heroGlass.sourceHighlightColor, '#ffffff')}" stop-opacity="${clamp(heroGlass.sourceHighlightOpacity, 0, 1)}"/><stop offset="1" stop-color="#071522" stop-opacity="0"/></radialGradient></defs><rect width="996" height="319" fill="url(#b)"/><rect width="996" height="319" fill="url(#l)"/></svg>`));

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
        syncUrl(next);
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
        if (event.target?.closest?.('input, textarea, select, button, a, [role="button"], [role="slider"], [role="spinbutton"], [contenteditable]:not([contenteditable="false"])')) return;
        if (["ArrowDown", "ArrowRight", "PageDown", " "].includes(event.key)) {
            event.preventDefault(); move(1);
        } else if (["ArrowUp", "ArrowLeft", "PageUp"].includes(event.key)) {
            event.preventDefault(); move(-1);
        }
    }

    function handlePointerDown(event) {
        pointerStartY = event.clientY;
        if (slide === LAST_SLIDE) return;
        if (event.pointerType === "mouse" && event.button !== 0) return;
        tugging = true;
        tugStartX = event.clientX;
        tugStartY = event.clientY;
        try { event.currentTarget?.setPointerCapture?.(event.pointerId); } catch { /* noop */ }
    }
    function handlePointerMove(event) {
        if (!tugging || slide === LAST_SLIDE) return;
        const dx = (event.clientX - tugStartX) / Math.max(window.innerWidth, 1);
        const dy = (event.clientY - tugStartY) / Math.max(window.innerHeight, 1);
        dispatchTug({
            x: Math.max(-1, Math.min(1, dx * 2.2)),
            y: Math.max(-1, Math.min(1, dy * 2.2)),
            active: true
        });
    }
    function handlePointerUp(event) {
        if (tugging) {
            tugging = false;
            dispatchTug({ x: 0, y: 0, active: false });
        }
        const distance = pointerStartY - event.clientY;
        if (Math.abs(distance) > 45) move(distance > 0 ? 1 : -1);
    }
    function handlePointerCancel() {
        if (!tugging) return;
        tugging = false;
        dispatchTug({ x: 0, y: 0, active: false });
    }

    $effect(() => {
        if (typeof document === "undefined") return;
        document.dispatchEvent(new CustomEvent("argo-vehicle-stage", { detail: { exit: slide === LAST_SLIDE } }));
        if (slide === LAST_SLIDE) dispatchTug({ reset: true });
    });

    // Slide 3 columns blur: smoothstep frame-by-frame ramp directly on blur radius.
    // Kept outside <section class="slide"> so it is never trapped inside an
    // ancestor with opacity < 1 (which creates an isolated backdrop root in CSS).
    let columnsBlurLive = $state(0);
    let blurActive = $state(false);
    let blurAnimating = false;
    let blurRaf;
    let prevSlide = -1;

    function animateBlur(toTarget, durationMs) {
        if (typeof window === "undefined") {
            columnsBlurLive = toTarget;
            blurActive = toTarget > 0;
            return;
        }
        cancelAnimationFrame(blurRaf);
        const startVal = columnsBlurLive;
        if (toTarget > 0) blurActive = true;
        if (durationMs <= 0) {
            columnsBlurLive = toTarget;
            blurAnimating = false;
            if (toTarget === 0) blurActive = false;
            return;
        }
        const startTime = performance.now();
        blurAnimating = true;

        function tick(now) {
            const elapsed = now - startTime;
            const progress = Math.min(1, Math.max(0, elapsed / durationMs));
            // smoothstep (3p^2 - 2p^3): starts and settles with zero rate-of-change,
            // giving an ultra-gentle, silky optical ramp with zero harshness.
            const eased = progress * progress * (3 - 2 * progress);
            columnsBlurLive = startVal + (toTarget - startVal) * eased;

            if (progress < 1) {
                blurRaf = requestAnimationFrame(tick);
            } else {
                columnsBlurLive = toTarget;
                blurAnimating = false;
                if (toTarget === 0) {
                    blurActive = false;
                }
            }
        }
        blurRaf = requestAnimationFrame(tick);
    }

    $effect(() => {
        const current = slide;
        if (current === prevSlide) return;
        const wasSlide = prevSlide;
        prevSlide = current;

        const target = untrack(() => navGlass.blur ?? 12);
        const durationMs = untrack(() => navGlass.blurTransitionMs ?? 720);

        if (current === LAST_SLIDE) {
            animateBlur(target, durationMs);
        } else if (wasSlide === LAST_SLIDE) {
            animateBlur(0, 420);
        }
    });

    $effect(() => {
        const target = navGlass.blur ?? 12;
        if (slide === LAST_SLIDE && !blurAnimating) {
            columnsBlurLive = target;
        }
    });

    onMount(() => () => {
        clearTimeout(wheelReset);
        cancelAnimationFrame(blurRaf);
        document.dispatchEvent(new CustomEvent("argo-vehicle-stage", { detail: { exit: false } }));
        dispatchTug({ reset: true });
    });
</script>

<svelte:head><title>ARGO - Projects</title></svelte:head>
<svelte:window onkeydown={handleKey} />

<div
    class="presentation"
    class:force-mobile={effectiveIsMobile}
    class:tuggable={slide !== LAST_SLIDE}
    class:navigating-to-column={navigatingToColumn}
    role="region"
    aria-label="ARGO project presentation"
    onwheel={handleWheel}
    onpointerdown={handlePointerDown}
    onpointermove={handlePointerMove}
    onpointerup={handlePointerUp}
    onpointercancel={handlePointerCancel}
>
    {#if blurActive}
        <div
            class="columns-blur-layer"
            style:--columns-blur={`${columnsBlurLive}px`}
            style:--columns-fade={`${navGlass.edgeFade ?? 30}%`}
            style:--columns-blur-base-factor={navGlass.blurBaseFactor ?? 0.3}
            aria-hidden="true"
        >
            <div class="columns-blur-base"></div>
            <div class="columns-blur-edge"></div>
        </div>
    {/if}

    {#if slide === 0}
        <section class="slide slide--hero" in:fade={{ duration: 700 }} out:fade={{ duration: 420 }} style="transform: translate({text.s0PosX}vw, {text.s0PosY}vh); --title-size: {text.s0TitleSize}; --subtitle-size: {text.s0SubtitleSize}; --subtitle-spacing: {text.s0SubtitleSpacing}em; --title-gap: {text.s0Gap}rem;">
            <div class="hero-logo" role="img" aria-label={text.s0Title} style:--hero-opacity={heroGlass.opacity} style:--hero-blend={heroGlass.blendMode} style:--hero-width-factor={heroGlass.logoWidthFactor} style:--hero-max-width={`${heroGlass.logoMaxWidthVw}vw`} style:--hero-shadow-y={`${heroGlass.shadowY}px`} style:--hero-shadow-blur={`${heroGlass.shadowBlur}px`} style:--hero-shadow-opacity={heroGlass.shadowOpacity} style:--logo-opacity={heroGlass.logoOpacity ?? 1} style:--logo-brightness={heroGlass.logoBrightness ?? 1} style:--logo-blur={`${heroGlass.logoBlur ?? 0}px`} style:--logo-scale={heroGlass.logoScale ?? 1} style:--logo-offset-x={`${heroGlass.logoOffsetX ?? 0}%`} style:--logo-offset-y={`${heroGlass.logoOffsetY ?? 0}%`} style:--effect-scale={heroGlass.effectScale ?? 1} style:--effect-offset-x={`${heroGlass.effectOffsetX ?? 0}%`} style:--effect-offset-y={`${heroGlass.effectOffsetY ?? 0}%`} style:--effect-blur={`${heroGlass.effectBlur ?? 0}px`}>
                <img
                    class="hero-logo-base"
                    src="/assets/projects/argo/argologo.svg"
                    alt=""
                    aria-hidden="true"
                    draggable="false"
                />
                <div class="hero-logo-effect" aria-hidden="true">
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
            <nav class="destinations" aria-label="ARGO sections">
                {#each entries as entry, i}
                    <a
                        href={entry.href}
                        onclick={(event) => navigateColumn(event, entry.href)}
                        onmouseenter={() => hoverColumn(i)}
                        onmouseleave={() => hoverColumn(-1)}
                        onfocus={() => hoverColumn(i)}
                        onblur={() => hoverColumn(-1)}
                    >
                        <span class="column-label" in:fade={{ duration: 650, delay: 250 + i * 130 }} out:fade={{ duration: 250 }}>{entry.title}</span>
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
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
    }

    .presentation.tuggable { cursor: grab; }
    .presentation.tuggable:active { cursor: grabbing; }

    .slide {
        grid-area: 1 / 1;
        width: min(920px, 100%);
        text-align: center;
        display: grid;
        place-items: center;
        text-shadow: 0 4px 28px rgba(0, 2, 8, 0.96), 0 1px 4px #000;
        z-index: 2;
        transition: opacity 320ms cubic-bezier(0.4, 0, 0.2, 1);
    }

    .presentation.navigating-to-column .slide { opacity: 0; }

    .slide--hero { align-self: end; padding-bottom: clamp(2rem, 7vh, 5.5rem); }

    /* SVG logo sits underneath; the liquid refraction glass sits on top. */
    .hero-logo {
        position: relative;
        width: min(calc(var(--title-size) * var(--hero-width-factor, 6.35) * 1rem), var(--hero-max-width, 78vw));
        aspect-ratio: 996 / 319;
        filter: drop-shadow(0 var(--hero-shadow-y, 8px) var(--hero-shadow-blur, 30px) rgba(134, 187, 235, var(--hero-shadow-opacity, 0.2)));
    }

    .hero-logo-base {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        pointer-events: none;
        opacity: var(--logo-opacity, 1);
        filter: blur(var(--logo-blur, 0px)) brightness(var(--logo-brightness, 1));
        transform: translate(var(--logo-offset-x, 0%), var(--logo-offset-y, 0%)) scale(var(--logo-scale, 1));
        transform-origin: center;
    }

    /* The real WebGL surface is clipped to the SVG's alpha silhouette. */
    .hero-logo-effect {
        position: absolute;
        inset: 0;
        opacity: var(--hero-opacity, 0.82);
        mix-blend-mode: var(--hero-blend, screen);
        filter: blur(var(--effect-blur, 0px));
        transform: translate(var(--effect-offset-x, 0%), var(--effect-offset-y, 0%)) scale(var(--effect-scale, 1));
        transform-origin: center;
        -webkit-mask: url('/assets/projects/argo/argologo.svg') center / contain no-repeat;
        mask: url('/assets/projects/argo/argologo.svg') center / contain no-repeat;
    }

    .slide--hero p {
        margin: var(--title-gap, 1rem) 0 0;
        font-size: calc(var(--subtitle-size) * 1rem);
        font-weight: 400;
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

    /* ─── Slide 3 Blur Backdrop ─── */
    .columns-blur-layer {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 1;
    }

    /* Stepped glass: a light base blur over everything (so the vehicle
       blurs too), plus full blur at the left and right edges. */
    .columns-blur-base,
    .columns-blur-edge {
        position: absolute;
        inset: 0;
        pointer-events: none;
    }

    .columns-blur-base {
        -webkit-backdrop-filter: blur(calc(var(--columns-blur, 12px) * var(--columns-blur-base-factor, 0.3)));
        backdrop-filter: blur(calc(var(--columns-blur, 12px) * var(--columns-blur-base-factor, 0.3)));
    }

    .columns-blur-edge {
        -webkit-backdrop-filter: blur(var(--columns-blur, 12px));
        backdrop-filter: blur(var(--columns-blur, 12px));
        -webkit-mask-image: linear-gradient(90deg, #000 0%, transparent var(--columns-fade, 30%), transparent calc(100% - var(--columns-fade, 30%)), #000 100%);
        mask-image: linear-gradient(90deg, #000 0%, transparent var(--columns-fade, 30%), transparent calc(100% - var(--columns-fade, 30%)), #000 100%);
    }

    /* ─── Slide 3 Navigation Columns ─── */
    .destinations {
        position: fixed;
        inset: 0;
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        padding-top: 0;
        pointer-events: none;
        z-index: 2;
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
        pointer-events: auto;
    }

    .destinations a:last-child { border-right: 0; }
    .destinations a:focus-visible { outline: none; }

    .destinations a > .column-label {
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
