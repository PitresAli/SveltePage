
const STORAGE_KEY = "glass-effect-settings";

const defaultSettings = {
    // Legacy props (still wired through for backward compat)
    baseStrength: 2.0,
    hoverBoost: 0.96,
    innerRadius: 0.37,
    outerRadius: 0.8,
    refractionIOR_R: 1.367,
    refractionIOR_G: 1.367,
    refractionIOR_B: 1.367,

    // Snell's-law refraction
    refThickness: 60.0,
    refFactor: 1.4,

    // Chromatic dispersion offsets
    dispersionR: -0.02,
    dispersionG: 0.0,
    dispersionB: 0.02,

    // Blur / dispersion
    baseDispersion: 2.7,
    hoverDispersion: 0.0,
    blurRadius: 20,

    // Fresnel reflection
    fresnelRange: 30.0,
    fresnelHardness: 0.2,
    fresnelFactor: 0.5,

    // Glare
    glareAngle: 0.0,
    glareFactor: 0.3,
    glareConvergence: 0.5,
    glareRange: 40.0,
    glareHardness: 0.15,

    // Shine & lighting
    shineStrength: 1.0,
    lightingIntensity: 0.02,

    // Tint (RGBA, A = opacity)
    tintR: 1.0,
    tintG: 1.0,
    tintB: 1.0,
    tintA: 0.0,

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
