<script>
    import { fade } from "svelte/transition";
    import { world, saveWorldLocal, saveWorldToRepo, resetWorld, uiState } from "$lib/argo/worldSettings.svelte.js";

    let isOpen = $state(false);
    let activeTab = $state("glass");
    let search = $state("");
    let saving = $state(false);
    let savedLocal = $state(false);
    let savedRepo = $state(false);

    function flash(type) {
        if (type === "local") {
            savedLocal = true;
            setTimeout(() => (savedLocal = false), 1400);
        } else {
            savedRepo = true;
            setTimeout(() => (savedRepo = false), 1400);
        }
    }

    async function handleSaveRepo() {
        saving = true;
        try {
            await saveWorldToRepo();
            flash("repo");
        } catch (err) {
            console.error("Save to repo failed:", err);
        } finally {
            saving = false;
        }
    }

    function handleSaveLocal() {
        saveWorldLocal();
        flash("local");
    }

    function handleReset() {
        resetWorld();
    }

    const lightShapeOptions = [
        { label: "Sphere (3D)", value: "sphere" },
        { label: "Ellipsoid (3D)", value: "ellipsoid" },
        { label: "Ellipse (2D)", value: "ellipse" },
        { label: "Rectangle", value: "rectangle" }
    ];

    const qualityOptions = [
        { label: "Auto", value: "auto" }, { label: "Low", value: "low" },
        { label: "Medium", value: "medium" }, { label: "High", value: "high" }
    ];
    const profileOptions = [
        { label: "Spherical lens", value: 0 }, { label: "Liquid sheet", value: 1 },
        { label: "Vertical cylinder", value: 2 }, { label: "Horizontal cylinder", value: 3 },
        { label: "Soft bulge", value: 4 }, { label: "Saddle fold", value: 5 }
    ];
    const blendOptions = ["normal", "screen", "overlay", "soft-light", "plus-lighter"].map((value) => ({ label: value, value }));
    const shapeOptions = ["rectangle", "rounded", "pill", "ellipse"].map((value) => ({ label: value, value }));

    const sliders = [
        { section: "Colors" },
        { label: "Background top", key: "colors/bgTop", color: true },
        { label: "Background bottom", key: "colors/bgBottom", color: true },
        { label: "Fog color", key: "colors/fogColor", color: true },
        { label: "Caustic color", key: "colors/causticColor", color: true },
        { label: "Text primary", key: "colors/textPrimary", color: true },
        { label: "Text dim", key: "colors/textDim", color: true },

        { section: "Caustics" },
        { label: "Enabled", key: "caustics/enabled", bool: true },
        { label: "Stretch X", key: "caustics/stretchX", min: 0.1, max: 5.0, step: 0.01 },
        { label: "Stretch Y", key: "caustics/stretchY", min: 0.1, max: 5.0, step: 0.01 },
        { label: "Focused light intensity", key: "caustics/intensity", min: 0, max: 4, step: 0.01 },
        { label: "Speed", key: "caustics/speed", min: 0, max: 3, step: 0.01 },
        { label: "Surface wavelength scale", key: "caustics/scale", min: 0.25, max: 6, step: 0.01 },
        { label: "Cross-wave flow", key: "caustics/flow", min: 0, max: 4, step: 0.01 },
        { label: "Focus curve", key: "caustics/sharpness", min: 0.2, max: 8, step: 0.01 },
        { label: "Traveling swell strength", key: "caustics/pulseAmount", min: 0, max: 0.9, step: 0.01 },
        { label: "Swell crossing time (s)", key: "caustics/pulsePeriod", min: 3, max: 30, step: 0.5 },
        { label: "Surface normal strength", key: "caustics/normalStrength", min: 0.1, max: 4, step: 0.01 },
        { label: "Surface wave amplitude", key: "caustics/surfaceAmplitude", min: 0.1, max: 3, step: 0.01 },
        { label: "Virtual seabed depth", key: "caustics/seabedDepth", min: 0.5, max: 6, step: 0.01 },
        { label: "Water refraction index", key: "caustics/waterIor", min: 1.01, max: 1.6, step: 0.001 },
        { label: "Sun direction X", key: "caustics/sunX", min: -1, max: 1, step: 0.01 },
        { label: "Sun direction Y", key: "caustics/sunY", min: -1, max: 1, step: 0.01 },
        { label: "Sun disk size (deg)", key: "caustics/sunSize", min: 0.05, max: 3, step: 0.01 },
        { label: "Area-compression threshold", key: "caustics/focusThreshold", min: 0.2, max: 6, step: 0.01 },
        { label: "Area-compression range", key: "caustics/focusRange", min: 0.05, max: 6, step: 0.01 },
        { label: "Soft halo", key: "caustics/haloStrength", min: 0, max: 0.8, step: 0.01 },
        { label: "Water absorption", key: "caustics/absorption", min: 0, max: 1.5, step: 0.01 },

        { section: "Vehicle model" },
        { label: "Enabled", key: "vehicle/enabled", bool: true },
        { label: "Material color", key: "vehicle/color", color: true },
        { label: "Model scale", key: "vehicle/scale", min: 0.25, max: 2, step: 0.01 },
        { label: "Position X", key: "vehicle/positionX", min: -4, max: 4, step: 0.01 },
        { label: "Position Y", key: "vehicle/positionY", min: -4, max: 4, step: 0.01 },
        { label: "Position Z", key: "vehicle/positionZ", min: -4, max: 5, step: 0.01 },
        { label: "Rotation X", key: "vehicle/rotationX", min: -180, max: 180, step: 0.5 },
        { label: "Rotation Y", key: "vehicle/rotationY", min: -180, max: 180, step: 0.5 },
        { label: "Rotation Z", key: "vehicle/rotationZ", min: -180, max: 180, step: 0.5 },
        { label: "Water sway amount", key: "vehicle/swayAmount", min: 0, max: 0.3, step: 0.001 },
        { label: "Water sway speed", key: "vehicle/swaySpeed", min: 0, max: 3, step: 0.01 },
        { label: "Anchor spread", key: "vehicle/anchorSpread", min: 0.1, max: 3, step: 0.01 },
        { label: "Water coupling", key: "vehicle/waterCoupling", min: 0, max: 2, step: 0.01 },
        { label: "Motion damping", key: "vehicle/damping", min: 0.1, max: 4, step: 0.01 },
        { label: "Vertical heave", key: "vehicle/heave", min: 0, max: 2, step: 0.01 },
        { label: "Yaw drift", key: "vehicle/yawDrift", min: 0, max: 0.15, step: 0.001 },
        { label: "Roughness", key: "vehicle/roughness", min: 0, max: 1, step: 0.01 },
        { label: "Metalness", key: "vehicle/metalness", min: 0, max: 1, step: 0.01 },
        { label: "Clearcoat", key: "vehicle/clearcoat", min: 0, max: 1, step: 0.01 },
        { label: "Sun color", key: "vehicle/sunColor", color: true },
        { label: "Sun intensity", key: "vehicle/sunIntensity", min: 0, max: 10, step: 0.05 },
        { label: "Sun azimuth", key: "vehicle/sunAzimuth", min: -180, max: 180, step: 1 },
        { label: "Sun elevation", key: "vehicle/sunElevation", min: 5, max: 90, step: 1 },

        { section: "Camera" },
        { label: "Position X", key: "camera/positionX", min: -8, max: 8, step: 0.01 },
        { label: "Position Y", key: "camera/positionY", min: -8, max: 8, step: 0.01 },
        { label: "Position Z", key: "camera/positionZ", min: 0.25, max: 20, step: 0.01 },
        { label: "Rotation X", key: "camera/rotationX", min: -89, max: 89, step: 0.1 },
        { label: "Rotation Y", key: "camera/rotationY", min: -89, max: 89, step: 0.1 },
        { label: "Rotation Z", key: "camera/rotationZ", min: -180, max: 180, step: 0.1 },
        { label: "Zoom", key: "camera/zoom", min: 0.25, max: 4, step: 0.01 },
        { label: "Orthographic height", key: "camera/frustumHeight", min: 1, max: 10, step: 0.01 },
        { label: "Near plane", key: "camera/near", min: 0.01, max: 5, step: 0.01 },
        { label: "Far plane", key: "camera/far", min: 10, max: 150, step: 1 },

        { section: "Camera lens / perspective warp" },
        { label: "Enabled", key: "cameraLens/enabled", bool: true },
        { label: "Fisheye strength", key: "cameraLens/strength", min: -0.5, max: 1.5, step: 0.005, hint: "Positive values bow the view like a wide underwater lens; negative values pinch it." },
        { label: "Edge curvature", key: "cameraLens/cubicStrength", min: -0.25, max: 0.75, step: 0.005 },
        { label: "Lens zoom", key: "cameraLens/zoom", min: 0.6, max: 2.5, step: 0.01, hint: "Compensates for cropping introduced by the lens." },
        { label: "Lens center X", key: "cameraLens/centerX", min: -1, max: 1, step: 0.01 },
        { label: "Lens center Y", key: "cameraLens/centerY", min: -1, max: 1, step: 0.01 },

        { section: "WebGL render" },
        { label: "Pixel ratio cap", key: "render/pixelRatio", min: 0.5, max: 2, step: 0.05 },
        { label: "Tone exposure", key: "render/exposure", min: 0.2, max: 3, step: 0.01 },

        { section: "WebGL liquid post-process" },
        { label: "Enabled", key: "liquidFilter/enabled", bool: true },
        { label: "Strength", key: "liquidFilter/strength", min: 0, max: 0.5, step: 0.005 },
        { label: "Scale", key: "liquidFilter/scale", min: 0.5, max: 60, step: 0.5 },
        { label: "Speed", key: "liquidFilter/speed", min: 0, max: 5, step: 0.01 },
        { label: "Complexity", key: "liquidFilter/complexity", min: 1, max: 3, step: 0.1 },

        { section: "Fog" },
        { label: "Enabled", key: "fog/enabled", bool: true },
        { label: "Water density", key: "fog/density", min: 0, max: 1.5, step: 0.01 },
        { label: "Light scattering", key: "fog/scattering", min: 0, max: 2, step: 0.01 },
        { label: "Forward scattering", key: "fog/anisotropy", min: -0.85, max: 0.85, step: 0.01 },
        { label: "Depth variation", key: "fog/depthFalloff", min: 0, max: 1, step: 0.01 },
        { label: "Density noise scale", key: "fog/noiseScale", min: 0.1, max: 6, step: 0.01 },
        { label: "Density drift speed", key: "fog/noiseSpeed", min: 0, max: 2, step: 0.01 },

        { section: "Particles" },
        { label: "Enabled", key: "particles/enabled", bool: true },
        { label: "Count", key: "particles/count", min: 0, max: 160, step: 1 },
        { label: "Speed", key: "particles/speed", min: 0, max: 2, step: 0.01 },
        { label: "Size", key: "particles/size", min: 0.4, max: 5, step: 0.1 },
        { label: "Page-shake strength", key: "particles/shake", min: 0, max: 3, step: 0.05 },

        { section: "Glass" },
        { label: "Refraction thickness", key: "glass/refThickness", min: 10, max: 120, step: 1 },
        { label: "Refraction factor", key: "glass/refFactor", min: 1, max: 3, step: 0.01 },
        { label: "Dispersion R", key: "glass/dispersionR", min: -0.1, max: 0.1, step: 0.001 },
        { label: "Dispersion G", key: "glass/dispersionG", min: -0.1, max: 0.1, step: 0.001 },
        { label: "Dispersion B", key: "glass/dispersionB", min: -0.1, max: 0.1, step: 0.001 },
        { label: "Base dispersion", key: "glass/baseDispersion", min: 0, max: 20, step: 0.1 },
        { label: "Hover dispersion", key: "glass/hoverDispersion", min: 0, max: 20, step: 0.1 },
        { label: "Blur radius", key: "glass/blurRadius", min: 0, max: 60, step: 1 },
        { label: "Fresnel factor", key: "glass/fresnelFactor", min: 0, max: 2, step: 0.01 },
        { label: "Glare factor", key: "glass/glareFactor", min: 0, max: 2, step: 0.01 },
        { label: "Shine strength", key: "glass/shineStrength", min: 0, max: 1, step: 0.01 },
    ];

    const textSliders = [
        { section: "Slide 0 (Hero)" },
        { label: "Title", key: "text/s0Title", text: true },
        { label: "Title Size", key: "text/s0TitleSize", min: 1, max: 40, step: 0.1 },
        { label: "Title Spacing", key: "text/s0TitleSpacing", min: -0.5, max: 2, step: 0.01 },
        { label: "Gap to Subtitle", key: "text/s0Gap", min: 0, max: 10, step: 0.1 },
        { label: "Position X", key: "text/s0PosX", min: -100, max: 100, step: 1 },
        { label: "Position Y", key: "text/s0PosY", min: -100, max: 100, step: 1 },
        { label: "Subtitle", key: "text/s0Subtitle", text: true },
        { label: "Subtitle Size", key: "text/s0SubtitleSize", min: 0.1, max: 5, step: 0.05 },
        { label: "Subtitle Spacing", key: "text/s0SubtitleSpacing", min: -0.5, max: 1, step: 0.01 },

        { section: "Slide 1" },
        { label: "Text", key: "text/s1Text", textarea: true },
        { label: "Size", key: "text/s1Size", min: 1, max: 10, step: 0.1 },
        { label: "Spacing", key: "text/s1Spacing", min: -0.5, max: 1, step: 0.01 },
        { label: "Position X", key: "text/s1PosX", min: -100, max: 100, step: 1 },
        { label: "Position Y", key: "text/s1PosY", min: -100, max: 100, step: 1 },

        { section: "Slide 2" },
        { label: "Text", key: "text/s2Text", textarea: true },
        { label: "Size", key: "text/s2Size", min: 1, max: 10, step: 0.1 },
        { label: "Spacing", key: "text/s2Spacing", min: -0.5, max: 1, step: 0.01 },
        { label: "Position X", key: "text/s2PosX", min: -100, max: 100, step: 1 },
        { label: "Position Y", key: "text/s2PosY", min: -100, max: 100, step: 1 },

        { section: "Slide 3 · Background blur" },
        { label: "Edge blur (px)", key: "navGlass/blur", min: 0, max: 40, step: 1, hint: "Maximum blur intensity at the left and right screen edges." },
        { label: "Center blur ratio", key: "navGlass/blurBaseFactor", min: 0, max: 1, step: 0.05, hint: "Ratio of blur across the middle (0 = clear, 1 = same as edges)." },
        { label: "Edge blur width (%)", key: "navGlass/edgeFade", min: 5, max: 45, step: 1, hint: "Width percentage of the full-blur strip extending from each side." },
        { label: "Transition duration (ms)", key: "navGlass/blurTransitionMs", min: 0, max: 2000, step: 20, hint: "Fade-in ramp duration when entering Slide 3 (default 720ms)." },

        { section: "Slide 3 · Column lights" },
        { label: "Enabled", key: "columnLights/enabled", bool: true },
        { label: "Light shape", key: "columnLights/shape", select: lightShapeOptions },
        { label: "Object width (X)", key: "columnLights/sizeX", min: 0.02, max: 0.8, step: 0.01, hint: "Horizontal size or radius of the light shape." },
        { label: "Object height (Y)", key: "columnLights/sizeY", min: 0.02, max: 0.8, step: 0.01, hint: "Vertical size or radius (used for Ellipsoid, Ellipse, Rectangle)." },
        { label: "Vertical position", key: "columnLights/objectPosY", min: 0.2, max: 0.98, step: 0.01, hint: "Vertical position of the light shape along the column (0.0=bottom, 1.0=top)." },
        { label: "Light color", key: "columnLights/color", color: true },
        { label: "Idle glow", key: "columnLights/idleGlow", min: 0, max: 10, step: 0.1 },
        { label: "Hover brightness", key: "columnLights/hoverBrightness", min: 0, max: 40, step: 0.5 },
        { label: "Underwater spread", key: "columnLights/spread", min: 0, max: 0.8, step: 0.01, hint: "How much the refracted light diffuses before reaching the seabed." },
        { label: "Edge softness", key: "columnLights/edgeSoftness", min: 0.01, max: 0.25, step: 0.005, hint: "Feathering on the projected light volume." },
        { label: "Surface refraction", key: "columnLights/turbulence", min: 0, max: 1.5, step: 0.01, hint: "Animated bending caused by the ocean surface." },
        { label: "Seafloor pool", key: "columnLights/floorGlow", min: 0, max: 2, step: 0.01, hint: "Soft light footprint where the projection reaches the bottom." },
        { label: "Projection depth", key: "columnLights/coneLength", min: 0.3, max: 1.2, step: 0.01, hint: "Fraction of the visible water depth." },
        { label: "Top offset", key: "columnLights/topOffset", min: -1, max: 2, step: 0.05, hint: "World units above the top edge where beams start." },
        { label: "Penumbra", key: "columnLights/penumbra", min: 0, max: 1, step: 0.01, hint: "Softness of the spotlight pool edge." },
        { label: "Decay", key: "columnLights/decay", min: 0, max: 2, step: 0.05, hint: "Falloff with distance. 0 reaches forever." },
        { label: "Distance", key: "columnLights/distance", min: 0, max: 30, step: 0.5, hint: "Cutoff range. 0 means no cutoff." },
        { label: "Transition speed", key: "columnLights/transitionSpeed", min: 0.01, max: 0.3, step: 0.005, hint: "How fast lights answer hover." },
        { label: "Light gap", key: "columnLights/gap", min: -2, max: 2, step: 0.05, hint: "Spreads the three projected lights apart horizontally." },
        { label: "Offset X", key: "columnLights/offsetX", min: -4, max: 4, step: 0.05 },
        { label: "Offset Y", key: "columnLights/offsetY", min: -2, max: 2, step: 0.05 },
        { label: "Offset Z", key: "columnLights/offsetZ", min: -4, max: 4, step: 0.05, hint: "Toward or away from camera." },
        { label: "Rotation X", key: "columnLights/rotationX", min: -60, max: 60, step: 1 },
        { label: "Rotation Y", key: "columnLights/rotationY", min: -60, max: 60, step: 1 },
        { label: "Rotation Z", key: "columnLights/rotationZ", min: -60, max: 60, step: 1 },
        { label: "Show volume", key: "columnLights/showShaft", bool: true, hint: "Off leaves only the light cast into the scene." },
    ];

    const challengeSliders = [
        { section: "Challenges · Layout & Geometry" },
        { label: "Display count", key: "challenges/displayCount", min: 6, max: 8, step: 1, hint: "Number of custom precalculated challenge cells (6 to 8)." },
        { label: "Cell size (radius)", key: "challenges/maxRadius", min: 80, max: 320, step: 2, hint: "Outer radius / scale of the challenge cells." },
        { label: "Cell spacing", key: "challenges/spacing", min: 0.8, max: 1.5, step: 0.01, hint: "Distance multiplier between cell centers (lower = tighter Voronoi contact)." },
        { label: "Cell gap", key: "challenges/gap", min: 0, max: 50, step: 1, hint: "Distance between Voronoi cell boundaries." },
        { label: "Organic smoothness", key: "challenges/smoothness", min: 10, max: 120, step: 1, hint: "Corner roundness at Voronoi cell junctions." },
        { label: "Vertical offset (Y)", key: "challenges/offsetY", min: -1.0, max: 1.0, step: 0.01, hint: "Vertical placement offset on the sea floor." },
        { label: "Horizontal offset (X)", key: "challenges/offsetX", min: -1.5, max: 1.5, step: 0.01, hint: "Horizontal placement offset on the sea floor." },
        { section: "Challenges · 3D Seabed Placement" },
        { label: "Position X", key: "challenges/layerPositionX", min: -5, max: 5, step: 0.05 },
        { label: "Position Y", key: "challenges/layerPositionY", min: -5, max: 5, step: 0.05 },
        { label: "Position Z", key: "challenges/layerPositionZ", min: -8, max: 4, step: 0.05, hint: "Moves the cells toward or away from the camera." },
        { label: "Tilt X", key: "challenges/layerRotationX", min: -89, max: 89, step: 1, hint: "Tilts the layer down onto the seabed." },
        { label: "Tilt Y", key: "challenges/layerRotationY", min: -89, max: 89, step: 1 },
        { label: "Rotation Z", key: "challenges/layerRotationZ", min: -180, max: 180, step: 1 },
        { label: "Scale X", key: "challenges/layerScaleX", min: 0.25, max: 3, step: 0.01 },
        { label: "Scale Y", key: "challenges/layerScaleY", min: 0.25, max: 3, step: 0.01 },

        { section: "Challenges · Illumination & Color" },
        { label: "Image brightness", key: "challenges/brightness", min: 0.5, max: 4.0, step: 0.05, hint: "Exposure and brightness of the thumbnail images." },
        { label: "Contrast", key: "challenges/contrast", min: 0.5, max: 2.5, step: 0.02, hint: "Image contrast curve." },
        { label: "Saturation", key: "challenges/saturation", min: 0.0, max: 3.0, step: 0.05, hint: "Color saturation." },
        { label: "Ambient glow", key: "challenges/ambient", min: 0.0, max: 1.0, step: 0.01, hint: "Subtle backlight ambient illumination on cells." },
        { label: "Underwater fog blend", key: "challenges/fogBlend", min: 0.0, max: 1.0, step: 0.01, hint: "How much dark water fog dims the cell (0=clear backlit, 1=fully submerged)." },
        { label: "Theme tint strength", key: "challenges/tintStrength", min: 0.0, max: 1.0, step: 0.02, hint: "Strength of the challenge class tint color." },

        { section: "Challenges · Caustics" },
        { label: "Enabled", key: "challenges/causticEnabled", bool: true },
        { label: "Color", key: "challenges/causticColor", color: true },
        { label: "Caustic intensity", key: "challenges/causticIntensity", min: 0.0, max: 4.0, step: 0.05, hint: "Brightness of animated water surface caustics rippling on cells." },
        { label: "Stretch X", key: "challenges/causticStretchX", min: 0.1, max: 5, step: 0.01 },
        { label: "Stretch Y", key: "challenges/causticStretchY", min: 0.1, max: 5, step: 0.01 },
        { label: "Speed", key: "challenges/causticSpeed", min: 0, max: 3, step: 0.01 },
        { label: "Pattern scale", key: "challenges/causticScale", min: 0.25, max: 6, step: 0.01 },
        { label: "Cross-wave flow", key: "challenges/causticFlow", min: 0, max: 4, step: 0.01 },
        { label: "Focus sharpness", key: "challenges/causticSharpness", min: 0.2, max: 8, step: 0.01 },
        { label: "Pulse amount", key: "challenges/causticPulseAmount", min: 0, max: 0.9, step: 0.01 },
        { label: "Pulse period", key: "challenges/causticPulsePeriod", min: 3, max: 30, step: 0.5 },
        { label: "Normal strength", key: "challenges/causticNormalStrength", min: 0.1, max: 4, step: 0.01 },
        { label: "Surface amplitude", key: "challenges/causticSurfaceAmplitude", min: 0.1, max: 3, step: 0.01 },
        { label: "Projection depth", key: "challenges/causticDepth", min: 0.5, max: 8, step: 0.01 },
        { label: "Water IOR", key: "challenges/causticWaterIor", min: 1.01, max: 1.6, step: 0.001 },
        { label: "Sun X", key: "challenges/causticSunX", min: -1, max: 1, step: 0.01 },
        { label: "Sun Y", key: "challenges/causticSunY", min: -1, max: 1, step: 0.01 },
        { label: "Sun size", key: "challenges/causticSunSize", min: 0.05, max: 3, step: 0.01 },
        { label: "Focus threshold", key: "challenges/causticFocusThreshold", min: 0.2, max: 6, step: 0.01 },
        { label: "Focus range", key: "challenges/causticFocusRange", min: 0.05, max: 6, step: 0.01 },
        { label: "Soft halo", key: "challenges/causticHaloStrength", min: 0, max: 0.8, step: 0.01 },
        { label: "Absorption", key: "challenges/causticAbsorption", min: 0, max: 1.5, step: 0.01 },

        { section: "Challenges · Border Rim & Hover" },
        { label: "Rim width", key: "challenges/rimWidth", min: 0.02, max: 0.3, step: 0.005, hint: "Thickness of the glowing outer porthole rim." },
        { label: "Rim intensity", key: "challenges/rimIntensity", min: 0.0, max: 3.0, step: 0.05, hint: "Base brightness of the border rim." },
        { label: "Hover glow", key: "challenges/hoverGlow", min: 0.0, max: 3.0, step: 0.05, hint: "Additional rim radiance when cell is hovered." },
        { label: "Hover scale", key: "challenges/hoverScale", min: 1.0, max: 1.25, step: 0.01, hint: "Scale expansion multiplier on mouse hover." },
        { label: "Edge softness", key: "challenges/edgeSoftness", min: 0.005, max: 0.1, step: 0.005, hint: "Feathering and anti-aliasing of the circular cell edge." },
        { label: "Disc opacity", key: "challenges/discOpacity", min: 0.1, max: 1.0, step: 0.01, hint: "Overall alpha opacity of the challenge discs." },
    ];

    const glassControls = [
        { section: "Hero · layout & performance" },
        { label: "Layer opacity", key: "heroGlass/opacity", min: 0, max: 1, step: 0.01 },
        { label: "Blend mode", key: "heroGlass/blendMode", select: blendOptions },
        { label: "Logo width factor", key: "heroGlass/logoWidthFactor", min: 1, max: 12, step: 0.05 },
        { label: "Maximum width (vw)", key: "heroGlass/logoMaxWidthVw", min: 20, max: 100, step: 1 },
        { label: "Shadow Y", key: "heroGlass/shadowY", min: -40, max: 80, step: 1 },
        { label: "Shadow blur", key: "heroGlass/shadowBlur", min: 0, max: 100, step: 1 },
        { label: "Shadow opacity", key: "heroGlass/shadowOpacity", min: 0, max: 1, step: 0.01 },
        { label: "Render quality", key: "heroGlass/quality", select: qualityOptions },
        { label: "Pixel budget", key: "heroGlass/pixelBudget", min: 100000, max: 2400000, step: 50000 },
        { section: "Hero · glass surface" },
        { label: "Surface profile", key: "heroGlass/surfaceProfile", select: profileOptions, numeric: true },
        { label: "Surface frequency", key: "heroGlass/surfaceFrequency", min: 0.05, max: 6, step: 0.01 },
        { label: "Surface amplitude", key: "heroGlass/surfaceAmplitude", min: 0, max: 12, step: 0.05 },
        { label: "Surface speed", key: "heroGlass/surfaceSpeed", min: 0, max: 2, step: 0.005 },
        { label: "Edge refraction", key: "heroGlass/edgeRefraction", min: 0, max: 2, step: 0.01 },
        { label: "Border shape", key: "heroGlass/borderShape", select: shapeOptions },
        { label: "Border radius", key: "heroGlass/borderRadius", min: 0, max: 160, step: 1 },
        { label: "Border thickness", key: "heroGlass/borderThickness", min: 0, max: 1, step: 0.01 },
        { label: "Border softness", key: "heroGlass/borderSoftness", min: 0.001, max: 1, step: 0.01 },
        { section: "Hero · refraction & color" },
        { label: "Refraction thickness", key: "heroGlass/refThickness", min: 0, max: 180, step: 1 },
        { label: "Refraction factor", key: "heroGlass/refFactor", min: 1, max: 3, step: 0.01 },
        { label: "Dispersion red", key: "heroGlass/dispersionR", min: -0.15, max: 0.15, step: 0.001 },
        { label: "Dispersion green", key: "heroGlass/dispersionG", min: -0.15, max: 0.15, step: 0.001 },
        { label: "Dispersion blue", key: "heroGlass/dispersionB", min: -0.15, max: 0.15, step: 0.001 },
        { label: "Base dispersion", key: "heroGlass/baseDispersion", min: 0, max: 20, step: 0.05 },
        { label: "Hover dispersion", key: "heroGlass/hoverDispersion", min: 0, max: 20, step: 0.05 },
        { label: "Blur radius", key: "heroGlass/blurRadius", min: 0, max: 60, step: 1 },
        { label: "Tint color", key: "heroGlass/tintColor", vectorColor: true },
        { label: "Tint opacity", key: "heroGlass/tintAlpha", min: 0, max: 1, step: 0.01 },
        { section: "Hero · reflections & light" },
        { label: "Fresnel factor", key: "heroGlass/fresnelFactor", min: 0, max: 2, step: 0.01 },
        { label: "Fresnel range", key: "heroGlass/fresnelRange", min: 1, max: 180, step: 1 },
        { label: "Fresnel hardness", key: "heroGlass/fresnelHardness", min: 0, max: 1, step: 0.01 },
        { label: "Glare factor", key: "heroGlass/glareFactor", min: 0, max: 2, step: 0.01 },
        { label: "Glare angle", key: "heroGlass/glareAngle", min: -3.142, max: 3.142, step: 0.01 },
        { label: "Glare convergence", key: "heroGlass/glareConvergence", min: 0, max: 1, step: 0.01 },
        { label: "Glare range", key: "heroGlass/glareRange", min: 1, max: 180, step: 1 },
        { label: "Glare hardness", key: "heroGlass/glareHardness", min: 0, max: 1, step: 0.01 },
        { label: "Shine strength", key: "heroGlass/shineStrength", min: 0, max: 2, step: 0.01 },
        { label: "Lighting intensity", key: "heroGlass/lightingIntensity", min: 0, max: 2, step: 0.01 },
        { section: "Hero · source gradient" },
        { label: "Top color", key: "heroGlass/sourceTopColor", color: true },
        { label: "Middle color", key: "heroGlass/sourceMiddleColor", color: true },
        { label: "Bottom color", key: "heroGlass/sourceBottomColor", color: true },
        { label: "Highlight color", key: "heroGlass/sourceHighlightColor", color: true },
        { label: "Highlight X", key: "heroGlass/sourceHighlightX", min: 0, max: 100, step: 1 },
        { label: "Highlight Y", key: "heroGlass/sourceHighlightY", min: 0, max: 100, step: 1 },
        { label: "Highlight radius", key: "heroGlass/sourceHighlightRadius", min: 1, max: 200, step: 1 },
        { label: "Highlight opacity", key: "heroGlass/sourceHighlightOpacity", min: 0, max: 1, step: 0.01 },
        { section: "Hero · animated sun" },
        { label: "Enabled", key: "heroGlass/textSunEnabled", bool: true },
        { label: "Color", key: "heroGlass/textSunColor", vectorColor: true },
        { label: "Intensity", key: "heroGlass/textSunIntensity", min: 0, max: 2, step: 0.01 },
        { label: "Angle", key: "heroGlass/textSunAngle", min: -3.142, max: 3.142, step: 0.01 },
        { label: "Position", key: "heroGlass/textSunPosition", min: 0, max: 1, step: 0.01 },
        { label: "Width", key: "heroGlass/textSunWidth", min: 0.005, max: 1, step: 0.005 },
        { label: "Speed", key: "heroGlass/textSunSpeed", min: -2, max: 2, step: 0.01 },
    ];

    function rgbArrayToHex(value) {
        if (!Array.isArray(value)) return "#ffffff";
        return `#${value.slice(0, 3).map((channel) => Math.round(Math.max(0, Math.min(1, channel)) * 255).toString(16).padStart(2, "0")).join("")}`;
    }

    function writeVectorColor(path, hex) {
        const current = readPath(path);
        const rgb = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
        writePath(path, [...rgb, Array.isArray(current) && current.length > 3 ? current[3] : 1]);
    }

    function groupControls(controls) {
        const groups = [];
        let group = null;
        for (const control of controls) {
            if (control.section) {
                group = { title: control.section, controls: [] };
                groups.push(group);
            } else if (group) {
                group.controls.push(control);
            }
        }
        return groups;
    }

    const currentControls = $derived(
        activeTab === "world"
            ? sliders
            : activeTab === "slides"
              ? textSliders
              : activeTab === "glass"
                ? glassControls
                : challengeSliders
    );
    const visibleGroups = $derived.by(() => {
        const query = search.trim().toLowerCase();
        return groupControls(currentControls).map((group) => ({
            ...group,
            controls: query
                ? group.controls.filter((control) => `${group.title} ${control.label} ${control.key}`.toLowerCase().includes(query))
                : group.controls
        })).filter((group) => group.controls.length > 0);
    });

    function readPath(path) {
        const [group, key] = path.split("/");
        if (uiState.editMode === "mobile") {
            if (world.mobile && world.mobile[group] && key in world.mobile[group]) {
                return world.mobile[group][key];
            }
        }
        return world[group][key];
    }

    function writePath(path, value) {
        const [group, key] = path.split("/");
        if (uiState.editMode === "mobile") {
            if (!world.mobile) world.mobile = {};
            if (!world.mobile[group]) world.mobile[group] = {};
            world.mobile[group][key] = value;
            return;
        }
        world[group][key] = value;
    }
</script>

<button
    class="toolbox-trigger"
    class:active={isOpen}
    aria-label="World settings toolbox"
    onclick={(e) => {
        e.stopPropagation();
        isOpen = !isOpen;
    }}
>
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
        <path d="M12 3l7 4v5c0 4-3 7-7 9-4-2-7-5-7-9V7z" />
        <path d="M12 8.5v4M10.2 10.2l3.6 1.6" stroke-linecap="round" />
    </svg>
</button>

{#if isOpen}
    <div class="toolbox" transition:fade={{ duration: 220 }}>
        <div class="toolbox-header">
            <div class="toolbox-tabs">
                <input type="radio" id="tab-world" name="tab-group" value="world" bind:group={activeTab} class="sr-only" />
                <label for="tab-world" class="tab-btn" class:active={activeTab === 'world'}>World</label>

                <input type="radio" id="tab-slides" name="tab-group" value="slides" bind:group={activeTab} class="sr-only" />
                <label for="tab-slides" class="tab-btn" class:active={activeTab === 'slides'}>Slides</label>

                <input type="radio" id="tab-glass" name="tab-group" value="glass" bind:group={activeTab} class="sr-only" />
                <label for="tab-glass" class="tab-btn" class:active={activeTab === 'glass'}>Glass</label>

                <input type="radio" id="tab-challenges" name="tab-group" value="challenges" bind:group={activeTab} class="sr-only" />
                <label for="tab-challenges" class="tab-btn" class:active={activeTab === 'challenges'}>Challenges</label>
            </div>
            <div class="toolbox-mode">
                <input type="radio" id="mode-desktop" name="mode-group" value="desktop" checked={uiState.editMode === "desktop"} onchange={() => (uiState.editMode = "desktop")} class="sr-only" aria-label="Edit desktop settings" />
                <label for="mode-desktop" class="mode-btn" class:active={uiState.editMode === 'desktop'} title="Edit desktop settings">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
                </label>

                <input type="radio" id="mode-mobile" name="mode-group" value="mobile" checked={uiState.editMode === "mobile"} onchange={() => (uiState.editMode = "mobile")} class="sr-only" aria-label="Edit mobile settings" />
                <label for="mode-mobile" class="mode-btn" class:active={uiState.editMode === 'mobile'} title="Edit mobile settings">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>
                </label>
            </div>
            <button class="toolbox-action" onclick={handleReset}>Reset</button>
        </div>

        <div class="toolbox-body">
            <div class="toolbox-search">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg>
                <input type="search" placeholder="Find a setting…" bind:value={search} aria-label="Find a toolbox setting" />
                {#if search}<button aria-label="Clear search" onclick={() => (search = "")}>×</button>{/if}
            </div>
            {#snippet controlItem(control)}
                {#if control.section}
                    <div class="toolbox-section">{control.section}</div>
                {:else if control.bool}
                    <div class="toggle-row">
                        <label for={control.key}>{control.label}</label>
                        <input type="checkbox" id={control.key} bind:checked={() => readPath(control.key), (v) => writePath(control.key, v)} />
                    </div>
                {:else if control.color}
                    <div class="color-row">
                        <label for={control.key}>{control.label}</label>
                        <span class="color-input-wrap">
                            <input
                                type="color"
                                id={control.key}
                                bind:value={() => readPath(control.key), (v) => writePath(control.key, v)}
                            />
                            <span class="color-hex">{readPath(control.key)}</span>
                        </span>
                    </div>
                {:else if control.vectorColor}
                    <div class="color-row">
                        <label for={control.key}>{control.label}</label>
                        <span class="color-input-wrap">
                            <input type="color" id={control.key} value={rgbArrayToHex(readPath(control.key))} oninput={(event) => writeVectorColor(control.key, event.currentTarget.value)} />
                            <span class="color-hex">{rgbArrayToHex(readPath(control.key))}</span>
                        </span>
                    </div>
                {:else if control.select}
                    <div class="select-row">
                        <label for={control.key}>{control.label}</label>
                        <select id={control.key} value={readPath(control.key)} onchange={(event) => writePath(control.key, control.numeric ? Number(event.currentTarget.value) : event.currentTarget.value)}>
                            {#each control.select as option}<option value={option.value}>{option.label}</option>{/each}
                        </select>
                    </div>
                {:else if control.text}
                    <div class="text-row">
                        <label for={control.key}>{control.label}</label>
                        <input type="text" id={control.key} bind:value={() => readPath(control.key), (v) => writePath(control.key, v)} />
                    </div>
                {:else if control.textarea}
                    <div class="textarea-row">
                        <label for={control.key}>{control.label}</label>
                        <textarea id={control.key} bind:value={() => readPath(control.key), (v) => writePath(control.key, v)}></textarea>
                    </div>
                {:else}
                    <div class="control-row">
                        <div class="label-row">
                            <label for={control.key}>{control.label}</label>
                            <input
                                type="number"
                                class="value-input"
                                min={control.min}
                                max={control.max}
                                step={control.step}
                                bind:value={() => readPath(control.key), (v) => writePath(control.key, Number(v))}
                            />
                        </div>
                        <input
                            type="range"
                            id={control.key}
                            min={control.min}
                            max={control.max}
                            step={control.step}
                            bind:value={() => readPath(control.key), (v) => writePath(control.key, Number(v))}
                        />
                    </div>
                {/if}
            {/snippet}

            {#each visibleGroups as group, index}
                <details class="toolbox-group" open={Boolean(search) || (activeTab === "glass" && index === 0)}>
                    <summary><span>{group.title}</span><small>{group.controls.length}</small></summary>
                    <div class="toolbox-group-controls">
                        {#each group.controls as control}{@render controlItem(control)}{/each}
                    </div>
                </details>
            {:else}
                <p class="toolbox-empty">No settings match “{search}”.</p>
            {/each}
        </div>

        <div class="toolbox-actions">
            <button class="toolbox-btn" onclick={handleSaveLocal}>
                {savedLocal ? "Saved locally ✓" : "Save locally"}
            </button>
            <button class="toolbox-btn" onclick={handleSaveRepo} disabled={saving}>
                {saving ? "Saving…" : savedRepo ? "Saved to repo ✓" : "Save to repo"}
            </button>
        </div>
    </div>
{/if}

<style>
    .toolbox-trigger {
        position: fixed;
        right: 22px;
        top: 22px;
        z-index: 99999;
        pointer-events: auto;
        width: 42px;
        height: 42px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.06);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(255, 255, 255, 0.14);
        color: var(--argo-text-dim, rgba(255, 255, 255, 0.7));
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 280ms ease;
    }

    .toolbox-trigger:hover,
    .toolbox-trigger.active {
        background: rgba(255, 255, 255, 0.14);
        color: var(--argo-text, #fff);
    }

    .toolbox-trigger.active {
        transform: rotate(90deg);
    }

    .toolbox {
        position: fixed;
        right: 22px;
        top: 76px;
        z-index: 99998;
        pointer-events: auto;
        width: 390px;
        max-height: calc(100vh - 96px);
        display: flex;
        flex-direction: column;
        background: rgba(6, 14, 24, 0.82);
        backdrop-filter: blur(24px) saturate(160%);
        -webkit-backdrop-filter: blur(24px) saturate(160%);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 18px;
        color: #fff;
        box-shadow: 0 18px 60px rgba(0, 0, 0, 0.65);
        overflow: hidden;
    }

    .toolbox-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0.75rem;
        background: #09101c;
        border-bottom: 1px solid #1a2538;
        gap: 0.5rem;
    }

    .toolbox-tabs {
        display: flex;
        gap: 0.25rem;
        background: #121a28;
        padding: 0.25rem;
        border-radius: 6px;
    }

    .toolbox-mode {
        display: flex;
        gap: 0.25rem;
        background: #121a28;
        padding: 0.25rem;
        border-radius: 6px;
        margin-left: auto;
    }

    .mode-btn {
        padding: 0.35rem 0.6rem;
        font-size: 0.75rem;
        border-radius: 4px;
        color: #8fa3b8;
        cursor: pointer;
        transition: all 150ms ease;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .mode-btn:hover {
        color: #fff;
    }

    .mode-btn.active {
        background: #2a3a54;
        color: #fff;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
    }

    .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
    }

    .tab-btn {
        background: transparent;
        border: none;
        color: var(--argo-text-dim, #8fa3b8);
        font-family: var(--argo-display, "Syne", sans-serif);
        font-weight: 700;
        font-size: 0.7rem;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        padding: 0.28rem 0.38rem;
        border-radius: 4px;
        cursor: pointer;
        transition: color 200ms ease;
    }

    .tab-btn:hover {
        color: rgba(255, 255, 255, 0.8);
    }

    .tab-btn.active {
        color: var(--argo-text, #fff);
        background: #2a3a54;
    }

    .toolbox-action {
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: var(--argo-text-dim, #8fa3b8);
        padding: 4px 12px;
        border-radius: 999px;
        font-size: 0.7rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        cursor: pointer;
        transition: all 200ms ease;
    }

    .toolbox-action:hover {
        background: rgba(255, 255, 255, 0.14);
        color: #fff;
    }

    .toolbox-body {
        overflow-y: auto;
        padding: 6px 16px 10px;
        scrollbar-width: thin;
        scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
    }

    .toolbox-search {
        position: sticky;
        top: 0;
        z-index: 4;
        display: grid;
        grid-template-columns: auto 1fr auto;
        align-items: center;
        gap: 8px;
        margin: 0 -10px 8px;
        padding: 10px;
        color: rgba(255,255,255,0.45);
        background: rgba(6, 14, 24, 0.96);
        border-bottom: 1px solid rgba(255,255,255,0.08);
    }

    .toolbox-search input {
        min-width: 0;
        border: 0;
        outline: 0;
        background: transparent;
        color: #fff;
        font: 0.76rem inherit;
    }

    .toolbox-search input::placeholder { color: rgba(255,255,255,0.38); }
    .toolbox-search button {
        border: 0;
        background: transparent;
        color: rgba(255,255,255,0.62);
        font-size: 1.1rem;
        cursor: pointer;
    }

    .toolbox-group {
        border-bottom: 1px solid rgba(255,255,255,0.07);
    }

    .toolbox-group summary {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 11px 2px;
        color: rgba(255,255,255,0.66);
        font-family: var(--argo-display, "Syne", sans-serif);
        font-size: 0.66rem;
        font-weight: 700;
        letter-spacing: 0.11em;
        text-transform: uppercase;
        cursor: pointer;
        list-style: none;
    }

    .toolbox-group summary::-webkit-details-marker { display: none; }
    .toolbox-group summary::before { content: "›"; transition: transform 160ms ease; }
    .toolbox-group[open] summary::before { transform: rotate(90deg); }
    .toolbox-group summary span { flex: 1; }
    .toolbox-group summary small {
        padding: 2px 6px;
        border-radius: 99px;
        background: rgba(255,255,255,0.07);
        color: rgba(255,255,255,0.42);
        font-size: 0.62rem;
        letter-spacing: 0;
    }

    .toolbox-group-controls { padding: 2px 4px 9px 18px; }
    .toolbox-empty { color: rgba(255,255,255,0.5); font-size: 0.76rem; text-align: center; padding: 28px 8px; }

    .toolbox-section {
        font-family: var(--argo-display, "Syne", sans-serif);
        font-size: 0.62rem;
        font-weight: 700;
        letter-spacing: 0.22em;
        text-transform: uppercase;
        color: rgba(255, 255, 255, 0.35);
        margin: 16px 0 8px;
        padding-top: 10px;
        border-top: 1px solid rgba(255, 255, 255, 0.06);
    }

    .control-row {
        margin-bottom: 10px;
    }

    .label-row {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        margin-bottom: 4px;
    }

    .label-row label {
        font-size: 0.76rem;
        color: rgba(255, 255, 255, 0.82);
    }

    .label-row .value-input {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 4px;
        color: #fff;
        font-family: inherit;
        font-size: 0.75rem;
        padding: 0.15rem 0.3rem;
        width: 60px;
        text-align: right;
    }

    .value-input:focus {
        outline: none;
        border-color: rgba(255, 255, 255, 0.3);
    }

    .value-input::-webkit-outer-spin-button,
    .value-input::-webkit-inner-spin-button {
        -webkit-appearance: none;
        margin: 0;
    }

    .value-input[type=number] {
        -moz-appearance: textfield;
    }

    input[type="range"] {
        width: 100%;
        appearance: none;
        -webkit-appearance: none;
        height: 3px;
        border-radius: 2px;
        background: rgba(255, 255, 255, 0.16);
        outline: none;
        cursor: pointer;
    }

    input[type="range"]::-webkit-slider-thumb {
        -webkit-appearance: none;
        width: 13px;
        height: 13px;
        border-radius: 50%;
        background: #fff;
        border: none;
        box-shadow: 0 0 8px rgba(255, 255, 255, 0.35);
    }

    .color-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;
    }

    .toggle-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 10px;
        font-size: 0.76rem;
        color: rgba(255, 255, 255, 0.82);
    }

    .toggle-row input { accent-color: #9ecbff; }

    .select-row {
        display: grid;
        grid-template-columns: 1fr minmax(120px, 46%);
        align-items: center;
        gap: 10px;
        margin-bottom: 10px;
        font-size: 0.76rem;
        color: rgba(255,255,255,0.82);
    }

    .select-row select {
        min-width: 0;
        padding: 6px 7px;
        border: 1px solid rgba(255,255,255,0.12);
        border-radius: 6px;
        background: #111c2b;
        color: #fff;
        font: inherit;
    }

    .color-row label {
        font-size: 0.76rem;
        color: rgba(255, 255, 255, 0.82);
    }

    .color-input-wrap {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .color-input-wrap input[type="color"] {
        width: 26px;
        height: 26px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        border-radius: 50%;
        background: transparent;
        padding: 0;
        cursor: pointer;
    }

    .color-hex {
        font-size: 0.68rem;
        color: rgba(255, 255, 255, 0.45);
        font-variant-numeric: tabular-nums;
    }

    .text-row, .textarea-row {
        margin-bottom: 12px;
    }

    .text-row label, .textarea-row label {
        display: block;
        font-size: 0.76rem;
        color: rgba(255, 255, 255, 0.82);
        margin-bottom: 6px;
    }

    .text-row input, .textarea-row textarea {
        width: 100%;
        box-sizing: border-box;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.16);
        color: #fff;
        padding: 6px 8px;
        border-radius: 6px;
        font-family: inherit;
        font-size: 0.76rem;
    }

    .textarea-row textarea {
        resize: vertical;
        min-height: 60px;
    }

    .toolbox-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        padding: 12px 16px 14px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
    }

    .toolbox-btn {
        background: rgba(255, 255, 255, 0.07);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #fff;
        padding: 9px 10px;
        border-radius: 10px;
        font-size: 0.74rem;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        cursor: pointer;
        transition: all 200ms ease;
        white-space: nowrap;
    }

    .toolbox-btn:hover {
        background: rgba(255, 255, 255, 0.15);
    }

    .toolbox-btn:disabled {
        opacity: 0.5;
        cursor: default;
    }

    @media (max-width: 700px) {
        .toolbox {
            right: 10px;
            top: 68px;
            width: min(370px, calc(100vw - 20px));
            max-height: calc(100svh - 78px);
        }
        .toolbox-header { flex-wrap: wrap; }
        .toolbox-tabs { order: 1; }
        .toolbox-mode { order: 2; }
        .toolbox-action { order: 3; }
    }
</style>
