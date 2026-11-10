<script>
    import CommonLoadingIcon from "$lib/components/CommonLoadingIcon.svelte";
    // This is deliberately the only full-page navigation loader. Keep route-specific
    // skeletons out of page components so navigation always has one visual language.
    let { revealing = false, initial = false, onBack = () => {} } = $props();
</script>

<div class="navigation-loader" aria-live="polite" aria-label="Loading page">
    <div class:revealing class:initial class="navigation-loader__screen"></div>
    <div class:revealing class:initial class="navigation-loader__header"></div>
    <CommonLoadingIcon {revealing} {initial} onclick={onBack} />
</div>

<style>
    .navigation-loader {
        position: fixed;
        inset: 0;
        z-index: 10000;
        display: grid;
        place-items: center;
        pointer-events: all;
    }

    .navigation-loader__screen,
    .navigation-loader__header {
        position: absolute;
        background: #000;
        animation: navigation-cover 400ms cubic-bezier(0.65, 0, 0.35, 1) forwards;
        transition: opacity 900ms cubic-bezier(0.65, 0, 0.35, 1);
    }

    .navigation-loader__screen { inset: 0; }

    .navigation-loader__screen.initial,
    .navigation-loader__header.initial { animation: none; opacity: 1; }

    /* Fade the entire navigation chrome together after the shared black hold. */
    .navigation-loader__header {
        inset: 0 0 auto;
        height: 7.75rem;
    }

    .navigation-loader__screen.revealing,
    .navigation-loader__header.revealing { opacity: 0; }

    .navigation-loader__screen.revealing,
    .navigation-loader__header.revealing {
        animation: none;
    }

    @keyframes navigation-cover {
        from { opacity: 0; }
        to { opacity: 1; }
    }

    @media (max-width: 640px) {
        .navigation-loader__header { height: 5.75rem; }
    }
</style>
