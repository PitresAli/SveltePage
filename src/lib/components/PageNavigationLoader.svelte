<script>
    // This is deliberately the only full-page navigation loader. Keep route-specific
    // skeletons out of page components so navigation always has one visual language.
    let { revealing = false, initial = false, onBack = () => {} } = $props();
</script>

<div class="navigation-loader" aria-live="polite" aria-label="Loading page">
    <div class:revealing class:initial class="navigation-loader__screen"></div>
    <div class:revealing class:initial class="navigation-loader__header"></div>
    <button
        type="button"
        class:revealing
        class:initial
        class="navigation-loader__position"
        aria-label="Back"
        onclick={onBack}
    >
        <div class="star" aria-hidden="true"></div>
    </button>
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
    .navigation-loader__header.revealing,
    .navigation-loader__position.revealing { opacity: 0; }

    .navigation-loader__screen.revealing,
    .navigation-loader__header.revealing {
        animation: none;
    }

    .navigation-loader__position {
        position: absolute;
        top: 3rem;
        left: 50%;
        z-index: 1;
        width: 70px;
        height: 48px;
        transform: translateX(-50%);
        transition: opacity 900ms cubic-bezier(0.65, 0, 0.35, 1);
        padding: 0;
        border: 0;
        background: transparent;
        cursor: pointer;
    }

    .star {
        width: 100%;
        height: 100%;
        background: #fff;
        -webkit-mask: url("/images/Back.svg") center / contain no-repeat;
        mask: url("/images/Back.svg") center / contain no-repeat;
        animation: loader-pulse 1.2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
    }

    @keyframes loader-pulse {
        0%, 100% { opacity: 0.28; transform: scale(0.82); }
        50% { opacity: 1; transform: scale(1.12); }
    }

    @keyframes navigation-cover {
        from { opacity: 0; }
        to { opacity: 1; }
    }

    @media (max-width: 640px) {
        /* Mirrors PageHeader's mobile back-button anchor exactly. */
        .navigation-loader__position { top: 16px; }
        .navigation-loader__header { height: 5.75rem; }
    }
</style>
