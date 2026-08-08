<script>
    import ArgoBuildLog from "$lib/components/ArgoBuildLog.svelte";
</script>

<svelte:head>
    <title>ARGO - log</title>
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
