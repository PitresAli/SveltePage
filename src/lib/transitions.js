import { writable } from 'svelte/store';

// Store for tracking navigation transition state
export const transitionState = writable({
    label: null,
    cornerId: null,
    direction: 'forward', // 'forward' or 'back'
    isTransitioning: false
});

// Timing constants for consistent animations
export const TRANSITION_TIMING = {
    labelFade: 200,
    imageFade: 300,
    contentDelay: 150,
    contentFadeIn: 400,
    staggerDelay: 50
};

// Function to trigger forward navigation with transition
export function navigateWithTransition(cornerId, label) {
    transitionState.set({
        label,
        cornerId,
        direction: 'forward',
        isTransitioning: true
    });
}

// Function to trigger back navigation
export function navigateBack() {
    transitionState.update(state => ({
        ...state,
        direction: 'back',
        isTransitioning: true
    }));
}

// Function to reset transition state
export function resetTransition() {
    transitionState.set({
        label: null,
        cornerId: null,
        direction: 'forward',
        isTransitioning: false
    });
}
