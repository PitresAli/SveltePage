// Reactive cloud settings store with all tweakable parameters

const defaultValues = {
    // --- Camera ---
    cameraPosX: 0.0,
    cameraPosY: -2.0,      // Below the clouds, looking up
    cameraPosZ: -15.0,     // Pulled back to see the horizon
    cameraSpeed: 0.2,      // locked drift speed
    fov: 1.0,              // field of view multiplier
    cameraRotX: 0.0,
    cameraRotY: 0.0,
    cameraRotZ: 0.0,
    lensDistortion: -0.3,

    // --- Sky ---
    skyTopR: 0.15, skyTopG: 0.3, skyTopB: 0.6,
    skyHorizonR: 0.6, skyHorizonG: 0.7, skyHorizonB: 0.8,
    horizonBlend: 0.8,     // how high the horizon gradient reaches
    horizonOffset: 0.1,    // vertical shift of horizon

    // --- Sun ---
    sunAngle: 5.0,         // Front-right
    sunSpeed: 0.0,         // static sun so lighting stays consistent
    sunElevation: 0.6,     // sun height
    sunRadius: 1.0,        // orbital radius
    sunGlowPower: 16.0,    // glow falloff
    sunGlowIntensity: 0.4, // glow brightness
    sunDiskPower: 256.0,   // disk sharpness
    sunDiskIntensity: 2.0, // disk brightness

    // --- Light ---
    lightR: 1.0, lightG: 0.95, lightB: 0.9,
    lightAbsorption: 0.6,  // Higher absorption = deeper shadows on shaded sides
    lightSteps: 6,         // More light steps for softer self-shadowing
    lightStepSize: 1.0,    // light march step size

    // --- Ambient ---
    ambientR: 0.3, ambientG: 0.45, ambientB: 0.65, // Sky color
    ambientIntensity: 0.25, // Low ambient = very pronounced shadows vs highlights

    // --- Cloud Color ---
    cloudBaseR: 0.55, cloudBaseG: 0.58, cloudBaseB: 0.65,   // grey-blue bottom
    cloudTopR: 1.0, cloudTopG: 1.0, cloudTopB: 1.0,         // bright white top
    bottomDarkening: 0.7,  // How much darker the underside gets (0=none, 1=max)

    // --- Cloud Shape & Weather ---
    baseScale: 0.15,       // MUCH LOWER = BIGGER CLOUDS
    detailScale: 1.2,      // detail noise frequency
    detailAmount: 0.4,     // detail noise contribution (erosion)
    densityScale: 3.0,     // Multiply the final density to make them solid
    thresholdMin: 0.25,    // Base coverage (lower = more clouds)
    thresholdMax: 0.5,     // Height coverage penalty (makes top/bottom fade)
    
    // Turret detail (cauliflower tops)
    turretScale: 4.0,      // High-freq noise for turret bumps
    turretAmount: 0.25,    // How much turret detail to add
    turretStart: 0.5,      // Height fraction where turrets begin
    turretSharpness: 2.0,  // How sharp the turret transition is
    
    // Weather map
    weatherScale: 0.05,    // Scale of the 2D weather map
    weatherDensity: 0.5,   // Global density offset from weather
    cloudTypeVariance: 0.8,// How much weather map affects cloud height
    anvilAmount: 0.5,      // How much the clouds flatten at the top

    // --- Cloud Placement ---
    cloudHeight: 1.0,      // vertical center of cloud band
    cloudHeightFalloff: 8.0, // height of cloud band

    // --- Wind ---
    windX: 0.04,
    windY: 0.0,
    windZ: 0.02,

    // --- Scattering ---
    phaseG1: 0.4,          // HG forward scatter 1
    phaseG2: 0.85,         // HG forward scatter 2 (strong silver lining)
    phaseMix: 0.5,         // mix between the two
    directLightMul: 14.0,  // Very strong direct light for blazing white sunlit faces
    powderStrength: 10.0,  // powder effect for silver lining

    // --- Raymarching / Performance ---
    steps: 128,            // can afford many steps at 2 FPS
    maxDistance: 60.0,
    dprScale: 0.75,
    targetFps: 2,          // FPS cap (1-60)

    // --- Stylized Features ---
    styleBanding: false,   // Enable color banding (toon/posterize effect)
    styleBandingSteps: 5.0, // Number of bands
    styleChromaticAb: 0.0, // Chromatic aberration strength (0-0.1)

    // --- Tone Mapping ---
    exposure: 1.2,         // pre-tonemap exposure
    gamma: 2.2,            // gamma correction
};

function createCloudSettings() {
    let values = $state({ ...defaultValues });

    // Load from localStorage on init
    if (typeof window !== "undefined") {
        const saved = localStorage.getItem('cloudSettings');
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                for (const key in parsed) {
                    if (key in values) {
                        values[key] = parsed[key];
                    }
                }
            } catch (e) {
                console.error("Failed to parse saved cloudSettings", e);
            }
        }
    }

    return {
        get values() { return values; },
        reset() {
            for (const key in defaultValues) {
                values[key] = defaultValues[key];
            }
        }
    };
}

export const cloudSettings = createCloudSettings();
