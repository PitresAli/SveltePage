<script>
    import ArgoChallenges from "$lib/components/ArgoChallenges.svelte";
    import { argoPageTitles } from "$lib/content/index.js";
</script>

<svelte:head>
    <title>ARGO - {argoPageTitles.challenges ?? "Challenges"}</title>
</svelte:head>

<div class="page">
    <ArgoChallenges />
</div>

<style>
    .page {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
    }
</style>
