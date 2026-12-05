import saved from "@/lib/argo/world.default.json";
import { color, section, select, slider, toggle } from "@/lib/toolbox/schema";
import { createSettings } from "@/lib/toolbox/settings";
import { createGrade } from "@/lib/toolbox/shared";

/**
 * Every visual parameter of the ARGO world and its four pages. The defaults
 * are the desktop values saved in `world.default.json`, so retuning that file
 * retunes the site. Controls after an "added" comment are new in this port
 * and default to what was hard-coded.
 *
 * Phones and tablets start from the same tuned world. The file's `mobile`
 * block predates that tuning (a top-down hull that overflows the screen over
 * a pale floor the text cannot be read on), so it is offered as the
 * "Saved mobile set" preset instead of being the default; only its particle
 * count and text sizes are used as phone defaults.
 */
const d = saved;
const m = saved.mobile;

/** The two openings he wrote for slide 1. */
export const STATEMENTS = { "desktop copy": d.text.s1Text, "mobile copy": m.text.s1Text } as const;

export const argoSettings = createSettings(
  "argo",
  {
    // ── World ──
    colors: section(
      "Colors",
      {
        bgTop: color("Background top", d.colors.bgTop),
        bgBottom: color("Background bottom", d.colors.bgBottom),
        fogColor: color("Fog color", d.colors.fogColor),
        causticColor: color("Caustic color", d.colors.causticColor),
        textPrimary: color("Text primary", d.colors.textPrimary),
        textDim: color("Text dim", d.colors.textDim),
      },
      "World",
    ),
    caustics: section(
      "Caustics",
      {
        enabled: toggle("Enabled", d.caustics.enabled),
        stretchX: slider("Stretch X", d.caustics.stretchX, 0.1, 5, 0.01),
        stretchY: slider("Stretch Y", d.caustics.stretchY, 0.1, 5, 0.01),
        intensity: slider("Focused light intensity", d.caustics.intensity, 0, 4, 0.01),
        speed: slider("Speed", d.caustics.speed, 0, 3, 0.01),
        scale: slider("Surface wavelength scale", d.caustics.scale, 0.25, 6, 0.01),
        flow: slider("Cross-wave flow", d.caustics.flow, 0, 4, 0.01),
        sharpness: slider("Focus curve", d.caustics.sharpness, 0.2, 8, 0.01),
        pulseAmount: slider("Traveling swell strength", d.caustics.pulseAmount, 0, 0.9, 0.01),
        pulsePeriod: slider("Swell crossing time (s)", d.caustics.pulsePeriod, 3, 30, 0.5),
        normalStrength: slider("Surface normal strength", d.caustics.normalStrength, 0.1, 4, 0.01),
        surfaceAmplitude: slider("Surface wave amplitude", d.caustics.surfaceAmplitude, 0.1, 3, 0.01),
        seabedDepth: slider("Virtual seabed depth", d.caustics.seabedDepth, 0.5, 6, 0.01),
        waterIor: slider("Water refraction index", d.caustics.waterIor, 1.01, 1.6, 0.001),
        sunX: slider("Sun direction X", d.caustics.sunX, -1, 1, 0.01),
        sunY: slider("Sun direction Y", d.caustics.sunY, -1, 1, 0.01),
        sunSize: slider("Sun disk size (deg)", d.caustics.sunSize, 0.05, 3, 0.01),
        focusThreshold: slider("Area-compression threshold", d.caustics.focusThreshold, 0.2, 6, 0.01),
        focusRange: slider("Area-compression range", d.caustics.focusRange, 0.05, 6, 0.01),
        haloStrength: slider("Soft halo", d.caustics.haloStrength, 0, 0.8, 0.01),
        absorption: slider("Water absorption", d.caustics.absorption, 0, 1.5, 0.01),
      },
      "World",
    ),
    fog: section(
      "Fog",
      {
        enabled: toggle("Enabled", d.fog.enabled),
        density: slider("Water density", d.fog.density, 0, 1.5, 0.01),
        scattering: slider("Light scattering", d.fog.scattering, 0, 2, 0.01),
        anisotropy: slider("Forward scattering", d.fog.anisotropy, -0.85, 0.85, 0.01),
        depthFalloff: slider("Depth variation", d.fog.depthFalloff, 0, 1, 0.01),
        noiseScale: slider("Density noise scale", d.fog.noiseScale, 0.1, 6, 0.01),
        noiseSpeed: slider("Density drift speed", d.fog.noiseSpeed, 0, 2, 0.01),
      },
      "World",
    ),
    particles: section(
      "Particles",
      {
        enabled: toggle("Enabled", d.particles.enabled),
        count: slider("Count", d.particles.count, 0, 160, 1, m.particles.count),
        speed: slider("Speed", d.particles.speed, 0, 2, 0.01),
        size: slider("Size", d.particles.size, 0.4, 5, 0.1),
        shake: slider("Page-shake strength", d.particles.shake, 0, 3, 0.05),
        // added
        shakeAttack: slider("Page-shake onset", 0.18, 0.02, 1, 0.01),
        shakeDecay: slider("Page-shake settle", 0.94, 0.8, 0.99, 0.005),
      },
      "World",
    ),
    liquidFilter: section(
      "Liquid post-process",
      {
        enabled: toggle("Enabled", d.liquidFilter.enabled),
        strength: slider("Strength", d.liquidFilter.strength, 0, 0.5, 0.005),
        scale: slider("Scale", d.liquidFilter.scale, 0.5, 60, 0.5),
        speed: slider("Speed", d.liquidFilter.speed, 0, 5, 0.01),
        complexity: slider("Complexity", d.liquidFilter.complexity, 1, 3, 0.1),
      },
      "World",
    ),
    camera: section(
      "Camera",
      {
        positionX: slider("Position X", d.camera.positionX, -8, 8, 0.01),
        positionY: slider("Position Y", d.camera.positionY, -8, 8, 0.01),
        positionZ: slider("Position Z", d.camera.positionZ, 0.25, 20, 0.01),
        rotationX: slider("Rotation X", d.camera.rotationX, -89, 89, 0.1),
        rotationY: slider("Rotation Y", d.camera.rotationY, -89, 89, 0.1),
        rotationZ: slider("Rotation Z", d.camera.rotationZ, -180, 180, 0.1),
        zoom: slider("Zoom", d.camera.zoom, 0.25, 4, 0.01),
        frustumHeight: slider("Orthographic height", d.camera.frustumHeight, 1, 10, 0.01),
        near: slider("Near plane", d.camera.near, 0.01, 5, 0.01),
        far: slider("Far plane", d.camera.far, 10, 150, 1),
        // added
        fitWidth: slider("Width kept in view on narrow screens", 2.15, 0, 6, 0.05),
      },
      "World",
    ),
    cameraLens: section(
      "Camera lens / perspective warp",
      {
        enabled: toggle("Enabled", d.cameraLens.enabled),
        strength: slider("Fisheye strength", d.cameraLens.strength, -0.5, 1.5, 0.005),
        cubicStrength: slider("Edge curvature", d.cameraLens.cubicStrength, -0.25, 0.75, 0.005),
        zoom: slider("Lens zoom", d.cameraLens.zoom, 0.6, 2.5, 0.01),
        centerX: slider("Lens center X", d.cameraLens.centerX, -1, 1, 0.01),
        centerY: slider("Lens center Y", d.cameraLens.centerY, -1, 1, 0.01),
      },
      "World",
    ),
    render: section(
      "WebGL render",
      {
        pixelRatio: slider("Pixel ratio cap", d.render.pixelRatio, 0.5, 2, 0.05),
        exposure: slider("Tone exposure", d.render.exposure, 0.2, 3, 0.01),
      },
      "World",
    ),

    // ── Vehicle ──
    vehicle: section(
      "Vehicle model",
      {
        enabled: toggle("Enabled", d.vehicle.enabled),
        color: color("Material color", d.vehicle.color),
        scale: slider("Model scale", d.vehicle.scale, 0.25, 2, 0.01),
        positionX: slider("Position X", d.vehicle.positionX, -4, 4, 0.01),
        positionY: slider("Position Y", d.vehicle.positionY, -4, 4, 0.01),
        positionZ: slider("Position Z", d.vehicle.positionZ, -4, 5, 0.01),
        rotationX: slider("Rotation X", d.vehicle.rotationX, -180, 180, 0.5),
        rotationY: slider("Rotation Y", d.vehicle.rotationY, -180, 180, 0.5),
        rotationZ: slider("Rotation Z", d.vehicle.rotationZ, -180, 180, 0.5),
        roughness: slider("Roughness", d.vehicle.roughness, 0, 1, 0.01),
        metalness: slider("Metalness", d.vehicle.metalness, 0, 1, 0.01),
        clearcoat: slider("Clearcoat", d.vehicle.clearcoat, 0, 1, 0.01),
        // added
        causticDiffuse: slider("Caustic light on hull (diffuse)", 0.18, 0, 1, 0.01),
        causticSpecular: slider("Caustic light on hull (specular)", 0.62, 0, 2, 0.01),
      },
      "Vehicle",
    ),
    motion: section(
      "Vehicle motion",
      {
        swayAmount: slider("Water sway amount", d.vehicle.swayAmount, 0, 0.3, 0.001),
        swaySpeed: slider("Water sway speed", d.vehicle.swaySpeed, 0, 3, 0.01),
        anchorSpread: slider("Anchor spread", d.vehicle.anchorSpread, 0.1, 3, 0.01),
        waterCoupling: slider("Water coupling", d.vehicle.waterCoupling, 0, 2, 0.01),
        damping: slider("Motion damping", d.vehicle.damping, 0.1, 4, 0.01),
        heave: slider("Vertical heave", d.vehicle.heave, 0, 2, 0.01),
        yawDrift: slider("Yaw drift", d.vehicle.yawDrift, 0, 0.15, 0.001),
        // added
        dragTilt: slider("Drag tilt (deg)", 12, 0, 45, 0.5, 16),
        dragShift: slider("Drag shift", 0.12, 0, 0.6, 0.01, 0.08),
        exitSpeed: slider("Dim speed on the last slide", 0.055, 0.01, 0.4, 0.005),
        exitDim: slider("Dim amount on the last slide", 1.2, 0, 2, 0.01),
        leaveSpeed: slider("Fade speed when a section opens", 0.15, 0.02, 0.6, 0.01),
      },
      "Vehicle",
    ),
    sun: section(
      "Vehicle sun",
      {
        color: color("Sun color", d.vehicle.sunColor),
        intensity: slider("Sun intensity", d.vehicle.sunIntensity, 0, 10, 0.05),
        azimuth: slider("Sun azimuth", d.vehicle.sunAzimuth, -180, 180, 1),
        elevation: slider("Sun elevation", d.vehicle.sunElevation, 5, 90, 1),
      },
      "Vehicle",
    ),

    // ── Slides ──
    hero: section(
      "Slide 0 (Hero)",
      {
        titleSize: slider("Title Size", d.text.s0TitleSize, 1, 40, 0.1, m.text.s0TitleSize),
        posX: slider("Position X", d.text.s0PosX, -100, 100, 1),
        posY: slider("Position Y", d.text.s0PosY, -100, 100, 1),
        frostTransparency: slider("Frost transparency", d.heroGlass.frostTransparency, 0, 1, 0.01),
        // added
        maxWidth: slider("Title max width (vw)", 78, 30, 100, 1, 52),
        maxHeight: slider("Title max width (% of screen height)", 45, 15, 150, 1),
        frostBlur: slider("Frost blur (px)", 18, 0, 40, 1),
        frostTint: color("Frost tint", "#e1f1ff"),
        frostOpacity: slider("Frost tint opacity", 0.32, 0, 1, 0.01),
      },
      "Slides",
    ),
    statements: section(
      "Slides 1 and 2",
      {
        first: select("Slide 1 text", "desktop copy", ["desktop copy", "mobile copy"]),
        s1Size: slider("Slide 1 size", d.text.s1Size, 1, 10, 0.1, m.text.s1Size),
        s1Width: slider("Slide 1 width (% of window)", d.text.s1Width, 20, 100, 1, m.text.s1Width),
        s1PosX: slider("Slide 1 position X", d.text.s1PosX, -100, 100, 1),
        s1PosY: slider("Slide 1 position Y", d.text.s1PosY, -100, 100, 1),
        s2Size: slider("Slide 2 size", d.text.s2Size, 1, 10, 0.1, m.text.s2Size),
        s2Width: slider("Slide 2 width (% of window)", d.text.s2Width, 20, 100, 1, m.text.s2Width),
        s2PosX: slider("Slide 2 position X", d.text.s2PosX, -100, 100, 1),
        s2PosY: slider("Slide 2 position Y", d.text.s2PosY, -100, 100, 1),
        // added
        minSize: slider("Smallest text (rem)", 1, 0.8, 2, 0.05, 1.25),
        lineHeight: slider("Line height", 1.04, 0.9, 1.6, 0.01, 1.12),
        opacity: slider("Text opacity", 0.94, 0.2, 1, 0.01),
      },
      "Slides",
    ),
    columns: section(
      "Slide 3 · Text and blur",
      {
        width: slider("Text width (% of column)", d.text.s3Width, 20, 100, 1, m.text.s3Width),
        size: slider("Text size", d.text.s3Size, 1, 8, 0.1, m.text.s3Size),
        blur: slider("Edge blur (px)", d.navGlass.blur, 0, 40, 1),
        blurBaseFactor: slider("Center blur ratio", d.navGlass.blurBaseFactor, 0, 1, 0.05),
        edgeFade: slider("Edge blur width (%)", d.navGlass.edgeFade, 5, 45, 1),
        blurTransitionMs: slider("Blur fade-in (ms)", d.navGlass.blurTransitionMs, 0, 2000, 20),
        // added
        blurOutMs: slider("Blur fade-out (ms)", 420, 0, 2000, 20),
        minSize: slider("Smallest label (rem)", 1, 0.8, 2, 0.05, 1.2),
        labelDelay: slider("Label delay (ms)", 250, 0, 1500, 10),
        labelStagger: slider("Label stagger (ms)", 130, 0, 600, 10),
        labelFade: slider("Label fade (ms)", 650, 0, 2000, 10),
      },
      "Slides",
    ),
    columnLights: section(
      "Slide 3 · Column lights",
      {
        enabled: toggle("Enabled", d.columnLights.enabled),
        showShaft: toggle("Show volume", d.columnLights.showShaft),
        color: color("Light color", d.columnLights.color),
        sizeX: slider("Source width", d.columnLights.sizeX, 0.03, 0.7, 0.01),
        idleGlow: slider("Idle glow", d.columnLights.idleGlow, 0, 10, 0.1),
        hoverBrightness: slider("Hover brightness", d.columnLights.hoverBrightness, 0, 40, 0.5),
        spread: slider("Underwater spread", d.columnLights.spread, 0, 0.8, 0.01),
        edgeSoftness: slider("Edge softness", d.columnLights.edgeSoftness, 0.01, 0.25, 0.005),
        turbulence: slider("Surface refraction", d.columnLights.turbulence, 0, 1.5, 0.01),
        floorGlow: slider("Seafloor pool", d.columnLights.floorGlow, 0, 2, 0.01),
        coneLength: slider("Projection depth", d.columnLights.coneLength, 0.3, 1.2, 0.01),
        topOffset: slider("Top offset", d.columnLights.topOffset, -1, 2, 0.05),
        transitionSpeed: slider("Transition speed", d.columnLights.transitionSpeed, 0.01, 0.3, 0.005),
        gap: slider("Light gap", d.columnLights.gap, -2, 2, 0.05),
        offsetX: slider("Offset X", d.columnLights.offsetX, -4, 4, 0.05),
        offsetY: slider("Offset Y", d.columnLights.offsetY, -2, 2, 0.05),
        offsetZ: slider("Offset Z", d.columnLights.offsetZ, -4, 4, 0.05),
        rotationZ: slider("Rotation Z", d.columnLights.rotationZ, -60, 60, 1),
      },
      "Slides",
    ),
    timing: section(
      // added
      "Slide timing",
      {
        fade: slider("Slide fade length (× original)", 1, 0, 3, 0.05),
        lock: slider("Pause between slides (ms)", 820, 200, 2500, 10),
        swipe: slider("Swipe distance (px)", 45, 15, 160, 1),
        leave: slider("Leave for a section (ms)", 420, 0, 1500, 10),
        routeFade: slider("Section fade-in (ms)", 520, 0, 2000, 10),
      },
      "Slides",
    ),

    // ── Challenges ──
    cells: section(
      "Layout & geometry",
      {
        maxRadius: slider("Cell size (radius)", d.challenges.maxRadius, 80, 320, 2),
        spacing: slider("Cell spacing", d.challenges.spacing, 0.8, 1.5, 0.01),
        gap: slider("Cell gap", d.challenges.gap, 0, 50, 1),
        smoothness: slider("Organic smoothness", d.challenges.smoothness, 10, 120, 1),
        offsetY: slider("Vertical offset (Y)", d.challenges.offsetY, -1, 1, 0.01),
        offsetX: slider("Horizontal offset (X)", d.challenges.offsetX, -1.5, 1.5, 0.01),
        // added
        fitWidth: slider("Width used (landscape)", 0.84, 0.4, 1, 0.01),
        fitHeight: slider("Height used (landscape)", 0.66, 0.3, 1, 0.01),
        fitWidthPortrait: slider("Width used (portrait)", 0.88, 0.4, 1, 0.01),
        fitHeightPortrait: slider("Height used (portrait)", 0.76, 0.3, 1, 0.01),
        reveal: slider("Reveal speed", 0.045, 0.01, 0.4, 0.005),
        stagger: slider("Reveal stagger", 0.09, 0, 0.3, 0.01),
      },
      "Challenges",
    ),
    layer: section(
      "3D seabed placement",
      {
        positionX: slider("Position X", d.challenges.layerPositionX, -5, 5, 0.05),
        positionY: slider("Position Y", d.challenges.layerPositionY, -5, 5, 0.05),
        positionZ: slider("Position Z", d.challenges.layerPositionZ, -8, 4, 0.05),
        rotationX: slider("Tilt X", d.challenges.layerRotationX, -89, 89, 1),
        rotationY: slider("Tilt Y", d.challenges.layerRotationY, -89, 89, 1),
        rotationZ: slider("Rotation Z", d.challenges.layerRotationZ, -180, 180, 1),
        scaleX: slider("Scale X", d.challenges.layerScaleX, 0.25, 3, 0.01),
        scaleY: slider("Scale Y", d.challenges.layerScaleY, 0.25, 3, 0.01),
      },
      "Challenges",
    ),
    cellLook: section(
      "Illumination & color",
      {
        brightness: slider("Image brightness", d.challenges.brightness, 0.5, 4, 0.05),
        contrast: slider("Contrast", d.challenges.contrast, 0.5, 2.5, 0.02),
        saturation: slider("Saturation", d.challenges.saturation, 0, 3, 0.05),
        ambient: slider("Ambient glow", d.challenges.ambient, 0, 1, 0.01),
        fogBlend: slider("Underwater fog blend", d.challenges.fogBlend, 0, 1, 0.01),
        tintStrength: slider("Theme tint strength", d.challenges.tintStrength, 0, 1, 0.02),
      },
      "Challenges",
    ),
    cellCaustics: section(
      "Caustics on the cells",
      {
        enabled: toggle("Enabled", d.challenges.causticEnabled),
        color: color("Color", d.challenges.causticColor),
        intensity: slider("Caustic intensity", d.challenges.causticIntensity, 0, 4, 0.05),
        stretchX: slider("Stretch X", d.challenges.causticStretchX, 0.1, 5, 0.01),
        stretchY: slider("Stretch Y", d.challenges.causticStretchY, 0.1, 5, 0.01),
        speed: slider("Speed", d.challenges.causticSpeed, 0, 3, 0.01),
        scale: slider("Pattern scale", d.challenges.causticScale, 0.25, 6, 0.01),
        flow: slider("Cross-wave flow", d.challenges.causticFlow, 0, 4, 0.01),
        sharpness: slider("Focus sharpness", d.challenges.causticSharpness, 0.2, 8, 0.01),
        pulseAmount: slider("Pulse amount", d.challenges.causticPulseAmount, 0, 0.9, 0.01),
        pulsePeriod: slider("Pulse period", d.challenges.causticPulsePeriod, 3, 30, 0.5),
        normalStrength: slider("Normal strength", d.challenges.causticNormalStrength, 0.1, 4, 0.01),
        surfaceAmplitude: slider("Surface amplitude", d.challenges.causticSurfaceAmplitude, 0.1, 3, 0.01),
        depth: slider("Projection depth", d.challenges.causticDepth, 0.5, 8, 0.01),
        waterIor: slider("Water IOR", d.challenges.causticWaterIor, 1.01, 1.6, 0.001),
        sunX: slider("Sun X", d.challenges.causticSunX, -1, 1, 0.01),
        sunY: slider("Sun Y", d.challenges.causticSunY, -1, 1, 0.01),
        sunSize: slider("Sun size", d.challenges.causticSunSize, 0.05, 3, 0.01),
        focusThreshold: slider("Focus threshold", d.challenges.causticFocusThreshold, 0.2, 6, 0.01),
        focusRange: slider("Focus range", d.challenges.causticFocusRange, 0.05, 6, 0.01),
        haloStrength: slider("Soft halo", d.challenges.causticHaloStrength, 0, 0.8, 0.01),
        absorption: slider("Absorption", d.challenges.causticAbsorption, 0, 1.5, 0.01),
      },
      "Challenges",
    ),
    rim: section(
      "Border rim & hover",
      {
        width: slider("Rim width", d.challenges.rimWidth, 0.02, 0.3, 0.005),
        intensity: slider("Rim intensity", d.challenges.rimIntensity, 0, 3, 0.05),
        hoverGlow: slider("Hover glow", d.challenges.hoverGlow, 0, 3, 0.05),
        hoverScale: slider("Hover scale", d.challenges.hoverScale, 1, 1.25, 0.01),
        edgeSoftness: slider("Edge softness", d.challenges.edgeSoftness, 0.005, 0.1, 0.005),
        discOpacity: slider("Disc opacity", d.challenges.discOpacity, 0.1, 1, 0.01),
        // added
        hoverSpeed: slider("Hover response", 0.2, 0.02, 1, 0.01),
      },
      "Challenges",
    ),

    // ── Pages (challenges title, designs and log) ──
    pages: section(
      // added
      "Page type",
      {
        titleScale: slider("Title size", 1, 0.6, 1.6, 0.01),
        headingScale: slider("Entry heading size", 1, 0.6, 1.6, 0.01),
        bodyScale: slider("Body text size", 1, 0.8, 1.4, 0.01, 1.04),
        readoutScale: slider("Challenge readout size", 1, 0.6, 2, 0.01, 1.1),
      },
      "Pages",
    ),
    designs: section(
      // added
      "Designs carousel",
      {
        width: slider("Content width (px)", 960, 560, 1400, 10),
        imageHeight: slider("Image height (% of screen)", 64, 30, 90, 1, 56),
        radius: slider("Image corner radius (px)", 6, 0, 40, 1),
        arrow: slider("Arrow size (px)", 56, 36, 96, 1, 48),
        fade: slider("Change fade (ms)", 320, 0, 1500, 10),
      },
      "Pages",
    ),
    log: section(
      // added
      "Build log",
      {
        width: slider("Content width (px)", 920, 560, 1400, 10),
        thumb: slider("Thumbnail size (px)", 190, 80, 320, 2, 130),
        spacing: slider("Space between entries (rem)", 2.2, 0.5, 5, 0.1, 1.8),
        highlight: slider("Glass highlight bias", 0.75, 0, 1.5, 0.01),
      },
      "Pages",
    ),
    glass: section(
      "Log · glass thumbnails",
      {
        refThickness: slider("Refraction thickness", d.glass.refThickness, 10, 120, 1),
        refFactor: slider("Refraction factor", d.glass.refFactor, 1, 3, 0.01),
        dispersionR: slider("Dispersion R", d.glass.dispersionR, -0.1, 0.1, 0.001),
        dispersionG: slider("Dispersion G", d.glass.dispersionG, -0.1, 0.1, 0.001),
        dispersionB: slider("Dispersion B", d.glass.dispersionB, -0.1, 0.1, 0.001),
        baseDispersion: slider("Base dispersion", d.glass.baseDispersion, 0, 20, 0.1),
        hoverDispersion: slider("Hover dispersion", d.glass.hoverDispersion, 0, 20, 0.1),
        blurRadius: slider("Blur radius", d.glass.blurRadius, 0, 60, 1),
        fresnelFactor: slider("Fresnel factor", d.glass.fresnelFactor, 0, 2, 0.01),
        glareFactor: slider("Glare factor", d.glass.glareFactor, 0, 2, 0.01),
        shineStrength: slider("Shine strength", d.glass.shineStrength, 0, 1, 0.01),
      },
      "Pages",
    ),
  },
  {
    // The `mobile` block of world.default.json, exactly as saved.
    "Saved mobile set": {
      colors: m.colors,
      caustics: m.caustics,
      fog: m.fog,
      particles: m.particles,
      liquidFilter: m.liquidFilter,
      camera: { ...m.camera, fitWidth: 0 },
      cameraLens: m.cameraLens,
      render: m.render,
      vehicle: m.vehicle,
      motion: m.vehicle,
      sun: {
        color: m.vehicle.sunColor,
        intensity: m.vehicle.sunIntensity,
        azimuth: m.vehicle.sunAzimuth,
        elevation: m.vehicle.sunElevation,
      },
      hero: { titleSize: m.text.s0TitleSize, posX: m.text.s0PosX, posY: m.text.s0PosY, maxWidth: 78, maxHeight: 150 },
      statements: {
        first: "mobile copy",
        s1Size: m.text.s1Size,
        s1Width: m.text.s1Width,
        s1PosX: m.text.s1PosX,
        s1PosY: m.text.s1PosY,
        s2Size: m.text.s2Size,
        s2Width: m.text.s2Width,
        s2PosX: m.text.s2PosX,
        s2PosY: m.text.s2PosY,
      },
      columns: { width: m.text.s3Width, size: m.text.s3Size },
      columnLights: m.columnLights,
      cells: { gap: m.challenges.gap, maxRadius: m.challenges.maxRadius },
      glass: m.glass,
    },
  },
);

export type ArgoValues = ReturnType<typeof argoSettings.get>;

export const argoGrade = createGrade("argo");

export const argoToolbox = [argoSettings, argoGrade] as const;
