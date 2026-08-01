<script>
    import { onMount } from "svelte";
    import { cloudSettings } from "$lib/cloudSettings.svelte.js";

    let { selectedRender = '', onSelectRender = () => {} } = $props();

    const s = cloudSettings.values;

    let open = $state(true);
    let presets = $state([]);
    let active = $state(null);
    let name = $state('');
    let busy = $state(false);
    let message = $state('');

    async function load() {
        try {
            const res = await fetch('/api/presets');
            const data = await res.json();
            presets = data.presets ?? [];
            active = data.active ?? null;
        } catch (e) {
            message = `Could not load presets: ${e.message}`;
        }
    }

    onMount(load);

    async function save() {
        if (!selectedRender) {
            message = 'Pick a render in the Renders panel first — a preset needs a panorama.';
            return;
        }
        if (!name.trim()) {
            message = 'Give the preset a name.';
            return;
        }

        busy = true;
        message = 'Optimizing panorama…';
        try {
            const res = await fetch('/api/presets', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: name.trim(),
                    source: selectedRender,
                    // Full snapshot — every parameter travels with the preset so it
                    // can be restored exactly, including ones added later.
                    settings: $state.snapshot(s)
                })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error ?? 'Save failed');

            const k = data.preset.images;
            message = `Saved "${data.preset.name}" — ${fmt(k['4k'].size)} / ${fmt(k['2k'].size)}`;
            name = '';
            await load();
        } catch (e) {
            message = `Save failed: ${e.message}`;
        } finally {
            busy = false;
        }
    }

    async function setActive(id) {
        busy = true;
        try {
            const res = await fetch('/api/presets', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ active: id })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error ?? 'Failed');
            active = data.active;
            message = 'Live preset updated — commit aboutPresets.json and static/sky/ to publish.';
        } catch (e) {
            message = `Failed: ${e.message}`;
        } finally {
            busy = false;
        }
    }

    async function remove(id) {
        busy = true;
        try {
            const res = await fetch('/api/presets', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error ?? 'Failed');
            message = 'Preset deleted.';
            await load();
        } catch (e) {
            message = `Failed: ${e.message}`;
        } finally {
            busy = false;
        }
    }

    /** Load a preset's parameters back into the live editor. */
    function apply(preset) {
        for (const [k, v] of Object.entries(preset.settings ?? {})) {
            if (k in s) s[k] = v;
        }
        onSelectRender(preset.images?.['4k']?.url ?? preset.source);
        message = `Applied "${preset.name}".`;
    }

    function fmt(bytes) {
        if (!bytes) return '—';
        if (bytes > 1048576) return (bytes / 1048576).toFixed(1) + ' MB';
        return (bytes / 1024).toFixed(0) + ' KB';
    }
</script>

<div class="presets" class:collapsed={!open}>
    <button class="head" onclick={() => (open = !open)}>
        <span>Sky presets</span>
        <span class="chev">{open ? '−' : '+'}</span>
    </button>

    {#if open}
        <div class="body">
            <div class="row">
                <input
                    class="input"
                    placeholder="preset name"
                    bind:value={name}
                    disabled={busy}
                    onkeydown={(e) => e.key === 'Enter' && save()}
                />
                <button class="btn primary" onclick={save} disabled={busy}>Save</button>
            </div>

            <p class="hint">
                {#if selectedRender}
                    Source: <code>{selectedRender.split('/').pop()}</code>
                {:else}
                    Select a render in the Renders panel to use as the panorama.
                {/if}
            </p>

            {#if presets.length === 0}
                <p class="empty">No presets yet.</p>
            {:else}
                <ul class="list">
                    {#each presets as p (p.id)}
                        <li class:active={p.id === active}>
                            <div class="meta">
                                <span class="name">{p.name}</span>
                                {#if p.id === active}<span class="badge">live</span>{/if}
                                <span class="size">
                                    {p.images?.['4k']?.width}×{p.images?.['4k']?.height}
                                    · {fmt(p.images?.['4k']?.size)}
                                </span>
                            </div>
                            <div class="actions">
                                <button class="btn" onclick={() => apply(p)} disabled={busy}>Load</button>
                                <button
                                    class="btn"
                                    onclick={() => setActive(p.id)}
                                    disabled={busy || p.id === active}
                                >Set live</button>
                                <button class="btn danger" onclick={() => remove(p.id)} disabled={busy}>×</button>
                            </div>
                        </li>
                    {/each}
                </ul>
            {/if}

            {#if message}
                <p class="msg">{message}</p>
            {/if}
        </div>
    {/if}
</div>

<style>
    .presets {
        position: fixed;
        left: 1rem;
        bottom: 1rem;
        z-index: 60;
        width: 22rem;
        max-width: calc(100vw - 2rem);
        max-height: 60vh;
        display: flex;
        flex-direction: column;
        background: rgba(10, 10, 12, 0.88);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 0.6rem;
        backdrop-filter: blur(12px);
        color: rgba(255, 255, 255, 0.85);
        font-size: 0.75rem;
        overflow: hidden;
    }

    .head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        width: 100%;
        padding: 0.6rem 0.8rem;
        background: none;
        border: none;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        color: inherit;
        font: inherit;
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        cursor: pointer;
    }

    .collapsed .head { border-bottom: none; }
    .chev { opacity: 0.6; }

    .body {
        padding: 0.7rem 0.8rem 0.8rem;
        overflow-y: auto;
    }

    .row { display: flex; gap: 0.4rem; }

    .input {
        flex: 1;
        min-width: 0;
        padding: 0.35rem 0.5rem;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 0.3rem;
        color: inherit;
        font: inherit;
    }

    .btn {
        padding: 0.35rem 0.55rem;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 0.3rem;
        color: inherit;
        font: inherit;
        cursor: pointer;
        white-space: nowrap;
    }

    .btn:hover:not(:disabled) { background: rgba(255, 255, 255, 0.16); }
    .btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .btn.primary { background: rgba(90, 140, 255, 0.28); border-color: rgba(90, 140, 255, 0.5); }
    .btn.danger:hover:not(:disabled) { background: rgba(255, 80, 80, 0.3); }

    .hint, .empty, .msg {
        margin: 0.5rem 0 0;
        color: rgba(255, 255, 255, 0.5);
        line-height: 1.4;
    }

    .msg { color: rgba(140, 200, 255, 0.9); }
    code { font-size: 0.7rem; opacity: 0.8; }

    .list { list-style: none; margin: 0.6rem 0 0; padding: 0; display: grid; gap: 0.35rem; }

    .list li {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.4rem;
        padding: 0.4rem 0.5rem;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid transparent;
        border-radius: 0.35rem;
    }

    .list li.active { border-color: rgba(90, 200, 140, 0.45); background: rgba(90, 200, 140, 0.08); }

    .meta { display: flex; flex-direction: column; gap: 0.15rem; min-width: 0; }
    .name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .size { font-size: 0.65rem; opacity: 0.5; }

    .badge {
        align-self: flex-start;
        padding: 0.05rem 0.3rem;
        background: rgba(90, 200, 140, 0.25);
        border-radius: 0.2rem;
        font-size: 0.6rem;
        text-transform: uppercase;
        letter-spacing: 0.06em;
    }

    .actions { display: flex; gap: 0.25rem; flex-shrink: 0; }
</style>
