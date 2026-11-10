<script>
    import CommonLoadingLogo from "$lib/components/CommonLoadingLogo.svelte";

    let { revealing = false, initial = false, onclick = null } = $props();
</script>

<button
    type="button"
    class="common-loading-icon"
    class:revealing
    class:initial
    {onclick}
    aria-label="Back"
>
    <CommonLoadingLogo decorative />
</button>

<style>
    .common-loading-icon {
        position: fixed;
        top: var(--common-navigation-top, 3rem);
        left: 50%;
        z-index: var(--common-loading-icon-z-index, 10001);
        width: var(--common-navigation-width, 70px);
        height: var(--common-navigation-height, 48px);
        padding: 0;
        border: 0;
        background: transparent;
        transform: translateX(-50%);
        cursor: pointer;
        transition: opacity 900ms cubic-bezier(0.65, 0, 0.35, 1);
    }

    .common-loading-icon.initial { opacity: 1; }

    .common-loading-icon.revealing {
        opacity: 0;
        pointer-events: none;
    }
</style>
