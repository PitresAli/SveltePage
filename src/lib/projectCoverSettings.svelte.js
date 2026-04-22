// Project cover visual settings with localStorage persistence
import { browser } from "$app/environment";

const STORAGE_KEY = "projectCoverSettings";

const defaultSettings = {
    // Playback
    playbackSpeed: 3.7,
    reverseSpeed: 7.9,

    // Color/tone
    brightness: 0.97,
    contrast: 1.64,
    saturation: 0.92,
    vibrance: 1.0,
    hue: 0,
    gamma: 1.0,
    blackPoint: 0.0,
    whitePoint: 1.0,

    // Motion / layout (base values for desktop)
    rotationSpeed: 0.16,
    expandedHeight: 620,
    collapsedHeight: 150,
    coverWidth: 400,
    transitionDuration: 1.0,

    // Glow
    glowOpacity: 0.25,
    glowBlur: 0,

    // Spacing (degrees)
    coverSpacing: 8,
    coverSpacingExpanded: 25.5,

    // Arc settings
    arcRadiusMultiplier: 0.3,
    arcCenterXMultiplier: 0.2,

    // Animation / Physics
    scrollSmoothing: 0.3, // replaces SCROLL_SPEED
    carouselDuration: 1.7, // for item movement
    spotlightScale: 1.15, // Extra scale for spotlight item

    showControls: false,
};

// Responsive dimension calculator
function getResponsiveDimensions(baseSettings, windowWidth) {
    const isMobile = windowWidth < 768;
    const isSmallMobile = windowWidth < 480;

    if (isSmallMobile) {
        return {
            ...baseSettings,
            coverWidth: Math.min(280, windowWidth * 0.75),
            expandedHeight: Math.min(380, windowWidth * 1.0),
            collapsedHeight: 120,
            coverSpacing: 28,
            coverSpacingExpanded: 6,
            arcCenterXMultiplier: -0.2, // Move more right on small mobile
        };
    } else if (isMobile) {
        return {
            ...baseSettings,
            coverWidth: Math.min(320, windowWidth * 0.7),
            expandedHeight: Math.min(420, windowWidth * 0.95),
            collapsedHeight: 140,
            coverSpacing: 26,
            coverSpacingExpanded: 5.5,
            arcCenterXMultiplier: -0.25, // Default mobile
        };
    }

    return baseSettings;
}

function loadSettings() {
    if (!browser) return { ...defaultSettings };
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            return { ...defaultSettings, ...JSON.parse(stored) };
        }
    } catch (e) {
        console.error("Failed to load project cover settings:", e);
    }
    return { ...defaultSettings };
}

function createProjectCoverSettings() {
    let settings = $state(loadSettings());

    function save() {
        if (!browser) return;
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
        } catch (e) {
            console.error("Failed to save project cover settings:", e);
        }
    }

    function reset() {
        settings = { ...defaultSettings };
        save();
    }

    function resetField(field) {
        if (field in defaultSettings) {
            settings[field] = defaultSettings[field];
            save();
        }
    }

    return {
        get settings() { return settings; },
        set settings(v) { settings = v; save(); },
        get playbackSpeed() { return settings.playbackSpeed; },
        set playbackSpeed(v) { settings.playbackSpeed = v; save(); },
        get reverseSpeed() { return settings.reverseSpeed; },
        set reverseSpeed(v) { settings.reverseSpeed = v; save(); },
        get brightness() { return settings.brightness; },
        set brightness(v) { settings.brightness = v; save(); },
        get contrast() { return settings.contrast; },
        set contrast(v) { settings.contrast = v; save(); },
        get saturation() { return settings.saturation; },
        set saturation(v) { settings.saturation = v; save(); },
        get vibrance() { return settings.vibrance; },
        set vibrance(v) { settings.vibrance = v; save(); },
        get hue() { return settings.hue; },
        set hue(v) { settings.hue = v; save(); },
        get gamma() { return settings.gamma; },
        set gamma(v) { settings.gamma = v; save(); },
        get blackPoint() { return settings.blackPoint; },
        set blackPoint(v) { settings.blackPoint = v; save(); },
        get whitePoint() { return settings.whitePoint; },
        set whitePoint(v) { settings.whitePoint = v; save(); },
        get rotationSpeed() { return settings.rotationSpeed; },
        set rotationSpeed(v) { settings.rotationSpeed = v; save(); },
        get expandedHeight() { return settings.expandedHeight; },
        set expandedHeight(v) { settings.expandedHeight = v; save(); },
        get collapsedHeight() { return settings.collapsedHeight; },
        set collapsedHeight(v) { settings.collapsedHeight = v; save(); },
        get coverWidth() { return settings.coverWidth; },
        set coverWidth(v) { settings.coverWidth = v; save(); },
        get transitionDuration() { return settings.transitionDuration; },
        set transitionDuration(v) { settings.transitionDuration = v; save(); },
        get glowOpacity() { return settings.glowOpacity; },
        set glowOpacity(v) { settings.glowOpacity = v; save(); },
        get glowBlur() { return settings.glowBlur; },
        set glowBlur(v) { settings.glowBlur = v; save(); },
        get coverSpacing() { return settings.coverSpacing; },
        set coverSpacing(v) { settings.coverSpacing = v; save(); },
        get coverSpacingExpanded() { return settings.coverSpacingExpanded; },
        set coverSpacingExpanded(v) { settings.coverSpacingExpanded = v; save(); },
        get arcRadiusMultiplier() { return settings.arcRadiusMultiplier; },
        set arcRadiusMultiplier(v) { settings.arcRadiusMultiplier = v; save(); },
        get arcCenterXMultiplier() { return settings.arcCenterXMultiplier; },
        set arcCenterXMultiplier(v) { settings.arcCenterXMultiplier = v; save(); },
        get scrollSmoothing() { return settings.scrollSmoothing; },
        set scrollSmoothing(v) { settings.scrollSmoothing = v; save(); },
        get carouselDuration() { return settings.carouselDuration; },
        set carouselDuration(v) { settings.carouselDuration = v; save(); },
        get spotlightScale() { return settings.spotlightScale; },
        set spotlightScale(v) { settings.spotlightScale = v; save(); },
        get showControls() { return settings.showControls; },
        set showControls(v) { settings.showControls = v; save(); },
        reset,
        resetField,
        defaults: defaultSettings,
    };
}

export const projectCoverSettings = createProjectCoverSettings();
export { getResponsiveDimensions };
