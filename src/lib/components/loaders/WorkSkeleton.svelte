<script>
    import Skeleton from './Skeleton.svelte';
    
    /**
     * Skeleton layout for work/experience page
     * @prop {number} experienceCount - Number of experience skeleton items
     * @prop {number} skillCount - Number of skill skeleton items
     */
    let { experienceCount = 3, skillCount = 12 } = $props();
</script>

<div class="work-skeleton">
    <div class="skeleton-header">
        <Skeleton variant="text" width="150px" height="2.5rem" borderRadius="0.5rem" />
    </div>
    
    <!-- Experience section -->
    <section class="experience-section">
        <Skeleton variant="text" width="100px" height="0.875rem" />
        <div class="experience-list">
            {#each Array(experienceCount) as _, i}
                <article class="experience-item" style="animation-delay: {i * 0.1}s">
                    <div class="experience-header">
                        <div class="title-company">
                            <Skeleton variant="text" width="200px" height="1.25rem" />
                            <Skeleton variant="text" width="80px" height="1rem" />
                        </div>
                        <Skeleton variant="text" width="120px" height="0.875rem" />
                    </div>
                    <Skeleton variant="text" width="100%" height="1rem" />
                    <Skeleton variant="text" width="80%" height="1rem" />
                </article>
            {/each}
        </div>
    </section>
    
    <!-- Skills section -->
    <section class="skills-section">
        <Skeleton variant="text" width="60px" height="0.875rem" />
        <div class="skills-grid">
            {#each Array(skillCount) as _, i}
                <Skeleton 
                    variant="button" 
                    width="{60 + Math.random() * 40}px" 
                    height="2.25rem"
                    borderRadius="0"
                />
            {/each}
        </div>
    </section>
    
    <!-- Resume button -->
    <Skeleton variant="button" width="160px" height="2.5rem" borderRadius="0" />
</div>

<style>
    .work-skeleton {
        max-width: 56rem;
        margin: 0 auto;
        padding: 4rem 1.5rem;
    }

    .skeleton-header {
        margin-bottom: 4rem;
        display: flex;
        justify-content: center;
    }

    .experience-section {
        margin-bottom: 5rem;
        display: flex;
        flex-direction: column;
        gap: 2rem;
    }

    .experience-list {
        display: flex;
        flex-direction: column;
        gap: 3rem;
    }

    .experience-item {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        opacity: 0;
        animation: fadeInSkeleton 0.3s ease-out forwards;
    }

    .experience-header {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
    }

    @media (min-width: 768px) {
        .experience-header {
            flex-direction: row;
            justify-content: space-between;
            align-items: baseline;
        }
    }

    .title-company {
        display: flex;
        gap: 0.5rem;
        align-items: baseline;
    }

    .skills-section {
        margin-bottom: 5rem;
        display: flex;
        flex-direction: column;
        gap: 2rem;
    }

    .skills-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
    }

    @keyframes fadeInSkeleton {
        from {
            opacity: 0;
            transform: translateY(10px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }
</style>
