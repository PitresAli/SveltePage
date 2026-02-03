<script>
    /**
     * Reusable skeleton loader component with multiple variants
     * @prop {'text' | 'circle' | 'card' | 'image' | 'avatar' | 'button' | 'custom'} variant
     * @prop {string} width - CSS width value
     * @prop {string} height - CSS height value  
     * @prop {string} borderRadius - CSS border-radius
     * @prop {number} lines - Number of text lines (for variant='text')
     * @prop {boolean} animated - Whether to show shimmer animation
     */
    let {
        variant = 'custom',
        width = '100%',
        height = '1rem',
        borderRadius = '0.25rem',
        lines = 1,
        animated = true,
        class: className = '',
    } = $props();

    const variantStyles = {
        text: { width: '100%', height: '1rem', borderRadius: '0.25rem' },
        circle: { width: '3rem', height: '3rem', borderRadius: '50%' },
        card: { width: '100%', height: '12rem', borderRadius: '0.75rem' },
        image: { width: '100%', height: '16rem', borderRadius: '0.5rem' },
        avatar: { width: '2.5rem', height: '2.5rem', borderRadius: '50%' },
        button: { width: '6rem', height: '2.5rem', borderRadius: '0.5rem' },
    };

    // Use $derived to properly track prop changes
    const styles = $derived(
        variant === 'custom' 
            ? { width, height, borderRadius }
            : variantStyles[variant] || { width, height, borderRadius }
    );
</script>

{#if variant === 'text' && lines > 1}
    <div class="skeleton-text-group" style="width: {width};">
        {#each Array(lines) as _, i}
            <div 
                class="skeleton {animated ? 'skeleton-animated' : ''} {className}"
                style="
                    width: {i === lines - 1 ? '75%' : '100%'};
                    height: {styles.height};
                    border-radius: {styles.borderRadius};
                "
            ></div>
        {/each}
    </div>
{:else}
    <div 
        class="skeleton {animated ? 'skeleton-animated' : ''} {className}"
        style="
            width: {styles.width};
            height: {styles.height};
            border-radius: {styles.borderRadius};
        "
    ></div>
{/if}

<style>
    .skeleton {
        background: linear-gradient(
            90deg,
            rgba(255, 255, 255, 0.05) 0%,
            rgba(255, 255, 255, 0.1) 50%,
            rgba(255, 255, 255, 0.05) 100%
        );
        background-size: 200% 100%;
    }

    .skeleton-animated {
        animation: shimmer 1.5s ease-in-out infinite;
    }

    .skeleton-text-group {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
    }

    @keyframes shimmer {
        0% {
            background-position: 200% 0;
        }
        100% {
            background-position: -200% 0;
        }
    }
</style>
