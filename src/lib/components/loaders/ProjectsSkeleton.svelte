<script>
    import Skeleton from './Skeleton.svelte';
    
    /**
     * Skeleton layout for project cards grid
     * @prop {number} count - Number of skeleton cards to show
     */
    let { count = 6 } = $props();
</script>

<div class="projects-skeleton">
    {#each Array(count) as _, i}
        <div class="project-card-skeleton" style="animation-delay: {i * 0.1}s">
            <!-- Image/Video area -->
            <div class="card-media">
                <Skeleton variant="custom" width="100%" height="100%" borderRadius="50%" />
            </div>
            <!-- Title -->
            <div class="card-info">
                <Skeleton variant="text" width="70%" height="1.25rem" />
                <Skeleton variant="text" width="50%" height="0.875rem" />
            </div>
        </div>
    {/each}
</div>

<style>
    .projects-skeleton {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 2rem;
        padding: 2rem;
    }

    .project-card-skeleton {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1rem;
        opacity: 0;
        animation: fadeInSkeleton 0.3s ease-out forwards;
    }

    .card-media {
        width: 200px;
        height: 200px;
        border-radius: 50%;
        overflow: hidden;
    }

    .card-info {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.5rem;
        width: 180px;
    }

    @keyframes fadeInSkeleton {
        from {
            opacity: 0;
            transform: scale(0.95);
        }
        to {
            opacity: 1;
            transform: scale(1);
        }
    }

    @media (max-width: 768px) {
        .card-media {
            width: 150px;
            height: 150px;
        }
        .card-info {
            width: 140px;
        }
    }
</style>
