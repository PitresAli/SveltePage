<script>
    import Skeleton from './Skeleton.svelte';
    
    /**
     * Skeleton layout for the home page with 4 corners
     */
</script>

<div class="home-skeleton">
    <!-- Center title area -->
    <div class="center-content">
        <Skeleton variant="text" width="min(400px, 80vw)" height="3rem" borderRadius="0.5rem" />
        <Skeleton variant="text" width="min(250px, 60vw)" height="1.5rem" />
    </div>
    
    <!-- Corner indicators -->
    <div class="corner top-left">
        <Skeleton variant="text" width="80px" height="1rem" />
    </div>
    <div class="corner top-right">
        <Skeleton variant="text" width="80px" height="1rem" />
    </div>
    <div class="corner bottom-left">
        <Skeleton variant="text" width="80px" height="1rem" />
    </div>
    <div class="corner bottom-right">
        <Skeleton variant="text" width="80px" height="1rem" />
    </div>
</div>

<style>
    .home-skeleton {
        position: fixed;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
        z-index: 10;
    }

    .center-content {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1rem;
    }

    .corner {
        position: absolute;
        padding: 1.5rem;
    }

    .top-left {
        top: 0;
        left: 0;
    }

    .top-right {
        top: 0;
        right: 0;
    }

    .bottom-left {
        bottom: 0;
        left: 0;
    }

    .bottom-right {
        bottom: 0;
        right: 0;
    }
</style>
