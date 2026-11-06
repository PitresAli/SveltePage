<script>
    import { cloudSettings } from "$lib/cloudSettings.svelte.js";
    import { onMount } from "svelte";

    let {
        onRenderPanorama = null,
        onSelectRender = null,
    } = $props();

    let open = $state(true);
    let sections = $state({
        mode: true,
        camera: true,
        sky: false,
        sun: false,
        light: false,
        ambient: false,
        shape: false,
        placement: false,
        wind: false,
        scattering: false,
        stylized: false,
        performance: false,
        tonemap: false,
        renders: false,
        liquid: false,
    });

    const s = cloudSettings.values;

    function toggleSection(key) {
        sections[key] = !sections[key];
    }

    // Auto-save any changes to localStorage
    $effect(() => {
        const dataToSave = JSON.stringify(s);
        localStorage.setItem('cloudSettings', dataToSave);
    });

    // FPS counter
    let fps = $state(0);
    let frameCount = 0;
    let lastFpsTime = performance.now();

    function updateFps() {
        frameCount++;
        const now = performance.now();
        if (now - lastFpsTime >= 500) {
            fps = Math.round(frameCount / ((now - lastFpsTime) / 1000));
            frameCount = 0;
            lastFpsTime = now;
        }
        requestAnimationFrame(updateFps);
    }
    if (typeof window !== "undefined") requestAnimationFrame(updateFps);

    // Saved renders
    let savedRenders = $state([]);
    let isRendering = $state(false);
    let renderProgress = $state('');

    async function loadRenders() {
        try {
            const res = await fetch('/api/renders');
            const data = await res.json();
            savedRenders = data.renders || [];
        } catch (e) {
            console.error('Failed to load renders:', e);
        }
    }

    async function doRender() {
        if (!onRenderPanorama || isRendering) return;
        isRendering = true;
        renderProgress = 'Rendering panorama...';
        try {
            const imageData = await onRenderPanorama(s.renderWidth, s.renderHeight);
            renderProgress = 'Saving...';
            const res = await fetch('/api/renders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ imageData })
            });
            const result = await res.json();
            if (result.success) {
                renderProgress = 'Done!';
                await loadRenders();
                // Auto-switch to skybox mode and load the new render
                s.viewerMode = 'skybox';
                if (onSelectRender) onSelectRender(result.render.url);
            } else {
                renderProgress = 'Error: ' + (result.error || 'Unknown');
            }
        } catch (e) {
            renderProgress = 'Error: ' + e.message;
            console.error('Render failed:', e);
        }
        setTimeout(() => {
            isRendering = false;
            renderProgress = '';
        }, 3000);
    }

    let saveStatus = $state('');
    async function saveConfig() {
        if (saveStatus === 'Saving...') return;
        saveStatus = 'Saving...';
        try {
            // Send the raw Svelte proxy values
            const configObj = $state.snapshot(s);
            const res = await fetch('/api/config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ config: configObj })
            });
            const result = await res.json();
            if (result.success) {
                saveStatus = 'Saved!';
            } else {
                saveStatus = 'Error!';
                console.error('Save config error:', result.error);
            }
        } catch (e) {
            saveStatus = 'Error!';
            console.error('Save config failed:', e);
        }
        setTimeout(() => {
            saveStatus = '';
        }, 2000);
    }

    async function deleteRender(name) {
        try {
            await fetch('/api/renders', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name })
            });
            await loadRenders();
        } catch (e) {
            console.error('Failed to delete render:', e);
        }
    }

    function formatDate(timestamp) {
        return new Date(timestamp).toLocaleString();
    }

    function formatSize(bytes) {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    }

    onMount(() => {
        loadRenders();
    });
</script>

{#snippet slider(label, prop, min, max, step)}
    <label class="slider-row">
        <span class="label-text">{label}</span>
        <input type="range" {min} {max} {step} bind:value={s[prop]}>
        <input type="number" class="number-input" {min} {max} {step} bind:value={s[prop]}>
    </label>
{/snippet}

{#snippet toggle(label, prop)}
    <label class="toggle-row">
        <span class="label-text">{label}</span>
        <input type="checkbox" bind:checked={s[prop]}>
    </label>
{/snippet}

{#if open}
<div class="gui-panel">
    <div class="gui-header">
        <span class="gui-title">☁️ Cloud Controls</span>
        <span class="gui-fps">{fps} FPS</span>
        <button class="gui-reset" onclick={saveConfig} title="Save to disk (config.json)" aria-label="Save cloud settings">
            {saveStatus || '💾'}
        </button>
        <button class="gui-reset" onclick={() => cloudSettings.reset()} title="Reset to Defaults" aria-label="Reset cloud settings">↺</button>
        <button class="gui-close" onclick={() => open = false} title="Minimize" aria-label="Minimize cloud controls">×</button>
    </div>
    <div class="gui-body">

        <!-- Mode Switch & Render -->
        <button class="gui-section-btn" onclick={() => toggleSection('mode')}>
            <span>{sections.mode ? '▾' : '▸'} Mode & Render</span>
        </button>
        {#if sections.mode}
        <div class="gui-section">
            <div class="mode-switch">
                <button
                    class="mode-btn"
                    class:active={s.viewerMode === 'live'}
                    onclick={() => s.viewerMode = 'live'}
                >🔴 Live</button>
                <button
                    class="mode-btn"
                    class:active={s.viewerMode === 'skybox'}
                    onclick={() => s.viewerMode = 'skybox'}
                >🖼️ Skybox</button>
            </div>

            {#if s.viewerMode === 'live'}
                <div style="margin-top: 8px;">
                    {@render slider("Render W", "renderWidth", "1024", "8192", "512")}
                    {@render slider("Render H", "renderHeight", "512", "4096", "256")}
                    <button
                        class="render-btn"
                        onclick={doRender}
                        disabled={isRendering}
                    >
                        {#if isRendering}
                            ⏳ {renderProgress}
                        {:else}
                            🎨 Render 360° Panorama
                        {/if}
                    </button>
                </div>
            {/if}


        </div>
        {/if}

        <!-- Saved Renders -->
        <button class="gui-section-btn" onclick={() => toggleSection('renders')}>
            <span>{sections.renders ? '▾' : '▸'} Saved Renders ({savedRenders.length})</span>
        </button>
        {#if sections.renders}
        <div class="gui-section">
            {#if savedRenders.length === 0}
                <span class="label-text" style="text-align:center; display:block; padding: 8px 0;">No renders yet</span>
            {:else}
                {#each savedRenders as render}
                    <div class="render-item">
                        <button class="render-load-btn" onclick={() => { s.viewerMode = 'skybox'; if (onSelectRender) onSelectRender(render.url); }}>
                            <span class="render-name">{render.name}</span>
                            <span class="render-meta">{formatDate(render.created)} · {formatSize(render.size)}</span>
                        </button>
                        <button class="render-delete-btn" onclick={() => deleteRender(render.name)} title="Delete">×</button>
                    </div>
                {/each}
            {/if}
        </div>
        {/if}

        <!-- Camera -->
        <button class="gui-section-btn" onclick={() => toggleSection('camera')}>
            <span>{sections.camera ? '▾' : '▸'} Camera</span>
        </button>
        {#if sections.camera}
        <div class="gui-section">
            {#if s.viewerMode === 'live'}
                {@render slider("Pos X", "cameraPosX", "-20", "20", "0.1")}
                {@render slider("Pos Y", "cameraPosY", "-20", "20", "0.1")}
                {@render slider("Pos Z", "cameraPosZ", "-40", "40", "0.1")}
            {/if}
            {@render slider("Rot X", "cameraRotX", "-6.28", "6.28", "0.01")}
            {@render slider("Rot Y", "cameraRotY", "-6.28", "6.28", "0.01")}
            {@render slider("Rot Z", "cameraRotZ", "-6.28", "6.28", "0.01")}
            <div style="display:flex; justify-content:center; margin: 4px 0;">
                <button class="gui-section-btn" style="text-align:center; padding:4px;" onclick={() => {s.cameraRotX = 0; s.cameraRotY = 0; s.cameraRotZ = 0;}}>Reset Rotation</button>
            </div>
            {@render toggle("Auto Rotate X", "autoRotateX")}
            {#if s.autoRotateX}
                {@render slider("Rot X Speed", "autoRotateSpeedX", "-2", "2", "0.01")}
            {/if}
            {@render toggle("Auto Rotate Y", "autoRotateY")}
            {#if s.autoRotateY}
                {@render slider("Rot Y Speed", "autoRotateSpeedY", "-2", "2", "0.01")}
            {/if}
            {#if s.viewerMode === 'live'}
                {@render slider("Drift Speed", "cameraSpeed", "0", "2", "0.01")}
            {/if}
            {@render slider("FOV", "fov", "0.2", "3.0", "0.05")}
            {@render toggle("Enable Lens Dist.", "enableLensDistortion")}
            {#if s.enableLensDistortion}
                {@render slider("Lens Dist.", "lensDistortion", "-20.0", "20.0", "0.05")}
                {@render toggle("Auto Lens Dist.", "autoLensDistortion")}
                {#if s.autoLensDistortion}
                    {@render slider("Lens Min", "autoLensMin", "-30", "30", "1")}
                    {@render slider("Lens Max", "autoLensMax", "-30", "30", "1")}
                    {@render slider("Hold Time", "autoLensHold", "0", "30", "0.5")}
                    {@render slider("Trans. Time", "autoLensTransition", "0", "10", "0.1")}
                {/if}
            {/if}
        </div>
        {/if}

        {#if s.viewerMode === 'live'}
        <!-- Stylized -->
        <button class="gui-section-btn" onclick={() => toggleSection('stylized')}>
            <span>{sections.stylized ? '▾' : '▸'} Stylized FX</span>
        </button>
        {#if sections.stylized}
        <div class="gui-section">
            {@render toggle("Enable Banding", "styleBanding")}
            {#if s.styleBanding}
                {@render slider("Bands", "styleBandingSteps", "2", "16", "1")}
            {/if}
            {@render slider("Chromatic Ab", "styleChromaticAb", "0", "0.1", "0.001")}
        </div>
        {/if}

        <!-- Sky -->
        <button class="gui-section-btn" onclick={() => toggleSection('sky')}>
            <span>{sections.sky ? '▾' : '▸'} Sky</span>
        </button>
        {#if sections.sky}
        <div class="gui-section">
            {@render slider("Top R", "skyTopR", "0", "1", "0.01")}
            {@render slider("Top G", "skyTopG", "0", "1", "0.01")}
            {@render slider("Top B", "skyTopB", "0", "1", "0.01")}
            {@render slider("Horizon R", "skyHorizonR", "0", "1", "0.01")}
            {@render slider("Horizon G", "skyHorizonG", "0", "1", "0.01")}
            {@render slider("Horizon B", "skyHorizonB", "0", "1", "0.01")}
            {@render slider("Blend", "horizonBlend", "0.05", "2", "0.01")}
            {@render slider("Offset", "horizonOffset", "-1", "1", "0.01")}
        </div>
        {/if}

        <!-- Sun -->
        <button class="gui-section-btn" onclick={() => toggleSection('sun')}>
            <span>{sections.sun ? '▾' : '▸'} Sun</span>
        </button>
        {#if sections.sun}
        <div class="gui-section">
            {@render slider("Angle", "sunAngle", "0", "6.28", "0.01")}
            {@render slider("Speed", "sunSpeed", "0", "0.5", "0.005")}
            {@render slider("Elevation", "sunElevation", "-1", "2", "0.01")}
            {@render slider("Orbit Radius", "sunRadius", "0", "2", "0.01")}
            {@render slider("Glow Power", "sunGlowPower", "1", "128", "1")}
            {@render slider("Glow Intens", "sunGlowIntensity", "0", "3", "0.01")}
            {@render slider("Disk Power", "sunDiskPower", "16", "1024", "8")}
            {@render slider("Disk Intens", "sunDiskIntensity", "0", "5", "0.05")}
        </div>
        {/if}

        <!-- Lighting -->
        <button class="gui-section-btn" onclick={() => toggleSection('light')}>
            <span>{sections.light ? '▾' : '▸'} Lighting</span>
        </button>
        {#if sections.light}
        <div class="gui-section">
            {@render slider("Light R", "lightR", "0", "1", "0.01")}
            {@render slider("Light G", "lightG", "0", "1", "0.01")}
            {@render slider("Light B", "lightB", "0", "1", "0.01")}
            {@render slider("Absorption", "lightAbsorption", "0", "3", "0.01")}
            {@render slider("Light Steps", "lightSteps", "1", "8", "1")}
            {@render slider("Step Size", "lightStepSize", "0.1", "5", "0.1")}
        </div>
        {/if}

        <!-- Cloud Color -->
        <button class="gui-section-btn" onclick={() => toggleSection('ambient')}>
            <span>{sections.ambient ? '▾' : '▸'} Cloud Color & Ambient</span>
        </button>
        {#if sections.ambient}
        <div class="gui-section">
            {@render slider("Ambient R", "ambientR", "0", "1", "0.01")}
            {@render slider("Ambient G", "ambientG", "0", "1", "0.01")}
            {@render slider("Ambient B", "ambientB", "0", "1", "0.01")}
            {@render slider("Amb Intens", "ambientIntensity", "0", "2", "0.01")}
            {@render slider("Base R", "cloudBaseR", "0", "1", "0.01")}
            {@render slider("Base G", "cloudBaseG", "0", "1", "0.01")}
            {@render slider("Base B", "cloudBaseB", "0", "1", "0.01")}
            {@render slider("Top R", "cloudTopR", "0", "1", "0.01")}
            {@render slider("Top G", "cloudTopG", "0", "1", "0.01")}
            {@render slider("Top B", "cloudTopB", "0", "1", "0.01")}
            {@render slider("Bottom Dark", "bottomDarkening", "0", "1", "0.01")}
        </div>
        {/if}

        <!-- Cloud Shape & Weather -->
        <button class="gui-section-btn" onclick={() => toggleSection('shape')}>
            <span>{sections.shape ? '▾' : '▸'} Shape & Weather</span>
        </button>
        {#if sections.shape}
        <div class="gui-section">
            {@render slider("Base Scale", "baseScale", "0.01", "2", "0.01")}
            {@render slider("Detail Scale", "detailScale", "0.5", "10", "0.1")}
            {@render slider("Detail Amt", "detailAmount", "0", "1", "0.01")}
            {@render slider("Density", "densityScale", "0.01", "10", "0.01")}
            {@render slider("Thresh Min", "thresholdMin", "0", "1", "0.01")}
            {@render slider("Thresh Max", "thresholdMax", "0", "1", "0.01")}
            
            {@render slider("Weather Scl", "weatherScale", "0.01", "1", "0.01")}
            {@render slider("Weather Den", "weatherDensity", "0", "2", "0.01")}
            {@render slider("Cloud Var", "cloudTypeVariance", "0", "2", "0.01")}
            {@render slider("Anvil Amt", "anvilAmount", "0", "1", "0.01")}
            
            {@render slider("Turret Scale", "turretScale", "1", "16", "0.1")}
            {@render slider("Turret Amt", "turretAmount", "0", "1", "0.01")}
            {@render slider("Turret Start", "turretStart", "0", "1", "0.01")}
            {@render slider("Turret Sharp", "turretSharpness", "0.5", "5", "0.1")}
        </div>
        {/if}

        <!-- Cloud Placement -->
        <button class="gui-section-btn" onclick={() => toggleSection('placement')}>
            <span>{sections.placement ? '▾' : '▸'} Cloud Placement</span>
        </button>
        {#if sections.placement}
        <div class="gui-section">
            {@render slider("Height", "cloudHeight", "-5", "10", "0.1")}
            {@render slider("Falloff", "cloudHeightFalloff", "0.5", "20", "0.1")}
        </div>
        {/if}

        <!-- Wind -->
        <button class="gui-section-btn" onclick={() => toggleSection('wind')}>
            <span>{sections.wind ? '▾' : '▸'} Wind</span>
        </button>
        {#if sections.wind}
        <div class="gui-section">
            {@render slider("Wind X", "windX", "-0.2", "0.2", "0.005")}
            {@render slider("Wind Y", "windY", "-0.2", "0.2", "0.005")}
            {@render slider("Wind Z", "windZ", "-0.2", "0.2", "0.005")}
        </div>
        {/if}

        <!-- Scattering -->
        <button class="gui-section-btn" onclick={() => toggleSection('scattering')}>
            <span>{sections.scattering ? '▾' : '▸'} Scattering</span>
        </button>
        {#if sections.scattering}
        <div class="gui-section">
            {@render slider("Phase G1", "phaseG1", "-1", "1", "0.01")}
            {@render slider("Phase G2", "phaseG2", "-1", "1", "0.01")}
            {@render slider("Phase Mix", "phaseMix", "0", "1", "0.01")}
            {@render slider("Direct Mul", "directLightMul", "0", "20", "0.1")}
            {@render slider("Powder", "powderStrength", "0", "20", "0.1")}
        </div>
        {/if}

        <!-- Liquid FX -->
        <button class="gui-section-btn" onclick={() => toggleSection('liquid')}>
            <span>{sections.liquid ? '▾' : '▸'} Liquid FX</span>
        </button>
        {#if sections.liquid}
        <div class="gui-section">
            <label class="toggle-row">
                <span>Enable Filter</span>
                <input type="checkbox" bind:checked={s.liquidFilter} />
            </label>
            {#if s.liquidFilter}
                {@render slider("Strength", "liquidStrength", "0", "0.5", "0.01")}
                {@render slider("Scale", "liquidScale", "0.1", "20", "0.1")}
                {@render slider("Speed", "liquidSpeed", "0", "5", "0.1")}
                {@render slider("Complexity", "liquidComplexity", "1", "5", "1")}
            {/if}
        </div>
        {/if}

        <!-- Performance -->
        <button class="gui-section-btn" onclick={() => toggleSection('performance')}>
            <span>{sections.performance ? '▾' : '▸'} Performance</span>
        </button>
        {#if sections.performance}
        <div class="gui-section">
            {@render slider("Target FPS", "targetFps", "1", "60", "1")}
            {@render slider("Steps", "steps", "16", "256", "4")}
            {@render slider("Max Dist", "maxDistance", "5", "100", "1")}
            {@render slider("DPR Scale", "dprScale", "0.25", "2", "0.05")}
        </div>
        {/if}

        <!-- Tone Mapping -->
        <button class="gui-section-btn" onclick={() => toggleSection('tonemap')}>
            <span>{sections.tonemap ? '▾' : '▸'} Tone Mapping</span>
        </button>
        {#if sections.tonemap}
        <div class="gui-section">
            {@render slider("Exposure", "exposure", "0.1", "5", "0.05")}
            {@render slider("Gamma", "gamma", "1.0", "4.0", "0.05")}
        </div>
        {/if}
        {/if}

    </div>
</div>
{:else}
<button class="gui-toggle" aria-label="Open cloud controls" onclick={() => open = true}>☁️</button>
{/if}

<style>
    .gui-panel {
        position: fixed;
        top: 16px;
        right: 16px;
        width: min(320px, calc(100vw - 32px));
        box-sizing: border-box;
        max-height: calc(100vh - 32px);
        background: rgba(10, 10, 18, 0.92);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 12px;
        z-index: 9999;
        font-family: 'Inter', 'SF Pro', system-ui, sans-serif;
        font-size: 11px;
        color: rgba(255, 255, 255, 0.85);
        overflow: hidden;
        display: flex;
        flex-direction: column;
    }

    .gui-header {
        display: flex;
        align-items: center;
        padding: 10px 14px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        gap: 8px;
        flex-shrink: 0;
    }

    .gui-title {
        font-weight: 600;
        font-size: 13px;
        flex: 1;
    }

    .gui-fps {
        font-family: 'SF Mono', 'Fira Code', monospace;
        font-size: 10px;
        color: rgba(100, 220, 100, 0.9);
        background: rgba(100, 220, 100, 0.08);
        padding: 2px 6px;
        border-radius: 4px;
    }

    .gui-close {
        background: none;
        border: none;
        color: rgba(255, 255, 255, 0.4);
        font-size: 18px;
        cursor: pointer;
        padding: 0 4px;
        line-height: 1;
    }
    .gui-close:hover {
        color: white;
    }

    .gui-reset {
        background: none;
        border: none;
        color: rgba(255, 255, 255, 0.4);
        font-size: 16px;
        cursor: pointer;
        padding: 0 4px;
        line-height: 1;
        margin-right: 4px;
    }
    .gui-reset:hover {
        color: white;
        transform: rotate(-45deg);
        transition: transform 0.2s ease;
    }

    @media (max-width: 480px) {
        .gui-header { padding: 4px 8px; gap: 2px; }
        .gui-fps { display: none; }
        .gui-reset, .gui-close { min-width: 44px; min-height: 44px; margin: 0; }
    }

    .gui-body {
        overflow-y: auto;
        padding: 4px 0;
        flex: 1;
    }

    .gui-body::-webkit-scrollbar {
        width: 4px;
    }
    .gui-body::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.1);
        border-radius: 2px;
    }

    .gui-section-btn {
        display: flex;
        align-items: center;
        width: 100%;
        padding: 7px 14px;
        background: none;
        border: none;
        color: rgba(255, 255, 255, 0.7);
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        text-align: left;
    }
    .gui-section-btn:hover {
        background: rgba(255, 255, 255, 0.04);
        color: white;
    }

    .gui-section {
        padding: 2px 14px 10px;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .slider-row {
        display: grid;
        grid-template-columns: 80px 1fr 50px;
        align-items: center;
        gap: 8px;
        height: 20px;
    }
    
    .toggle-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        height: 20px;
        cursor: pointer;
    }

    .label-text {
        font-size: 10.5px;
        color: rgba(255, 255, 255, 0.6);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .number-input {
        width: 100%;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 3px;
        color: rgba(255, 255, 255, 0.9);
        font-family: 'SF Mono', 'Fira Code', monospace;
        font-size: 10px;
        padding: 2px 4px;
        text-align: right;
        outline: none;
    }
    .number-input:focus {
        border-color: rgba(255, 255, 255, 0.3);
        background: rgba(255, 255, 255, 0.1);
    }
    /* Hide number input spinners */
    .number-input::-webkit-outer-spin-button,
    .number-input::-webkit-inner-spin-button {
        -webkit-appearance: none;
        margin: 0;
    }
    .number-input[type=number] {
        -moz-appearance: textfield;
    }

    /* Fat hitbox slider CSS */
    .slider-row input[type="range"] {
        -webkit-appearance: none;
        appearance: none;
        width: 100%;
        height: 16px;
        background: transparent;
        outline: none;
        cursor: pointer;
        margin: 0;
    }

    .slider-row input[type="range"]::-webkit-slider-runnable-track {
        width: 100%;
        height: 3px;
        background: rgba(255, 255, 255, 0.15);
        border-radius: 2px;
    }

    .slider-row input[type="range"]::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.8);
        border: none;
        margin-top: -4.5px;
        box-shadow: 0 1px 3px rgba(0,0,0,0.3);
        transition: transform 0.1s, background 0.1s;
    }

    .slider-row input[type="range"]::-webkit-slider-thumb:hover,
    .slider-row input[type="range"]::-webkit-slider-thumb:active {
        background: white;
        transform: scale(1.3);
    }
    
    .slider-row input[type="range"]:focus::-webkit-slider-thumb {
        background: white;
    }

    .gui-toggle {
        position: fixed;
        top: 16px;
        right: 16px;
        width: 44px;
        height: 44px;
        border-radius: 10px;
        background: rgba(10, 10, 18, 0.85);
        backdrop-filter: blur(8px);
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: white;
        font-size: 18px;
        cursor: pointer;
        z-index: 9999;
        display: flex;
        align-items: center;
        justify-content: center;
    }
    .gui-toggle:hover {
        background: rgba(20, 20, 35, 0.95);
    }

    /* Mode switch */
    .mode-switch {
        display: flex;
        gap: 4px;
        width: 100%;
    }

    .mode-btn {
        flex: 1;
        padding: 6px 8px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.04);
        color: rgba(255, 255, 255, 0.5);
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.15s ease;
    }

    .mode-btn:hover {
        background: rgba(255, 255, 255, 0.08);
        color: rgba(255, 255, 255, 0.8);
    }

    .mode-btn.active {
        background: rgba(255, 255, 255, 0.12);
        border-color: rgba(255, 255, 255, 0.3);
        color: white;
    }

    /* Render button */
    .render-btn {
        width: 100%;
        padding: 8px 12px;
        margin-top: 6px;
        border: 1px solid rgba(100, 180, 255, 0.3);
        border-radius: 6px;
        background: linear-gradient(135deg, rgba(60, 120, 220, 0.2), rgba(100, 60, 220, 0.2));
        color: rgba(255, 255, 255, 0.9);
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .render-btn:hover:not(:disabled) {
        background: linear-gradient(135deg, rgba(60, 120, 220, 0.35), rgba(100, 60, 220, 0.35));
        border-color: rgba(100, 180, 255, 0.5);
        color: white;
    }

    .render-btn:disabled {
        opacity: 0.6;
        cursor: not-allowed;
    }

    /* Saved renders list */
    .render-item {
        display: flex;
        align-items: stretch;
        gap: 2px;
        margin-bottom: 4px;
    }

    .render-load-btn {
        flex: 1;
        padding: 6px 8px;
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 4px;
        background: rgba(255, 255, 255, 0.03);
        color: rgba(255, 255, 255, 0.7);
        cursor: pointer;
        text-align: left;
        display: flex;
        flex-direction: column;
        gap: 2px;
        transition: all 0.15s ease;
    }

    .render-load-btn:hover {
        background: rgba(255, 255, 255, 0.08);
        border-color: rgba(255, 255, 255, 0.2);
        color: white;
    }

    .render-name {
        font-size: 10px;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .render-meta {
        font-size: 9px;
        color: rgba(255, 255, 255, 0.4);
    }

    .render-delete-btn {
        padding: 4px 8px;
        border: 1px solid rgba(255, 80, 80, 0.15);
        border-radius: 4px;
        background: rgba(255, 80, 80, 0.05);
        color: rgba(255, 80, 80, 0.5);
        font-size: 14px;
        cursor: pointer;
        display: flex;
        align-items: center;
        transition: all 0.15s ease;
    }

    .render-delete-btn:hover {
        background: rgba(255, 80, 80, 0.15);
        color: rgba(255, 80, 80, 0.9);
    }
</style>
