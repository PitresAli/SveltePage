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

    const PARAGRAPHS = [
        "How something came to be the way it is, that's the part I want to know. Any design: physical, digital, or the kind you can't shape in your head. A scene in a film, a city. Some of it comes from understanding the world. Some of it is a tough call someone made to get the thing out on time, which time then forgets. Some of it is just an intertwined mess. How many layers does an object have?",
        "I would start with the layer that gets you first. It's the visual, the sound, and the whole picture all at once, outside of likes and dislikes. It comes in as a continuous stream, and the deep ones just keep you ruminating long after their moment. That's inspiration. People made those things, and I still feel what they made, their vision. And it lets me daydream of what I can make, and build on that.",
        "It's hard to make something new. Ideas I've seen have a history, and it links them to a ground. You can't make something purely original out of thin air, as hard as I try. You need to develop from something. A canvas to start on, like a car and what it already means to people, or houses with their purposes and their regions. They came from requirements, and through time they became something attractive.<br><br>What I want is to design new technology that doesn't have a cultural root. It's still hard, you have nothing to really lean on, and people get confused because they can't attach it to anything. But it isn't groundless. What it has to do for someone, and how it does it, holds it in place. Design is building on an idea, and having no root means you build in the air a little. It becomes a new canvas, to dream a new perspective on. Even with old tools. The point is moving the culture with technology and art.",
        "Argo, it's a team project I've been working on, an ROV built to go deep into the Hranice Abyss. It doesn't have a rooted design, so it was a great challenge to design how it looked and worked, and I'm still working on new iterations, from the construction to the electronics. And a mouse I started to learn PCB design, which is expanding into a real product prototype, exploring capacitive touch and what else it can be. And this website, working on it on and off for months, taking much longer than I anticipated, because I want each page to feel like its own thing.",
        "I'm a student, mechanical engineering at VUT in Brno. Part time at ABB as an associate designer. And I keep at my father's snack brand, Čát Čapát, with graphics, and building or fixing what he needs. Small jobs, but I'm learning what it takes to run a business."
    ];

    // Quiet period that marks the end of a gesture. Short, so that stopping and
    // scrolling again responds immediately.
    const GESTURE_GAP = 140;

    // Hard ceiling on how long a single gesture can suppress further steps.
    // Without it, continuous scrolling (or a long momentum tail) keeps pushing
    // the release out and the page stops responding entirely.
    const MAX_LOCK = 800;

    let activeIndex = $state(0);
    let stageEl = $state();

    function resetParaScroll(index, dir) {
        const apply = () => {
            const paras = document.querySelectorAll('.para');
            const el = paras[index];
            if (el) {
                el.scrollTop = dir < 0 ? el.scrollHeight : 0;
            }
        };
        apply();
        setTimeout(apply, 10);
    }

    function step(dir) {
        const next = activeIndex + dir;
        if (next < 0 || next >= PARAGRAPHS.length) return false;
        activeIndex = next;
        resetParaScroll(next, dir);
        return true;
    }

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
        if (['ArrowDown', 'PageDown', ' ', 'ArrowUp', 'PageUp'].includes(e.key) &&
            e.target?.closest?.('button, a, select, [role="button"], [role="slider"]')) return;

        if (e.key === 'g' || e.key === 'G') {
            e.preventDefault();
            showSettings = !showSettings;
        } else if (e.key === 'Escape' && showSettings) {
            showSettings = false;
        } else if (['ArrowDown', 'PageDown', ' '].includes(e.key)) {
            e.preventDefault();
            step(1);
        } else if (['ArrowUp', 'PageUp'].includes(e.key)) {
            e.preventDefault();
            step(-1);
        }
    }

    onMount(() => {
        const t = setTimeout(() => (mounted = true), 50);
        window.addEventListener('keydown', onKeydown);

        // One gesture moves exactly one paragraph, whatever its size. The page
        // itself never scrolls — advancing is driven by the input, not by a
        // scroll position, so a long fling and a short nudge do the same thing
        // and a half-scroll can't leave you between two paragraphs.
        let locked = false;
        let lockedAt = 0;
        let peakAbs = 0;
        let idleTimer;

        // True once a gesture has been used to scroll a paragraph's own text.
        // That gesture then belongs to the paragraph for its whole duration —
        // without this, one long scroll runs the text to its end and keeps
        // going straight into the next paragraph.
        let innerClaimed = false;

        function inPanel(target) {
            return !!target?.closest?.('aside.panel');
        }

        function armRelease() {
            clearTimeout(idleTimer);
            idleTimer = setTimeout(() => {
                locked = false;
                peakAbs = 0;
                innerClaimed = false;
            }, GESTURE_GAP);
        }

        /**
         * Advance one paragraph, but only if this input begins a new gesture.
         *
         * The lock must be released two ways: shortly after input stops, and
         * unconditionally once MAX_LOCK has elapsed. Only having the first means
         * a momentum tail — or someone simply scrolling continuously — keeps
         * renewing the lock forever and the page stops responding.
         */
        function tryStep(dir, momentum = false) {
            const now = performance.now();

            if (locked) {
                // A decaying tail is the tail of the gesture already counted, so
                // it never earns another step however long it runs. Steady or
                // rising input is the reader still scrolling, and that does get
                // through once the ceiling lapses.
                if (momentum || now - lockedAt < MAX_LOCK) {
                    armRelease();
                    return false;
                }
                locked = false;
            }

            locked = true;
            lockedAt = now;
            armRelease();
            return step(dir);
        }

        function isScrollable(target, delta) {
            // Guarded: a wheel event's target is not always an Element (it can
            // be the document or window), and an unguarded .closest() throws
            // out of the handler and kills paging entirely.
            const el = target?.closest?.('.para');
            if (!el) return false;
            // Overflowing is not the same as scrollable. With `overflow: visible`
            // the text simply spills and scrollTop can never move, so deferring
            // to a native scroll here strands the reader on that paragraph with
            // no way forward. Only yield if the element genuinely scrolls.
            if (!/(auto|scroll)/.test(getComputedStyle(el).overflowY)) return false;
            // Only scrollable if the content is actually taller than the container
            // by a meaningful amount to prevent wobbling from sub-pixel rendering.
            if (el.scrollHeight <= el.clientHeight + 10) return false;

            if (delta > 0) {
                // scrolling down
                return el.scrollHeight - el.clientHeight - el.scrollTop > 2;
            } else {
                // scrolling up
                return el.scrollTop > 2;
            }
        }

        function onWheel(e) {
            if (inPanel(e.target)) return;

            if (isScrollable(e.target, e.deltaY)) {
                // Hand this gesture to the paragraph's own scrollbar and mark it
                // claimed, so reaching the end of the text mid-gesture doesn't
                // spill over into a page change.
                innerClaimed = true;
                armRelease();
                return;
            }

            e.preventDefault();

            if (innerClaimed) {
                // Same gesture that was reading the text — it stops here. The
                // reader has to lift off and scroll again to move on.
                armRelease();
                return;
            }

            const abs = Math.abs(e.deltaY);
            if (abs < 0.5) return;
            // Measured against the gesture's peak, not the previous event:
            // momentum decays gradually, so a per-event comparison reads as
            // "steady" and lets a single flick step twice.
            peakAbs = Math.max(peakAbs, abs);
            const decaying = abs < peakAbs * 0.8;
            tryStep(Math.sign(e.deltaY), decaying);
        }

        let touchY = null;
        function onTouchStart(e) {
            if (inPanel(e.target)) return;
            touchY = e.touches[0]?.clientY ?? null;
        }
        function onTouchMove(e) {
            if (touchY === null || inPanel(e.target)) return;
            const dy = touchY - (e.touches[0]?.clientY ?? touchY);

            if (isScrollable(e.target, dy)) {
                innerClaimed = true;
                armRelease();
                touchY = e.touches[0].clientY;
                return;
            }
            e.preventDefault();

            // A swipe that was reading the text keeps belonging to it until the
            // finger lifts, so running out of text mid-swipe can't page.
            if (innerClaimed) return;

            if (Math.abs(dy) < 15) return;
            // Re-baseline on a successful step so a long drag can advance again
            // once the lock lapses, instead of measuring from first contact.
            if (tryStep(Math.sign(dy))) touchY = e.touches[0]?.clientY ?? touchY;
        }
        function onTouchEnd() {
            touchY = null;
            innerClaimed = false;
        }

        window.addEventListener('wheel', onWheel, { passive: false });
        window.addEventListener('touchstart', onTouchStart, { passive: true });
        window.addEventListener('touchmove', onTouchMove, { passive: false });
        window.addEventListener('touchend', onTouchEnd, { passive: true });

        return () => {
            clearTimeout(t);
            clearTimeout(idleTimer);
            window.removeEventListener('keydown', onKeydown);
            window.removeEventListener('wheel', onWheel);
            window.removeEventListener('touchstart', onTouchStart);
            window.removeEventListener('touchmove', onTouchMove);
            window.removeEventListener('touchend', onTouchEnd);
        };
    });

    function goTo(i) {
        const dir = i - activeIndex;
        activeIndex = Math.max(0, Math.min(PARAGRAPHS.length - 1, i));
        resetParaScroll(activeIndex, dir);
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

    <main class="about-main relative">
        <div class="stage" bind:this={stageEl}>
            <header class="flex flex-col h-full text-center transition-opacity duration-1000" class:opacity-0={!mounted}>
                <div class="mb-0 shrink-0">
                    <BackButton />
                </div>
                <h1
                    class="shrink-0 text-[2.81rem] sm:text-[3.375rem] md:text-[4.5rem] lg:text-[5.625rem] xl:text-[6.75rem] leading-none bg-gradient-to-b from-white via-white/80 to-white/40 bg-clip-text text-transparent text-center w-fit mx-auto"
                    style="font-family: var(--heading-font, 'Italiana', serif); font-weight: var(--heading-weight, bold); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); view-transition-name: page-header;"
                >
                    about
                </h1>

                <div class="flex-1 min-h-0 relative mt-8 mb-6 mx-auto w-full max-w-2xl px-6" style="mask-image: linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%); -webkit-mask-image: linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%);">
                    <div class="para-slot h-full relative">
                        {#each PARAGRAPHS as text, i}
                            <div
                                class="para absolute inset-0 w-full h-full overflow-y-auto no-scrollbar"
                                class:is-active={i === activeIndex}
                                class:is-past={i < activeIndex}
                                aria-hidden={i !== activeIndex}
                            >
                                <div class="flex flex-col min-h-full justify-center">
                                    <p class="text-[1.4rem] md:text-lg leading-snug font-medium tracking-tight bg-gradient-to-b from-white to-white/60 bg-clip-text text-transparent drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)] pb-12 pt-12">
                                        {@html text}
                                    </p>
                                </div>
                            </div>
                        {/each}
                    </div>
                </div>

                <nav class="dots shrink-0" aria-label="Sections">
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

    /* Above the black cover, so the title and back button stay visible while it
       fades out rather than being hidden behind it. */
    .about-main {
        position: relative;
        z-index: 60;
        max-width: 48rem;
        margin: 0 auto;
        height: 100vh;
    }

    .stage {
        height: 100vh;
        display: flex;
        flex-direction: column;
        justify-content: flex-start;
        padding: 4rem 1.5rem 2rem 1.5rem;
    }

    .no-scrollbar::-webkit-scrollbar {
        display: none;
    }
    .no-scrollbar {
        -ms-overflow-style: none;
        scrollbar-width: none;
    }

    .para-slot {
        position: relative;
        height: 100%;
    }

    .para {
        /* Travel distance of the nudge. A variable so reduced-motion can shrink
           it rather than remove it — killing it outright left no directional
           cue at all, which is what made the change read as a plain crossfade. */
        --nudge: 2.75rem;

        margin: 0 auto;
        text-align: center;
        opacity: 0;
        /* Keeps a paragraph's own scrolling from chaining into the page. */
        overscroll-behavior: contain;
        /* Not yet read, so it waits below and rises into place. */
        transform: translateY(var(--nudge));
        /* The outgoing paragraph holds briefly, then eases out over a longer
           ramp — snapping it to zero read as the text vanishing rather than
           leaving. */
        transition:
            opacity 0.5s ease 0.03s,
            transform 0.5s ease 0.03s;
        pointer-events: none;
        will-change: opacity, transform;
    }

    .para.is-active {
        opacity: 1;
        transform: none;
        pointer-events: auto;
        /* Arrives once the outgoing one is well on its way out, so the two
           read as a handoff instead of overlapping into a blur. */
        transition:
            opacity 0.45s ease-out 0.28s,
            transform 0.55s cubic-bezier(0.22, 1, 0.36, 1) 0.28s;
    }

    /* Already read, so it sits above. Because position in the stack decides the
       offset, the whole set moves up when you scroll down and down when you
       scroll up — the direction follows the reading order for free. */
    .para.is-past {
        opacity: 0;
        transform: translateY(calc(var(--nudge) * -1));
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
        /* Under .about-main (60) but over the skybox canvas (0), so the black
           box conceals the sky while the heading and back button ride on top. */
        z-index: 50;
        background: #000;
        pointer-events: none;
        animation: fade-from-black 400ms ease-out 300ms forwards;
    }

    @keyframes fade-from-black {
        from { opacity: 1; }
        to { opacity: 0; }
    }

    .dots {
        display: flex;
        justify-content: center;
        gap: 0;
        margin-top: 3.5rem;
    }

    .dot {
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        padding: 0;
        border: none;
        background: transparent;
        cursor: pointer;
    }

    .dot::after {
        content: '';
        width: 0.4rem;
        height: 0.4rem;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.28);
        transition: background 0.3s ease, transform 0.3s ease;
    }

    .dot:hover::after { background: rgba(255, 255, 255, 0.55); }

    .dot.on::after {
        background: rgba(255, 255, 255, 0.9);
        transform: scale(1.4);
    }

    .dot:focus-visible { outline: 2px solid white; outline-offset: -3px; }

    /* Only movement is suppressed here. Opacity fades are not a vestibular
       trigger, and killing them made the page cut to content with no fade at
       all — which is worse, not gentler. */
    @media (prefers-reduced-motion: reduce) {
        /* Reduced, not removed: a short nudge still says which way you went,
           without the larger travel that the setting is actually about. */
        .para {
            --nudge: 0.75rem;
            transition:
                opacity 0.5s ease 0.03s,
                transform 0.5s ease 0.03s;
        }

        .para.is-active {
            transition:
                opacity 0.45s ease 0.28s,
                transform 0.45s ease 0.28s;
        }

        .dot::after {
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
