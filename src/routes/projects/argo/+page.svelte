<script>
    import { onMount, untrack } from "svelte";
    import { fade } from "svelte/transition";
    import { page } from "$app/state";
    import { goto, replaceState } from "$app/navigation";
    import { argoChallenges, argoDesigns } from "$lib/argoContent.svelte.js";
    import { buildLog } from "$lib/changelogEntries.svelte.js";
    import { getEditProfile, getGroup } from "$lib/argo/worldSettings.svelte.js";
    import { argoNavigationContent } from "$lib/content/index.js";

    const HERO_LOGO_SRC = "/assets/projects/argo/argologo.svg";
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
    let labelsReady = $state(false);
    let reduceMotion = $state(false);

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
    const effectiveIsMobile = $derived(getEditProfile() === "mobile");

    const text = $derived(getGroup("text"));
    const navGlass = $derived(getGroup("navGlass"));
    const heroGlass = $derived(getGroup("heroGlass"));

    const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));
    const entries = argoNavigationContent.sections.map((section) => ({
        ...section,
        meta: section.href.endsWith("/challenges")
            ? `${argoChallenges.length}`
            : section.href.endsWith("/designs")
              ? `${argoDesigns.length}`
              : `${buildLog.iterationCount}`,
    }));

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
        if (event.defaultPrevented || (event.target instanceof Element &&
            event.target.closest(".toolbox-shell, .toolbox-trigger, input, select, textarea, button, a, [contenteditable]"))) return;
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

    onMount(() => {
        const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        const updateMotion = () => { reduceMotion = motion.matches; };
        updateMotion();
        motion.addEventListener("change", updateMotion);
        labelsReady = true;
        return () => {
            motion.removeEventListener("change", updateMotion);
            clearTimeout(wheelReset);
            cancelAnimationFrame(blurRaf);
            document.dispatchEvent(new CustomEvent("argo-vehicle-stage", { detail: { exit: false } }));
            dispatchTug({ reset: true });
        };
    });
</script>

<svelte:head><title>{argoNavigationContent.title} - Projects</title></svelte:head>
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
        <section class="slide slide--hero" in:fade={{ duration: 700 }} out:fade={{ duration: 420 }} style="transform: translate({text.s0PosX}vw, {text.s0PosY}vh); --title-size: {text.s0TitleSize};">
            <div class="hero-logo" role="img" aria-label={text.s0Title} style:--frost-transparency={clamp(heroGlass.frostTransparency ?? 0, 0, 1)}>
                <img class="hero-logo-base" src={HERO_LOGO_SRC} alt="" aria-hidden="true" draggable="false" />
                <div class="hero-logo-frost" aria-hidden="true"></div>
            </div>
        </section>
    {:else if slide === 1}
        <section class="slide slide--statement" in:fade={{ duration: 620 }} out:fade={{ duration: 420 }} style="--statement-width: {text.s1Width ?? 75}; transform: translate({text.s1PosX}vw, {text.s1PosY}vh); --statement-size: {text.s1Size};">
            <p class="statement">{text.s1Text}</p>
        </section>
    {:else if slide === 2}
        <section class="slide slide--statement" in:fade={{ duration: 620 }} out:fade={{ duration: 420 }} style="--statement-width: {text.s2Width ?? 75}; transform: translate({text.s2PosX}vw, {text.s2PosY}vh); --statement-size: {text.s2Size};">
            <p class="statement">{argoNavigationContent.statement}</p>
        </section>
    {:else}
        <section class="slide" in:fade={{ duration: 720 }} out:fade={{ duration: 380 }}>
            <nav class="destinations" aria-label="ARGO sections" style="--column-text-width: {text.s3Width ?? 90}%; --column-text-size: {text.s3Size ?? 3.2};">
                {#each entries as entry, i}
                    <a
                        href={entry.href}
                        onclick={(event) => navigateColumn(event, entry.href)}
                        onmouseenter={() => hoverColumn(i)}
                        onmouseleave={() => hoverColumn(-1)}
                        onfocus={() => hoverColumn(i)}
                        onblur={() => hoverColumn(-1)}
                    >
                        {#if labelsReady}
                            <span class="column-label" in:fade={{ duration: reduceMotion ? 0 : 650, delay: reduceMotion ? 0 : 250 + i * 130 }} out:fade={{ duration: reduceMotion ? 0 : 250 }}>{entry.title}</span>
                        {/if}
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
        width: min(calc(var(--title-size) * 6.35 * 1rem), 78vw);
        aspect-ratio: 996 / 319;
        isolation: isolate;
    }

    .hero-logo-base {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        pointer-events: none;
        opacity: calc(0.16 + 0.84 * var(--frost-transparency, 0));
    }

    .hero-logo-frost {
        position: absolute;
        inset: 0;
        pointer-events: none;
        opacity: calc(1 - var(--frost-transparency, 0));
        background: rgba(225, 241, 255, 0.32);
        backdrop-filter: blur(18px) saturate(1.2);
        -webkit-backdrop-filter: blur(18px) saturate(1.2);
        -webkit-mask: url('/assets/projects/argo/argologo.svg') center / contain no-repeat;
        mask: url('/assets/projects/argo/argologo.svg') center / contain no-repeat;
    }

    .slide--statement { width: min(calc(var(--statement-width, 75) * 1vw), calc(100vw - 2.5rem)); }

    .statement {
        width: 100%;
        overflow-wrap: anywhere;
        margin: 0;
        font-family: var(--argo-display, "Pavanam", sans-serif);
        font-size: clamp(1rem, calc(var(--statement-size) * 0.8333vw), calc(var(--statement-size) * 1rem));
        font-weight: 400;
        line-height: 1.04;
        letter-spacing: normal;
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
        font-family: var(--argo-display, "Pavanam", sans-serif);
        width: var(--column-text-width, 90%);
        text-align: center;
        overflow-wrap: anywhere;
        font-size: clamp(1rem, calc(var(--column-text-size, 3.2) * 1.03125vw), calc(var(--column-text-size, 3.2) * 1rem));
        font-weight: 400;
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
