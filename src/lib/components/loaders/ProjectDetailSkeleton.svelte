<script>
    import Skeleton from './Skeleton.svelte';
    
    /**
     * Skeleton layout for project detail page
     */
</script>

<div class="project-detail-skeleton">
    <div class="cover-area">
        <Skeleton variant="custom" width="min(500px, 90vw)" height="min(500px, 90vw)" borderRadius="50%" />
    </div>
    
    <div class="info-area">
        <Skeleton variant="text" width="60%" height="2rem" />
        <Skeleton variant="text" lines={3} width="100%" />
        <div class="tags">
            <Skeleton variant="button" width="80px" height="1.5rem" />
            <Skeleton variant="button" width="100px" height="1.5rem" />
            <Skeleton variant="button" width="60px" height="1.5rem" />
        </div>
    </div>
</div>

<style>
    .project-detail-skeleton {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 100vh;
        gap: 2rem;
        padding: 2rem;
    }

    .cover-area {
        display: flex;
        justify-content: center;
    }

    .info-area {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1rem;
        max-width: 600px;
        width: 100%;
    }

    .tags {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
        justify-content: center;
    }

    @media (min-width: 1024px) {
        .project-detail-skeleton {
            flex-direction: row;
            gap: 4rem;
        }
        
        .info-area {
            align-items: flex-start;
        }
        
        .tags {
            justify-content: flex-start;
        }
    }
</style>
