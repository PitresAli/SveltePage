<script>
    import Skeleton from './Skeleton.svelte';
    
    /**
     * Skeleton layout for the pictures/gallery page
     * @prop {number} count - Number of skeleton items
     */
    let { count = 15 } = $props();
</script>

<div class="gallery-skeleton">
    <div class="sphere-skeleton">
        <Skeleton variant="circle" width="min(70vw, 500px)" height="min(70vw, 500px)" />
    </div>
    <div class="gallery-info">
        <Skeleton variant="text" width="200px" height="1.5rem" />
        <Skeleton variant="text" width="150px" height="1rem" />
    </div>
</div>

<style>
    .gallery-skeleton {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 80vh;
        gap: 2rem;
    }

    .sphere-skeleton {
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .gallery-info {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.75rem;
    }
</style>
