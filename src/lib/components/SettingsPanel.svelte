<script>
    import { glassSettings } from "$lib/glassSettings.svelte.js";
    import { fade, slide } from "svelte/transition";

    let isOpen = $state(false);

    const controls = [
        { label: "Sphere Gap", key: "sphereGap", min: 0, max: 200, step: 1 },
        { section: "Base Style (Non-Hover)" },
        {
            label: "Base Strength",
            key: "baseStrength",
            min: 0,
            max: 2,
            step: 0.01,
        },
        {
            label: "Base Dispersion",
            key: "baseDispersion",
            min: 0,
            max: 20,
            step: 0.1,
        },
        {
            label: "IOR Red",
            key: "refractionIOR_R",
            min: 1,
            max: 1.5,
            step: 0.001,
        },
        {
            label: "IOR Green",
            key: "refractionIOR_G",
            min: 1,
            max: 1.5,
            step: 0.001,
        },
        {
            label: "IOR Blue",
            key: "refractionIOR_B",
            min: 1,
            max: 1.5,
            step: 0.001,
        },
        { section: "Interaction (Hover)" },
        { label: "Hover Boost", key: "hoverBoost", min: 0, max: 2, step: 0.01 },
        {
            label: "Hover Dispersion",
            key: "hoverDispersion",
            min: 0,
            max: 40,
            step: 0.1,
        },
        { section: "Global Glass" },
        {
            label: "Inner Radius",
            key: "innerRadius",
            min: 0,
            max: 0.5,
            step: 0.01,
        },
        {
            label: "Outer Radius",
            key: "outerRadius",
            min: 0.2,
            max: 0.8,
            step: 0.01,
        },
        {
            label: "Shine Strength",
            key: "shineStrength",
            min: 0,
            max: 1,
            step: 0.01,
        },
        {
            label: "Lighting Intent",
            key: "lightingIntensity",
            min: 0,
            max: 2,
            step: 0.01,
        },
    ];
</script>

<div class="settings-trigger" class:active={isOpen}>
    <button onclick={() => (isOpen = !isOpen)} aria-label="Toggle Settings">
        <svg
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
        >
            <path d="M12 15a3 3 0 100-6 3 3 0 000 6z" />
            <path
                d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"
            />
        </svg>
    </button>
</div>

{#if isOpen}
    <div class="settings-panel" transition:fade={{ duration: 300 }}>
        <div class="panel-header">
            <h3>Glass Settings</h3>
            <button class="reset-btn" onclick={() => glassSettings.reset()}
                >Reset</button
            >
        </div>

        <div class="panel-content">
            {#each controls as control}
                {#if control.section}
                    <div class="section-divider">{control.section}</div>
                {:else}
                    <div class="control-group">
                        <div class="label-row">
                            <label for={control.key}>{control.label}</label>
                            <span class="value"
                                >{glassSettings.values[control.key].toFixed(
                                    control.step < 0.1 ? 3 : 1,
                                )}</span
                            >
                        </div>
                        <input
                            type="range"
                            id={control.key}
                            min={control.min}
                            max={control.max}
                            step={control.step}
                            bind:value={glassSettings.values[control.key]}
                        />
                    </div>
                {/if}
            {/each}
        </div>
    </div>
{/if}

<style>
    .settings-trigger {
        position: fixed;
        right: 30px;
        top: 30px;
        z-index: 1000;
        transition: transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }

    .settings-trigger.active {
        transform: rotate(90deg);
    }

    .settings-trigger button {
        background: rgba(255, 255, 255, 0.1);
        backdrop-filter: blur(10px);
        border: 1px solid rgba(255, 255, 255, 0.2);
        color: white;
        width: 48px;
        height: 48px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 0.3s ease;
        box-shadow: 0 4px 15px rgba(0, 0, 0, 0.3);
    }

    .settings-trigger button:hover {
        background: rgba(255, 255, 255, 0.2);
        box-shadow: 0 0 20px rgba(255, 255, 255, 0.3);
    }

    .settings-panel {
        position: fixed;
        right: 30px;
        top: 90px;
        width: 320px;
        max-height: calc(100vh - 120px);
        background: rgba(15, 15, 15, 0.85);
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
        margin-bottom: 24px;
    }

    .panel-header h3 {
        font-family: "Outfit", sans-serif;
        font-size: 1.2rem;
        font-weight: 500;
        margin: 0;
        letter-spacing: 0.05em;
        background: linear-gradient(90deg, #fff, #aaa);
        -webkit-background-clip: text;
        background-clip: text;
        -webkit-text-fill-color: transparent;
    }

    .reset-btn {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: #aaa;
        padding: 4px 12px;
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

    /* Custom Scrollbar */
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

    .control-group {
        margin-bottom: 20px;
    }

    .label-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 8px;
        font-size: 0.9rem;
        color: #ddd;
    }

    .value {
        font-variant-numeric: tabular-nums;
        color: #888;
        font-size: 0.85rem;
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
