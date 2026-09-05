<script>
    import { onMount } from 'svelte';
    let bar, query = $state(''), groups = $state([]), matches = $state(0);
    let root;
    function scan() {
        if (!root) return;
        const headings = [...root.querySelectorAll('section h3, .section-divider, .section-header')];
        groups = headings.map(node => ({node, title: node.textContent.trim()}));
        filter();
    }
    function filter() {
        if (!root) return;
        const term = query.trim().toLowerCase();
        let count = 0;
        const rows = [...new Set([...root.querySelectorAll('label, .control-group, .ctrl-row')].map(node => node.closest('.control-group, .ctrl-row') || node))];
        rows.forEach(label => {
            if (bar.contains(label)) return;
            const row = label.closest('.control-group, .ctrl-row') || label;
            const heading = label.closest('section')?.querySelector('h3, .section-header')?.textContent || '';
            const show = !term || (label.textContent + ' ' + heading).toLowerCase().includes(term);
            row.classList.toggle('toolbox-filtered', !show);
            if (show) count++;
        });
        root.querySelectorAll('section').forEach(section => {
            section.classList.toggle('toolbox-filtered', !!term && !rows.some(row => section.contains(row) && !row.classList.contains('toolbox-filtered')));
        });
        matches = count;
    }
    onMount(() => {
        root = bar.parentElement;
        root.classList.add('toolbox-root');
        scan();
        const observer = new MutationObserver(records => { if (records.some(record => !bar.contains(record.target) && [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === 1))) scan(); });
        observer.observe(root, {childList:true, subtree:true});
        return () => {observer.disconnect(); root.querySelectorAll('.toolbox-filtered').forEach(n=>n.classList.remove('toolbox-filtered'));};
    });
</script>
<div class="toolbox-navigation" bind:this={bar}>
    <div class="search-row">
        <input type="search" aria-label="Find controls in this section" placeholder="Find a control in this section..." bind:value={query} oninput={filter}/>
        {#if query}<button aria-label="Clear search" onclick={()=>{query='';filter()}}>Clear</button>{/if}
    </div>
    {#if query && !matches}<p role="status">No matching controls. Try another section.</p>{/if}
    {#if groups.length > 1}<nav aria-label="Jump to control group">{#each groups as group}<button onclick={()=>group.node.scrollIntoView({block:'start',behavior:'instant'})}>{group.title}</button>{/each}</nav>{/if}
</div>
<style>
    .toolbox-navigation{position:sticky;top:0;z-index:1;background:#100d13;padding:12px 0;color:#ddd;font:12px system-ui,sans-serif}
    .search-row{display:flex;gap:6px;align-items:center}
    input{box-sizing:border-box;width:100%;min-width:0;border:1px solid #ffffff25;border-radius:8px;background:#ffffff08;color:inherit;padding:10px 12px;font:inherit}
    input:focus-visible,button:focus-visible{outline:2px solid #bfcfff;outline-offset:2px}
    nav{display:flex;flex-wrap:wrap;gap:5px;margin-top:9px}
    button{border:1px solid #ffffff20;border-radius:6px;background:transparent;color:inherit;padding:6px 8px;font:inherit;cursor:pointer}
    button:hover{background:#ffffff12;color:white}p{color:#aaa}
    :global(.toolbox-root section h3),:global(.toolbox-root .section-divider),:global(.toolbox-root .section-header){scroll-margin-top:190px}
    :global(.toolbox-filtered){display:none!important}
</style>

