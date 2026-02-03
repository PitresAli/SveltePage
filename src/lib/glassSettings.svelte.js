
const STORAGE_KEY = "glass-effect-settings";

const defaultSettings = {
    baseStrength: 2.0,
    hoverBoost: 0.96,
    innerRadius: 0.37,
    outerRadius: 0.8,
    baseDispersion: 2.7,
    hoverDispersion: 0.0,
    refractionIOR_R: 1.367,
    refractionIOR_G: 1.367,
    refractionIOR_B: 1.367,
    shineStrength: 1.0,
    lightingIntensity: 0.02,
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
