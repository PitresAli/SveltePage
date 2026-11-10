<script>
    import { onMount } from "svelte";
    import { fade } from "svelte/transition";
    import { page } from "$app/state";
    import { beforeNavigate, goto } from "$app/navigation";
    import CommonBackButton from "$lib/components/CommonBackButton.svelte";
    import ArgoVehicle from "$lib/components/ArgoVehicle.svelte";
    import ArgoWorldToolbox from "$lib/components/ArgoWorldToolbox.svelte";
    import { world } from "$lib/argo/worldSettings.svelte.js";
    import { argoModalState } from "$lib/argo/argoNavState.svelte.js";

    let { children } = $props();
    let leavingColumn = $state(false);
    let routeId = $derived(page.route?.id ?? "");
    let isColumnPage = $derived(
        Boolean(page.route?.id && page.route.id !== "/projects/argo") ||
        (page.url.pathname !== "/projects/argo" && page.url.pathname !== "/projects/argo/")
    );
    let isChallengesPage = $derived(
        Boolean(page.route?.id && page.route.id === "/projects/argo/challenges") ||
        (page.url.pathname.includes("/projects/argo/challenges"))
    );
    let backHref = $derived(
        argoModalState.activeModal
            ? page.url.pathname
            : isColumnPage
              ? "/projects/argo?slide=3"
              : "/projects"
    );

    async function handleBackClick(e) {
        if (argoModalState.closeFn) {
            e.preventDefault();
            argoModalState.closeFn();
            return;
        }
        if (!isColumnPage || leavingColumn) return;
        e.preventDefault();
        leavingColumn = true;
        document.dispatchEvent(new CustomEvent("argo-column-leave"));
        await new Promise((resolve) => setTimeout(resolve, 420));
        await goto("/projects/argo?slide=3");
        leavingColumn = false;
    }

    function dispatchShake() {
        window.dispatchEvent(new CustomEvent("argo-shake"));
    }

    onMount(() => {
        const off = beforeNavigate(() => {
            // fading the world out/in and shaking particles on page change
            dispatchShake();
        });
        return off;
    });
</script>

<svelte:head>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Pavanam&display=swap" />
    <meta
        name="description"
        content="ARGO - an underwater ROV, built one challenge at a time."
    />
</svelte:head>

<div
    class="argo-shell"
    style="--argo-bg-top: {world.colors.bgTop}; --argo-bg-bottom: {world.colors.bgBottom}; --argo-fog-color: {world.colors.fogColor}; --argo-caustic: {world.colors.causticColor}; --argo-text: {world.colors.textPrimary}; --argo-text-dim: {world.colors.textDim}; --argo-black: {world.colors.black}; --argo-display: 'Pavanam', sans-serif;"
>
    <div class="argo-visual-world">
        <ArgoVehicle />
    </div>

    <header class="argo-header">
        <CommonBackButton
            href={backHref}
            onclick={isColumnPage || argoModalState.closeFn ? handleBackClick : null}
        />
    </header>

    <main class="argo-content" class:is-challenges={isChallengesPage} class:is-leaving={leavingColumn}>
        {#key routeId}
            <div
                class="argo-route"
                in:fade={{ duration: 520 }}
            >
                {@render children()}
            </div>
        {/key}
    </main>

    <ArgoWorldToolbox />
</div>

<style>
    .argo-shell {
        position: fixed;
        inset: 0;
        overflow-y: auto;
        overflow-x: hidden;
        background: var(--argo-bg-bottom);
        color: var(--argo-text, #fff);
        font-family: "Pavanam", system-ui, sans-serif;
        -webkit-font-smoothing: antialiased;
        scrollbar-width: thin;
        scrollbar-color: rgba(255, 255, 255, 0.2) transparent;
        isolation: isolate;
    }

    .argo-visual-world {
        position: fixed;
        inset: 0;
        z-index: 0;
        pointer-events: none;
    }

    :global(::selection) {
        background: var(--argo-caustic, #bcd8ff);
        color: var(--argo-black, #000);
    }

    .argo-header {
        pointer-events: none;
    }

    .argo-header :global(a) {
        pointer-events: auto;
    }

    .argo-content {
        position: relative;
        z-index: 2;
        min-height: 100svh;
        padding: calc(var(--common-navigation-top, 3rem) + var(--common-navigation-height, 48px) + 0.1em) 1rem 5rem;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
    }

    .argo-content.is-challenges {
        padding: calc(var(--common-navigation-top, 3rem) + var(--common-navigation-height, 48px) + 0.1em) 1rem 1rem;
        height: 100svh;
        min-height: 100svh;
        overflow: hidden;
        justify-content: center;
    }

    @media (max-width: 680px) {
        .argo-content.is-challenges {
            height: auto;
            min-height: 100svh;
            overflow-y: auto;
            justify-content: flex-start;
            padding-top: calc(var(--common-navigation-top, 1rem) + var(--common-navigation-height, 48px) + 0.1em);
        }
    }

    .argo-route {
        position: relative;
        z-index: 0;
        width: 100%;
        opacity: 1;
        transition: opacity 360ms cubic-bezier(0.4, 0, 0.2, 1);
    }

    .argo-content.is-leaving .argo-route { opacity: 0; }

    :global(.hero-stage),
    :global(.entry-tile),
    :global(.design-image),
    :global(.challenges-map),
    :global(.build-log) {
        box-shadow:
            0 32px 90px rgba(0, 2, 8, 0.56),
            0 0 56px color-mix(in srgb, var(--argo-caustic) 7%, transparent);
    }

    .argo-body {
        width: 100%;
        max-width: 1100px;
        margin: 0 auto;
    }
</style>
