import { browser } from '$app/environment';

/**
 * Mobile performance detection and settings
 * Automatically detects device type and applies appropriate settings
 */

function createMobilePerformance() {
    let isMobileDevice = $state(
        browser &&
        (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
            navigator.userAgent,
        ) || window.innerWidth < 768)
    );

    const isLowEnd = $state(
        browser &&
        (navigator.hardwareConcurrency <= 4 ||
            (navigator.deviceMemory && navigator.deviceMemory <= 4))
    );

    const prefersReducedMotion = $state(
        browser &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    );

    const hasTouch = $state(
        browser &&
        ('ontouchstart' in window || navigator.maxTouchPoints > 0)
    );

    const recommendedQuality = $derived.by(() => {
        if (prefersReducedMotion) return 'low';
        if (isLowEnd) return 'low';
        if (isMobileDevice) return 'low';
        return 'high';
    });

    const maxDPR = $derived.by(() => {
        if (isLowEnd) return 1;
        if (isMobileDevice) return 1.3;
        return browser ? window.devicePixelRatio : 2;
    });

    const maxGlassPixels = $derived.by(() => {
        if (isLowEnd) return 750_000;
        if (isMobileDevice) return 1_000_000;
        return 2_000_000;
    });

    let windowWidth = $state(browser ? window.innerWidth : 1024);

    const screenSize = $derived.by(() => {
        const width = windowWidth;
        if (width < 480) return 'small-mobile';
        if (width < 768) return 'mobile';
        if (width < 1024) return 'tablet';
        return 'desktop';
    });

    if (browser) {
        let resizeTick = false;
        window.addEventListener('resize', () => {
            if (!resizeTick) {
                requestAnimationFrame(() => {
                    windowWidth = window.innerWidth;
                    isMobileDevice = window.innerWidth < 768 ||
                        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
                    resizeTick = false;
                });
                resizeTick = true;
              }
        });
    }

    return {
        get isMobile() { return isMobileDevice; },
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
