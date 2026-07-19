<script>
    import { onMount } from "svelte";
    import { cloudSettings } from "$lib/cloudSettings.svelte.js";
    import BackButton from "$lib/components/BackButton.svelte";
    import VolumetricClouds from "$lib/components/VolumetricClouds.svelte";
    import SkyboxViewer from "$lib/components/SkyboxViewer.svelte";
    import CloudGUI from "$lib/components/CloudGUI.svelte";

    let mounted = $state(false);
    let volumetricRef = $state();
    let selectedRenderUrl = $state('');

    const s = cloudSettings.values;

    onMount(() => {
        setTimeout(() => (mounted = true), 50);
    });

    async function handleRenderPanorama(width, height) {
        if (!volumetricRef) throw new Error('Live renderer not available');
        return await volumetricRef.renderPanorama(width, height);
    }

    function handleSelectRender(url) {
        selectedRenderUrl = url;
    }
</script>

<div class="about-page relative overflow-hidden">
    {#if s.viewerMode === 'skybox' && selectedRenderUrl}
        <SkyboxViewer imageUrl={selectedRenderUrl} />
    {:else}
        <VolumetricClouds bind:this={volumetricRef} />
    {/if}
    <CloudGUI
        onRenderPanorama={handleRenderPanorama}
        onSelectRender={handleSelectRender}
    />

    <main class="about-main relative z-10">
        <header class="text-center transition-opacity duration-1000" class:opacity-0={!mounted}>
            <div class="mb-12">
                <BackButton />
            </div>
            <h1
                class="text-[3.5rem] sm:text-[4.5rem] md:text-[6rem] lg:text-[8rem] xl:text-[10rem] leading-none bg-gradient-to-b from-white via-white/80 to-white/40 bg-clip-text text-transparent text-center w-fit mx-auto"
                style="font-family: var(--heading-font, 'Italiana', serif); font-weight: var(--heading-weight, bold); transform: scale(var(--heading-scale, 1)); letter-spacing: calc(var(--heading-tracking, 1) * 0.1em); padding-left: calc(var(--heading-tracking, 1) * 0.1em); view-transition-name: page-header;"
            >
                about
            </h1>
            
            <div class="mt-12 mx-auto max-w-2xl px-6 text-center">
                <p class="text-base md:text-lg leading-snug font-medium tracking-tight bg-gradient-to-b from-white to-white/60 bg-clip-text text-transparent drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]">
                    I'm an engineering student in Brno. I spend a lot of time learning how things came to be the way they are. Sometimes that's a machine or a product, other times it's a piece of software, a building, or an idea. I enjoy seeing how something that looks complicated is often built on a few simple principles, and I like the things that still can't quite be explained.
                </p>
            </div>
        </header>
    </main>
</div>

<style>
    .about-page {
        background: #000;
        min-height: 100vh;
    }

    .about-main {
        position: relative;
        z-index: 10;
        min-height: 100vh;
        padding: 3rem 1.5rem 6rem;
        max-width: 48rem;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
    }
</style>
