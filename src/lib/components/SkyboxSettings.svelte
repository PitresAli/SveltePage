<script>
 import ToolboxNavigation from "./ToolboxNavigation.svelte";
    /**
     * Compact inspector for the /about skybox.
     *
     * Bound to the page's local settings object, not the editor store — edits
     * here are ephemeral and never touch localStorage, so a visitor poking at
     * the panel can't permanently alter the committed look. Persisting a change
     * means saving a preset in /about/edit.
     */
    let {
        settings,
        presetName = '',
        onReset = () => {},
        dirty = false,
        canShip = false,
        shipState = '',
        onShip = () => {}
    } = $props();

    const GROUPS = [
        {
            title: 'View',
            fields: [
                { key: 'fov', label: 'FOV', min: 0.2, max: 6, step: 0.01 },
                { key: 'cameraRotX', label: 'Pitch', min: -1.57, max: 1.57, step: 0.01 },
                { key: 'cameraRotY', label: 'Yaw', min: -6.28, max: 6.28, step: 0.01 },
                { key: 'cameraRotZ', label: 'Roll', min: -3.14, max: 3.14, step: 0.01 }
            ]
        },
        {
            title: 'Auto-rotate',
            fields: [
                { key: 'autoRotateY', label: 'Yaw', type: 'bool' },
                { key: 'autoRotateSpeedY', label: 'Yaw speed', min: 0, max: 1, step: 0.01 },
                { key: 'autoRotateX', label: 'Pitch', type: 'bool' },
                { key: 'autoRotateSpeedX', label: 'Pitch speed', min: 0, max: 1, step: 0.01 }
            ]
        },
        {
            title: 'Lens',
            fields: [
                { key: 'enableLensDistortion', label: 'Enabled', type: 'bool' },
                { key: 'lensDistortion', label: 'Amount', min: -60, max: 60, step: 0.5 },
                { key: 'autoLensDistortion', label: 'Animate', type: 'bool' },
                { key: 'autoLensMin', label: 'Min', min: -60, max: 60, step: 0.5 },
                { key: 'autoLensMax', label: 'Max', min: -60, max: 60, step: 0.5 },
                { key: 'autoLensHold', label: 'Hold (s)', min: 0, max: 20, step: 0.1 },
                { key: 'autoLensTransition', label: 'Transition (s)', min: 0.1, max: 20, step: 0.1 }
            ]
        },
        {
            title: 'Liquid FX',
            note: 'Costs the most on weak GPUs — first thing to turn off.',
            fields: [
                { key: 'liquidFilter', label: 'Enabled', type: 'bool' },
                { key: 'liquidStrength', label: 'Strength', min: 0, max: 1, step: 0.005 },
                { key: 'liquidScale', label: 'Scale', min: 0.5, max: 60, step: 0.5 },
                { key: 'liquidSpeed', label: 'Speed', min: 0, max: 3, step: 0.01 },
                { key: 'liquidComplexity', label: 'Complexity', min: 0, max: 3, step: 0.1 }
            ]
        },
        {
            title: 'Performance',
            fields: [{ key: 'dprScale', label: 'Resolution', min: 0.25, max: 2, step: 0.05 }]
        }
    ];
</script>

<aside class="panel">
    <header>
        <div>
            <strong>skybox</strong>
            {#if presetName}<span class="preset">{presetName}</span>{/if}
            {#if dirty}<span class="dirty">unshipped</span>{/if}
        </div>
        <button class="reset" onclick={onReset}>reset</button>
    </header>

    <ToolboxNavigation/>
    <div class="scroll">
        {#each GROUPS as group}
            <section>
                <h3>{group.title}</h3>
                {#if group.note}<p class="note">{group.note}</p>{/if}
                {#each group.fields as f}
                    {#if f.key in settings}
                        <label class="field">
                            <span class="lbl">{f.label}</span>
                            {#if f.type === 'bool'}
                                <input type="checkbox" bind:checked={settings[f.key]} />
                            {:else}
                                <input
                                    type="range"
                                    min={f.min}
                                    max={f.max}
                                    step={f.step}
                                    bind:value={settings[f.key]}
                                />
                                <span class="val">{Number(settings[f.key]).toFixed(2)}</span>
                            {/if}
                        </label>
                    {/if}
                {/each}
            </section>
        {/each}
    </div>

    <footer>
        {#if canShip}
            <button class="ship" onclick={onShip} disabled={shipState === 'shipping…'}>
                {shipState === 'shipping…' ? 'shipping…' : 'ship to /about'}
            </button>
            <p class="ship-note">
                {#if shipState && shipState !== 'shipping…'}
                    {shipState}
                {:else if dirty}
                    saved locally — ship to write it into the repo
                {:else}
                    matches the committed preset
                {/if}
            </p>
        {:else}
            edits are local — save in <a href="/about/edit">/about/edit</a>
        {/if}
    </footer>
</aside>

<style>
    .panel {
        position: fixed;
        top: 1rem;
        right: 1rem;
        z-index: 60;
        width: 17rem;
        max-width: calc(100vw - 2rem);
        max-height: calc(100vh - 2rem);
        display: flex;
        flex-direction: column;
        background: rgba(10, 10, 12, 0.86);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 0.6rem;
        backdrop-filter: blur(12px);
        color: rgba(255, 255, 255, 0.85);
        font-size: 0.7rem;
    }

    header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.5rem;
        padding: 0.55rem 0.7rem;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }

    header strong { text-transform: uppercase; letter-spacing: 0.06em; }
    .preset { margin-left: 0.4rem; opacity: 0.55; }

    .reset {
        padding: 0.2rem 0.4rem;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 0.25rem;
        color: inherit;
        font: inherit;
        cursor: pointer;
    }

    .reset:hover { background: rgba(255, 255, 255, 0.16); }

    .scroll { overflow-y: auto; padding: 0.3rem 0.7rem 0.5rem; }

    section { padding: 0.4rem 0; border-bottom: 1px solid rgba(255, 255, 255, 0.06); }
    section:last-child { border-bottom: none; }

    h3 {
        margin: 0 0 0.3rem;
        font-size: 0.62rem;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        opacity: 0.55;
    }

    .note { margin: 0 0 0.35rem; font-size: 0.62rem; opacity: 0.45; line-height: 1.35; }

    .field {
        display: grid;
        grid-template-columns: 5.2rem 1fr 2.2rem;
        align-items: center;
        gap: 0.35rem;
        padding: 0.12rem 0;
    }

    .field:has(input[type='checkbox']) { grid-template-columns: 5.2rem 1fr; }

    .lbl { opacity: 0.75; }
    .val { text-align: right; font-variant-numeric: tabular-nums; opacity: 0.6; }

    input[type='range'] { width: 100%; accent-color: rgba(140, 190, 255, 0.9); }
    input[type='checkbox'] { justify-self: start; accent-color: rgba(140, 190, 255, 0.9); }

    footer {
        padding: 0.45rem 0.7rem;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        font-size: 0.62rem;
        opacity: 0.5;
    }

    footer a { color: inherit; text-decoration: underline; }

    .dirty {
        margin-left: 0.4rem;
        padding: 0.05rem 0.3rem;
        border-radius: 0.2rem;
        background: rgba(240, 180, 90, 0.25);
        color: rgba(255, 210, 150, 0.95);
        font-size: 0.58rem;
        letter-spacing: 0.06em;
        text-transform: uppercase;
    }

    .ship {
        width: 100%;
        padding: 0.35rem 0.5rem;
        background: rgba(90, 140, 255, 0.28);
        border: 1px solid rgba(90, 140, 255, 0.5);
        border-radius: 0.3rem;
        color: rgba(255, 255, 255, 0.92);
        font: inherit;
        cursor: pointer;
    }

    .ship:hover:not(:disabled) { background: rgba(90, 140, 255, 0.42); }
    .ship:disabled { opacity: 0.5; cursor: not-allowed; }

    .ship-note { margin: 0.35rem 0 0; line-height: 1.4; }
</style>
