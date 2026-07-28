import { browser } from '$app/environment';

/**
 * Mobile performance detection and settings
 * Automatically detects device type and applies appropriate settings
 */

function createMobilePerformance() {
    // Detect mobile device (safe for SSR)
    let isMobileDevice = $state(
        browser &&
        (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
            navigator.userAgent,
        ) || window.innerWidth < 768)
    );

    // Detect low-end device based on hardware concurrency and memory
    const isLowEnd = $state(
        browser &&
        (navigator.hardwareConcurrency <= 4 ||
            (navigator.deviceMemory && navigator.deviceMemory <= 4))
    );

    // Detect reduced motion preference
    const prefersReducedMotion = $state(
        browser &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    );

    // Detect touch capability
    const hasTouch = $state(
        browser &&
        ('ontouchstart' in window || navigator.maxTouchPoints > 0)
    );

    // isMobile is now purely automatic (no override)
    const isMobile = $derived.by(() => isMobileDevice);

    // Calculate recommended WebGL quality based on device capabilities
    const recommendedQuality = $derived.by(() => {
        if (prefersReducedMotion) return 'low';
        if (isLowEnd) return 'low';
        if (isMobile) return 'low'; // Aggressively use low quality on mobile to fix lag
        return 'high';
    });

    // Calculate recommended DPR limit
    const maxDPR = $derived.by(() => {
        if (isLowEnd) return 1;
        if (isMobile) return 1.3; // Increased from 1.0 (approx 30% boost)
        return browser ? window.devicePixelRatio : 2;
    });

    // Max backing-store pixels for a single glass canvas.
    // The glass renders a refracted/blurred photo, so it tolerates being drawn
    // below 1:1 device resolution — the crisp part of each cell is the SVG
    // border, which is separate DOM and unaffected. Without this cap a single
    // navigator cell is ~2.9M px at dpr1 and ~11.4M px at dpr2, times 7 cells.
    const maxGlassPixels = $derived.by(() => {
        if (isLowEnd) return 750_000;
        if (isMobile) return 1_000_000;
        return 2_000_000;
    });

    // Track window width reactively for breakpoints
    let windowWidth = $state(browser ? window.innerWidth : 1024);

    // Screen size breakpoints (reactive via windowWidth)
    const screenSize = $derived.by(() => {
        const width = windowWidth;
        if (width < 480) return 'small-mobile';
        if (width < 768) return 'mobile';
        if (width < 1024) return 'tablet';
        return 'desktop';
    });

    // Update mobile detection and windowWidth on resize (only in browser)
    if (browser) {
        window.addEventListener('resize', () => {
            windowWidth = window.innerWidth;
            isMobileDevice = window.innerWidth < 768 ||
                /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        });
    }

    return {
        get isMobile() { return isMobile; },
        get isMobileDevice() { return isMobileDevice; },
        get isLowEnd() { return isLowEnd; },
        get prefersReducedMotion() { return prefersReducedMotion; },
        get hasTouch() { return hasTouch; },
        get recommendedQuality() { return recommendedQuality; },
        get maxDPR() { return maxDPR; },
        get maxGlassPixels() { return maxGlassPixels; },
        get screenSize() { return screenSize; },
    };
}

export const mobilePerformance = createMobilePerformance();
