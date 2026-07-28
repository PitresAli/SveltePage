<script>
    import CylinderNavigatorTool from "$lib/components/CylinderNavigatorTool.svelte";
</script>

<svelte:head>
    <title>NOID - Image Transform Tool</title>
    <meta name="robots" content="noindex" />
</svelte:head>

<div class="tool-page">
    <div class="tool-header">
        <a href="/projects/noid" class="back-link">back to noid</a>
        <h1>Image Transform Tool</h1>
        <p>Adjust scale and position of each cell image. Click any cell in the panel to jump to it.</p>
    </div>
    <CylinderNavigatorTool />
</div>

<style>
    :global(body) {
        margin: 0;
        background: #0a0a0a;
        font-family: "Inter", system-ui, sans-serif;
    }

    .tool-page {
        min-height: 100vh;
    }

    .tool-header {
        position: sticky;
        top: 0;
        z-index: 200000;
        background: rgba(10, 10, 10, 0.95);
        backdrop-filter: blur(12px);
        border-bottom: 1px solid rgba(255,255,255,0.1);
        padding: 12px 32px;
        display: flex;
        align-items: center;
        gap: 24px;
    }

    .back-link {
        color: rgba(255,255,255,0.5);
        text-decoration: none;
        font-size: 0.85rem;
        white-space: nowrap;
    }

    .back-link:hover { color: #fff; }

    h1 {
        font-size: 1rem;
        font-weight: 600;
        color: #fff;
        margin: 0;
    }

    p {
        font-size: 0.78rem;
        color: rgba(255,255,255,0.4);
        margin: 0;
    }
</style>
