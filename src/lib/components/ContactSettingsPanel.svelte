<script>
    import { contactSettings } from "$lib/contactSettings.svelte.js";
    import { fade } from "svelte/transition";

    let { open = $bindable(false) } = $props();
    let saved = $state(false);
    let saveError = $state(false);

    const glassSections = [
        {
            name: "Refraction",
            items: [
                { label: "Thickness", key: "refThickness", min: 1, max: 80, step: 0.5 },
                { label: "Factor", key: "refFactor", min: 1, max: 3, step: 0.01 },
            ],
        },
        {
            name: "Dispersion",
            items: [
                { label: "R", key: "dispersionR", min: -0.1, max: 0.1, step: 0.001 },
                { label: "G", key: "dispersionG", min: -0.1, max: 0.1, step: 0.001 },
                { label: "B", key: "dispersionB", min: -0.1, max: 0.1, step: 0.001 },
            ],
        },
        {
            name: "Blur",
            items: [
                { label: "Blur Radius", key: "blurRadius", min: 0, max: 60, step: 1 },
                { label: "Base Dispersion", key: "baseDispersion", min: 0, max: 20, step: 0.1 },
                { label: "Hover Dispersion", key: "hoverDispersion", min: 0, max: 40, step: 0.1 },
            ],
        },
        {
            name: "Fresnel",
            items: [
                { label: "Factor", key: "fresnelFactor", min: 0, max: 2, step: 0.01 },
                { label: "Range", key: "fresnelRange", min: 1, max: 100, step: 0.5 },
                { label: "Hardness", key: "fresnelHardness", min: 0, max: 1, step: 0.01 },
            ],
        },
        {
            name: "Glare (sun edge)",
            items: [
                { label: "Factor", key: "glareFactor", min: 0, max: 4, step: 0.01 },
                { label: "Angle", key: "glareAngle", min: -3.14, max: 3.14, step: 0.01 },
                { label: "Convergence", key: "glareConvergence", min: 0, max: 1, step: 0.01 },
                { label: "Range", key: "glareRange", min: 1, max: 100, step: 0.5 },
                { label: "Hardness", key: "glareHardness", min: 0, max: 1, step: 0.01 },
            ],
        },
        {
            name: "Shine & Lighting",
            items: [
                { label: "Shine Strength", key: "shineStrength", min: 0, max: 1, step: 0.01 },
                { label: "Lighting Intensity", key: "lightingIntensity", min: 0, max: 2, step: 0.01 },
            ],
        },
        {
            name: "Tint",
            items: [
                { label: "R", key: "tintR", min: 0, max: 1, step: 0.01 },
                { label: "G", key: "tintG", min: 0, max: 1, step: 0.01 },
                { label: "B", key: "tintB", min: 0, max: 1, step: 0.01 },
                { label: "Opacity", key: "tintA", min: 0, max: 1, step: 0.01 },
            ],
        },
    ];

    const ringControls = [
        { label: "Font Size", key: "font", min: 2, max: 14, step: 0.1 },
        { label: "Arc Stretch", key: "spacing", min: 0.4, max: 2.5, step: 0.01 },
        { label: "Flip Wipe Width", key: "flipWindow", min: 1, max: 30, step: 1 },
        { label: "Upright Arc", key: "uprightArc", min: 10, max: 90, step: 1 },
        { label: "Edge Brightness", key: "brightEdge", min: 0.3, max: 1, step: 0.01 },
        { label: "Stage Size (vmin)", key: "stageSize", min: 30, max: 90, step: 1 },
        { label: "Hover Band", key: "hoverBand", min: 1, max: 10, step: 0.1 },
        { label: "Image Blur", key: "imageBlur", min: 0, max: 40, step: 0.5 },
    ];

    const hoverControls = [
        { label: "Glow Blur", key: "glow", min: 0, max: 40, step: 0.5 },
        { label: "Glow Opacity", key: "opacity", min: 0, max: 1, step: 0.01 },
        { label: "Brightness Boost", key: "boost", min: 0, max: 1, step: 0.01 },
        { label: "Fade Speed", key: "speed", min: 0.01, max: 0.5, step: 0.01 },
    ];

    const lensControls = [
        { label: "Center Magnify", key: "center", min: 0.5, max: 2, step: 0.01 },
        { label: "Edge Magnify", key: "edge", min: 0.1, max: 1.5, step: 0.01 },
        { label: "Exponent", key: "exponent", min: 0.5, max: 4, step: 0.05 },
    ];

    const edgeControls = [
        { label: "Edge Glow Opacity", key: "opacity", min: 0, max: 1, step: 0.01 },
        { label: "Edge Glow Padding", key: "padding", min: 0, max: 10, step: 0.1 },
    ];

    async function handleSave() {
        const ok = await contactSettings.saveToFile();
        saved = ok;
        saveError = !ok;
        setTimeout(() => {
            saved = false;
            saveError = false;
        }, 2500);
    }
</script>

<button
    class="settings-trigger"
    class:active={open}
    aria-label="Contact settings"
    onclick={() => (open = !open)}
>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="3"></circle>
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
    </svg>
</button>

{#if open}
    <div class="settings-panel" transition:fade={{ duration: 200 }}>
        <div class="panel-header">
            <h3>Contact Settings</h3>
            <div class="header-actions">
                <button
                    class="save-btn"
                    class:saved
                    class:error={saveError}
                    onclick={handleSave}
                >
                    {saveError ? "Failed" : saved ? "Saved!" : "Save to file"}
                </button>
                <button class="reset-btn" onclick={() => contactSettings.reset()}
                    >Reset</button
                >
            </div>
        </div>

        <div class="panel-content">
            <div class="section-divider">Rings</div>
            {#each ringControls as item}
                <div class="control-group">
                    <div class="label-row">
                        <label for={`r-${item.key}`}>{item.label}</label>
                        <span class="value">{contactSettings.values.rings[item.key]?.toFixed(item.step < 0.1 ? 3 : 1)}</span>
                    </div>
                    <input
                        type="range"
                        id={`r-${item.key}`}
                        min={item.min}
                        max={item.max}
                        step={item.step}
                        bind:value={contactSettings.values.rings[item.key]}
                    />
                </div>
            {/each}

            <div class="section-divider">Hover Highlight</div>
            {#each hoverControls as item}
                <div class="control-group">
                    <div class="label-row">
                        <label for={`h-${item.key}`}>{item.label}</label>
                        <span class="value">{contactSettings.values.rings.hover[item.key]?.toFixed(item.step < 0.1 ? 3 : 1)}</span>
                    </div>
                    <input
                        type="range"
                        id={`h-${item.key}`}
                        min={item.min}
                        max={item.max}
                        step={item.step}
                        bind:value={contactSettings.values.rings.hover[item.key]}
                    />
                </div>
            {/each}

            <div class="section-divider">Lens Distortion</div>
            {#each lensControls as item}
                <div class="control-group">
                    <div class="label-row">
                        <label for={`l-${item.key}`}>{item.label}</label>
                        <span class="value">{contactSettings.values.rings.lens[item.key]?.toFixed(item.step < 0.1 ? 3 : 1)}</span>
                    </div>
                    <input
                        type="range"
                        id={`l-${item.key}`}
                        min={item.min}
                        max={item.max}
                        step={item.step}
                        bind:value={contactSettings.values.rings.lens[item.key]}
                    />
                </div>
            {/each}

            <div class="subsection-name">Per Ring</div>
            {#each contactSettings.values.rings.items as ring, i}
                <div class="ring-card">
                    <div class="ring-title">{ring.label}</div>
                    <div class="control-group">
                        <div class="label-row">
                            <label for={`rf-${i}`}>Text Size</label>
                            <span class="value">{ring.font.toFixed(2)}</span>
                        </div>
                        <input type="range" id={`rf-${i}`} min="2" max="14" step="0.1" bind:value={ring.font} />
                    </div>
                    <div class="control-group">
                        <div class="label-row">
                            <label for={`rr-${i}`}>Radius</label>
                            <span class="value">{ring.r.toFixed(1)}</span>
                        </div>
                        <input type="range" id={`rr-${i}`} min="5" max="60" step="0.1" bind:value={ring.r} />
                    </div>
                    <div class="control-group">
                        <div class="label-row">
                            <label for={`rd-${i}`}>Duration</label>
                            <span class="value">{ring.duration.toFixed(0)}s</span>
                        </div>
                        <input type="range" id={`rd-${i}`} min="10" max="200" step="1" bind:value={ring.duration} />
                    </div>
                </div>
            {/each}

            <div class="section-divider">Edge Glow</div>
            {#each edgeControls as item}
                <div class="control-group">
                    <div class="label-row">
                        <label for={`e-${item.key}`}>{item.label}</label>
                        <span class="value">{contactSettings.values.edge[item.key]?.toFixed(item.step < 0.1 ? 3 : 1)}</span>
                    </div>
                    <input
                        type="range"
                        id={`e-${item.key}`}
                        min={item.min}
                        max={item.max}
                        step={item.step}
                        bind:value={contactSettings.values.edge[item.key]}
                    />
                </div>
            {/each}

            <details class="glass-accordion">
                <summary>Glass (advanced)</summary>
                {#each glassSections as section}
                    <div class="subsection-name">{section.name}</div>
                    {#each section.items as item}
                        <div class="control-group">
                            <div class="label-row">
                                <label for={`g-${item.key}`}>{item.label}</label>
                                <span class="value">{contactSettings.values.glass[item.key]?.toFixed(item.step < 0.1 ? 3 : 1)}</span>
                            </div>
                            <input
                                type="range"
                                id={`g-${item.key}`}
                                min={item.min}
                                max={item.max}
                                step={item.step}
                                bind:value={contactSettings.values.glass[item.key]}
                            />
                        </div>
                    {/each}
                {/each}
            </details>
        </div>
    </div>
{/if}

<style>
    .settings-trigger {
        position: fixed;
        right: 30px;
        top: 30px;
        z-index: 1000;
        width: 48px;
        height: 48px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(255, 255, 255, 0.1);
        backdrop-filter: blur(10px);
        border: 1px solid rgba(255, 255, 255, 0.2);
        color: white;
        cursor: pointer;
        transition: transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        box-shadow: 0 4px 15px rgba(0, 0, 0, 0.3);
    }

    .settings-trigger:hover {
        background: rgba(255, 255, 255, 0.2);
        box-shadow: 0 0 20px rgba(255, 255, 255, 0.3);
    }

    .settings-trigger.active {
        transform: rotate(90deg);
    }

    .settings-panel {
        position: fixed;
        right: 30px;
        top: 90px;
        width: 340px;
        max-height: calc(100vh - 120px);
        background: rgba(15, 15, 15, 0.88);
        backdrop-filter: blur(20px) saturate(180%);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 24px;
        padding: 24px;
        color: white;
        z-index: 999;
        display: flex;
        flex-direction: column;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.6);
        overflow: hidden;
    }

    .panel-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 20px;
        gap: 10px;
    }

    .panel-header h3 {
        font-family: "Outfit", sans-serif;
        font-size: 1.15rem;
        font-weight: 500;
        margin: 0;
        letter-spacing: 0.05em;
        background: linear-gradient(90deg, #fff, #aaa);
        -webkit-background-clip: text;
        background-clip: text;
        -webkit-text-fill-color: transparent;
    }

    .header-actions {
        display: flex;
        gap: 8px;
    }

    .save-btn {
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.15);
        color: #eee;
        padding: 5px 12px;
        border-radius: 12px;
        font-size: 0.8rem;
        cursor: pointer;
        transition: all 0.2s ease;
        white-space: nowrap;
    }

    .save-btn:hover {
        background: rgba(255, 255, 255, 0.18);
    }

    .save-btn.saved {
        background: rgba(40, 200, 120, 0.25);
        border-color: rgba(40, 200, 120, 0.5);
        color: #7dffb0;
    }

    .save-btn.error {
        background: rgba(220, 60, 60, 0.25);
        border-color: rgba(220, 60, 60, 0.5);
        color: #ff9b9b;
    }

    .reset-btn {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: #aaa;
        padding: 5px 12px;
        border-radius: 12px;
        font-size: 0.8rem;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .reset-btn:hover {
        background: rgba(255, 255, 255, 0.15);
        color: white;
    }

    .panel-content {
        overflow-y: auto;
        padding-right: 8px;
    }

    .panel-content::-webkit-scrollbar {
        width: 4px;
    }
    .panel-content::-webkit-scrollbar-track {
        background: transparent;
    }
    .panel-content::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.2);
        border-radius: 2px;
    }

    .section-divider {
        font-size: 0.75rem;
        text-transform: uppercase;
        color: rgba(255, 255, 255, 0.4);
        letter-spacing: 0.1em;
        margin: 24px 0 12px 0;
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .section-divider::after {
        content: "";
        flex: 1;
        height: 1px;
        background: rgba(255, 255, 255, 0.1);
    }

    .subsection-name {
        font-size: 0.78rem;
        color: rgba(255, 255, 255, 0.55);
        margin: 12px 0 6px 0;
    }

    .control-group {
        margin-bottom: 16px;
    }

    .label-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 6px;
        font-size: 0.85rem;
        color: #ddd;
    }

    .value {
        font-variant-numeric: tabular-nums;
        color: #888;
        font-size: 0.8rem;
    }

    .ring-card {
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 14px;
        padding: 12px;
        margin-bottom: 12px;
    }

    .glass-accordion {
        margin-top: 8px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 14px;
        padding: 12px;
    }

    .glass-accordion summary {
        font-size: 0.8rem;
        color: rgba(255, 255, 255, 0.6);
        cursor: pointer;
        user-select: none;
        letter-spacing: 0.05em;
        margin-bottom: 4px;
    }

    .glass-accordion summary:hover {
        color: white;
    }

    .ring-title {
        font-size: 0.85rem;
        color: #fff;
        margin-bottom: 10px;
    }

    input[type="range"] {
        -webkit-appearance: none;
        appearance: none;
        width: 100%;
        height: 4px;
        background: rgba(255, 255, 255, 0.1);
        border-radius: 2px;
        outline: none;
    }

    input[type="range"]::-webkit-slider-thumb {
        -webkit-appearance: none;
        width: 16px;
        height: 16px;
        background: white;
        border-radius: 50%;
        cursor: pointer;
        box-shadow: 0 0 10px rgba(255, 255, 255, 0.5);
        transition: transform 0.2s ease;
    }

    input[type="range"]::-webkit-slider-thumb:hover {
        transform: scale(1.2);
    }
</style>
