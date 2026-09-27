/**
 * ARGO Dedicated Shaders
 * Isolated from global and pictures shaders.
 * Optimized for 6-8 precalculated loose organic balloon cells without UI freezes.
 */

export const argoOrganicVoronoiShader = `#version 300 es
precision highp float;

#define PI 3.14159265359
#define MAX_CELLS 16

in vec2 v_uv;
out vec4 fragColor;

// Textures
uniform sampler2D u_texture;
uniform sampler2D u_textureOld;
uniform sampler2D u_blurred;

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
uniform vec3 u_imageTransform;
uniform vec3 u_imageTransformOld;
uniform vec2 u_textureSizeOld;

// Organic Voronoi parameters
uniform vec2 u_allCenters[MAX_CELLS];
uniform int u_cellCount;
uniform int u_thisCellIndex;
uniform vec2 u_boundsOffset;
uniform float u_gap;
uniform float u_smoothness;
uniform float u_maxRadius;

// Refraction
uniform float u_refThickness;
uniform float u_refFactor;

// Chromatic dispersion
uniform float u_dispersionR;
uniform float u_dispersionG;
uniform float u_dispersionB;

// Dispersion blur
uniform float u_baseDispersion;
uniform float u_hoverDispersion;

// Fresnel
uniform float u_fresnelRange;
uniform float u_fresnelHardness;
uniform float u_fresnelFactor;

// Glare
uniform float u_glareAngle;
uniform float u_glareFactor;
uniform float u_glareConvergence;
uniform float u_glareRange;
uniform float u_glareHardness;

// Shine & lighting
uniform float u_shineStrength;
uniform float u_lightingIntensity;

// Tint
uniform vec4 u_tint;

// Quality
uniform float u_quality;

// ──────── Smooth minimum (polynomial) ────────
float smin(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
}

// ──────── Smooth maximum (polynomial) ────────
float smax(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return max(a, b) + h * h * k * 0.25;
}

// ──────── Organic Voronoi SDF with loose radial boundary ────────
float sdOrganicVoronoi(vec2 p) {
    if (u_cellCount < 1) return 1000.0;

    vec2 thisCenter = u_allCenters[u_thisCellIndex];
    float distToThis = length(p - thisCenter);

    float maxR = u_maxRadius > 0.0 ? u_maxRadius : 175.0;

    if (u_cellCount == 1) {
        return distToThis - maxR + u_gap * 0.5;
    }

    float distToOthers = 100000.0;
    bool foundOther = false;

    for (int i = 0; i < MAX_CELLS; i++) {
        if (i >= u_cellCount) break;
        if (i == u_thisCellIndex) continue;

        vec2 otherCenter = u_allCenters[i];
        float distToOther = length(p - otherCenter);

        if (!foundOther) {
            distToOthers = distToOther;
            foundOther = true;
        } else {
            distToOthers = smin(distToOthers, distToOther, u_smoothness);
        }
    }

    if (!foundOther) {
        return distToThis - maxR + u_gap * 0.5;
    }

    float voronoiSDF = (distToThis - distToOthers) * 0.5 + u_gap * 0.5;

    if (u_maxRadius <= 0.0) {
        return voronoiSDF;
    }

    float outerSDF = distToThis - u_maxRadius;
    float k = max(u_smoothness * 0.5, 12.0);
    float sdf = smax(voronoiSDF, outerSDF, k);
    return sdf;
}

// ──────── Optimized SDF gradient ────────
vec2 sdfGradient(vec2 p, float sdf0) {
    float eps = 2.5;
    float dx = sdOrganicVoronoi(p + vec2(eps, 0.0)) - sdf0;
    float dy = sdOrganicVoronoi(p + vec2(0.0, eps)) - sdf0;
    vec2 g = vec2(dx, dy);
    float len = length(g);
    return len > 0.001 ? g / len : vec2(0.0);
}

// ──────── 3D inflated surface normal ────────
vec3 getInflatedNormal(vec2 grad2D, float depth, float maxD) {
    float t = clamp(depth / max(maxD, 1.0), 0.0, 1.0);
    float zFactor = sqrt(max(0.0, 1.0 - (1.0 - t) * (1.0 - t)));
    vec2 lateral = grad2D * (1.0 - t) * 0.8;
    float z = max(0.1, zFactor);
    return normalize(vec3(lateral, z));
}

// ──────── Aspect-correct UV (Cover logic) ────────
vec2 applyTransform(vec2 baseUV, vec3 transform) {
    if (transform.x <= 0.0) return baseUV;
    vec2 uv = (baseUV - 0.5) / transform.x + 0.5;
    uv.x -= transform.y;
    uv.y += transform.z;
    return uv;
}

vec2 getTexUV(vec2 uv, vec2 size, vec2 resolution) {
    if (size.x <= 0.0 || size.y <= 0.0 || resolution.x <= 0.0 || resolution.y <= 0.0) return uv;

    float screenAspect = resolution.x / resolution.y;
    float imageAspect = size.x / size.y;
    float aspect = screenAspect / imageAspect;

    vec2 tUV = uv;
    if (aspect < 1.0) {
        tUV.x = (uv.x - 0.5) * aspect + 0.5;
    } else {
        tUV.y = (uv.y - 0.5) * (1.0 / aspect) + 0.5;
    }
    return tUV;
}

float vec2ToAngle(vec2 v) {
    float angle = atan(v.y, v.x);
    if (angle < 0.0) angle += 2.0 * PI;
    return angle;
}

vec4 getTextureDispersionOrganic(
    sampler2D texSharp,
    sampler2D texBlur,
    float mixRate,
    vec2 baseUV,
    vec2 normal,
    float edgeFactor,
    float dispersionFactor
) {
    vec2 offset = -normal * edgeFactor * 0.25;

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
    vec2 uv = v_uv;
    vec2 localPixel = vec2(uv.x, 1.0 - uv.y) * u_resolution;
    vec2 globalPixel = localPixel + u_boundsOffset;

    float sdf = sdOrganicVoronoi(globalPixel);

    float aa = smoothstep(2.0, -2.0, sdf);
    if (aa < 0.001) {
        fragColor = vec4(0.0);
        return;
    }

    float depth = -sdf;
    vec2 thisCenter = u_allCenters[u_thisCellIndex];
    float maxD = length(globalPixel - thisCenter) + depth;
    maxD = max(maxD, 50.0);

    float edgeDistNorm = clamp(depth / max(maxD * 0.5, 1.0), 0.0, 1.0);
    float edgeDistInv = 1.0 - edgeDistNorm;

    vec2 grad = sdfGradient(globalPixel, sdf);
    vec3 normal3D = getInflatedNormal(grad, depth, maxD * 0.5);
    vec2 normal = normal3D.xy;

    vec2 texUVNew = applyTransform(getTexUV(uv, u_textureSize, u_resolution), u_imageTransform);
    vec2 texUVOld = applyTransform(getTexUV(uv, u_textureSizeOld, u_resolution), u_imageTransformOld);

    float nmerged = depth;
    float edgeFactor = 0.0;
    float thickness = u_refThickness;
    if (nmerged > 0.0 && nmerged < thickness) {
        float x_R_ratio = 1.0 - nmerged / thickness;
        float thetaI = asin(pow(x_R_ratio, 2.0));
        float thetaT = asin(1.0 / u_refFactor * sin(thetaI));
        edgeFactor = -1.0 * tan(thetaT - thetaI);
    }

    float edgeH = clamp(nmerged / thickness, 0.0, 1.0);
    float effectStrength = u_transition;

    float dispersionAmount = mix(u_baseDispersion, u_hoverDispersion, u_hovered) * u_transition;
    float blurMix = edgeFactor > 0.0 ? edgeH : 1.0;

    vec4 refractedNew;
    vec4 refractedOld;

    if (edgeFactor > 0.0) {
        refractedNew = getTextureDispersionOrganic(
            u_texture, u_blurred, blurMix,
            texUVNew, normal, edgeFactor, dispersionAmount * 2.0
        );
        refractedOld = u_hasOld > 0.5
            ? getTextureDispersionOrganic(
                u_textureOld, u_blurred, blurMix,
                texUVOld, normal, edgeFactor, dispersionAmount * 2.0
            )
            : refractedNew;
    } else {
        refractedNew = texture(u_texture, texUVNew);
        refractedOld = u_hasOld > 0.5 ? texture(u_textureOld, texUVOld) : refractedNew;
    }

    vec4 refractedColor = mix(refractedOld, refractedNew, u_imageMix);

    vec4 clearNew = texture(u_texture, texUVNew);
    vec4 clearOld = u_hasOld > 0.5 ? texture(u_textureOld, texUVOld) : clearNew;
    vec4 clearColor = mix(clearOld, clearNew, u_imageMix);

    vec4 tintedColor = mix(refractedColor, vec4(u_tint.rgb, 1.0), u_tint.a * 0.8);

    if (u_fresnelFactor > 0.001) {
        vec3 viewDir = vec3(0.0, 0.0, 1.0);
        float NdotV = max(0.0, dot(normal3D, viewDir));
        float fres = pow(1.0 - NdotV, 2.0);
        fres = smoothstep(1.0 - u_fresnelHardness, 1.0, fres);
        vec3 reflectionColor = vec3(1.0) * fres * u_fresnelFactor;
        tintedColor.rgb += reflectionColor;
    }

    if (u_glareFactor > 0.001 && u_quality > 0.5) {
        float glareGeoFactor = clamp(
            pow(
                1.0 + sdf / 1500.0
                    * pow(500.0 / max(u_glareRange, 1.0), 2.0)
                    + u_glareHardness,
                5.0
            ),
            0.0, 1.0
        );

        vec2 normDir = length(normal) > 0.001 ? normalize(normal) : vec2(0.0);
        float gAngle = (vec2ToAngle(normDir) - PI / 4.0 + u_glareAngle) * 2.0;
        bool glareFarside = (gAngle > PI * 1.5 && gAngle < PI * 3.5) || gAngle < -PI * 0.5;

        float glareAngleFactor = (0.5 + sin(gAngle) * 0.5)
            * (glareFarside ? 0.8 : 1.2) * u_glareFactor;
        glareAngleFactor = clamp(
            pow(glareAngleFactor, 0.1 + u_glareConvergence * 2.0),
            0.0, 1.0
        );

        tintedColor.rgb += vec3(glareAngleFactor * glareGeoFactor * 0.5);
    }

    float highlightMask = mix(0.2, 1.0, u_highlight);
    vec2 toCenter = globalPixel - thisCenter;
    float angle = atan(toCenter.y, toCenter.x);
    float shine = pow(max(edgeDistInv - 0.5, 0.0) * 2.0, 3.0) * u_shineStrength * effectStrength * highlightMask;
    vec3 shineColor = vec3(shine);
    shineColor.r += shine * 0.32 * u_hovered;
    shineColor.g += shine * 0.22 * u_hovered;
    tintedColor.rgb += shineColor;

    float glassBlend = pow(smoothstep(0.55, 1.0, edgeDistInv), 0.6);
    vec4 finalColor = mix(clearColor, tintedColor, glassBlend * effectStrength);
    finalColor = mix(clearColor, finalColor, u_transition);

    float hIntensity = u_lightingIntensity * 0.1;
    float highlight3D = pow(max(0.0, cos(angle - 2.09)), 4.0) * hIntensity;
    float shadow3D = pow(max(0.0, cos(angle - (-1.05))), 2.0) * hIntensity;
    float lightingMask = pow(edgeDistInv, 2.0);
    finalColor.rgb += highlight3D * lightingMask;
    finalColor.rgb -= shadow3D * lightingMask;

    finalColor.a *= aa;
    fragColor = finalColor;
}
`;
