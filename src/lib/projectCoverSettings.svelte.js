// Project cover visual settings with localStorage persistence
import { browser } from "$app/environment";

const STORAGE_KEY = "projectCoverSettings";

const defaultSettings = {
    // Playback
    playbackSpeed: 7.5,
    reverseSpeed: 10.0,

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

    // Animation / Physics
    scrollSmoothing: 0.3, // replaces SCROLL_SPEED
    carouselDuration: 1.4, // for item movement

    showControls: false,
};

const VIEWPORT_LAYOUT_STORAGE_KEY = "projectViewportLayoutSettings";

function cloneLayoutDefaults(value) {
    return JSON.parse(JSON.stringify(value));
}

const viewportLayoutDefaults = {
    widescreen: {
        focusX: 0.33,
        focusY: 0.56,
        arcRadiusMultiplier: 0.38,
        coverSpacing: 9.0,
        coverSpacingExpanded: 28.0,
        spotlightScale: 1.17,
        rotationOffset: 0,
        titleMaxWidthRatio: 0.5,
        titleScale: 1.2,
        descriptionMaxWidthRatio: 0.42,
        infoWidthRatio: 0.3,
        infoBottomOffset: 0.5,
        infoRightOffset: 0.16,
    },
    square: {
        focusX: 0.5,
        focusY: 0.5,
        arcRadiusMultiplier: 0.55,
        coverSpacing: 12.0,
        coverSpacingExpanded: 33.5,
        spotlightScale: 1.14,
        rotationOffset: 90,
        titleMaxWidthRatio: 0.54,
        titleScale: 1.2,
        descriptionMaxWidthRatio: 0.5,
        infoWidthRatio: 0.68,
        infoBottomOffset: 0,
        infoRightOffset: 0.08,
    },
    mobile: {
        focusX: 0.5,
        focusY: 0.43,
        arcRadiusMultiplier: 0.56,
        coverSpacing: 7.5,
        coverSpacingExpanded: 26.0,
        spotlightScale: 1.0,
        rotationOffset: 90,
        titleMaxWidthRatio: 0.62,
        titleScale: 0.94,
        descriptionMaxWidthRatio: 0.72,
        infoWidthRatio: 1.0,
        infoBottomOffset: 0.02,
        infoRightOffset: 0.05,
    },
};

const VIEWPORT_LAYOUT_FIELDS = [
    "focusX",
    "focusY",
    "arcRadiusMultiplier",
    "coverSpacing",
    "coverSpacingExpanded",
    "spotlightScale",
    "rotationOffset",
    "titleMaxWidthRatio",
    "titleScale",
    "descriptionMaxWidthRatio",
    "infoWidthRatio",
    "infoBottomOffset",
    "infoRightOffset",
];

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

function loadViewportLayoutSettings() {
    if (!browser) return cloneLayoutDefaults(viewportLayoutDefaults);
    try {
        const stored = localStorage.getItem(VIEWPORT_LAYOUT_STORAGE_KEY);
        if (stored) {
            const parsed = JSON.parse(stored);
            return {
                widescreen: {
                    ...viewportLayoutDefaults.widescreen,
                    ...(parsed.widescreen ?? {}),
                },
                square: {
                    ...viewportLayoutDefaults.square,
                    ...(parsed.square ?? {}),
                },
                mobile: {
                    ...viewportLayoutDefaults.mobile,
                    ...(parsed.mobile ?? {}),
                },
            };
        }
    } catch (e) {
        console.error("Failed to load viewport layout settings:", e);
    }
    return cloneLayoutDefaults(viewportLayoutDefaults);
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
        get scrollSmoothing() { return settings.scrollSmoothing; },
        set scrollSmoothing(v) { settings.scrollSmoothing = v; save(); },
        get carouselDuration() { return settings.carouselDuration; },
        set carouselDuration(v) { settings.carouselDuration = v; save(); },
        get showControls() { return settings.showControls; },
        set showControls(v) { settings.showControls = v; save(); },
        reset,
        resetField,
        defaults: defaultSettings,
    };
}

function createViewportLayoutSettings() {
    let settings = $state(loadViewportLayoutSettings());

    function save() {
        if (!browser) return;
        try {
            localStorage.setItem(
                VIEWPORT_LAYOUT_STORAGE_KEY,
                JSON.stringify(settings),
            );
        } catch (e) {
            console.error("Failed to save viewport layout settings:", e);
        }
    }

    function createModeAccessor(mode) {
        const accessor = {};
        for (const field of VIEWPORT_LAYOUT_FIELDS) {
            Object.defineProperty(accessor, field, {
                enumerable: true,
                get() {
                    return settings[mode][field];
                },
                set(value) {
                    settings[mode][field] = value;
                    save();
                },
            });
        }
        return accessor;
    }

    const widescreen = createModeAccessor("widescreen");
    const square = createModeAccessor("square");
    const mobile = createModeAccessor("mobile");

    function resetMode(mode) {
        if (!(mode in viewportLayoutDefaults)) return;
        settings[mode] = cloneLayoutDefaults(viewportLayoutDefaults[mode]);
        save();
    }

    function resetAll() {
        settings = cloneLayoutDefaults(viewportLayoutDefaults);
        save();
    }

    return {
        widescreen,
        square,
        mobile,
        resetMode,
        resetAll,
        defaults: viewportLayoutDefaults,
    };
}

export const projectCoverSettings = createProjectCoverSettings();
export const viewportLayoutSettings = createViewportLayoutSettings();
