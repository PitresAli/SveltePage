<script>
    import Skeleton from './Skeleton.svelte';
    
    /**
     * Skeleton layout for contact page form
     */
</script>

<div class="contact-skeleton">
    <div class="skeleton-header">
        <Skeleton variant="text" width="200px" height="2.5rem" borderRadius="0.5rem" />
    </div>
    
    <div class="skeleton-form">
        <!-- Name field -->
        <div class="field-group">
            <Skeleton variant="text" width="60px" height="0.875rem" />
            <Skeleton variant="text" width="66%" height="2.5rem" borderRadius="0" />
        </div>
        
        <!-- Email field -->
        <div class="field-group">
            <Skeleton variant="text" width="50px" height="0.875rem" />
            <Skeleton variant="text" width="66%" height="2.5rem" borderRadius="0" />
        </div>
        
        <!-- Message field -->
        <div class="field-group">
            <Skeleton variant="text" width="70px" height="0.875rem" />
            <Skeleton variant="text" width="66%" height="8rem" borderRadius="0" />
        </div>
        
        <!-- Submit button -->
        <Skeleton variant="button" width="140px" height="2.5rem" />
    </div>
    
    <!-- Social links -->
    <div class="skeleton-social">
        <Skeleton variant="text" width="160px" height="0.875rem" />
        <div class="social-links">
            <Skeleton variant="text" width="50px" height="1rem" />
            <Skeleton variant="text" width="70px" height="1rem" />
            <Skeleton variant="text" width="60px" height="1rem" />
        </div>
    </div>
</div>

<style>
    .contact-skeleton {
        max-width: 48rem;
        margin: 0 auto;
        padding: 4rem 1.5rem;
    }

    .skeleton-header {
        margin-bottom: 4rem;
        display: flex;
        justify-content: center;
    }

    .skeleton-form {
        display: flex;
        flex-direction: column;
        gap: 2rem;
    }

    .field-group {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
    }

    .skeleton-social {
        margin-top: 5rem;
        padding-top: 3rem;
        border-top: 1px solid rgba(255, 255, 255, 0.1);
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
    }

    .social-links {
        display: flex;
        gap: 2rem;
    }
</style>
