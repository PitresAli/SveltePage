<script>
    import { onMount } from 'svelte';
    let { label, children } = $props();
    let shell;
    let preview = $state(false);

    onMount(() => {
        const listeners = new AbortController();
        const options = { capture: true, signal: listeners.signal };
        let pointer = null;
        let timer;
        const isSlider = (target) => target instanceof HTMLInputElement && target.type === 'range';
        function clear() {
            pointer = null;
            clearTimeout(timer);
            preview = false;
        }
        shell.addEventListener('pointerdown', (event) => {
            if (!isSlider(event.target) || pointer !== null) return;
            clearTimeout(timer);
            pointer = event.pointerId;
            preview = true;
        }, options);
        shell.addEventListener('input', (event) => {
            if (!isSlider(event.target) || pointer !== null) return;
            preview = true;
            clearTimeout(timer);
            timer = setTimeout(clear, 300);
        }, options);
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
            window.addEventListener(type, (event) => {
                if (event.pointerId === pointer) clear();
            }, options);
        }
        window.addEventListener('blur', clear, options);
        return () => { listeners.abort(); clearTimeout(timer); };
    });
</script>

<div class="toolbox-shell" bind:this={shell} class:preview role="region" aria-label={label}>
    {@render children()}
</div>

<style>
    .toolbox-shell { display: contents; }
    .toolbox-shell > :global(.toolbox-surface) {
        position: fixed;
        inset: 76px 22px auto auto;
        box-sizing: border-box;
        width: min(460px, calc(100vw - 44px));
        max-height: calc(100svh - 94px);
        border: 1px solid var(--toolbox-border, #ffffff26);
        border-radius: 16px;
        background: var(--toolbox-background, #141317f2);
        color: var(--toolbox-text, #fff);
        backdrop-filter: blur(20px);
        box-shadow: 0 18px 60px #0006;
        font: 13px/1.45 Inter, system-ui, sans-serif;
        pointer-events: auto;
    }
    .toolbox-shell > :global(.toolbox-surface) {
        overflow: auto;
        overscroll-behavior: contain;
        transition: opacity 140ms ease;
    }
    .toolbox-shell.preview > :global(.toolbox-surface) { opacity: .35; }
    .toolbox-shell :global(.toolbox-surface > header),
    .toolbox-shell :global(.toolbox-header),
    .toolbox-shell :global(.panel-header) {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-width: 0;
        background: transparent;
    }
    .toolbox-shell :global(.toolbox-tabs),
    .toolbox-shell :global(.toolbox-mode),
    .toolbox-shell :global(.header-buttons) {
        flex-wrap: wrap;
        min-width: 0;
        max-width: 100%;
    }
    .toolbox-shell :global(.toolbox-surface button),
    .toolbox-shell :global(.toolbox-surface select),
    .toolbox-shell :global(.toolbox-surface input) { max-width: 100%; }
    @media (prefers-reduced-motion: reduce) {
        .toolbox-shell > :global(.toolbox-surface) { transition: none; }
    }
    @media (max-width: 700px) {
        .toolbox-shell > :global(.toolbox-surface) {
            inset: 68px 16px auto auto;
            width: calc(100vw - 32px);
            max-height: calc(100svh - 84px);
        }
    }
</style>
