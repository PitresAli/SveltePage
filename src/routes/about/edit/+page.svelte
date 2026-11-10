<script>
    import { onMount } from "svelte";
    import { cloudSettings } from "$lib/cloudSettings.svelte.js";
    import CommonBackButton from "$lib/components/CommonBackButton.svelte";
    import VolumetricClouds from "$lib/components/VolumetricClouds.svelte";
    import SkyboxViewer from "$lib/components/SkyboxViewer.svelte";
    import CloudGUI from "$lib/components/CloudGUI.svelte";
    import SkyPresets from "$lib/components/SkyPresets.svelte";
    import { diagnoseWebGL2 } from "$lib/webgl/context.js";

    let volumetricRef = $state();
    let selectedRenderUrl = $state('');

    const s = cloudSettings.values;

    // Bumping this key tears the renderer down and builds it again. The
    // teardown path releases the GL context, so this recovers from a lost or
    // wedged context without reloading the page.
    let rendererEpoch = $state(0);
    let rebooting = $state(false);
    let glOk = $state(true);

    async function rebootRenderer() {
        if (rebooting) return;
        rebooting = true;
        // Unmount first, then wait a beat: releasing a GL context is not
        // synchronous, and re-creating one too eagerly is how you end up
        // exhausting the browser's context pool instead of recovering.
        await new Promise((r) => setTimeout(r, 200));
        rendererEpoch++;
        rebooting = false;
        queueMicrotask(checkGl);
    }

    let glMessage = $state('');

    function checkGl() {
        const d = diagnoseWebGL2();
        glOk = d.ok;
        glMessage = d.message;
    }

    onMount(() => {
        checkGl();
        const id = setInterval(checkGl, 4000);
        return () => clearInterval(id);
    });

    async function handleRenderPanorama(width, height) {
        if (!volumetricRef) throw new Error('Live renderer not available');
        return await volumetricRef.renderPanorama(width, height);
    }

    function handleSelectRender(url) {
        selectedRenderUrl = url;
    }
</script>

<svelte:head>
    <title>about · edit</title>
    <meta name="robots" content="noindex" />
</svelte:head>

<div class="edit-page relative overflow-hidden">
    {#if !rebooting}
        {#key rendererEpoch}
            {#if s.viewerMode === 'skybox' && selectedRenderUrl}
                <SkyboxViewer imageUrl={selectedRenderUrl} />
            {:else}
                <VolumetricClouds bind:this={volumetricRef} />
            {/if}
        {/key}
    {/if}

    <div class="gl-bar">
        <div class="gl-row">
            <span class="dot" class:bad={!glOk}></span>
            <span class="gl-label">{glOk ? 'webgl2 ok' : 'no webgl2 context'}</span>
            <button class="reboot" onclick={rebootRenderer} disabled={rebooting}>
                {rebooting ? 'rebooting…' : 'reboot renderer'}
            </button>
        </div>
        {#if !glOk && glMessage}
            <p class="gl-msg">{glMessage}</p>
        {/if}
    </div>

    <CloudGUI
        onRenderPanorama={handleRenderPanorama}
        onSelectRender={handleSelectRender}
    />

    <SkyPresets selectedRender={selectedRenderUrl} onSelectRender={handleSelectRender} />

    <main class="edit-main relative z-10">
        <header>
            <div class="mb-8 h-12">
                <CommonBackButton />
            </div>
            <p class="edit-note">
                Editing surface for the <a href="/about">/about</a> skybox. Tune the live
                renderer, render a panorama, then save it as a preset. Presets are written
                into the repo — commit them to publish.
            </p>
        </header>
    </main>
</div>

<style>
    .edit-page {
        background: #000;
        min-height: 100vh;
    }

    .edit-main {
        position: relative;
        z-index: 10;
        min-height: 100vh;
        padding: 3rem 1.5rem 6rem;
        max-width: 48rem;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        pointer-events: none;
    }

    .edit-main :global(a),
    .edit-main :global(button) {
        pointer-events: auto;
    }

    .edit-note {
        max-width: 32rem;
        font-size: 0.8rem;
        line-height: 1.5;
        color: rgba(255, 255, 255, 0.55);
        text-shadow: 0 2px 8px rgba(0, 0, 0, 0.8);
    }

    .edit-note a {
        color: rgba(255, 255, 255, 0.9);
        text-decoration: underline;
    }

    .gl-bar {
        position: fixed;
        top: 1rem;
        left: 1rem;
        z-index: 60;
        max-width: min(26rem, calc(100vw - 2rem));
        padding: 0.4rem 0.6rem;
        background: rgba(10, 10, 12, 0.88);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 0.5rem;
        backdrop-filter: blur(12px);
        color: rgba(255, 255, 255, 0.8);
        font-size: 0.7rem;
    }

    .gl-row {
        display: flex;
        align-items: center;
        gap: 0.5rem;
    }

    .gl-msg {
        margin: 0.4rem 0 0.1rem;
        font-size: 0.66rem;
        line-height: 1.45;
        opacity: 0.65;
    }

    .dot {
        width: 0.5rem;
        height: 0.5rem;
        border-radius: 50%;
        background: rgb(90, 200, 140);
        box-shadow: 0 0 6px rgba(90, 200, 140, 0.8);
    }

    .dot.bad {
        background: rgb(240, 90, 90);
        box-shadow: 0 0 6px rgba(240, 90, 90, 0.8);
    }

    .gl-label { opacity: 0.7; font-variant-numeric: tabular-nums; }

    .reboot {
        padding: 0.25rem 0.5rem;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.16);
        border-radius: 0.3rem;
        color: inherit;
        font: inherit;
        cursor: pointer;
    }

    .reboot:hover:not(:disabled) { background: rgba(255, 255, 255, 0.18); }
    .reboot:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
