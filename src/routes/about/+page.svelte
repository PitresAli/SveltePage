<script>
    import { onMount } from "svelte";
    import { dev } from "$app/environment";
    import defaults from "$lib/cloudConfig.json";
    import presetStore from "$lib/aboutPresets.json";
    import BackButton from "$lib/components/BackButton.svelte";
    import SkyboxViewer from "$lib/components/SkyboxViewer.svelte";

    // The live look is baked at build time from the committed preset, so every
    // visitor sees the same thing regardless of their localStorage. The live
    // raymarcher is deliberately not imported here — it never reaches this page.
    const preset = presetStore.presets.find((p) => p.id === presetStore.active) ?? null;

    const LOCAL_KEY = 'aboutLocalEdits';

    // These drift every frame while their animation is on, so they are excluded
    // from change tracking — otherwise the page would be permanently "dirty" and
    // would write to localStorage on every rAF. Their current values are still
    // captured on ship, where a starting yaw is genuinely meaningful.
    function animatedKeys(s) {
        const keys = [];
        if (s.autoRotateY) keys.push('cameraRotY');
        if (s.autoRotateX) keys.push('cameraRotX');
        if (s.enableLensDistortion && s.autoLensDistortion) keys.push('lensDistortion');
        return keys;
    }

    function baseline() {
        return { ...defaults, ...(preset?.settings ?? {}), viewerMode: 'skybox' };
    }

    function freshSettings() {
        const base = baseline();
        if (typeof localStorage === 'undefined') return base;
        try {
            const saved = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '{}');
            // Only overlay keys the preset still knows about, so a reshipped
            // preset isn't shadowed forever by stale local values.
            for (const k of Object.keys(saved)) if (k in base) base[k] = saved[k];
        } catch {
            /* ignore malformed local edits */
        }
        return base;
    }

    let settings = $state(freshSettings());
    let mounted = $state(false);
    let showSettings = $state(false);
    let shipState = $state('');

    // Placeholder copy — one screen of scroll each.
    const PARAGRAPHS = [
        "I'm an engineering student in Brno. I spend a lot of time learning how things came to be the way they are. Sometimes that's a machine or a product, other times it's a piece of software, a building, or an idea. I enjoy seeing how something that looks complicated is often built on a few simple principles, and I like the things that still can't quite be explained.",
        "Most of what I make starts as a question I couldn't answer by reading. I'll build a small version of the thing just to watch it behave, and usually the model is wrong in a way that teaches me more than getting it right would have.",
        "I like problems that sit between disciplines — where the physics is straightforward but the geometry isn't, or where the maths is fine until someone has to actually use it. That gap is where most of the interesting work seems to live.",
        "Lately that's meant fluid simulation, rendering, and the slow business of making something run fast enough to be worth looking at. A lot of it is deleting work rather than adding it.",
        "If you're working on something in that direction, I'd like to hear about it."
    ];

    // Fraction of a viewport of scrolling that advances one paragraph.
    const STEP = 0.45;

    let activeIndex = $state(0);
    let stageEl = $state();

    // The shared layout puts `overflow-x-hidden` on <main>, which makes it the
    // scroll container rather than the window — so window scroll events never
    // fire. Find the real scroller instead of assuming one.
    function findScroller(node) {
        let el = node?.parentElement;
        while (el && el !== document.body) {
            const cs = getComputedStyle(el);
            if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight) return el;
            el = el.parentElement;
        }
        if (document.body.scrollHeight > document.body.clientHeight) {
            const cs = getComputedStyle(document.body);
            if (/(auto|scroll)/.test(cs.overflowY)) return document.body;
        }
        return window;
    }

    const scrollY = (t) => (t === window ? window.scrollY : t.scrollTop);
    const viewH = (t) => (t === window ? window.innerHeight : t.clientHeight);

    let scroller;

    // Diff against the committed preset, ignoring anything currently animating.
    const localEdits = $derived.by(() => {
        const base = baseline();
        const skip = animatedKeys(settings);
        const diff = {};
        for (const k of Object.keys(base)) {
            if (skip.includes(k)) continue;
            if (JSON.stringify(settings[k]) !== JSON.stringify(base[k])) diff[k] = settings[k];
        }
        return diff;
    });

    const dirty = $derived(Object.keys(localEdits).length > 0);

    // Debounced so a slider drag doesn't hammer localStorage.
    let persistTimer;
    $effect(() => {
        const snapshot = $state.snapshot(localEdits);
        clearTimeout(persistTimer);
        persistTimer = setTimeout(() => {
            try {
                if (Object.keys(snapshot).length) {
                    localStorage.setItem(LOCAL_KEY, JSON.stringify(snapshot));
                } else {
                    localStorage.removeItem(LOCAL_KEY);
                }
            } catch {
                /* storage may be unavailable */
            }
        }, 400);
        return () => clearTimeout(persistTimer);
    });

    function reset() {
        try { localStorage.removeItem(LOCAL_KEY); } catch { /* ignore */ }
        const next = baseline();
        for (const k in next) settings[k] = next[k];
        shipState = '';
    }

    /** Write the current look back into the active preset in the repo. */
    async function ship() {
        if (!preset) return;
        shipState = 'shipping…';
        try {
            const res = await fetch('/api/presets', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: preset.name,
                    source: preset.source,
                    settings: $state.snapshot(settings)
                })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error ?? 'ship failed');

            // Now committed, so the local overlay would only shadow it.
            try { localStorage.removeItem(LOCAL_KEY); } catch { /* ignore */ }
            shipState = 'shipped — commit aboutPresets.json to publish';
        } catch (e) {
            shipState = `failed: ${e.message}`;
        }
    }

    function onKeydown(e) {
        // Ignore while typing in the panel's own inputs.
        const tag = e.target?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
        if (e.metaKey || e.ctrlKey || e.altKey) return;

        if (e.key === 'g' || e.key === 'G') {
            e.preventDefault();
            showSettings = !showSettings;
        } else if (e.key === 'Escape' && showSettings) {
            showSettings = false;
        }
    }

    onMount(() => {
        const t = setTimeout(() => (mounted = true), 50);
        window.addEventListener('keydown', onKeydown);

        scroller = findScroller(stageEl);

        // One viewport of scroll advances one paragraph. Computed straight from
        // the scroll event — it is two reads and some arithmetic, and gating it
        // behind rAF has the same backgrounded-tab problem as above.
        function onScroll() {
            const step = (viewH(scroller) || 1) * STEP;
            const raw = scrollY(scroller) / step;
            activeIndex = Math.max(0, Math.min(PARAGRAPHS.length - 1, Math.round(raw)));
        }

        onScroll();
        scroller.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);

        return () => {
            clearTimeout(t);
            window.removeEventListener('keydown', onKeydown);
            scroller?.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
        };
    });

    function goTo(i) {
        const target = scroller ?? window;
        target.scrollTo({
            top: i * viewH(target) * STEP,
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
        });
    }
</script>

<svelte:head>
    <title>about</title>
</svelte:head>

<div class="about-page relative">
    {#if preset}
        <SkyboxViewer
            imageUrl={preset.images?.['4k']?.url ?? preset.source}
            imageUrlLow={preset.images?.['2k']?.url ?? ''}
            {settings}
        />
    {/if}

    {#if showSettings}
        {#await import('$lib/components/SkyboxSettings.svelte') then M}
            <M.default
                {settings}
                presetName={preset?.name ?? ''}
                onReset={reset}
                {dirty}
                canShip={dev && !!preset}
                {shipState}
                onShip={ship}
            />
        {/await}
    {/if}

    <div class="fade-cover" aria-hidden="true"></div>

    <main
        class="about-main relative z-10"
        style="height: {100 + (PARAGRAPHS.length - 1) * STEP * 100}vh;"
    >
        <div class="stage" bind:this={stageEl}>
            <header class="text-center transition-opacity duration-1000" class:opacity-0={!mounted}>
                <div class="mb-12">
                    <BackButton />
                </div>
                <h1
                    class="text-[3.5rem] sm:text-[4.5rem] md:text-[6rem] lg:text-[8rem] xl:text-[10rem] leading-none bg-gradient-to-b from-white via-white/80 to-white/40 bg-clip-text text-transparent text-center w-fit mx-auto"
                    style="font-family: var(--heading-font, 'Italiana', serif); font-weight: var(--heading-weight, bold); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); view-transition-name: page-header;"
                >
                    about
                </h1>

                <div class="para-slot mt-12 mx-auto max-w-2xl px-6">
                    {#each PARAGRAPHS as text, i}
                        <p
                            class="para text-base md:text-lg leading-snug font-medium tracking-tight bg-gradient-to-b from-white to-white/60 bg-clip-text text-transparent drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]"
                            class:is-active={i === activeIndex}
                            class:is-past={i < activeIndex}
                            aria-hidden={i !== activeIndex}
                        >
                            {text}
                        </p>
                    {/each}
                </div>

                <nav class="dots" aria-label="Sections">
                    {#each PARAGRAPHS as _, i}
                        <button
                            class="dot"
                            class:on={i === activeIndex}
                            aria-label={`Go to paragraph ${i + 1}`}
                            aria-current={i === activeIndex}
                            onclick={() => goTo(i)}
                        ></button>
                    {/each}
                </nav>
            </header>
        </div>
    </main>

    {#if !preset}
        <p class="no-preset">
            No sky preset is set live yet — create one in <a href="/about/edit">/about/edit</a>.
        </p>
    {/if}
</div>

<style>
    .about-page {
        background: #000;
        min-height: 100vh;
        /* `clip` contains the fixed canvas without creating a scroll container —
           `hidden` would, and that silently breaks the sticky heading. */
        overflow-x: clip;
    }

    .about-main {
        position: relative;
        z-index: 10;
        max-width: 48rem;
        margin: 0 auto;
    }

    /* Sticky rather than fixed so the heading participates in normal layout —
       it stays put for the whole scroll while paragraphs cycle beneath it. */
    .stage {
        position: sticky;
        top: 0;
        height: 100vh;
        display: flex;
        flex-direction: column;
        justify-content: center;
        padding: 3rem 1.5rem;
    }

    /* Paragraphs are stacked in one place; only the active one is visible, so
       the block never reflows as the copy length changes. */
    .para-slot {
        position: relative;
        min-height: 11rem;
    }

    .para {
        position: absolute;
        inset: 0 0 auto 0;
        margin: 0 auto;
        padding: 0 1.5rem;
        text-align: center;
        opacity: 0;
        /* Waiting below, ready to rise into place. */
        transform: translateY(2.25rem);
        /* Leaving is quick and immediate; see .is-active for the arrival delay. */
        transition:
            opacity 0.32s ease-in,
            transform 0.32s ease-in;
        pointer-events: none;
        will-change: opacity, transform;
    }

    .para.is-active {
        opacity: 1;
        transform: none;
        pointer-events: auto;
        /* Held back so the outgoing paragraph has cleared before this one
           arrives — without the delay the two overlap and read as a blur
           rather than a handoff. */
        transition:
            opacity 0.45s ease-out 0.18s,
            transform 0.55s cubic-bezier(0.22, 1, 0.36, 1) 0.18s;
    }

    /* Already-read paragraphs leave upward, out of the viewport. */
    .para.is-past {
        opacity: 0;
        transform: translateY(-2.25rem);
    }

    /* Continues the home page's fade-to-black on exit, so the handover between
       the two pages reads as one movement rather than a cut.

       An animation rather than a transition: a transition needs the opaque
       state to be painted before the class flips, and at mount speed that
       frame often never happens — so it snapped to clear and no fade was
       visible at all. An animation always runs from its first keyframe. */
    .fade-cover {
        position: fixed;
        inset: 0;
        z-index: 100;
        background: #000;
        pointer-events: none;
        animation: fade-from-black 400ms ease-out forwards;
    }

    @keyframes fade-from-black {
        from { opacity: 1; }
        to { opacity: 0; }
    }

    .dots {
        display: flex;
        justify-content: center;
        gap: 0.5rem;
        margin-top: 3.5rem;
    }

    .dot {
        width: 0.4rem;
        height: 0.4rem;
        padding: 0;
        border: none;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.28);
        cursor: pointer;
        transition: background 0.3s ease, transform 0.3s ease;
    }

    .dot:hover { background: rgba(255, 255, 255, 0.55); }

    .dot.on {
        background: rgba(255, 255, 255, 0.9);
        transform: scale(1.4);
    }

    /* Only movement is suppressed here. Opacity fades are not a vestibular
       trigger, and killing them made the page cut to content with no fade at
       all — which is worse, not gentler. */
    @media (prefers-reduced-motion: reduce) {
        .para,
        .para.is-active,
        .para.is-past {
            transform: none;
        }

        .para {
            transition: opacity 0.3s ease;
        }

        .para.is-active {
            transition: opacity 0.35s ease 0.12s;
        }

        .dot {
            transition-duration: 0.01ms;
        }
    }

    .no-preset {
        position: fixed;
        inset-inline: 0;
        bottom: 1.5rem;
        z-index: 20;
        margin-inline: auto;
        width: fit-content;
        max-width: 90vw;
        padding: 0.5rem 0.9rem;
        border-radius: 0.4rem;
        background: rgba(0, 0, 0, 0.55);
        color: rgba(255, 255, 255, 0.6);
        font-size: 0.75rem;
    }

    .no-preset a { color: rgba(255, 255, 255, 0.9); text-decoration: underline; }
</style>
