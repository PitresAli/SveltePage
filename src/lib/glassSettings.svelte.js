
const STORAGE_KEY = "glass-effect-settings-v3";

const defaultSettings = {
    // Legacy props (still wired through for backward compat)
    baseStrength: 0.0,
    hoverBoost: 0.0,
    innerRadius: 0.0,
    outerRadius: 0.2,
    refractionIOR_R: 1.0,
    refractionIOR_G: 1.0,
    refractionIOR_B: 1.0,

    // Snell's-law refraction
    refThickness: 29.5,
    refFactor: 1.27,

    // Chromatic dispersion offsets
    dispersionR: -0.1,
    dispersionG: -0.1,
    dispersionB: -0.1,

    // Blur / dispersion
    baseDispersion: 0.0,
    hoverDispersion: 1.6,
    blurRadius: 1.0,

    // Fresnel reflection
    fresnelRange: 71.0,
    fresnelHardness: 0.76,
    fresnelFactor: 0.6,

    // Glare
    glareAngle: -0.79,
    glareFactor: 2.0,
    glareConvergence: 0.52,
    glareRange: 74.0,
    glareHardness: 0.07,

    // Shine & lighting
    shineStrength: 0.2,
    lightingIntensity: 0.31,

    // Tint (RGBA, A = opacity)
    tintR: 0.99,
    tintG: 0.78,
    tintB: 0.55,
    tintA: 0.2,

    // Layout
    sphereGap: 15,
};

function createGlassSettings() {
    let settings = $state(defaultSettings);

    // Try to load from localStorage on browser side
    if (typeof window !== "undefined") {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                settings = { ...defaultSettings, ...parsed };
            } catch (e) {
                console.error("Error loading glass settings:", e);
            }
        }
    }

    $effect.root(() => {
        $effect(() => {
            if (typeof window !== "undefined") {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
            }
        });
    });

    return {
        get values() { return settings; },
        reset() {
            settings = { ...defaultSettings };
        }
    };
}

export const glassSettings = createGlassSettings();
