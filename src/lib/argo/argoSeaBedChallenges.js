import * as THREE from "three";
import { argoChallenges } from "$lib/argoContent.svelte.js";
import { CAUSTIC_GLSL } from "$lib/webgl/argoSceneShaders.js";
import { getGroup } from "$lib/argo/worldSettings.svelte.js";

const MAX_CHALLENGES = 16;

function smin(a, b, k) {
    if (k < 0.0001) return Math.min(a, b);
    const h = Math.max(k - Math.abs(a - b), 0.0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
}

function smax(a, b, k) {
    if (k < 0.0001) return Math.max(a, b);
    const h = Math.max(k - Math.abs(a - b), 0.0) / k;
    return Math.max(a, b) + h * h * k * 0.25;
}

const CELL_VERTEX = `
varying vec2 vWorld;
varying vec2 vLayer;
uniform vec2 uThisCenter;
uniform float uQuadSize;

void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorld = worldPos.xy;
    vLayer = uThisCenter + position.xy * uQuadSize;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const CELL_FRAGMENT = `
precision highp float;
varying vec2 vWorld;
varying vec2 vLayer;

uniform sampler2D uTexture;
uniform float uHovered;
uniform vec4 uTint;
uniform vec3 uAccent;

// Voronoi parameters in world units
uniform vec2 uThisCenter;
uniform vec2 uAllCenters[16];
uniform int uCellCount;
uniform int uThisCellIndex;
uniform float uGap;
uniform float uSmoothness;
uniform float uMaxRadius;

// Customizable parameters from toolbox
uniform float uBrightness;
uniform float uContrast;
uniform float uSaturation;
uniform float uAmbient;
uniform float uFogBlend;
uniform float uTintStrength;
uniform float uCellCausticIntensity;
uniform float uRimWidth;
uniform float uRimIntensity;
uniform float uHoverGlow;
uniform float uEdgeSoftness;
uniform float uDiscOpacity;
uniform float uLayerOpacity;

// Caustics & underwater uniforms shared with sea floor
uniform float uTime, uCausticIntensity, uCausticScale, uCausticFlow, uWaveAmplitude, uWavePacket, uWavePeriod;
uniform float uNormalStrength, uSeabedDepth, uWaterIor, uSunX, uSunY, uSunSize;
uniform float uFocusThreshold, uFocusRange, uCausticSharpness, uHaloStrength, uAbsorption;
uniform float uStretchX, uStretchY;
uniform vec3 uCausticColor, uFogColor;
uniform float uFogEnabled, uFogDensity, uFogScattering, uFogAnisotropy, uFogDepthFalloff;

// Common caustics definition
${CAUSTIC_GLSL}

float smin(float a, float b, float k) {
    if (k < 0.0001) return min(a, b);
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
}

float smax(float a, float b, float k) {
    if (k < 0.0001) return max(a, b);
    float h = max(k - abs(a - b), 0.0) / k;
    return max(a, b) + h * h * k * 0.25;
}

float sdOrganicVoronoi(vec2 p) {
    float distToThis = length(p - uThisCenter);

    float distToOthers = 10000.0;
    bool foundOther = false;

    for (int i = 0; i < 16; i++) {
        if (i >= uCellCount) break;
        if (i == uThisCellIndex) continue;

        vec2 otherCenter = uAllCenters[i];
        float distToOther = length(p - otherCenter);

        if (!foundOther) {
            distToOthers = distToOther;
            foundOther = true;
        } else {
            distToOthers = smin(distToOthers, distToOther, uSmoothness);
        }
    }

    if (!foundOther) {
        return distToThis - uMaxRadius;
    }

    float voronoiSDF = (distToThis - distToOthers) * 0.5 + uGap * 0.5;
    float outerSDF = distToThis - uMaxRadius;
    float k = max(uSmoothness * 0.5, 0.008);
    return smax(voronoiSDF, outerSDF, k);
}

void main() {
    float sdf = sdOrganicVoronoi(vLayer);

    // Alpha mask along the organic Voronoi boundary
    float alpha = smoothstep(0.0, -max(uEdgeSoftness, 0.002), sdf) * uDiscOpacity * uLayerOpacity;
    if (alpha <= 0.001) discard;

    // Aspect-correct texture sampling centered on uThisCenter
    vec2 localOffset = vLayer - uThisCenter;
    vec2 texUv = localOffset / (uMaxRadius * 2.0) + vec2(0.5);
    texUv = clamp(texUv, 0.0, 1.0);

    vec4 texColor = texture2D(uTexture, texUv);
    vec3 col = texColor.rgb;

    // Brightness, contrast, saturation
    col *= uBrightness;
    col = (col - 0.5) * uContrast + 0.5;
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(luma), col, uSaturation);
    col = max(col, vec3(0.0));

    // Ambient glow
    col += uAccent * uAmbient;

    // Theme color tint
    if (uTint.a > 0.0) {
        col = mix(col, uTint.rgb, uTint.a * uTintStrength);
    }

    // Hover brightening
    if (uHovered > 0.01) {
        col *= (1.0 + uHovered * 0.28);
    }

    // Luminous organic rim along the Voronoi boundary
    float rim = smoothstep(-max(uRimWidth, 0.005), 0.0, sdf);
    vec3 rimColor = mix(uAccent, vec3(1.0), 0.4);
    col += rimColor * rim * (uRimIntensity + uHovered * uHoverGlow);

    // ─── PHYSICAL SEA FLOOR CAUSTICS ON CELLS ───
    float caustic = argoCaustic(vLayer, uSeabedDepth, uTime) * uCausticIntensity;
    col += uCausticColor * caustic * uCellCausticIntensity;

    // Underwater optical depth / fog transmittance
    if (uFogBlend > 0.001) {
        float opticalDepth = uFogEnabled * uFogDensity * uSeabedDepth;
        float transmittance = exp(-opticalDepth);
        float g = clamp(uFogAnisotropy, -0.85, 0.85);
        float phase = (1.0 - g * g) / pow(max(1.0 + g * g - 1.44 * g, 0.05), 1.5);
        float scatter = (1.0 - transmittance) * uFogScattering * (0.24 + phase * 0.16) * uFogDepthFalloff;
        vec3 foggedCol = col * transmittance + uFogColor * scatter;
        col = mix(col, foggedCol, uFogBlend);
    }

    gl_FragColor = vec4(col, alpha);
}
`;

export class SeaBedChallengesLayer {
    constructor(scene, camera, causticUniforms) {
        this.scene = scene;
        this.camera = camera;
        this.causticUniforms = causticUniforms;
        this.group = new THREE.Group();
        this.group.position.z = -2.30;
        this.scene.add(this.group);

        this.cellMeshes = [];
        this.textures = [];
        this.materials = [];
        this.geometry = new THREE.PlaneGeometry(1, 1, 1, 1);
        this.loader = new THREE.TextureLoader();

        this.hoveredIndex = -1;
        this.hoverValues = Array(MAX_CHALLENGES).fill(0);
        this.visibility = 0;

        // Centers in world space
        this.allCenters = [];
        for (let i = 0; i < MAX_CHALLENGES; i++) {
            this.allCenters.push(new THREE.Vector2(0, 0));
        }

        // Live Voronoi metric cache for JS SDF evaluation
        this.clampedCount = 6;
        this.worldGap = 0.038;
        this.worldSmoothness = 0.10;
        this.worldMaxRadius = 0.40;

        // Dedicated challenge uniforms bound to worldSettings
        this.challengeUniforms = {
            uBrightness: { value: 1.65 },
            uContrast: { value: 1.15 },
            uSaturation: { value: 1.2 },
            uAmbient: { value: 0.15 },
            uFogBlend: { value: 0.2 },
            uTintStrength: { value: 0.25 },
            uCellCausticIntensity: { value: 1.4 },
            uRimWidth: { value: 0.03 },
            uRimIntensity: { value: 0.85 },
            uHoverGlow: { value: 1.2 },
            uEdgeSoftness: { value: 0.012 },
            uDiscOpacity: { value: 1.0 },
        };

        // The cells need an independent optical profile: sharing these objects
        // with the floor made every challenge adjustment alter the whole scene.
        this.cellCausticUniforms = {};
        for (const [name, uniform] of Object.entries(causticUniforms)) {
            this.cellCausticUniforms[name] = {
                value: uniform.value?.clone ? uniform.value.clone() : uniform.value,
            };
        }

        this.initCells();
    }

    initCells() {
        for (let i = 0; i < MAX_CHALLENGES; i++) {
            const challenge = argoChallenges[i];
            const src = challenge?.image || `/images/gallery/gallery_${i + 5}_thumb.webp`;

            const tex = this.loader.load(src);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            this.textures.push(tex);

            const tint = challenge?.theme?.tint || [1, 1, 1, 0];
            const tintVec = new THREE.Vector4(
                tint[0] > 1 ? tint[0] / 255 : tint[0],
                tint[1] > 1 ? tint[1] / 255 : tint[1],
                tint[2] > 1 ? tint[2] / 255 : tint[2],
                tint[3] ?? 0.35,
            );
            const accentColor = new THREE.Color(challenge?.theme?.accent || "#bcd8ff");

            const mat = new THREE.ShaderMaterial({
                vertexShader: CELL_VERTEX,
                fragmentShader: CELL_FRAGMENT,
                uniforms: {
                    uTexture: { value: tex },
                    uHovered: { value: 0 },
                    uTint: { value: tintVec },
                    uAccent: { value: accentColor },
                    uThisCenter: { value: this.allCenters[i] },
                    uQuadSize: { value: 1 },
                    uAllCenters: { value: this.allCenters },
                    uCellCount: { value: 6 },
                    uThisCellIndex: { value: i },
                    uGap: { value: 0.038 },
                    uSmoothness: { value: 0.10 },
                    uMaxRadius: { value: 0.40 },
                    ...this.challengeUniforms,
                    uLayerOpacity: { value: 0 },
                    ...this.cellCausticUniforms,
                },
                transparent: true,
                depthWrite: false,
                depthTest: true,
            });
            this.materials.push(mat);

            const mesh = new THREE.Mesh(this.geometry, mat);
            mesh.userData = { challengeIndex: i };
            mesh.visible = false;
            this.cellMeshes.push(mesh);
            this.group.add(mesh);
        }
    }

    evaluateSdf(cellIndex, pt) {
        const thisCenter = this.allCenters[cellIndex];
        if (!thisCenter) return 1000.0;
        const distToThis = pt.distanceTo(thisCenter);

        let distToOthers = 10000.0;
        let foundOther = false;

        for (let i = 0; i < this.clampedCount; i++) {
            if (i === cellIndex) continue;
            const otherCenter = this.allCenters[i];
            const distToOther = pt.distanceTo(otherCenter);

            if (!foundOther) {
                distToOthers = distToOther;
                foundOther = true;
            } else {
                distToOthers = smin(distToOthers, distToOther, this.worldSmoothness);
            }
        }

        if (!foundOther) {
            return distToThis - this.worldMaxRadius;
        }

        const voronoiSDF = (distToThis - distToOthers) * 0.5 + this.worldGap * 0.5;
        const outerSDF = distToThis - this.worldMaxRadius;
        const k = Math.max(this.worldSmoothness * 0.5, 0.008);
        return smax(voronoiSDF, outerSDF, k);
    }

    update(active, count, aspect, frustumHeight, elapsed = 0) {
        this.visibility += ((active ? 1 : 0) - this.visibility) * (active ? 0.045 : 0.14);
        if (!active && this.visibility < 0.002) {
            this.visibility = 0;
            this.group.visible = false;
            return;
        }
        this.group.visible = true;

        const effectiveZoom = this.camera.zoom || 1.0;
        const worldH = frustumHeight / effectiveZoom;
        const worldW = (frustumHeight * aspect) / effectiveZoom;

        const isPortrait = aspect < 0.95;
        const clampedCount = Math.min(MAX_CHALLENGES, Math.max(6, Math.round(count || 6)));
        this.clampedCount = clampedCount;

        const availW = worldW * (isPortrait ? 0.88 : 0.84);
        const availH = worldH * (isPortrait ? 0.76 : 0.66);

        const ch = getGroup("challenges") || {};
        const globalCaustics = getGroup("caustics") || {};
        const colors = getGroup("colors") || {};
        const fog = getGroup("fog") || {};
        const userMaxRadius = ch.maxRadius ?? 175;
        const userSpacing = ch.spacing ?? 1.02;
        const userGap = ch.gap ?? 18;
        const userSmoothness = ch.smoothness ?? 50;

        let coords = [];
        let baseD = 0.4;
        const yCenter = (worldH * -0.035) + (ch.offsetY ?? -0.04);
        const xCenter = ch.offsetX ?? 0;

        this.group.position.set(ch.layerPositionX ?? 0, ch.layerPositionY ?? 0, ch.layerPositionZ ?? -2.30);
        this.group.rotation.set(
            THREE.MathUtils.degToRad(ch.layerRotationX ?? -58),
            THREE.MathUtils.degToRad(ch.layerRotationY ?? 0),
            THREE.MathUtils.degToRad(ch.layerRotationZ ?? 0),
            "ZYX",
        );
        this.group.scale.set(ch.layerScaleX ?? 1, ch.layerScaleY ?? 1, ch.layerScaleZ ?? 1);

        if (!isPortrait) {
            // Landscape 2-axis symmetrical layouts
            if (clampedCount === 6) {
                baseD = Math.min(availW / (2 * userSpacing + 1), availH / (userSpacing + 1));
                const S = userSpacing * baseD;
                const yRow = S * 0.50;
                coords = [
                    [-S, yRow], [0, yRow], [S, yRow],
                    [-S, -yRow], [0, -yRow], [S, -yRow],
                ];
            } else if (clampedCount === 7) {
                // Symmetrical diamond / hexagonal cluster (2 top, 3 middle, 2 bottom)
                baseD = Math.min(availW / (2 * userSpacing + 1), availH / (2 * userSpacing * 0.866 + 1));
                const S = userSpacing * baseD;
                const dy = S * 0.866;
                coords = [
                    [-S * 0.5, dy], [S * 0.5, dy],
                    [-S, 0], [0, 0], [S, 0],
                    [-S * 0.5, -dy], [S * 0.5, -dy],
                ];
            } else if (clampedCount === 8) {
                // 8 cells: 2 rows of 4
                baseD = Math.min(availW / (3 * userSpacing + 1), availH / (userSpacing + 1));
                const S = userSpacing * baseD;
                const yRow = S * 0.50;
                coords = [
                    [-1.5 * S, yRow], [-0.5 * S, yRow], [0.5 * S, yRow], [1.5 * S, yRow],
                    [-1.5 * S, -yRow], [-0.5 * S, -yRow], [0.5 * S, -yRow], [1.5 * S, -yRow],
                ];
            } else {
                const columns = Math.ceil(Math.sqrt(clampedCount * availW / availH));
                const rows = Math.ceil(clampedCount / columns);
                baseD = Math.min(
                    availW / (Math.max(1, columns - 1) * userSpacing + 1),
                    availH / (Math.max(1, rows - 1) * userSpacing + 1),
                );
                const S = userSpacing * baseD;
                coords = Array.from({ length: clampedCount }, (_, i) => {
                    const row = Math.floor(i / columns);
                    const column = i % columns;
                    return [
                        (column - (columns - 1) / 2) * S,
                        ((rows - 1) / 2 - row) * S,
                    ];
                });
            }
        } else {
            // Portrait 2-axis symmetrical layouts
            if (clampedCount === 6) {
                // 3 rows of 2
                baseD = Math.min(availW / (userSpacing + 1), availH / (2 * userSpacing + 1));
                const S = userSpacing * baseD;
                const xCol = S * 0.50;
                coords = [
                    [-xCol, S], [xCol, S],
                    [-xCol, 0], [xCol, 0],
                    [-xCol, -S], [xCol, -S],
                ];
            } else if (clampedCount === 7) {
                // Symmetrical portrait diamond (2 left, 3 middle, 2 right)
                baseD = Math.min(availW / (2 * userSpacing * 0.866 + 1), availH / (2 * userSpacing + 1));
                const S = userSpacing * baseD;
                const dx = S * 0.866;
                coords = [
                    [0, S],
                    [-dx, S * 0.5], [dx, S * 0.5],
                    [0, 0],
                    [-dx, -S * 0.5], [dx, -S * 0.5],
                    [0, -S],
                ];
            } else if (clampedCount === 8) {
                // 8 cells: 4 rows of 2
                baseD = Math.min(availW / (userSpacing + 1), availH / (3 * userSpacing + 1));
                const S = userSpacing * baseD;
                const xCol = S * 0.50;
                coords = [
                    [-xCol, 1.5 * S], [xCol, 1.5 * S],
                    [-xCol, 0.5 * S], [xCol, 0.5 * S],
                    [-xCol, -0.5 * S], [xCol, -0.5 * S],
                    [-xCol, -1.5 * S], [xCol, -1.5 * S],
                ];
            } else {
                const columns = Math.ceil(Math.sqrt(clampedCount * availW / availH));
                const rows = Math.ceil(clampedCount / columns);
                baseD = Math.min(
                    availW / (Math.max(1, columns - 1) * userSpacing + 1),
                    availH / (Math.max(1, rows - 1) * userSpacing + 1),
                );
                const S = userSpacing * baseD;
                coords = Array.from({ length: clampedCount }, (_, i) => {
                    const row = Math.floor(i / columns);
                    const column = i % columns;
                    return [
                        (column - (columns - 1) / 2) * S,
                        ((rows - 1) / 2 - row) * S,
                    ];
                });
            }
        }

        // Convert Voronoi geometry parameters into world space units
        const worldMaxRadius = baseD * 0.58 * (userMaxRadius / 175);
        const worldGap = (userGap / 1000.0) * worldH;
        const worldSmoothness = (userSmoothness / 1000.0) * worldH;

        this.worldMaxRadius = worldMaxRadius;
        this.worldGap = worldGap;
        this.worldSmoothness = worldSmoothness;

        // Update live uniforms from toolbox settings
        this.challengeUniforms.uBrightness.value = ch.brightness ?? 1.65;
        this.challengeUniforms.uContrast.value = ch.contrast ?? 1.15;
        this.challengeUniforms.uSaturation.value = ch.saturation ?? 1.2;
        this.challengeUniforms.uAmbient.value = ch.ambient ?? 0.15;
        this.challengeUniforms.uFogBlend.value = ch.fogBlend ?? 0.2;
        this.challengeUniforms.uTintStrength.value = ch.tintStrength ?? 0.25;
        this.challengeUniforms.uCellCausticIntensity.value = 1.0;
        this.challengeUniforms.uRimWidth.value = (ch.rimWidth ?? 0.10) * baseD;
        this.challengeUniforms.uRimIntensity.value = ch.rimIntensity ?? 0.85;
        this.challengeUniforms.uHoverGlow.value = ch.hoverGlow ?? 1.2;
        this.challengeUniforms.uEdgeSoftness.value = (ch.edgeSoftness ?? 0.035) * baseD;
        this.challengeUniforms.uDiscOpacity.value = ch.discOpacity ?? 1.0;

        const cu = this.cellCausticUniforms;
        cu.uTime.value = elapsed * (ch.causticSpeed ?? globalCaustics.speed ?? 0.52);
        cu.uCausticColor.value.set(ch.causticColor ?? colors.causticColor ?? "#bcd8ff");
        cu.uStretchX.value = ch.causticStretchX ?? globalCaustics.stretchX ?? 1;
        cu.uStretchY.value = ch.causticStretchY ?? globalCaustics.stretchY ?? 1;
        cu.uCausticIntensity.value = ch.causticEnabled === false ? 0 : (ch.causticIntensity ?? 1.4);
        cu.uCausticScale.value = ch.causticScale ?? globalCaustics.scale ?? 1.35;
        cu.uCausticFlow.value = ch.causticFlow ?? globalCaustics.flow ?? 1.15;
        cu.uWaveAmplitude.value = ch.causticSurfaceAmplitude ?? globalCaustics.surfaceAmplitude ?? 1.15;
        cu.uWavePacket.value = ch.causticPulseAmount ?? globalCaustics.pulseAmount ?? 0.46;
        cu.uWavePeriod.value = ch.causticPulsePeriod ?? globalCaustics.pulsePeriod ?? 10;
        cu.uNormalStrength.value = ch.causticNormalStrength ?? globalCaustics.normalStrength ?? 2.1;
        cu.uSeabedDepth.value = ch.causticDepth ?? globalCaustics.seabedDepth ?? 2.8;
        cu.uWaterIor.value = ch.causticWaterIor ?? globalCaustics.waterIor ?? 1.333;
        cu.uSunX.value = ch.causticSunX ?? globalCaustics.sunX ?? -0.16;
        cu.uSunY.value = ch.causticSunY ?? globalCaustics.sunY ?? 0.11;
        cu.uSunSize.value = ch.causticSunSize ?? globalCaustics.sunSize ?? 0.53;
        cu.uFocusThreshold.value = ch.causticFocusThreshold ?? globalCaustics.focusThreshold ?? 1.08;
        cu.uFocusRange.value = ch.causticFocusRange ?? globalCaustics.focusRange ?? 1.5;
        cu.uCausticSharpness.value = ch.causticSharpness ?? globalCaustics.sharpness ?? 2.35;
        cu.uHaloStrength.value = ch.causticHaloStrength ?? globalCaustics.haloStrength ?? 0.08;
        cu.uAbsorption.value = ch.causticAbsorption ?? globalCaustics.absorption ?? 0.22;
        cu.uFogEnabled.value = fog.enabled ? 1 : 0;

        // Update centers array
        for (let i = 0; i < clampedCount; i++) {
            if (coords[i]) {
                const [x, y] = coords[i];
                this.allCenters[i].set(x + xCenter, y + yCenter);
            }
        }

        const hoverScaleFactor = ch.hoverScale ?? 1.04;
        const meshQuadSize = worldMaxRadius * 2.3;

        for (let i = 0; i < MAX_CHALLENGES; i++) {
            const mesh = this.cellMeshes[i];
            if (i >= clampedCount || !coords[i]) {
                mesh.visible = false;
                continue;
            }

            mesh.visible = true;
            const [x, y] = coords[i];
            mesh.position.set(x + xCenter, y + yCenter, 0);

            // Update Voronoi metrics on material
            const mat = this.materials[i];
            mat.uniforms.uLayerOpacity.value = THREE.MathUtils.clamp(this.visibility * 1.55 - i * 0.09, 0, 1);
            mat.uniforms.uCellCount.value = clampedCount;
            mat.uniforms.uGap.value = worldGap;
            mat.uniforms.uSmoothness.value = worldSmoothness;
            mat.uniforms.uMaxRadius.value = worldMaxRadius;

            // Animate hover transition smoothly
            const isHovered = this.hoveredIndex === i;
            const targetHover = isHovered ? 1.0 : 0.0;
            this.hoverValues[i] += (targetHover - this.hoverValues[i]) * 0.2;
            mat.uniforms.uHovered.value = this.hoverValues[i];

            const currentSize = meshQuadSize * (1.0 + (hoverScaleFactor - 1.0) * this.hoverValues[i]);
            mat.uniforms.uQuadSize.value = currentSize;
            mesh.scale.set(currentSize, currentSize, 1);
        }
    }

    setHoveredIndex(index) {
        this.hoveredIndex = index;
    }

    dispose() {
        this.scene.remove(this.group);
        this.geometry.dispose();
        this.textures.forEach((t) => t.dispose());
        this.materials.forEach((m) => m.dispose());
    }
}
