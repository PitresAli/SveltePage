<script>
    import { dev } from '$app/environment';
    import { noidSettings } from '$lib/noidSettings.svelte.js';

    let open = $state(false);
    let tab = $state('Page');
    let query = $state('');
    let saveState = $state('');
    let sliderActive = $state(false);
    const cs = $derived(noidSettings.values);

    const tabs = ['Page', 'Navigator', 'Glass', 'Lightbox', 'Text', 'Cells'];
    let selectedCellIdx = $state(0);

    const availableImages = [
        '/images/projects/projects/noid/1/step1.webp',
        '/images/projects/projects/noid/1/RobotPoseFirst.webp',
        '/images/projects/projects/noid/2/step2.webp',
        '/images/projects/projects/noid/2/im-477105.avif',
        '/images/projects/projects/noid/3/step3.webp',
        '/images/projects/projects/noid/3/BackinterationBeforeLast.webp',
        '/images/projects/projects/noid/4/step4.webp',
        '/images/projects/projects/noid/4/RobotPoseFinal.webp',
        '/images/projects/projects/noid/4/VariantyHlavRobota.webp',
        '/images/projects/projects/noid/4/PrvniNactryHrudniku.webp',
        '/images/projects/projects/noid/4/NacrtyHrudniku.webp',
        '/images/projects/projects/noid/4/ChestinterationBeforeLast.webp',
        '/images/projects/projects/noid/5/step5.webp',
        '/images/projects/projects/noid/5/Screenshot 2025-01-26 160544.webp',
        '/images/projects/projects/noid/6/step6.webp',
        '/images/projects/projects/noid/6/Insideglassheadcover.webp',
        '/images/projects/projects/noid/7/step7.webp',
        '/images/projects/projects/noid/7/PlakatRobotaNoid_optimized.webp',
        '/images/projects/projects/noid/8/step8.webp',
        '/images/projects/projects/noid/8/HandPictureHD3.webp',
        '/images/projects/projects/noid/8/Feet31.webp',
        '/images/projects/projects/noid/hero.webp',
        '/images/projects/projects/noid/hero2.webp',
        '/images/projects/projects/noid/hero3.webp'
    ];

    function resetCell(idx) {
        if (!cs.cells?.[idx]) return;
        cs.cells[idx].scale = 1.0;
        cs.cells[idx].offsetX = 0.0;
        cs.cells[idx].offsetY = 0.0;
        cs.cells[idx].rotation = 0.0;
        cs.cells[idx].brightness = 1.0;
        cs.cells[idx].contrast = 1.0;
        cs.cells[idx].vibrance = 0.0;
        cs.cells[idx].saturation = 1.0;
    }

    function swapCells(i, j) {
        if (!cs.cells?.[i] || !cs.cells?.[j]) return;
        const temp = { ...cs.cells[i] };
        cs.cells[i] = { ...cs.cells[j] };
        cs.cells[j] = temp;
        selectedCellIdx = j;
    }

    function copyGradingToAll(sourceIdx) {
        const src = cs.cells?.[sourceIdx];
        if (!src || !cs.cells) return;
        for (let k = 0; k < cs.cells.length; k++) {
            if (k === sourceIdx) continue;
            cs.cells[k].brightness = src.brightness;
            cs.cells[k].contrast = src.contrast;
            cs.cells[k].vibrance = src.vibrance;
            cs.cells[k].saturation = src.saturation;
        }
    }
    const sections = {
        Page: [
            { title: 'Page color and type', target: 'page', controls: [
                ['Background', 'background', 'color'], ['Text', 'textColor', 'color'],
                ['Muted text', 'mutedColor', 'color'],
                ['Display font', 'displayFont', 'select', ['Italiana', 'Inter', 'NeueMetanaNext']],
                ['Body font', 'bodyFont', 'select', ['Inter', 'Ranade', 'NeueMetanaNext']],
                ['Header opacity', 'headerOpacity', 0, 1, .01], ['Header fade (px)', 'headerFade', 0, 100, 1],
                ['Tagline size (rem)', 'taglineSize', 1.5, 9, .05],
                ['Insight size (rem)', 'insightSize', .8, 3, .05]
            ]},
            { title: 'Layout and timing', target: 'page', controls: [
                ['Intro width (px)', 'introMaxWidth', 320, 1400, 10],
                ['Hero overlap (px)', 'heroOverlap', -400, 200, 5],
                ['Hero max width (px)', 'heroMaxWidth', 600, 2600, 20],
                ['Hero fade (ms)', 'heroFadeMs', 0, 1500, 10],
                ['Insight width (px)', 'insightMaxWidth', 320, 1500, 10],
                ['Gap before navigator (px)', 'insightGap', 0, 600, 10],
                ['Gap after navigator (px)', 'closingGap', 0, 600, 10],
                ['Gradient fade start (%)', 'gapFadeStart', 40, 95, 1],
                ['Gradient bottom bleed (px)', 'gapFadeBleed', 0, 300, 10]
            ]}
        ],
        Navigator: [
            { title: 'Scroll and springs', target: 'navigator', controls: [
                ['Scroll length', 'scrollMultiplier', .5, 4, .05],
                ['Focus stiffness', 'springStiffness', .02, .9, .01],
                ['Focus damping', 'springDamping', .2, 1.8, .02],
                ['Hover stiffness', 'hoverStiffness', .02, .9, .01],
                ['Neighbor falloff', 'decay', .1, .95, .01]
            ]},
            { title: 'Cell geometry', target: 'navigator', controls: [
                ['Diagonal slant (px)', 'slant', 200, 2400, 20],
                ['Minimum cell height (px)', 'minHeight', 20, 600, 5],
                ['Focused cell height (px)', 'maxHeight', 200, 2000, 10],
                ['Open scale', 'expand', 1, 3, .05],
                ['Open duration (ms)', 'expandMs', 100, 1200, 10],
                ['Close duration (ms)', 'collapseMs', 100, 1200, 10]
            ]},
            { title: 'Borders and information', target: 'navigator', controls: [
                ['Neighbor whitening', 'tintStrength', 0, 2.2, .05],
                ['Border opacity', 'borderOpacity', 0, 1, .01],
                ['Active border opacity', 'activeBorderOpacity', 0, 1, .01],
                ['Info panel width (%)', 'panelWidth', 25, 90, 1],
                ['White panel opacity', 'panelOpacity', 0, 1, .01],
                ['Fade begins (%)', 'panelFadeStart', 0, 70, 1],
                ['Fade ends (%)', 'panelFadeEnd', 30, 100, 1],
                ['Info title size (rem)', 'panelTitleSize', 1.5, 6, .05],
                ['Info description (rem)', 'panelDescriptionSize', .7, 2, .05],
                ['Info fade (ms)', 'panelFadeMs', 0, 1200, 20],
                ['Info appearance offset (px)', 'panelAppearanceOffset', -300, 600, 10]
            ]},
            { title: 'Rendering', target: 'navigator', controls: [
                ['Canvas pixel budget', 'pixelBudget', 300000, 4000000, 50000]
            ]}
        ],
        Glass: [
            { title: 'Refraction and dispersion', target: 'glass', controls: [
                ['Quality', 'quality', 'select', ['low', 'medium', 'high']],
                ['Thickness', 'refThickness', 0, 350, 1],
                ['Refraction factor', 'refFactor', 1, 3, .01],
                ['Base dispersion', 'baseDispersion', 0, 20, .1],
                ['Hover dispersion', 'hoverDispersion', 0, 30, .1],
                ['Blur radius', 'blurRadius', 0, 60, .5],
                ['Red dispersion', 'dispersionR', -.3, .3, .005],
                ['Green dispersion', 'dispersionG', -.3, .3, .005],
                ['Blue dispersion', 'dispersionB', -.3, .3, .005]
            ]},
            { title: 'Reflection and lighting', target: 'glass', controls: [
                ['Fresnel range', 'fresnelRange', 0, 120, 1],
                ['Fresnel hardness', 'fresnelHardness', 0, 1, .01],
                ['Fresnel factor', 'fresnelFactor', 0, 2, .01],
                ['Glare angle', 'glareAngle', -3.14, 3.14, .01],
                ['Glare factor', 'glareFactor', 0, 4, .01],
                ['Glare convergence', 'glareConvergence', 0, 1, .01],
                ['Glare range', 'glareRange', 0, 120, 1],
                ['Glare hardness', 'glareHardness', 0, 1, .01],
                ['Shine', 'shineStrength', 0, 1, .01],
                ['Lighting', 'lightingIntensity', 0, 2, .01],
                ['Highlight bias', 'highlightBias', 0, 2, .01]
            ]},
            { title: 'Tint', target: 'glass', controls: [
                ['Red', 'tintR', 0, 1, .01], ['Green', 'tintG', 0, 1, .01],
                ['Blue', 'tintB', 0, 1, .01]
            ]}
        ],
        Lightbox: [
            { title: 'Gallery layout', target: 'lightbox', controls: [
                ['Background', 'background', 'color'],
                ['Stage background', 'stageBackground', 'color'],
                ['Text panel width (%)', 'panelWidth', 20, 55, 1],
                ['Stage padding (vw)', 'stagePadding', 1, 12, .25],
                ['Title size (rem)', 'titleSize', 2, 8, .1],
                ['Body size (rem)', 'bodySize', .7, 1.6, .05],
                ['Mobile image height (vh)', 'mobileStageHeight', 30, 75, 1]
            ]},
            { title: 'Transition', target: 'lightbox', controls: [
                ['Fade in (ms)', 'fadeInMs', 0, 1000, 10],
                ['Fade out (ms)', 'fadeOutMs', 0, 1000, 10]
            ]}
        ]
    };

    function matches(value) { return !query || value.toLowerCase().includes(query.toLowerCase().trim()); }
    function controlMatches(section, control) { return matches(`${section.title} ${control[0]} ${control[1]}`); }
    function showSection(section) { return !query || section.controls.some((control) => controlMatches(section, control)); }
    function format(value, step) { return Number(value).toFixed(step < .01 ? 3 : step < 1 ? 2 : 0); }

    function close() { open = false; noidSettings.setPreviewProfile(null); }
    function toggle() {
        if (open) close();
        else { open = true; noidSettings.setPreviewProfile(noidSettings.screenProfile); }
    }
    function selectProfile(mode) { noidSettings.setPreviewProfile(mode); }
    function report(result, success, failure) {
        saveState = result ? success : failure;
        setTimeout(() => saveState = '', 3000);
    }
    async function save() { report(await noidSettings.save(), 'Saved locally', 'Save failed'); }
    async function saveRepo() { report(await noidSettings.saveToRepo(), 'Saved to repo', 'Repo save failed'); }
    function stopSlider() {
        sliderActive = false;
        window.removeEventListener('pointerup', stopSlider);
        window.removeEventListener('pointercancel', stopSlider);
    }
    function startSlider(event) {
        if (!(event.target instanceof HTMLInputElement) || event.target.type !== 'range') return;
        sliderActive = true;
        window.addEventListener('pointerup', stopSlider, { once: true });
        window.addEventListener('pointercancel', stopSlider, { once: true });
    }
</script>

{#snippet controlRow(group, section, control)}
    {@const [label, key, third, fourth, fifth] = control}
    {#if controlMatches(section, control)}
        <label class="control-row">
            <span>{label}{#if typeof third === 'number'}<output>{format(group[key], fifth)}</output>{/if}</span>
            {#if third === 'color'}
                <input type="color" bind:value={group[key]} />
            {:else if third === 'select'}
                <select bind:value={group[key]}>{#each fourth as choice}<option value={choice}>{choice}</option>{/each}</select>
            {:else}
                <input type="range" min={third} max={fourth} step={fifth} bind:value={group[key]} />
            {/if}
        </label>
    {/if}
{/snippet}

<button class="toolbox-trigger" class:active={open} type="button" aria-label="Open NOID toolbox" aria-expanded={open} onclick={(event) => { event.stopPropagation(); toggle(); }}>⚙</button>

{#if open}
    <aside class="toolbox" class:slider-active={sliderActive} aria-label="NOID toolbox"
        onpointerdown={(event) => { event.stopPropagation(); startSlider(event); }}
        onpointermove={(event) => event.stopPropagation()}
        onclick={(event) => event.stopPropagation()}
        onwheel={(event) => event.stopPropagation()}>
        <header>
            <h2>NOID toolbox</h2>
            <button type="button" onclick={close} aria-label="Close NOID toolbox">×</button>
        </header>
        {#if noidSettings.loading}<p role="status">Loading saved settings…</p>{/if}
        {#if noidSettings.loadError}<p role="alert">{noidSettings.loadError} <button onclick={() => noidSettings.hydrate()}>Retry</button></p>{/if}
        <fieldset disabled={noidSettings.loading || !!noidSettings.loadError || noidSettings.saving}>
            <div class="actions">
                {#if dev}
                <button type="button" onclick={save}>Save settings</button>
                <button type="button" onclick={saveRepo}>Save to repo</button>
                {:else}
                <p>Saving is available in local development.</p>
                {/if}
                <button type="button" onclick={() => noidSettings.resetProfile()}>Reset profile</button>
                <button type="button" onclick={() => noidSettings.resetAll()}>Reset all</button>
            </div>
            {#if saveState}<p role="status" class="save-state">{saveState}</p>{/if}
            <nav class="profiles" aria-label="NOID responsive profile">
                {#each ['desktop', 'mobile'] as mode}
                    <button type="button" class:active={noidSettings.activeProfile === mode} aria-pressed={noidSettings.activeProfile === mode} onclick={() => selectProfile(mode)}>{mode === 'desktop' ? 'Desktop' : 'Mobile / tablet'}</button>
                {/each}
            </nav>
            <nav class="tabs" aria-label="NOID toolbox sections">
                {#each tabs as section}
                    <button type="button" class:active={tab === section} aria-pressed={tab === section} onclick={() => { tab = section; query = ''; }}>{section}</button>
                {/each}
            </nav>
            <input class="search" type="search" placeholder="Find a control in this section" aria-label="Find NOID controls" bind:value={query} />

            {#if tab === 'Text'}
                <section><h3>Page copy</h3>
                    <label class="text-row">Intro label<input bind:value={cs.content.intro} /></label>
                    <label class="text-row">Tagline<textarea rows="2" bind:value={cs.content.tagline}></textarea></label>
                    <label class="text-row">Description<textarea rows="5" bind:value={cs.content.description}></textarea></label>
                    <label class="text-row">Closing paragraph<textarea rows="5" bind:value={cs.content.closingDescription}></textarea></label>
                    <label class="text-row">Footer<input bind:value={cs.content.footer} /></label>
                </section>
                {#each cs.content.steps as step, i}
                    <section><h3>Step {i + 1}: {step.title}</h3>
                        <label class="text-row">Title<input bind:value={step.title} /></label>
                        <label class="text-row">Description<textarea rows="2" bind:value={step.description}></textarea></label>
                        {#each step.groups as group, j}
                            <label class="text-row">Gallery group {j + 1}<input bind:value={group.title} /></label>
                            <label class="text-row">Group description<textarea rows="3" bind:value={group.description}></textarea></label>
                        {/each}
                    </section>
                {/each}
            {:else if tab === 'Cells'}
                <section>
                    <h3>Select Cell</h3>
                    <label class="control-row">
                        <span>Choose cell to modify</span>
                        <select bind:value={selectedCellIdx}>
                            {#each cs.cells ?? [] as _, i}
                                <option value={i}>
                                    Cell {i + 1}: {cs.content?.steps?.[i]?.title || `Step ${i + 1}`}
                                </option>
                            {/each}
                        </select>
                    </label>

                    <div class="cell-nav-actions">
                        <button type="button" disabled={selectedCellIdx <= 0} onclick={() => swapCells(selectedCellIdx, selectedCellIdx - 1)}>
                            ↑ Swap with Cell {selectedCellIdx}
                        </button>
                        <button type="button" disabled={selectedCellIdx >= (cs.cells?.length ?? 1) - 1} onclick={() => swapCells(selectedCellIdx, selectedCellIdx + 1)}>
                            ↓ Swap with Cell {selectedCellIdx + 2}
                        </button>
                    </div>
                </section>

                {#if cs.cells && cs.cells[selectedCellIdx]}
                    <section>
                        <h3>Image File Location</h3>
                        <label class="text-row">
                            File location / path
                            <input
                                type="text"
                                bind:value={cs.cells[selectedCellIdx].image}
                                placeholder="/images/projects/projects/noid/..."
                            />
                        </label>
                        <label class="control-row">
                            <span>Pick project image</span>
                            <select onchange={(e) => { if (e.currentTarget.value) { cs.cells[selectedCellIdx].image = e.currentTarget.value; e.currentTarget.value = ''; } }}>
                                <option value="">-- Choose from NOID images --</option>
                                {#each availableImages as img}
                                    <option value={img}>{img.replace('/images/projects/projects/noid/', '')}</option>
                                {/each}
                            </select>
                        </label>
                    </section>

                    <section>
                        <h3>Transform</h3>
                        <label class="control-row">
                            <span>Scale <output>{Number(cs.cells[selectedCellIdx].scale ?? 1).toFixed(2)}x</output></span>
                            <input type="range" min="0.2" max="4.0" step="0.01" bind:value={cs.cells[selectedCellIdx].scale} />
                        </label>
                        <label class="control-row">
                            <span>Pan X (Horizontal) <output>{Number(cs.cells[selectedCellIdx].offsetX ?? 0).toFixed(2)}</output></span>
                            <input type="range" min="-1.5" max="1.5" step="0.01" bind:value={cs.cells[selectedCellIdx].offsetX} />
                        </label>
                        <label class="control-row">
                            <span>Pan Y (Vertical) <output>{Number(cs.cells[selectedCellIdx].offsetY ?? 0).toFixed(2)}</output></span>
                            <input type="range" min="-1.5" max="1.5" step="0.01" bind:value={cs.cells[selectedCellIdx].offsetY} />
                        </label>
                        <label class="control-row">
                            <span>Rotation <output>{Math.round(cs.cells[selectedCellIdx].rotation ?? 0)}°</output></span>
                            <input type="range" min="-180" max="180" step="1" bind:value={cs.cells[selectedCellIdx].rotation} />
                        </label>
                    </section>

                    <section>
                        <h3>Color Adjustments</h3>
                        <label class="control-row">
                            <span>Brightness <output>{Math.round((cs.cells[selectedCellIdx].brightness ?? 1) * 100)}%</output></span>
                            <input type="range" min="0.0" max="2.5" step="0.02" bind:value={cs.cells[selectedCellIdx].brightness} />
                        </label>
                        <label class="control-row">
                            <span>Contrast <output>{Math.round((cs.cells[selectedCellIdx].contrast ?? 1) * 100)}%</output></span>
                            <input type="range" min="0.0" max="2.5" step="0.02" bind:value={cs.cells[selectedCellIdx].contrast} />
                        </label>
                        <label class="control-row">
                            <span>Vibrance <output>{((cs.cells[selectedCellIdx].vibrance ?? 0) >= 0 ? '+' : '') + Math.round((cs.cells[selectedCellIdx].vibrance ?? 0) * 100)}%</output></span>
                            <input type="range" min="-1.0" max="1.0" step="0.02" bind:value={cs.cells[selectedCellIdx].vibrance} />
                        </label>
                        <label class="control-row">
                            <span>Saturation <output>{Math.round((cs.cells[selectedCellIdx].saturation ?? 1) * 100)}%</output></span>
                            <input type="range" min="0.0" max="2.5" step="0.02" bind:value={cs.cells[selectedCellIdx].saturation} />
                        </label>
                    </section>

                    <div class="cell-action-row">
                        <button type="button" onclick={() => resetCell(selectedCellIdx)}>Reset Cell Adjustments</button>
                        <button type="button" onclick={() => copyGradingToAll(selectedCellIdx)}>Apply Grading To All</button>
                    </div>
                {/if}
            {:else}
                {#each sections[tab] as section}
                    {#if showSection(section)}
                        <section><h3>{section.title}</h3>
                            {#each section.controls as control}
                                {@render controlRow(cs[section.target], section, control)}
                            {/each}
                        </section>
                    {/if}
                {/each}
            {/if}
        </fieldset>
    </aside>
{/if}

<style>
    .toolbox-trigger { position: fixed; top: 22px; right: 22px; z-index: 6500; width: 44px; height: 44px; border: 1px solid #ffffff40; border-radius: 50%; background: #111e; color: white; font-size: 20px; cursor: pointer; }
    .toolbox-trigger.active { transform: rotate(90deg); }
    .toolbox { position: fixed; top: 76px; right: 22px; z-index: 6499; width: min(470px, calc(100vw - 32px)); max-height: calc(100svh - 94px); box-sizing: border-box; overflow: auto; padding: 18px; border: 1px solid #ffffff26; border-radius: 16px; background: #141317f2; color: #fff; box-shadow: 0 20px 60px #0007; font: 12px Inter, system-ui, sans-serif; opacity: 1; transition: opacity 140ms ease; }
    .toolbox.slider-active { opacity: .35; }
    header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    h2 { margin: 0; font-size: 17px; }
    header button { border: 0; background: transparent; color: white; font-size: 26px; cursor: pointer; }
    fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
    .actions, .profiles, .tabs { display: grid; gap: 5px; margin-top: 14px; }
    .actions { grid-template-columns: repeat(2, 1fr); }
    .profiles { grid-template-columns: repeat(2, 1fr); }
    .tabs { position: sticky; top: -18px; z-index: 2; grid-template-columns: repeat(6, 1fr); padding: 8px 0; background: #141317; }
    .cell-nav-actions, .cell-action-row { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; margin: 8px 0; }
    .cell-nav-actions button, .cell-action-row button { min-height: 28px; padding: 6px 4px; border: 1px solid #ffffff2e; border-radius: 7px; background: #ffffff0d; color: #ddd; font: inherit; font-size: 11px; cursor: pointer; }
    .cell-nav-actions button:hover:not(:disabled), .cell-action-row button:hover:not(:disabled) { background: #ffffff22; color: #fff; }
    .cell-nav-actions button:disabled, .cell-action-row button:disabled { opacity: 0.35; cursor: default; }
    .actions button, nav button { min-height: 30px; padding: 6px 5px; border: 1px solid #ffffff2e; border-radius: 7px; background: #ffffff0d; color: #ddd; font: inherit; cursor: pointer; }
    nav button.active { background: #ffffff2a; color: white; border-color: #ffffff88; }
    .search { box-sizing: border-box; width: 100%; padding: 10px; margin: 5px 0 12px; border: 1px solid #ffffff36; border-radius: 7px; background: #ffffff0d; color: white; }
    section { padding: 12px 0; border-top: 1px solid #ffffff22; }
    h3 { margin: 0 0 12px; font-size: 11px; letter-spacing: .12em; text-transform: uppercase; color: #aaa; }
    .control-row, .text-row { display: block; margin: 11px 0; color: #ddd; }
    .control-row span { display: flex; justify-content: space-between; gap: 8px; }
    output { color: #aaa; }
    input[type='range'] { display: block; width: 100%; min-height: 26px; accent-color: white; }
    input[type='color'] { display: block; width: 100%; height: 32px; padding: 2px; border: 1px solid #ffffff36; background: transparent; }
    select, .text-row input, textarea { box-sizing: border-box; display: block; width: 100%; margin-top: 5px; padding: 8px; border: 1px solid #ffffff36; border-radius: 6px; background: #222126; color: #fff; font: inherit; }
    textarea { resize: vertical; }
    .save-state { color: #bfe7c9; }
    button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid #bfcfff; outline-offset: 2px; }
    @media (max-width: 640px) { .toolbox-trigger { top: 14px; right: 14px; } .toolbox { top: 66px; right: 14px; max-height: calc(100svh - 80px); } }
    @media (prefers-reduced-motion: reduce) { .toolbox { transition: none; } }
</style>
