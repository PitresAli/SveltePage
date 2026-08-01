<script>
    import BackButton from "$lib/components/BackButton.svelte";

    let { title, href = "/" } = $props();
</script>

<!--
  Shared destination-page chrome. Do not recreate these controls in routes: keeping
  this component is what guarantees the four home destinations share one title size
  and one back-button position.
-->
<header class="site-page-header">
    <div class="site-page-header__back">
        <BackButton {href} />
    </div>
    <h1 class="site-page-header__title">{title}</h1>
</header>

<style>
    .site-page-header {
        position: absolute;
        top: 3rem;
        left: 50%;
        z-index: 200;
        width: min(100% - 2rem, 90rem);
        transform: translateX(-50%);
        text-align: center;
        pointer-events: none;
    }

    .site-page-header__back {
        display: flex;
        justify-content: center;
        pointer-events: auto;
    }

    .site-page-header__title {
        margin: 0.75rem 0 0;
        padding-left: calc(var(--heading-tracking, 1) * 0.1em);
        color: transparent;
        font-family: var(--heading-font, "Italiana", serif);
        font-size: clamp(2.81rem, 6vw, 6.75rem);
        font-weight: var(--heading-weight, 700);
        letter-spacing: calc(var(--heading-tracking, 1) * 0.1em);
        line-height: 0.95;
        transform: scale(var(--heading-scale, 1));
        background: linear-gradient(to bottom, #fff, rgba(255, 255, 255, 0.4));
        -webkit-background-clip: text;
        background-clip: text;
    }

    @media (max-width: 640px) {
        .site-page-header {
            position: fixed;
            top: 16px;
            right: 10px;
            left: 10px;
            width: auto;
            height: 48px;
            transform: none;
        }

        .site-page-header__title {
            box-sizing: border-box;
            width: 100%;
            max-width: 100%;
            margin-top: 10px;
            font-size: clamp(2.1rem, 12vw, 3.5rem);
            transform: none;
            white-space: nowrap;
        }
    }
</style>
