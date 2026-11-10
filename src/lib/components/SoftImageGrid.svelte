<script>
    import { onMount } from 'svelte';
    import { MosaicGlassRenderer } from '$lib/webgl/MosaicGlassRenderer.js';

    let { images = [], columns = 4, options = {}, onselect = () => {} } = $props();
    let grid = $state();
    let canvas = $state();
    let ready = $state(false);
    let mounted = $state(false);
    let layoutWidth = $state(0);
    let layoutColumns = $state(4);
    let contextVersion = $state(0);
    let renderer;
    let reducedMotion = false;
    let finePointer = false;
    let failed = false;
    let generation = 0;
    const items = $derived(images.map((image) => typeof image === 'string' ? { src: image } : image));

    $effect(() => {
        const sources = items.map((item) => item.thumbnail ?? item.src);
        const width = layoutWidth, count = layoutColumns;
        contextVersion;
        if (!mounted || failed || !width || !sources.length) return;
        ready = false;
        const current = ++generation;
        renderer?.setImages(sources, count, width).then((loaded) => {
            if (current === generation) ready = loaded && renderer.hasDrawn;
        }).catch(() => { if (current === generation) { ready = false; failed = true; } });
    });

    $effect(() => { const values = { ...options }; contextVersion; if (mounted) renderer?.setOptions(values); });

    function hover(index) {
        if (finePointer && !reducedMotion) renderer?.setActive(index);
    }

    onMount(() => {
        try { renderer = new MosaicGlassRenderer(canvas, () => { ready = true; }); } catch { failed = true; }
        const reduce = matchMedia('(prefers-reduced-motion: reduce)');
        const pointer = matchMedia('(hover: hover) and (pointer: fine)');
        const updatePreferences = () => {
            reducedMotion = reduce.matches; finePointer = pointer.matches;
            if (reducedMotion || !finePointer) renderer?.setActive(-1, true);
        };
        updatePreferences();
        reduce.addEventListener('change', updatePreferences); pointer.addEventListener('change', updatePreferences);
        const resize = new ResizeObserver(() => {
            layoutWidth = grid.clientWidth;
            layoutColumns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
        });
        resize.observe(grid);
        const visibility = new IntersectionObserver(([entry]) => renderer?.setVisible(entry.isIntersecting), { rootMargin: '200px' });
        visibility.observe(grid);
        const lost = (event) => { event.preventDefault(); ready = false; generation++; renderer?.destroy(false); };
        const restored = () => {
            renderer?.destroy(false);
            try { renderer = new MosaicGlassRenderer(canvas, () => { ready = true; }); failed = false; contextVersion++; } catch { failed = true; }
        };
        canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', restored);
        mounted = true;
        return () => {
            generation++;
            resize.disconnect(); visibility.disconnect();
            reduce.removeEventListener('change', updatePreferences); pointer.removeEventListener('change', updatePreferences);
            canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', restored);
            renderer?.destroy();
        };
    });
</script>

<div class="soft-image-grid" class:ready bind:this={grid} style={`--grid-columns: ${columns}; --grid-radius: ${options.radius ?? 14}px;`} onpointerleave={() => hover(-1)}>
    <canvas bind:this={canvas} aria-hidden="true"></canvas>
    {#each items as image, index}
        <button class="image-tile" type="button" aria-label={`Open image ${index + 1}`} onpointerenter={() => hover(index)} onfocus={() => renderer?.setActive(reducedMotion ? -1 : index, true)} onblur={() => renderer?.setActive(-1, true)} onclick={() => onselect(index)}>
            <img src={image.thumbnail ?? image.src} alt={image.alt ?? `Gallery image ${index + 1}`} loading="lazy" draggable="false" />
        </button>
    {/each}
</div>

<style>
    .soft-image-grid { position: relative; display: grid; grid-template-columns: repeat(var(--grid-columns, 4), minmax(0, 1fr)); gap: 0; width: 100%; isolation: isolate; background: #fff; }
    canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; opacity: 0; z-index: 1; }
    .ready canvas { opacity: 1; }
    .image-tile { position: relative; z-index: 2; display: block; width: 100%; min-width: 0; aspect-ratio: 1; padding: 0; margin: 0; border: 0; background: transparent; cursor: zoom-in; -webkit-tap-highlight-color: transparent; }
    .image-tile img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: var(--grid-radius, 14px); }
    .ready .image-tile img { opacity: 0; }
    .image-tile:focus-visible { outline: 2px solid #222; outline-offset: -5px; border-radius: var(--grid-radius); }
    @media (max-width: 700px) { .soft-image-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
