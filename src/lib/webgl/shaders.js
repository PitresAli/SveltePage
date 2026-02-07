/**
 * All GLSL shader sources for the liquid glass multi-pass pipeline.
 * WebGL2 / GLSL 300 es
 */

// ─── Shared vertex shader ───
export const vertexShader = `#version 300 es
in vec2 a_position;
out vec2 v_uv;
void main() {
    v_uv = (a_position + 1.0) * 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

// ─── Vertical Gaussian blur pass ───
export const blurVShader = `#version 300 es
precision highp float;

#define MAX_BLUR_RADIUS 64

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_source;
uniform vec2 u_resolution;
uniform int u_blurRadius;
uniform float u_blurWeights[MAX_BLUR_RADIUS + 1];

void main() {
    vec2 texelSize = 1.0 / u_resolution;
    vec4 color = texture(u_source, v_uv) * u_blurWeights[0];
    for (int i = 1; i <= MAX_BLUR_RADIUS; ++i) {
        if (i > u_blurRadius) break;
        float w = u_blurWeights[i];
        vec2 offset = vec2(0.0, float(i) * texelSize.y);
        color += texture(u_source, v_uv + offset) * w;
        color += texture(u_source, v_uv - offset) * w;
    }
    fragColor = color;
}
`;

// ─── Horizontal Gaussian blur pass ───
export const blurHShader = `#version 300 es
precision highp float;

#define MAX_BLUR_RADIUS 64

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_source;
uniform vec2 u_resolution;
uniform int u_blurRadius;
uniform float u_blurWeights[MAX_BLUR_RADIUS + 1];

void main() {
    vec2 texelSize = 1.0 / u_resolution;
    vec4 color = texture(u_source, v_uv) * u_blurWeights[0];
    for (int i = 1; i <= MAX_BLUR_RADIUS; ++i) {
        if (i > u_blurRadius) break;
        float w = u_blurWeights[i];
        vec2 offset = vec2(float(i) * texelSize.x, 0.0);
        color += texture(u_source, v_uv + offset) * w;
        color += texture(u_source, v_uv - offset) * w;
    }
    fragColor = color;
}
`;

// ─── Main compositing / glass shader ───
export const mainFragmentShader = `#version 300 es
precision highp float;

#define PI 3.14159265359

in vec2 v_uv;
out vec4 fragColor;

// Textures
uniform sampler2D u_texture;       // current image (sharp)
uniform sampler2D u_textureOld;    // previous image for crossfade
uniform sampler2D u_blurred;       // Gaussian-blurred version of current

// Resolution & time
uniform vec2 u_resolution;
uniform float u_time;

// Hover / transition
uniform float u_hovered;
uniform float u_highlight;
uniform float u_transition;
uniform float u_imageMix;
uniform float u_hasOld;

// Texture sizes for aspect correction
uniform vec2 u_textureSize;
uniform vec2 u_textureSizeOld;

// Glass shape
uniform float u_maskRadius;

// Refraction (Snell's law based)
uniform float u_refThickness;   // glass edge thickness (px-like, default 20)
uniform float u_refFactor;      // refractive index (default 1.4)

// Chromatic dispersion offsets (per-channel IOR shift)
uniform float u_dispersionR;    // e.g. -0.02
uniform float u_dispersionG;    // e.g.  0.0
uniform float u_dispersionB;    // e.g. +0.02

// Dispersion blur (how much blurred texture is mixed at edges)
uniform float u_baseDispersion;
uniform float u_hoverDispersion;

// Fresnel reflection
uniform float u_fresnelRange;
uniform float u_fresnelHardness;
uniform float u_fresnelFactor;

// Glare
uniform float u_glareAngle;
uniform float u_glareFactor;
uniform float u_glareConvergence;
uniform float u_glareRange;
uniform float u_glareHardness;

// Shine & lighting (legacy, kept for compatibility)
uniform float u_shineStrength;
uniform float u_lightingIntensity;

// Tint
uniform vec4 u_tint;

// Quality (0=off, 1=low, 2=medium, 3=high)
uniform float u_quality;

// ──────── SDF ────────
float sdCircle(vec2 p, float r) {
    return length(p) - r;
}

// Compute 3D surface normal (Sphere model)
vec3 getNormal(vec2 center, vec2 p, float r) {
    vec2 pos = p - center;
    float dist = length(pos);
    if (dist > r) return vec3(0.0, 0.0, 1.0);
    float z = sqrt(max(0.0, r*r - dist*dist));
    return normalize(vec3(pos, z));
}

// ──────── Aspect-correct UV ────────
vec2 getTexUV(vec2 uv, vec2 size) {
    if (size.x <= 0.0 || size.y <= 0.0) return uv;
    float texAspect = size.x / size.y;
    vec2 tUV = uv;
    if (texAspect > 1.0) {
        tUV.x = (uv.x - 0.5) / texAspect + 0.5;
    } else {
        tUV.y = (uv.y - 0.5) * texAspect + 0.5;
    }
    return tUV;
}

// ──────── Angle utility ────────
float vec2ToAngle(vec2 v) {
    float angle = atan(v.y, v.x);
    if (angle < 0.0) angle += 2.0 * PI;
    return angle;
}

// ──────── Chromatic dispersion texture sampling ────────
// Samples sharp and blurred textures per-channel with different IOR-based offsets
vec4 getTextureDispersion(
    sampler2D texSharp,
    sampler2D texBlur,
    float mixRate,
    vec2 baseUV,
    vec2 normal,
    float edgeFactor,
    float dpr,
    float dispersionFactor
) {
    // Per-channel refraction offsets 
    // Multiplier boosted to 0.25 (was 0.05) to ensure visible refraction
    vec2 offset = -normal * edgeFactor * 0.25 * dpr;

    float bgR_s = texture(texSharp, baseUV + offset * (1.0 - u_dispersionR * dispersionFactor)).r;
    float bgG_s = texture(texSharp, baseUV + offset * (1.0 - u_dispersionG * dispersionFactor)).g;
    float bgB_s = texture(texSharp, baseUV + offset * (1.0 - u_dispersionB * dispersionFactor)).b;

    float bgR_b = texture(texBlur, baseUV + offset * (1.0 - u_dispersionR * dispersionFactor)).r;
    float bgG_b = texture(texBlur, baseUV + offset * (1.0 - u_dispersionG * dispersionFactor)).g;
    float bgB_b = texture(texBlur, baseUV + offset * (1.0 - u_dispersionB * dispersionFactor)).b;

    vec4 pixel;
    pixel.r = mix(bgR_s, bgR_b, mixRate);
    pixel.g = mix(bgG_s, bgG_b, mixRate);
    pixel.b = mix(bgB_s, bgB_b, mixRate);
    pixel.a = 1.0;
    return pixel;
}


void main() {
    // UV in square canvas space [0,1]
    vec2 uv = v_uv;
    vec2 center = vec2(0.5, 0.5);
    vec2 toCenter = uv - center;
    float radius = u_maskRadius;

    // SDF distance (negative = inside shape)
    float sdf = sdCircle(toCenter, radius);

    // Anti-aliased edge (smooth instead of discard)
    float aa = smoothstep(0.002, -0.002, sdf);
    if (aa < 0.001) {
        fragColor = vec4(0.0);
        return;
    }

    // Distances and normalized measures  
    float dist = length(toCenter);
    float nmerged = -sdf * u_resolution.y; // distance inside glass in pixels
    float dpr = 1.0; // we handle DPR in canvas sizing

    // Texture UVs with aspect correction
    vec2 texUVNew = getTexUV(uv, u_textureSize);
    vec2 texUVOld = getTexUV(uv, u_textureSizeOld);

    // ──── Snell's Law edge refraction factor ────
    float edgeFactor = 0.0;
    float thickness = u_refThickness;
    if (nmerged > 0.0 && nmerged < thickness) {
        float x_R_ratio = 1.0 - nmerged / thickness;
        float thetaI = asin(pow(x_R_ratio, 2.0));
        float thetaT = asin(1.0 / u_refFactor * sin(thetaI));
        edgeFactor = -1.0 * tan(thetaT - thetaI);
    }

    // Edge height for blur mixing (0 at edge, 1 at center of thickness)
    float edgeH = clamp(nmerged / thickness, 0.0, 1.0);

    // Effect strength modulated by hover & transition
    float effectStrength = u_transition;

    // SDF-derived 2D normal
    vec3 normal3D = getNormal(center, uv, radius);
    vec2 normal = normal3D.xy; // 2D proxy for old logic

    // ──── Dispersion-aware refracted color ────
    float dispersionAmount = mix(u_baseDispersion, u_hoverDispersion, u_hovered) * u_transition;
    float blurMix = edgeFactor > 0.0 ? edgeH : 1.0; // center = sharp, edge = blurred

    vec4 refractedNew;
    vec4 refractedOld;

    if (edgeFactor > 0.0) {
        // Refracted + dispersed sampling
        // Increased multiplier from 0.05 to 0.25 to make refraction much more visible
        refractedNew = getTextureDispersion(
            u_texture, u_blurred,
            blurMix,
            texUVNew, normal, edgeFactor, dpr, dispersionAmount * 2.0
        );
        refractedOld = u_hasOld > 0.5
            ? getTextureDispersion(
                u_textureOld, u_blurred,
                blurMix,
                texUVOld, normal, edgeFactor, dpr, dispersionAmount * 2.0
            )
            : refractedNew;
    } else {
        // Deep center — show sharp image (glass effect blended via edgeDistNorm below)
        refractedNew = texture(u_texture, texUVNew);
        refractedOld = u_hasOld > 0.5 ? texture(u_textureOld, texUVOld) : refractedNew;
    }

    vec4 refractedColor = mix(refractedOld, refractedNew, u_imageMix);

    // ──── Clear center ────
    vec4 clearNew = texture(u_texture, texUVNew);
    vec4 clearOld = u_hasOld > 0.5 ? texture(u_textureOld, texUVOld) : clearNew;
    vec4 clearColor = mix(clearOld, clearNew, u_imageMix);

    // ──── Tint ────
    vec4 tintedColor = mix(refractedColor, vec4(u_tint.rgb, 1.0), u_tint.a * 0.8);

    // ──── Fresnel reflection ────
    float fresnelFactor = 0.0;
    if (u_fresnelFactor > 0.001) { // Removed quality check to force simplify debugging
        vec3 viewDir = vec3(0.0, 0.0, 1.0);
        float NdotV = max(0.0, dot(normal3D, viewDir));
        
        // Brighter Fresnel (power 2.0 instead of 3.0)
        fresnelFactor = pow(1.0 - NdotV, 2.0);
        
        // Modulate by hardness/range settings
        fresnelFactor = smoothstep(1.0 - u_fresnelHardness, 1.0, fresnelFactor);

        // Additive mix for "glowing" reflection instead of just mix-to-white
        // This ensures it adds light even if the base is dark
        vec3 reflectionColor = vec3(1.0) * fresnelFactor * u_fresnelFactor;
        tintedColor.rgb += reflectionColor;
    }

    // ──── Glare (angle-dependent highlight) ────
    if (u_glareFactor > 0.001 && u_quality > 1.5) {
        float glareGeoFactor = clamp(
            pow(
                1.0 + sdf * u_resolution.y / 1500.0
                    * pow(500.0 / max(u_glareRange, 1.0), 2.0)
                    + u_glareHardness,
                5.0
            ),
            0.0, 1.0
        );

        vec2 normDir = length(normal) > 0.001 ? normalize(normal) : vec2(0.0);
        float glareAngle = (vec2ToAngle(normDir) - PI / 4.0 + u_glareAngle) * 2.0;
        bool glareFarside = (glareAngle > PI * 1.5 && glareAngle < PI * 3.5) || glareAngle < -PI * 0.5;
        
        float glareAngleFactor = (0.5 + sin(glareAngle) * 0.5) 
            * (glareFarside ? 0.8 : 1.2) * u_glareFactor;
        glareAngleFactor = clamp(
            pow(glareAngleFactor, 0.1 + u_glareConvergence * 2.0),
            0.0, 1.0
        );

        tintedColor.rgb += vec3(glareAngleFactor * glareGeoFactor * 0.5);
    }

    // ──── Legacy shine (edge highlight with angle) ────
    float highlightMask = mix(0.2, 1.0, u_highlight);
    float angle = atan(toCenter.y, toCenter.x);
    float edgeDistNorm = dist / radius;
    float shine = pow(max(edgeDistNorm - 0.5, 0.0) * 2.0, 3.0) * u_shineStrength * effectStrength * highlightMask;
    vec3 shineColor = vec3(shine);
    shineColor.r += shine * 0.32 * u_hovered;
    shineColor.g += shine * 0.22 * u_hovered;
    tintedColor.rgb += shineColor;

    // ──── Final composite ────
    // Wide center-to-edge blend (matches original smoothstep(inner,outer,dist) feel)
    float glassBlend = pow(smoothstep(0.55, 1.0, edgeDistNorm), 0.6);
    vec4 finalColor = mix(clearColor, tintedColor, glassBlend * effectStrength);
    finalColor = mix(clearColor, finalColor, u_transition);

    // 3D curvature lighting (subtle)
    // Reduce intensity to prevent black halos, relying on Fresnel/Glare for the main effect
    float hIntensity = u_lightingIntensity * 0.1; 
    float highlight3D = pow(max(0.0, cos(angle - 2.09)), 4.0) * hIntensity;
    float shadow3D = pow(max(0.0, cos(angle - (-1.05))), 2.0) * hIntensity;
    float lightingMask = pow(edgeDistNorm, 2.0); // Removed the * 2.0 inside pow to reduce scale
    finalColor.rgb += highlight3D * lightingMask;
    finalColor.rgb -= shadow3D * lightingMask;

    // Apply anti-aliasing alpha
    finalColor.a *= aa;

    fragColor = finalColor;
}
`;
