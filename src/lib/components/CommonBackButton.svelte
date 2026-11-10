<script>
    import BackButton from "$lib/components/BackButton.svelte";

    let {
        href = "/",
        onclick = null,
        rippleOpacityFactor = 1,
        viewTransitionName = "back-button",
        hidden = false,
    } = $props();
</script>

<div class="common-back-button" class:hidden>
    <BackButton {href} {onclick} {rippleOpacityFactor} {viewTransitionName} />
</div>

<style>
    .common-back-button {
        position: fixed;
        top: var(--common-navigation-top, 3rem);
        left: 50%;
        z-index: var(--common-navigation-z-index, 200);
        width: var(--common-navigation-width, 70px);
        height: var(--common-navigation-height, 48px);
        transform: translateX(-50%);
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: auto;
        transition: opacity 180ms ease-out;
    }

    .common-back-button.hidden {
        opacity: 0;
        pointer-events: none;
    }
</style>
