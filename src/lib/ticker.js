import { browser } from '$app/environment';

/**
 * Unified Central Animation Ticker
 * Manages a single requestAnimationFrame loop across all active UI/WebGL animations.
 * Automatically sleeps when no active subscribers exist to save CPU & battery.
 */

const subscribers = new Map();
let isRunning = false;
let rafId = null;
let lastTime = 0;
let startTime = 0;

function tick(now) {
    if (!isRunning) return;

    if (startTime === 0) startTime = now;
    if (lastTime === 0) lastTime = now;

    // Elapsed delta in ms (clamped to max 100ms to handle tab backgrounding safely)
    const rawDelta = now - lastTime;
    const delta = Math.min(Math.max(0, rawDelta), 100);
    const elapsed = now - startTime;

    lastTime = now;

    const timeInfo = { timestamp: now, delta, elapsed };

    // Sort subscribers by priority (lower numbers run first)
    const entries = Array.from(subscribers.values()).sort((a, b) => a.priority - b.priority);

    for (const entry of entries) {
        try {
            const keepGoing = entry.callback(timeInfo);
            // If callback explicitly returns false, auto-remove subscriber
            if (keepGoing === false) {
                subscribers.delete(entry.id);
            }
        } catch (err) {
            console.error(`[Ticker Error] in subscriber '${entry.id}':`, err);
        }
    }

    if (subscribers.size === 0) {
        stop();
    } else {
        rafId = requestAnimationFrame(tick);
    }
}

function start() {
    if (isRunning || !browser) return;
    isRunning = true;
    lastTime = 0;
    rafId = requestAnimationFrame(tick);
}

function stop() {
    isRunning = false;
    if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
    }
}

export const ticker = {
    /**
     * Subscribe a callback to the central frame ticker.
     * @param {string} id Unique identifier for subscriber
     * @param {(timeInfo: {timestamp: number, delta: number, elapsed: number}) => boolean|void} callback Return false to auto-unsubscribe
     * @param {number} priority Execution order (lower runs first, default 0)
     * @returns {() => void} Unsubscribe function
     */
    add(id, callback, priority = 0) {
        if (!id || typeof callback !== 'function') return () => {};
        subscribers.set(id, { id, callback, priority });
        if (!isRunning && browser) {
            start();
        }
        return () => this.remove(id);
    },

    /**
     * Remove a subscriber by ID.
     * @param {string} id
     */
    remove(id) {
        subscribers.delete(id);
        if (subscribers.size === 0) {
            stop();
        }
    },

    /**
     * Check if subscriber exists.
     * @param {string} id
     */
    has(id) {
        return subscribers.has(id);
    },

    /**
     * Ensure the ticker loop is active.
     */
    wake() {
        if (!isRunning && subscribers.size > 0 && browser) {
            start();
        }
    },

    /**
     * Get active subscriber count.
     */
    get size() {
        return subscribers.size;
    }
};
