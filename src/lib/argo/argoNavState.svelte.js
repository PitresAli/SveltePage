/**
 * Shared navigation & modal state for ARGO.
 * Enables the primary layout BackButton to dynamically handle closing lightboxes/modals
 * before navigating back to earlier slides.
 */

export const argoModalState = $state({
    activeModal: null,
    closeFn: null,
});
