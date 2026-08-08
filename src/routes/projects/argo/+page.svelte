<script>
    import { onMount } from "svelte";
    import { fade } from "svelte/transition";
    import { argoChallenges, argoDesigns } from "$lib/argoContent.svelte.js";
    import { buildLog } from "$lib/changelogEntries.svelte.js";

    const LAST_SLIDE = 3;
    let slide = $state(0);
    let locked = false;
    let wheelDistance = 0;
    let wheelReset;
    let pointerStartY = 0;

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
    role="region"
    aria-label="ARGO project presentation"
    tabindex="0"
    onwheel={handleWheel}
    onpointerdown={handlePointerDown}
    onpointerup={handlePointerUp}
>
    {#key slide}
        {#if slide === 0}
            <section class="slide slide--hero" in:fade={{ duration: 700 }} out:fade={{ duration: 420 }}>
                <h1>ARGO</h1>
                <p>Underwater ROV</p>
            </section>
        {:else if slide === 1}
            <section class="slide" in:fade={{ duration: 620 }} out:fade={{ duration: 420 }}>
                <p class="statement">An underwater vehicle shaped by testing, failure, and the next dive.</p>
            </section>
        {:else if slide === 2}
            <section class="slide" in:fade={{ duration: 620 }} out:fade={{ duration: 420 }}>
                <p class="statement">My work lives where mechanics, electronics, and control meet.</p>
            </section>
        {:else}
            <nav class="destinations" aria-label="ARGO sections" in:fade={{ duration: 720 }} out:fade={{ duration: 380 }}>
                {#each entries as entry}
                    <a href={entry.href}>
                        <span>{entry.title}</span>
                        <small>{entry.meta}</small>
                    </a>
                {/each}
            </nav>
        {/if}
    {/key}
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
        width: min(920px, 100%);
        text-align: center;
        display: grid;
        place-items: center;
        text-shadow: 0 4px 28px rgba(0, 2, 8, 0.96), 0 1px 4px #000;
    }

    .slide--hero { align-self: end; padding-bottom: clamp(2rem, 7vh, 5.5rem); }

    h1 {
        margin: 0;
        font-family: var(--argo-display, "Syne", sans-serif);
        font-size: clamp(4.6rem, 13vw, 9.5rem);
        line-height: 0.86;
        font-weight: 700;
        letter-spacing: 0.16em;
        text-indent: 0.16em;
        color: #fff;
    }

    .slide--hero p {
        margin: 1rem 0 0;
        font-size: 0.6rem;
        font-weight: 600;
        letter-spacing: 0.42em;
        text-transform: uppercase;
        color: rgba(229, 238, 248, 0.58);
    }

    .statement {
        max-width: 820px;
        margin: 0;
        font-family: var(--argo-display, "Syne", sans-serif);
        font-size: clamp(2.1rem, 5.6vw, 4.8rem);
        font-weight: 560;
        line-height: 1.04;
        letter-spacing: -0.035em;
        color: rgba(255, 255, 255, 0.94);
    }

    .destinations {
        position: fixed;
        inset: 0;
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        padding-top: 0;
    }

    .destinations a {
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.75rem;
        border-right: 1px solid rgba(220, 235, 250, 0.14);
        color: #fff;
        text-decoration: none;
        text-shadow: 0 3px 24px rgba(0, 2, 8, 0.98);
        transition: background 320ms ease, color 320ms ease;
    }

    .destinations a:last-child { border-right: 0; }
    .destinations a:hover, .destinations a:focus-visible { background: rgba(210, 230, 248, 0.07); outline: none; }

    .destinations span {
        font-family: var(--argo-display, "Syne", sans-serif);
        font-size: clamp(1.35rem, 3.3vw, 3.2rem);
        font-weight: 620;
        text-transform: uppercase;
        letter-spacing: 0.025em;
    }

    .destinations small {
        font-size: 0.55rem;
        letter-spacing: 0.25em;
        color: rgba(226, 237, 247, 0.42);
    }

    @media (max-width: 700px) {
        .presentation { padding-inline: 1.25rem; }
        .destinations { grid-template-columns: 1fr; grid-template-rows: repeat(3, 1fr); }
        .destinations a { border-right: 0; border-bottom: 1px solid rgba(220, 235, 250, 0.14); }
        .destinations a:last-child { border-bottom: 0; }
    }
</style>
