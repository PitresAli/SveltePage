<script>
    import ArgoBuildLog from "$lib/components/ArgoBuildLog.svelte";
    import { argoPageTitles } from "$lib/content/index.js";
</script>

<svelte:head>
    <title>ARGO - {argoPageTitles.log ?? "Log"}</title>
</svelte:head>

<div class="page">
    <ArgoBuildLog />
</div>

<style>
    .page {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
    }
</style>
