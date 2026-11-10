<script>
    import ArgoDesigns from "$lib/components/ArgoDesigns.svelte";
    import { argoPageTitles } from "$lib/content/index.js";
</script>

<svelte:head>
    <title>ARGO - {argoPageTitles.designs ?? "Designs"}</title>
</svelte:head>

<div class="page">
    <ArgoDesigns />
</div>

<style>
    .page {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
    }
</style>
