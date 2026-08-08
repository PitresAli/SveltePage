<script>
    import { fade } from "svelte/transition";
    import { world } from "$lib/argo/worldSettings.svelte.js";
    import { saveWorldLocal, saveWorldToRepo, resetWorld } from "$lib/argo/worldSettings.svelte.js";

    let isOpen = $state(false);
    let saving = $state(false);
    let savedLocal = $state(false);
    let savedRepo = $state(false);

    function flash(type) {
        if (type === "local") {
            savedLocal = true;
            setTimeout(() => (savedLocal = false), 1400);
        } else {
            savedRepo = true;
            setTimeout(() => (savedRepo = false), 1400);
        }
    }

    async function handleSaveRepo() {
        saving = true;
        try {
            await saveWorldToRepo();
            flash("repo");
        } catch (err) {
            console.error("Save to repo failed:", err);
        } finally {
            saving = false;
        }
    }

    function handleSaveLocal() {
        saveWorldLocal();
        flash("local");
    }

    function handleReset() {
        resetWorld();
    }

    const sliders = [
        { section: "Colors" },
        { label: "Background top", key: "colors/bgTop", color: true },
        { label: "Background bottom", key: "colors/bgBottom", color: true },
        { label: "Fog color", key: "colors/fogColor", color: true },
        { label: "Caustic color", key: "colors/causticColor", color: true },
        { label: "Text primary", key: "colors/textPrimary", color: true },
        { label: "Text dim", key: "colors/textDim", color: true },

        { section: "Caustics" },
        { label: "Enabled", key: "caustics/enabled", bool: true },
        { label: "Focused light intensity", key: "caustics/intensity", min: 0, max: 4, step: 0.01 },
        { label: "Speed", key: "caustics/speed", min: 0, max: 3, step: 0.01 },
        { label: "Surface wavelength scale", key: "caustics/scale", min: 0.25, max: 6, step: 0.01 },
        { label: "Cross-wave flow", key: "caustics/flow", min: 0, max: 4, step: 0.01 },
        { label: "Focus curve", key: "caustics/sharpness", min: 0.2, max: 8, step: 0.01 },
        { label: "Traveling swell strength", key: "caustics/pulseAmount", min: 0, max: 0.9, step: 0.01 },
        { label: "Swell crossing time (s)", key: "caustics/pulsePeriod", min: 3, max: 30, step: 0.5 },
        { label: "Surface normal strength", key: "caustics/normalStrength", min: 0.1, max: 4, step: 0.01 },
        { label: "Surface wave amplitude", key: "caustics/surfaceAmplitude", min: 0.1, max: 3, step: 0.01 },
        { label: "Virtual seabed depth", key: "caustics/seabedDepth", min: 0.5, max: 6, step: 0.01 },
        { label: "Water refraction index", key: "caustics/waterIor", min: 1.01, max: 1.6, step: 0.001 },
        { label: "Sun direction X", key: "caustics/sunX", min: -1, max: 1, step: 0.01 },
        { label: "Sun direction Y", key: "caustics/sunY", min: -1, max: 1, step: 0.01 },
        { label: "Sun disk size (deg)", key: "caustics/sunSize", min: 0.05, max: 3, step: 0.01 },
        { label: "Area-compression threshold", key: "caustics/focusThreshold", min: 0.2, max: 6, step: 0.01 },
        { label: "Area-compression range", key: "caustics/focusRange", min: 0.05, max: 6, step: 0.01 },
        { label: "Soft halo", key: "caustics/haloStrength", min: 0, max: 0.8, step: 0.01 },
        { label: "Water absorption", key: "caustics/absorption", min: 0, max: 1.5, step: 0.01 },

        { section: "Vehicle model" },
        { label: "Enabled", key: "vehicle/enabled", bool: true },
        { label: "Material color", key: "vehicle/color", color: true },
        { label: "Model scale", key: "vehicle/scale", min: 0.25, max: 2, step: 0.01 },
        { label: "Position X", key: "vehicle/positionX", min: -4, max: 4, step: 0.01 },
        { label: "Position Y", key: "vehicle/positionY", min: -4, max: 4, step: 0.01 },
        { label: "Position Z", key: "vehicle/positionZ", min: -4, max: 5, step: 0.01 },
        { label: "Rotation X", key: "vehicle/rotationX", min: -180, max: 180, step: 0.5 },
        { label: "Rotation Y", key: "vehicle/rotationY", min: -180, max: 180, step: 0.5 },
        { label: "Rotation Z", key: "vehicle/rotationZ", min: -180, max: 180, step: 0.5 },
        { label: "Water sway amount", key: "vehicle/swayAmount", min: 0, max: 0.3, step: 0.001 },
        { label: "Water sway speed", key: "vehicle/swaySpeed", min: 0, max: 3, step: 0.01 },
        { label: "Anchor spread", key: "vehicle/anchorSpread", min: 0.1, max: 3, step: 0.01 },
        { label: "Water coupling", key: "vehicle/waterCoupling", min: 0, max: 2, step: 0.01 },
        { label: "Motion damping", key: "vehicle/damping", min: 0.1, max: 4, step: 0.01 },
        { label: "Vertical heave", key: "vehicle/heave", min: 0, max: 2, step: 0.01 },
        { label: "Yaw drift", key: "vehicle/yawDrift", min: 0, max: 0.15, step: 0.001 },
        { label: "Roughness", key: "vehicle/roughness", min: 0, max: 1, step: 0.01 },
        { label: "Metalness", key: "vehicle/metalness", min: 0, max: 1, step: 0.01 },
        { label: "Clearcoat", key: "vehicle/clearcoat", min: 0, max: 1, step: 0.01 },
        { label: "Sun color", key: "vehicle/sunColor", color: true },
        { label: "Sun intensity", key: "vehicle/sunIntensity", min: 0, max: 10, step: 0.05 },
        { label: "Sun azimuth", key: "vehicle/sunAzimuth", min: -180, max: 180, step: 1 },
        { label: "Sun elevation", key: "vehicle/sunElevation", min: 5, max: 90, step: 1 },

        { section: "Camera" },
        { label: "Position X", key: "camera/positionX", min: -8, max: 8, step: 0.01 },
        { label: "Position Y", key: "camera/positionY", min: -8, max: 8, step: 0.01 },
        { label: "Position Z", key: "camera/positionZ", min: 0.25, max: 20, step: 0.01 },
        { label: "Rotation X", key: "camera/rotationX", min: -89, max: 89, step: 0.1 },
        { label: "Rotation Y", key: "camera/rotationY", min: -89, max: 89, step: 0.1 },
        { label: "Rotation Z", key: "camera/rotationZ", min: -180, max: 180, step: 0.1 },
        { label: "Zoom", key: "camera/zoom", min: 0.25, max: 4, step: 0.01 },
        { label: "Orthographic height", key: "camera/frustumHeight", min: 1, max: 10, step: 0.01 },
        { label: "Near plane", key: "camera/near", min: 0.01, max: 5, step: 0.01 },
        { label: "Far plane", key: "camera/far", min: 10, max: 150, step: 1 },

        { section: "WebGL render" },
        { label: "Pixel ratio cap", key: "render/pixelRatio", min: 0.5, max: 2, step: 0.05 },
        { label: "Tone exposure", key: "render/exposure", min: 0.2, max: 3, step: 0.01 },

        { section: "WebGL liquid post-process" },
        { label: "Enabled", key: "liquidFilter/enabled", bool: true },
        { label: "Strength", key: "liquidFilter/strength", min: 0, max: 0.5, step: 0.005 },
        { label: "Scale", key: "liquidFilter/scale", min: 0.5, max: 60, step: 0.5 },
        { label: "Speed", key: "liquidFilter/speed", min: 0, max: 5, step: 0.01 },
        { label: "Complexity", key: "liquidFilter/complexity", min: 1, max: 3, step: 0.1 },

        { section: "Fog" },
        { label: "Enabled", key: "fog/enabled", bool: true },
        { label: "Water density", key: "fog/density", min: 0, max: 1.5, step: 0.01 },
        { label: "Light scattering", key: "fog/scattering", min: 0, max: 2, step: 0.01 },
        { label: "Forward scattering", key: "fog/anisotropy", min: -0.85, max: 0.85, step: 0.01 },
        { label: "Depth variation", key: "fog/depthFalloff", min: 0, max: 1, step: 0.01 },
        { label: "Density noise scale", key: "fog/noiseScale", min: 0.1, max: 6, step: 0.01 },
        { label: "Density drift speed", key: "fog/noiseSpeed", min: 0, max: 2, step: 0.01 },

        { section: "Particles" },
        { label: "Enabled", key: "particles/enabled", bool: true },
        { label: "Count", key: "particles/count", min: 0, max: 160, step: 1 },
        { label: "Speed", key: "particles/speed", min: 0, max: 2, step: 0.01 },
        { label: "Size", key: "particles/size", min: 0.4, max: 5, step: 0.1 },
        { label: "Page-shake strength", key: "particles/shake", min: 0, max: 3, step: 0.05 },

        { section: "Glass" },
        { label: "Refraction thickness", key: "glass/refThickness", min: 10, max: 120, step: 1 },
        { label: "Refraction factor", key: "glass/refFactor", min: 1, max: 3, step: 0.01 },
        { label: "Dispersion R", key: "glass/dispersionR", min: -0.1, max: 0.1, step: 0.001 },
        { label: "Dispersion G", key: "glass/dispersionG", min: -0.1, max: 0.1, step: 0.001 },
        { label: "Dispersion B", key: "glass/dispersionB", min: -0.1, max: 0.1, step: 0.001 },
        { label: "Base dispersion", key: "glass/baseDispersion", min: 0, max: 20, step: 0.1 },
        { label: "Hover dispersion", key: "glass/hoverDispersion", min: 0, max: 20, step: 0.1 },
        { label: "Blur radius", key: "glass/blurRadius", min: 0, max: 60, step: 1 },
        { label: "Fresnel factor", key: "glass/fresnelFactor", min: 0, max: 2, step: 0.01 },
        { label: "Glare factor", key: "glass/glareFactor", min: 0, max: 2, step: 0.01 },
        { label: "Shine strength", key: "glass/shineStrength", min: 0, max: 1, step: 0.01 },
    ];

    function readPath(path) {
        const [group, key] = path.split("/");
        return world[group][key];
    }

    function writePath(path, value) {
        const [group, key] = path.split("/");
        world[group][key] = value;
    }
</script>

<button
    class="toolbox-trigger"
    class:active={isOpen}
    aria-label="World settings toolbox"
    onclick={() => (isOpen = !isOpen)}
>
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
        <path d="M12 3l7 4v5c0 4-3 7-7 9-4-2-7-5-7-9V7z" />
        <path d="M12 8.5v4M10.2 10.2l3.6 1.6" stroke-linecap="round" />
    </svg>
</button>

{#if isOpen}
    <div class="toolbox" transition:fade={{ duration: 220 }}>
        <div class="toolbox-header">
            <h3>the world</h3>
            <button class="toolbox-action" onclick={handleReset}>Reset</button>
        </div>

        <div class="toolbox-body">
            {#each sliders as control}
                {#if control.section}
                    <div class="toolbox-section">{control.section}</div>
                {:else if control.bool}
                    <div class="toggle-row">
                        <label for={control.key}>{control.label}</label>
                        <input type="checkbox" id={control.key} bind:checked={() => readPath(control.key), (v) => writePath(control.key, v)} />
                    </div>
                {:else if control.color}
                    <div class="color-row">
                        <label for={control.key}>{control.label}</label>
                        <span class="color-input-wrap">
                            <input
                                type="color"
                                id={control.key}
                                bind:value={() => readPath(control.key), (v) => writePath(control.key, v)}
                            />
                            <span class="color-hex">{readPath(control.key)}</span>
                        </span>
                    </div>
                {:else}
                    <div class="control-row">
                        <div class="label-row">
                            <label for={control.key}>{control.label}</label>
                            <span class="value">{Number(readPath(control.key)).toFixed(control.step < 0.01 ? 3 : 1)}</span>
                        </div>
                        <input
                            type="range"
                            id={control.key}
                            min={control.min}
                            max={control.max}
                            step={control.step}
                            bind:value={() => readPath(control.key), (v) => writePath(control.key, v)}
                        />
                    </div>
                {/if}
            {/each}
        </div>

        <div class="toolbox-actions">
            <button class="toolbox-btn" onclick={handleSaveLocal}>
                {savedLocal ? "Saved locally ✓" : "Save locally"}
            </button>
            <button class="toolbox-btn" onclick={handleSaveRepo} disabled={saving}>
                {saving ? "Saving…" : savedRepo ? "Saved to repo ✓" : "Save to repo"}
            </button>
        </div>
    </div>
{/if}

<style>
    .toolbox-trigger {
        position: fixed;
        right: 22px;
        top: 22px;
        z-index: 1200;
        width: 42px;
        height: 42px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.06);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(255, 255, 255, 0.14);
        color: var(--argo-text-dim, rgba(255, 255, 255, 0.7));
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 280ms ease;
    }

    .toolbox-trigger:hover,
    .toolbox-trigger.active {
        background: rgba(255, 255, 255, 0.14);
        color: var(--argo-text, #fff);
    }

    .toolbox-trigger.active {
        transform: rotate(90deg);
    }

    .toolbox {
        position: fixed;
        right: 22px;
        top: 76px;
        z-index: 1199;
        width: 300px;
        max-height: calc(100vh - 96px);
        display: flex;
        flex-direction: column;
        background: rgba(6, 14, 24, 0.82);
        backdrop-filter: blur(24px) saturate(160%);
        -webkit-backdrop-filter: blur(24px) saturate(160%);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 18px;
        color: #fff;
        box-shadow: 0 18px 60px rgba(0, 0, 0, 0.65);
        overflow: hidden;
    }

    .toolbox-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 14px 16px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }

    .toolbox-header h3 {
        font-family: var(--argo-display, "Syne", sans-serif);
        font-weight: 700;
        font-size: 0.95rem;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        margin: 0;
        color: var(--argo-text, #fff);
    }

    .toolbox-action {
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: var(--argo-text-dim, #8fa3b8);
        padding: 4px 12px;
        border-radius: 999px;
        font-size: 0.7rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        cursor: pointer;
        transition: all 200ms ease;
    }

    .toolbox-action:hover {
        background: rgba(255, 255, 255, 0.14);
        color: #fff;
    }

    .toolbox-body {
        overflow-y: auto;
        padding: 6px 16px 10px;
        scrollbar-width: thin;
        scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
    }

    .toolbox-section {
        font-family: var(--argo-display, "Syne", sans-serif);
        font-size: 0.62rem;
        font-weight: 700;
        letter-spacing: 0.22em;
        text-transform: uppercase;
        color: rgba(255, 255, 255, 0.35);
        margin: 16px 0 8px;
        padding-top: 10px;
        border-top: 1px solid rgba(255, 255, 255, 0.06);
    }

    .control-row {
        margin-bottom: 10px;
    }

    .label-row {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        margin-bottom: 4px;
    }

    .label-row label {
        font-size: 0.76rem;
        color: rgba(255, 255, 255, 0.82);
    }

    .label-row .value {
        font-size: 0.68rem;
        font-variant-numeric: tabular-nums;
        color: rgba(255, 255, 255, 0.4);
    }

    input[type="range"] {
        width: 100%;
        appearance: none;
        -webkit-appearance: none;
        height: 3px;
        border-radius: 2px;
        background: rgba(255, 255, 255, 0.16);
        outline: none;
        cursor: pointer;
    }

    input[type="range"]::-webkit-slider-thumb {
        -webkit-appearance: none;
        width: 13px;
        height: 13px;
        border-radius: 50%;
        background: #fff;
        border: none;
        box-shadow: 0 0 8px rgba(255, 255, 255, 0.35);
    }

    .color-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;
    }

    .toggle-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 10px;
        font-size: 0.76rem;
        color: rgba(255, 255, 255, 0.82);
    }

    .toggle-row input { accent-color: #9ecbff; }

    .color-row label {
        font-size: 0.76rem;
        color: rgba(255, 255, 255, 0.82);
    }

    .color-input-wrap {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .color-input-wrap input[type="color"] {
        width: 26px;
        height: 26px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        border-radius: 50%;
        background: transparent;
        padding: 0;
        cursor: pointer;
    }

    .color-hex {
        font-size: 0.68rem;
        color: rgba(255, 255, 255, 0.45);
        font-variant-numeric: tabular-nums;
    }

    .toolbox-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        padding: 12px 16px 14px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
    }

    .toolbox-btn {
        background: rgba(255, 255, 255, 0.07);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #fff;
        padding: 9px 10px;
        border-radius: 10px;
        font-size: 0.74rem;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        cursor: pointer;
        transition: all 200ms ease;
        white-space: nowrap;
    }

    .toolbox-btn:hover {
        background: rgba(255, 255, 255, 0.15);
    }

    .toolbox-btn:disabled {
        opacity: 0.5;
        cursor: default;
    }
</style>
