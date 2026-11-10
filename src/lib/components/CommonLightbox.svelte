<script>
    import { onMount } from 'svelte';
    import { fade } from 'svelte/transition';
    import BackButton from './BackButton.svelte';
    import CommonLoadingLogo from './CommonLoadingLogo.svelte';

    let { images = [], index = $bindable(0), title = 'Gallery', onclose, settings = {}, displayFont = 'Italiana', bodyFont = 'Inter', loop = false } = $props();
    const items = $derived(images.map((item) => typeof item === 'string' ? { src: item } : item));
    const active = $derived(items[index]);
    let dialog = $state();
    let frame = $state();
    let image = $state();
    let zoom = $state(1);
    let panX = $state(0);
    let panY = $state(0);
    let loading = $state(true);
    let failed = $state(false);
    let panning = $state(false);
    let reducedMotion = $state(false);
    const pointers = new Map();
    let gesture = null;

    const style = $derived(`--lightbox-bg: ${settings.background ?? '#050505'}; --lightbox-stage: ${settings.stageBackground ?? '#000'}; --lightbox-panel-width: ${settings.panelWidth ?? 33}vw; --lightbox-mobile-height: ${settings.mobileStageHeight ?? 50}svh; --lightbox-display-font: ${displayFont}; --lightbox-body-font: ${bodyFont}; --lightbox-font-variation: ${displayFont === "Sono" ? '"MONO" 0' : "normal"};`);

    function resetZoom() {
        zoom = 1; panX = 0; panY = 0; panning = false;
        pointers.clear(); gesture = null;
    }

    $effect(() => { index; active?.src; resetZoom(); loading = true; failed = false; });

    function constrainPan() {
        if (!frame || !image?.naturalWidth) return;
        const { width, height } = frame.getBoundingClientRect();
        const fit = Math.min(width / image.naturalWidth, height / image.naturalHeight);
        const maxX = Math.max(0, (image.naturalWidth * fit * zoom - width) / 2);
        const maxY = Math.max(0, (image.naturalHeight * fit * zoom - height) / 2);
        panX = Math.max(-maxX, Math.min(maxX, panX));
        panY = Math.max(-maxY, Math.min(maxY, panY));
    }

    function zoomAt(nextZoom, clientX, clientY) {
        if (!frame) return;
        const rect = frame.getBoundingClientRect();
        const x = (clientX ?? rect.left + rect.width / 2) - rect.left - rect.width / 2;
        const y = (clientY ?? rect.top + rect.height / 2) - rect.top - rect.height / 2;
        const next = Math.max(1, Math.min(8, nextZoom));
        const ratio = next / zoom;
        panX = x - (x - panX) * ratio;
        panY = y - (y - panY) * ratio;
        zoom = next;
        constrainPan();
    }

    function wheelZoom(node) {
        const handle = (event) => {
            event.preventDefault();
            const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? node.clientHeight : 1);
            zoomAt(zoom * Math.exp(-Math.max(-100, Math.min(100, delta)) * 0.0035), event.clientX, event.clientY);
        };
        node.addEventListener('wheel', handle, { passive: false });
        return { destroy: () => node.removeEventListener('wheel', handle) };
    }

    function select(next) { if (!items.length) return; index = loop ? ((next % items.length) + items.length) % items.length : Math.max(0, Math.min(items.length - 1, next)); }
    function keydown(event) {
        if (event.key === 'Tab') {
            const controls = [...dialog.querySelectorAll('a[href],button:not(:disabled),[tabindex="0"]')].filter((node) => node.getClientRects().length);
            const first = controls[0], last = controls.at(-1);
            if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { last?.focus(); event.preventDefault(); }
            else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { first?.focus(); event.preventDefault(); }
            return;
        }
        if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
        if (event.key === 'ArrowRight') { select(index + 1); event.preventDefault(); }
        else if (event.key === 'ArrowLeft') { select(index - 1); event.preventDefault(); }
        else if (event.key === '+' || event.key === '=') { zoomAt(zoom * 1.3); event.preventDefault(); }
        else if (event.key === '-') { zoomAt(zoom / 1.3); event.preventDefault(); }
        else if (event.key === '0') resetZoom();
    }

    function pointerDown(event) {
        if (event.button !== 0) return;
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        event.currentTarget.setPointerCapture(event.pointerId);
        if (pointers.size === 1) {
            gesture = { x: event.clientX, y: event.clientY, panX, panY, pinched: false, type: event.pointerType };
        } else if (pointers.size === 2) {
            const [a, b] = [...pointers.values()];
            gesture = { ...gesture, pinched: true, distance: Math.hypot(a.x - b.x, a.y - b.y) };
        }
        panning = zoom > 1;
    }

    function pointerMove(event) {
        if (!pointers.has(event.pointerId)) return;
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pointers.size === 2) {
            const [a, b] = [...pointers.values()];
            const distance = Math.hypot(a.x - b.x, a.y - b.y);
            if (gesture?.distance > 0) zoomAt(zoom * distance / gesture.distance, (a.x + b.x) / 2, (a.y + b.y) / 2);
            gesture.distance = distance;
        } else if (gesture && zoom > 1) {
            panX = gesture.panX + event.clientX - gesture.x;
            panY = gesture.panY + event.clientY - gesture.y;
            constrainPan();
        }
    }

    function pointerEnd(event) {
        if (!pointers.has(event.pointerId)) return;
        pointers.delete(event.pointerId);
        if (!pointers.size) {
            if (event.type === 'pointerup' && gesture && !gesture.pinched && gesture.type !== 'mouse' && zoom <= 1.01) {
                const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
                if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) select(index + (dx < 0 ? 1 : -1));
            }
            gesture = null; panning = false;
        } else if (pointers.size === 1 && gesture) {
            const [point] = [...pointers.values()];
            gesture = { ...gesture, x: point.x, y: point.y, panX, panY, pinched: true };
        }
    }

    onMount(() => {
        const previousFocus = document.activeElement;
        const previousOverflow = document.body.style.overflow;
        const scrollParent = dialog.closest('.page-container');
        const previousScrollOverflow = scrollParent?.style.overflowY;
        document.body.style.overflow = 'hidden';
        if (scrollParent) scrollParent.style.overflowY = 'hidden';
        const media = matchMedia('(prefers-reduced-motion: reduce)');
        const updateMotion = () => { reducedMotion = media.matches; };
        updateMotion(); media.addEventListener('change', updateMotion);
        dialog.showModal();
        const resize = new ResizeObserver(constrainPan);
        resize.observe(frame);
        return () => {
            resize.disconnect(); media.removeEventListener('change', updateMotion);
            dialog.close();
            document.body.style.overflow = previousOverflow;
            if (scrollParent) scrollParent.style.overflowY = previousScrollOverflow;
            if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
        };
    });
</script>

<dialog bind:this={dialog} class="cell-lightbox-overlay" {style} aria-label={`${title} image gallery`} onkeydown={keydown} oncancel={(event) => { event.preventDefault(); onclose(); }} in:fade={{ duration: reducedMotion ? 0 : settings.fadeInMs ?? 220 }} out:fade={{ duration: reducedMotion ? 0 : settings.fadeOutMs ?? 220 }}>
    <div class="lb-top-back"><BackButton onclick={onclose} viewTransitionName="" /></div>
    <div class="lb-carousel-area" class:is-zoomed={zoom > 1} class:is-panning={panning}>
        <div class="lb-carousel-stage">
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="lb-image-frame" bind:this={frame} use:wheelZoom onpointerdown={pointerDown} onpointermove={pointerMove} onpointerup={pointerEnd} onpointercancel={pointerEnd} onlostpointercapture={pointerEnd} ondblclick={(event) => zoom > 1.05 ? resetZoom() : zoomAt(2.5, event.clientX, event.clientY)}>
                {#if active}
                    {#key index + ':' + active.src}
                        <img out:fade={{ duration: reducedMotion ? 0 : 160 }} bind:this={image} class="lb-image" src={active.src} alt={active.alt ?? `${title} — image ${index + 1}`} draggable="false" style={`transform: translate(${panX}px, ${panY}px) scale(${zoom}); opacity: ${loading || failed ? 0 : 1};`} onload={(event) => { if (event.currentTarget.getAttribute('src') === active?.src) { loading = false; constrainPan(); } }} onerror={(event) => { if (event.currentTarget.getAttribute('src') === active?.src) { loading = false; failed = true; } }} />
                    {/key}
                {/if}
                {#if failed}<p class="lb-status" role="status">This image could not be loaded.</p>{:else if loading}<div class="lb-status"><CommonLoadingLogo /></div>{/if}
            </div>
        </div>
    </div>
    <div class="lb-text-panel"><div class="lb-panel-content">
        <h2 class="lb-cell-title">{active?.title ?? title}</h2>
        {#if active?.subtitle}<p class="lb-category">{active.subtitle}</p>{/if}
        {#if active?.description || active?.secondaryDescription}
            <div class="lb-desc-scroll">
                {#if active?.description}<p class="lb-desc-text">{active.description}</p>{/if}
                {#if active?.secondaryDescription && active.secondaryDescription !== active.description}<p class="lb-desc-text lb-desc-secondary">{active.secondaryDescription}</p>{/if}
            </div>
        {/if}
        {#if active?.bodyHtml}<div class="lb-desc-scroll lb-rich-content">{@html active.bodyHtml}</div>{/if}
        {#if items.length > 1}<div class="lb-thumbnails" aria-label="Choose an image">
            {#each items as item, i}
                <button type="button" class="lb-thumb-btn" class:lb-thumb-active={i === index} style:z-index={i + 1} aria-label={`Image ${i + 1}`} aria-current={i === index ? 'true' : undefined} onclick={() => select(i)}><img src={item.thumbnail ?? item.src} alt="" class="lb-thumb-img" loading="lazy" /></button>
            {/each}
        </div>{/if}
    </div></div>
</dialog>

<style>
    /* ============ CELL LIGHTBOX ============ */
    .cell-lightbox-overlay {
        position: fixed;
        inset: 0;
        z-index: 9999;
        display: block;
        background: #000000;
        color: #ffffff;
        overflow: hidden;
    }

    /* Top middle back button (white) */
    .lb-top-back {
        position: fixed;
        top: 48px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 10000;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        filter: brightness(1.6) contrast(1.1);
        transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), filter 0.3s ease;
    }

    @media (hover: hover) and (pointer: fine) {
    .lb-top-back:hover {
        transform: translateX(-50%) scale(1.1);
        filter: brightness(2) contrast(1.2) drop-shadow(0 0 12px rgba(255, 255, 255, 0.6));
    }

    }

    .lb-top-back :global(*) {
        view-transition-name: none !important;
    }

    /* Left/center: image carousel stage - extends across whole overlay and starts below back button */
    .lb-carousel-area {
        position: absolute;
        inset: 0;
        top: 86px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-width: 0;
        min-height: 0;
        padding: 24px clamp(24px, 4vw, 60px) clamp(24px, 3vh, 48px);
        padding-right: calc(clamp(340px, var(--lightbox-panel-width, 34vw), 540px) + clamp(16px, 2vw, 32px));
        box-sizing: border-box;
        background: var(--lightbox-stage, #000000);
        border-radius: 20px;
        corner-smoothing: 60%;
        overflow: hidden;
        margin: 0 clamp(16px, 2.5vw, 32px) clamp(16px, 2.5vh, 32px);
        touch-action: none;
        user-select: none;
    }

    .lb-carousel-stage {
        flex: 1;
        width: 100%;
        min-height: 0;
        display: grid;
        place-items: center;
    }

    .lb-image-frame {
        display: block;
        position: relative;
        width: 100%;
        height: 100%;
        max-width: 100%;
        max-height: 100%;
        padding: 0;
        border: 0;
        background: transparent;
        cursor: zoom-in;
    }

    .lb-image {
        display: block;
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        transition: transform 0.22s cubic-bezier(0.2, 0, 0, 1);
        will-change: transform;
    }

    /* Disable transition during active panning for 1:1 instant responsiveness */
    :global(.lb-carousel-area.is-panning) .lb-image {
        transition: none !important;
    }

    /* Right: text information panel - floats on the right over the image with true frosted glass */
    .lb-text-panel {
        position: absolute;
        top: 86px;
        right: clamp(16px, 2.5vw, 32px);
        bottom: clamp(16px, 2.5vh, 32px);
        width: clamp(340px, var(--lightbox-panel-width, 34vw), 540px);
        max-width: calc(100vw - 32px);
        border-radius: 0 20px 20px 0;
        corner-smoothing: 60%;
        background: rgba(12, 12, 16, 0.45);
        backdrop-filter: blur(32px) saturate(180%);
        -webkit-backdrop-filter: blur(32px) saturate(180%);
        border: none;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.45);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        z-index: 10;
        pointer-events: auto;
    }

    .lb-panel-content {
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        box-sizing: border-box;
        padding: clamp(52px, 8vh, 88px) clamp(28px, 3.5vw, 60px) clamp(28px, 4vh, 48px);
    }

    /* Title */
    .lb-cell-title {
        font-family: var(--lightbox-display-font, "Italiana"), serif;
        font-variation-settings: var(--lightbox-font-variation, normal);
        font-size: clamp(2.4rem, 3.6vw, 4.2rem);
        font-weight: 400;
        line-height: 1.0;
        letter-spacing: -0.025em;
        text-transform: lowercase;
        color: #ffffff;
        margin: 0 0 16px 0;
        word-break: break-word;
    }

    /* Detailed explanation with pill-based scrollbar */
    .lb-desc-scroll {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        padding-right: 16px;
        margin: 0 0 28px 0;
        display: flex;
        flex-direction: column;
        gap: 16px;
    }

    :global(.lb-desc-scroll::-webkit-scrollbar) {
        width: 6px !important;
        display: block !important;
    }

    :global(.lb-desc-scroll::-webkit-scrollbar-track) {
        background: rgba(255, 255, 255, 0.08) !important;
        border-radius: 9999px !important;
    }

    :global(.lb-desc-scroll::-webkit-scrollbar-thumb) {
        background: rgba(255, 255, 255, 0.5) !important;
        border-radius: 9999px !important;
    }

    :global(.lb-desc-scroll::-webkit-scrollbar-thumb:hover) {
        background: rgba(255, 255, 255, 0.8) !important;
    }

    .lb-desc-text {
        font-family: var(--lightbox-body-font, "Inter"), system-ui, sans-serif;
        font-size: clamp(0.88rem, 1.05vw, 0.96rem);
        line-height: 1.76;
        color: rgba(255, 255, 255, 0.88);
        margin: 0;
        white-space: pre-line;
    }

    .lb-desc-secondary {
        color: rgba(255, 255, 255, 0.52);
        font-size: clamp(0.84rem, 1vw, 0.9rem);
    }

    /* Bottom right image thumbnails selection */
    .lb-thumbnails {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-top: auto;
        padding-top: 18px;
        flex-wrap: wrap;
    }

    .lb-thumb-btn {
        width: 48px;
        height: 48px;
        aspect-ratio: 1 / 1;
        padding: 0;
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 10px;
        corner-smoothing: 60%;
        background: rgba(0, 0, 0, 0.4);
        cursor: pointer;
        overflow: hidden;
        position: relative;
        opacity: 0.5;
        box-shadow: 0 0 14px 2px rgba(255, 255, 255, 0.2), 0 2px 8px rgba(0, 0, 0, 0.5);
        transition: opacity 0.25s ease, transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s ease, filter 0.25s ease, border-color 0.25s ease;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .lb-thumb-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        transition: filter 0.25s ease, transform 0.25s ease;
    }

    /* Selected / active thumbnail is darkened, with 50% opacity and crisp white border */
    .lb-thumb-btn.lb-thumb-active {
        opacity: 0.5;
        border-color: rgba(255, 255, 255, 0.45);
        box-shadow: 0 0 18px 3px rgba(255, 255, 255, 0.25), 0 4px 12px rgba(0, 0, 0, 0.7);
        transform: scale(1.04);
    }

    .lb-thumb-btn.lb-thumb-active .lb-thumb-img {
        filter: brightness(0.65) contrast(1.1);
    }

    /* Unselected thumbnails are a bit more visible (clean, not darkened) with 50% opacity */
    .lb-thumb-btn:not(.lb-thumb-active) .lb-thumb-img {
        filter: brightness(1.05) contrast(1.02);
    }

    @media (hover: hover) and (pointer: fine) {
    .lb-thumb-btn:hover {
        opacity: 0.85;
        transform: translateY(-2px) scale(1.06);
        box-shadow: 0 0 20px 4px rgba(255, 255, 255, 0.3), 0 6px 16px rgba(0, 0, 0, 0.6);
        border-color: rgba(255, 255, 255, 0.6);
    }

    }

    @media (max-width: 800px) {
        .cell-lightbox-overlay {
            display: flex;
            flex-direction: column;
            overflow-y: auto;
        }


        .lb-carousel-area {
            position: relative;
            top: auto;
            inset: auto;
            height: min(var(--lightbox-mobile-height, 50vh), 500px);
            min-height: 250px;
            flex: none;
            margin: 72px 16px 0 16px;
            padding: 24px 16px 16px;
            padding-right: 16px;
            border-radius: 20px;
            corner-smoothing: 60%;
            overflow: hidden;
        }

        .lb-image-frame { min-height: 0; }
        .lb-image { width: 100%; height: 100%; }

        .lb-text-panel {
            position: relative;
            top: auto;
            right: auto;
            bottom: auto;
            width: auto;
            max-width: none;
            flex: 1;
            height: auto;
            margin: 16px;
            border: none;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.35);
        }

        .lb-panel-content {
            padding: 24px 20px 32px;
            height: auto;
        }

        .lb-cell-title {
            font-size: clamp(2rem, 8vw, 3rem);
            margin-bottom: 12px;
        }

        .lb-desc-scroll {
            max-height: 240px;
            margin-bottom: 20px;
        }
    }


    dialog.cell-lightbox-overlay { width: 100vw; height: 100svh; max-width: none; max-height: none; padding: 0; margin: 0; border: 0; background: var(--lightbox-bg, #050505); }
    dialog::backdrop { background: #000; }
    .lb-image-frame { touch-action: none; }
    .lb-carousel-area.is-zoomed { cursor: grab; }
    .lb-carousel-area.is-panning { cursor: grabbing; }
    .lb-carousel-area.is-zoomed .lb-image-frame { cursor: grab; }
    .lb-carousel-area.is-panning .lb-image-frame { cursor: grabbing; }
    .lb-carousel-area { padding-bottom: 80px; }
    .lb-image { transition: opacity 160ms ease; }
    .lb-status { position: absolute; inset: 0; display: grid; place-items: center; color: #aaa; font: 13px/1.4 system-ui, sans-serif; pointer-events: none; }
    .lb-thumbnails { overflow-y: auto; max-height: 35vh; padding-bottom: 10px; flex-shrink: 0; }
    button:focus-visible, .lb-top-back :global(a:focus-visible) { outline: 2px solid white; outline-offset: 4px; }
    @media (max-width: 800px) { .lb-carousel-area { margin-bottom: 0; padding-bottom: 64px; } .lb-text-panel { border-radius: 20px; flex: none; min-height: 0; } .lb-desc-scroll { flex: none; } }
    @media (prefers-reduced-motion: reduce) { .lb-image, .lb-thumb-btn, .lb-thumb-img, .lb-top-back { transition: none; } .lb-thumb-btn:hover, .lb-thumb-btn.lb-thumb-active { transform: none; } }
    @media (max-width: 640px) { .lb-top-back { top: 16px; } }
    .lb-thumbnails { flex-wrap: nowrap; gap: 0; overflow-x: auto; overflow-y: hidden; padding: 10px 4px 14px; }
    .lb-thumb-btn, .lb-thumb-btn.lb-thumb-active { flex: 0 0 48px; width: 48px; height: 48px; border-radius: 50%; box-shadow: none; transform: none; }
    .lb-thumb-btn + .lb-thumb-btn { margin-left: -12px; }
    .lb-thumb-btn:hover { box-shadow: none; transform: none; }
    .lb-thumb-btn, .lb-thumb-btn.lb-thumb-active, .lb-thumb-btn:hover { opacity: 1; }
    .lb-thumb-btn .lb-thumb-img, .lb-thumb-btn.lb-thumb-active .lb-thumb-img, .lb-thumb-btn:not(.lb-thumb-active) .lb-thumb-img { filter: brightness(0.8); }
    .lb-category { color: #aaa; font: 12px/1.5 system-ui, sans-serif; margin: 0 0 16px; }
    .lb-rich-content :global(p), .lb-rich-content :global(li) { font-family: var(--lightbox-body-font, Inter), sans-serif; line-height: 1.6; }
    .lb-rich-content :global(a) { color: inherit; text-decoration: underline; }
</style>
