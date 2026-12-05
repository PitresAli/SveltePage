/**
 * GLSL for the ARGO underwater world, kept exactly as it was written for the
 * original site: the refracted-sunlight caustics shared by the sea floor, the
 * hull and the challenge cells, the drifting particles, the two screen-space
 * passes (liquid warp, camera lens), the column light shafts and the organic
 * Voronoi challenge cells.
 */
import { Vector2 } from "three";

export const CAUSTIC_GLSL = `
void argoWaveTerm(vec2 q, vec2 direction, float frequency, float amplitude, float speed, float phaseOffset, float time, float packetGain, inout float height, inout vec2 gradient) {
    direction = normalize(direction);
    float phase = dot(q, direction) * frequency + time * speed + phaseOffset;
    float scaledAmplitude = amplitude * uWaveAmplitude * packetGain;
    height += sin(phase) * scaledAmplitude;
    gradient += cos(phase) * scaledAmplitude * frequency * direction * uCausticScale;
}
vec3 argoWave(vec2 p, float time) {
    vec2 q = vec2(p.x / uStretchX, p.y / uStretchY) * uCausticScale;
    q += vec2(sin(q.y * 0.31 + time * 0.17), cos(q.x * 0.27 - time * 0.13)) * uCausticFlow * 0.18;
    vec2 travelDirection = normalize(vec2(0.82, 0.57));
    float cycle = fract(time / max(uWavePeriod, 2.0));
    float packetCenter = mix(-8.0, 8.0, cycle);
    float packetDistance = dot(q, travelDirection) - packetCenter;
    float packet = exp(-packetDistance * packetDistance / 2.2);
    float packetGain = 1.0 + packet * uWavePacket;
    float height = 0.0;
    vec2 gradient = vec2(0.0);
    argoWaveTerm(q, vec2(0.961,0.276), 0.92, 0.118, 0.72, 0.000, time, packetGain, height, gradient);
    argoWaveTerm(q, vec2(-0.721,0.693), 1.24, 0.091, -0.58, 1.713, time, packetGain, height, gradient);
    argoWaveTerm(q, vec2(0.310,0.951), 1.58, 0.071, 0.46, 3.426, time, packetGain, height, gradient);
    argoWaveTerm(q, vec2(-0.908,-0.419), 1.93, 0.054, -0.39, 5.139, time, packetGain, height, gradient);
    argoWaveTerm(q, vec2(0.778,-0.628), 2.31, 0.040, 0.34, 6.852, time, packetGain, height, gradient);
    argoWaveTerm(q, vec2(-0.181,0.984), 2.76, 0.029, -0.29, 8.565, time, packetGain, height, gradient);
    argoWaveTerm(q, vec2(0.558,0.830), 3.25, 0.020, 0.25, 10.278, time, packetGain, height, gradient);
    return vec3(height, gradient);
}

vec2 argoRefractedFloor(vec2 surfacePoint, float depth, float time) {
    vec3 wave = argoWave(surfacePoint, time);
    vec3 surfaceNormal = normalize(vec3(-wave.y * uNormalStrength, -wave.z * uNormalStrength, 1.0));
    vec3 incident = normalize(vec3(uSunX, uSunY, -1.0));
    vec3 refracted = refract(incident, surfaceNormal, 1.0 / max(uWaterIor, 1.001));
    float travel = max(depth - wave.x, 0.1) / max(-refracted.z, 0.08);
    return surfacePoint + refracted.xy * travel;
}

float argoCaustic(vec2 receiverPoint, float receiverDepth, float time) {
    float epsilon = mix(0.025, 0.055, clamp(receiverDepth / 6.0, 0.0, 1.0));
    vec2 center = argoRefractedFloor(receiverPoint, receiverDepth, time);
    vec2 dx = (argoRefractedFloor(receiverPoint + vec2(epsilon, 0.0), receiverDepth, time) - center) / epsilon;
    vec2 dy = (argoRefractedFloor(receiverPoint + vec2(0.0, epsilon), receiverDepth, time) - center) / epsilon;
    float jacobian = abs(dx.x * dy.y - dx.y * dy.x);
    float compression = min(18.0, 1.0 / max(jacobian, 0.035));
    float focusWidth = uFocusRange + uSunSize * receiverDepth * 0.7;
    float focused = smoothstep(uFocusThreshold, uFocusThreshold + max(focusWidth, 0.02), compression);
    float ridge = pow(focused, max(uCausticSharpness, 0.2));
    float halo = smoothstep(0.95, uFocusThreshold + focusWidth, compression) * uHaloStrength;
    float attenuation = exp(-receiverDepth * uAbsorption);
    return (ridge + halo) * attenuation;
}
`;

export const FLOOR_VERTEX = `
varying vec2 vWorld;
void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorld = worldPosition.xy;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`;

export const FLOOR_FRAGMENT = `
precision highp float;
varying vec2 vWorld;
uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uTopColor;
uniform vec3 uBottomColor;
uniform vec3 uCausticColor;
uniform vec3 uFogColor;
uniform float uStretchX;
uniform float uStretchY;
uniform float uCausticIntensity;
uniform float uCausticScale;
uniform float uCausticFlow;
uniform float uWaveAmplitude;
uniform float uWavePacket;
uniform float uWavePeriod;
uniform float uNormalStrength;
uniform float uSeabedDepth;
uniform float uWaterIor;
uniform float uSunX;
uniform float uSunY;
uniform float uSunSize;
uniform float uFocusThreshold;
uniform float uFocusRange;
uniform float uCausticSharpness;
uniform float uHaloStrength;
uniform float uAbsorption;
uniform float uFogEnabled;
uniform float uFogDensity;
uniform float uFogScattering;
uniform float uFogAnisotropy;
uniform float uFogDepthFalloff;
uniform float uFogNoiseScale;
uniform float uFogNoiseSpeed;
${CAUSTIC_GLSL}

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}
float valueNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1,0)), f.x), mix(hash21(i + vec2(0,1)), hash21(i + vec2(1)), f.x), f.y);
}
void main() {
    float vertical = gl_FragCoord.y / max(uResolution.y, 1.0);
    vec3 base = mix(uBottomColor, uTopColor, vertical * 0.72);
    float sediment = valueNoise(vWorld * 0.72) * 0.035 + valueNoise(vWorld * 2.8) * 0.012;
    base *= 0.88 + sediment;
    float caustic = argoCaustic(vWorld, uSeabedDepth, uTime) * uCausticIntensity;
    vec3 radiance = base + uCausticColor * caustic;
    float densityVariation = mix(0.72, 1.35, valueNoise(vWorld * uFogNoiseScale + uTime * uFogNoiseSpeed * 0.05));
    float opticalDepth = uFogEnabled * uFogDensity * uSeabedDepth * densityVariation;
    float transmittance = exp(-opticalDepth);
    float g = clamp(uFogAnisotropy, -0.85, 0.85);
    float phase = (1.0 - g * g) / pow(max(1.0 + g * g - 1.44 * g, 0.05), 1.5);
    float scatter = (1.0 - transmittance) * uFogScattering * (0.24 + phase * 0.16) * uFogDepthFalloff;
    radiance = radiance * transmittance + uFogColor * scatter;
    gl_FragColor = vec4(radiance, 1.0);
}
`;

export const PARTICLE_VERTEX = `
attribute float aPhase;
attribute float aSize;
uniform float uTime;
uniform float uSpeed;
uniform float uSize;
uniform float uBurst;
void main() {
    vec3 p = position;
    p.x += sin(uTime * uSpeed * 0.43 + aPhase * 5.7) * (0.16 + uBurst * 0.3);
    p.y += cos(uTime * uSpeed * 0.31 + aPhase * 4.1) * (0.13 + uBurst * 0.22);
    p.z += sin(uTime * uSpeed * 0.19 + aPhase * 7.3) * 0.08;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = max(1.0, uSize * aSize * (7.0 / max(1.0, -mv.z)));
}
`;

export const PARTICLE_FRAGMENT = `
precision highp float;
uniform vec3 uColor;
void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    if (d > 0.5) discard;
    float alpha = smoothstep(0.5, 0.08, d) * 0.34;
    gl_FragColor = vec4(uColor, alpha);
}
`;

export const LIQUID_POST_SHADER = {
    uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0 },
        uStrength: { value: 0.05 },
        uScale: { value: 18 },
        uSpeed: { value: 1 },
        uComplexity: { value: 3 },
        uEnabled: { value: 1 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D tDiffuse;
        uniform float uTime, uStrength, uScale, uSpeed, uComplexity, uEnabled;
        float hash21(vec2 p){ p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y); }
        float noise2(vec2 p){ vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1)),f.x),f.y); }
        float fbm(vec2 p){ float v=0.0,a=0.5;mat2 r=mat2(0.8,-0.6,0.6,0.8);for(int i=0;i<5;i++){if(float(i)>=uComplexity+1.0)break;v+=noise2(p)*a;p=r*p*2.03+17.1;a*=0.5;}return v; }
        void main(){
            if(uEnabled<0.5){gl_FragColor=texture2D(tDiffuse,vUv);return;}
            float t=uTime*uSpeed*0.12;
            vec2 p=vUv*uScale;
            vec2 warp=vec2(fbm(p+vec2(t,-t*0.7)),fbm(p+vec2(19.4,-7.2)+vec2(-t*0.6,t)))-0.5;
            vec2 edge=0.5-abs(vUv-0.5);
            float safeEdge=smoothstep(0.0,0.055,min(edge.x,edge.y));
            vec2 uv=vUv+warp*uStrength*0.075*safeEdge;
            gl_FragColor=texture2D(tDiffuse,uv);
        }
    `,
};

export const CAMERA_LENS_SHADER = {
    uniforms: {
        tDiffuse: { value: null }, uEnabled: { value: 0 }, uStrength: { value: 0.18 },
        uCubicStrength: { value: 0.04 }, uZoom: { value: 1.12 }, uAspect: { value: 1 },
        uCenter: { value: new Vector2(0, 0) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
        precision highp float; varying vec2 vUv; uniform sampler2D tDiffuse;
        uniform float uEnabled, uStrength, uCubicStrength, uZoom, uAspect; uniform vec2 uCenter;
        void main(){
            if(uEnabled < 0.5){ gl_FragColor=texture2D(tDiffuse,vUv); return; }
            vec2 p=vUv*2.0-1.0-uCenter; p.x*=uAspect; float r2=dot(p,p);
            p*=1.0+uStrength*r2+uCubicStrength*r2*r2; p/=max(uZoom,0.01); p.x/=uAspect;
            vec2 uv=(p+uCenter+1.0)*0.5;
            float inside=step(0.0,uv.x)*step(0.0,uv.y)*step(uv.x,1.0)*step(uv.y,1.0);
            gl_FragColor=texture2D(tDiffuse,clamp(uv,0.0,1.0))*inside;
        }
    `,
};

/** A camera-facing light shaft for one of the three columns on the last slide. */
export const LIGHT_VERTEX = `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`;

export const LIGHT_FRAGMENT = `
    precision highp float;
    varying vec2 vUv;
    uniform vec3 uColor;
    uniform float uIntensity;
    uniform float uTime;
    uniform float uPhase;
    uniform float uSourceWidth;
    uniform float uSpread;
    uniform float uSoftness;
    uniform float uTurbulence;
    uniform float uFloorGlow;
    void main() {
        float depth = 1.0 - vUv.y;
        float waves = sin(vUv.x * 19.0 + uTime * 0.72 + uPhase)
            + 0.46 * sin(vUv.x * 37.0 - uTime * 0.51 + uPhase * 1.7);
        float bend = waves * uTurbulence * (0.018 + depth * 0.07);
        float halfWidth = max(0.008, uSourceWidth * 0.5 + depth * uSpread * 0.5);
        float edge = halfWidth - abs(vUv.x - 0.5 - bend);
        float volume = smoothstep(-uSoftness, uSoftness, edge);
        volume *= smoothstep(0.0, 0.07, depth) * (1.0 - smoothstep(0.62, 0.9, depth));
        volume *= 0.78 + 0.22 * sin((vUv.x + depth * 0.13) * 29.0 - uTime * 0.62 + uPhase);

        float sourceX = 1.0 - smoothstep(uSourceWidth * 0.42, uSourceWidth * 0.58, abs(vUv.x - 0.5 - bend * 0.16));
        float sourceY = smoothstep(0.952, 0.978, vUv.y) * (1.0 - smoothstep(0.992, 1.0, vUv.y));
        float source = sourceX * sourceY;

        vec2 floorUv = vec2((vUv.x - 0.5 - bend) / max(halfWidth * 1.5, 0.01), (vUv.y - 0.12) / 0.075);
        float floorPool = exp(-dot(floorUv, floorUv) * 2.0) * uFloorGlow;
        float alpha = (volume * 0.32 + source * 0.95 + floorPool) * uIntensity;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor * (0.9 + source * 0.45), alpha);
    }`;

/** One challenge cell: an image inside a smooth Voronoi boundary, lit by the same caustics as the floor. */
export const CELL_VERTEX = `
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

export const CELL_FRAGMENT = `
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
