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

// ─── Polygon glass shader (Voronoi cells) ───
export const mainFragmentShaderPolygon = `#version 300 es
precision highp float;

#define PI 3.14159265359
#define MAX_POLY_VERTS 20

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
uniform vec2 u_textureSizeOld;

// Polygon shape
uniform vec2 u_polyVertices[MAX_POLY_VERTS];
uniform int u_polyCount;
uniform float u_cornerRadius;
uniform vec2 u_cellCenter;   // centroid in pixel space
uniform float u_maxDepth;    // max inscribed distance for normalization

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

// Smooth minimum function (polynomial)
float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

// Returns signed distance to a polygon (negative = inside)
float sdPolygon(vec2 p, vec2 v[MAX_POLY_VERTS], int n) {
    float d = dot(p - v[0], p - v[0]);
    float s = 1.0;

    // Smoothing factor (squared distance space). 
    // Adjust k to control how much the corners blend. 
    // ~1000-5000 for squared pixels offers visible smoothing for typical sizes.
    float k = 2000.0; 

    for (int i = 0, j = n - 1; i < MAX_POLY_VERTS; i++) {
        if (i >= n) break;

        vec2 e = v[j] - v[i];
        vec2 w = p - v[i];
        vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
        
        float d_edge = dot(b, b);
        d = smin(d, d_edge, k);

        bvec3 cond = bvec3(p.y >= v[i].y, p.y < v[j].y, e.x * w.y > e.y * w.x);
        if (all(cond) || all(not(cond))) s *= -1.0;

        j = i;
    }

    return s * sqrt(d);
}

// Rounded polygon SDF
float sdRoundedPolygon(vec2 p, vec2 v[MAX_POLY_VERTS], int n, float r) {
    return sdPolygon(p, v, n) - r;
}

// Compute SDF gradient (2D normal) via central differences
vec2 sdfGradient(vec2 p, vec2 v[MAX_POLY_VERTS], int n, float r) {
    float eps = 1.0;
    float dx = sdRoundedPolygon(p + vec2(eps, 0.0), v, n, r)
             - sdRoundedPolygon(p - vec2(eps, 0.0), v, n, r);
    float dy = sdRoundedPolygon(p + vec2(0.0, eps), v, n, r)
             - sdRoundedPolygon(p - vec2(0.0, eps), v, n, r);
    vec2 g = vec2(dx, dy);
    float len = length(g);
    return len > 0.001 ? g / len : vec2(0.0);
}

// 3D inflated surface normal from SDF depth
vec3 getInflatedNormal(vec2 grad2D, float depth, float maxD) {
    float t = clamp(depth / max(maxD, 1.0), 0.0, 1.0);
    // Smooth inflation curve — more curvature at edges, flat in center
    float zFactor = sqrt(max(0.0, 1.0 - (1.0 - t) * (1.0 - t)));
    // Scale lateral normal by how close to edge we are
    vec2 lateral = grad2D * (1.0 - t) * 0.8;
    float z = max(0.1, zFactor);
    return normalize(vec3(lateral, z));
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

// ──────── Chromatic dispersion sampling ────────
vec4 getTextureDispersionPoly(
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
    // Flip Y to match Top-Left origin of standard HTML/Canvas coordinates
    // used by d3-delaunay layout engine
    vec2 pixelPos = vec2(uv.x, 1.0 - uv.y) * u_resolution;

    // Compute polygon SDF in pixel space
    float sdf = sdRoundedPolygon(pixelPos, u_polyVertices, u_polyCount, u_cornerRadius);

    // Anti-aliased edge (1px smooth in pixel space)
    float aa = smoothstep(1.0, -1.0, sdf);
    if (aa < 0.001) {
        fragColor = vec4(0.0);
        return;
    }

    // Depth into the shape (pixels, positive = inside)
    float depth = -sdf;
    float maxD = u_maxDepth;

    // Normalized edge distance (0 = edge, 1 = center)
    float edgeDistNorm = clamp(depth / max(maxD, 1.0), 0.0, 1.0);
    // Invert for compatibility with circle shader conventions (0 = center, 1 = edge)
    float edgeDistInv = 1.0 - edgeDistNorm;

    // SDF gradient (outward pointing 2D normal at this pixel)
    vec2 grad = sdfGradient(pixelPos, u_polyVertices, u_polyCount, u_cornerRadius);

    // 3D inflated surface normal
    vec3 normal3D = getInflatedNormal(grad, depth, maxD);
    vec2 normal = normal3D.xy;

    // Texture UVs with aspect correction
    vec2 texUVNew = getTexUV(uv, u_textureSize);
    vec2 texUVOld = getTexUV(uv, u_textureSizeOld);

    // ──── Snell's Law edge refraction ────
    float nmerged = depth; // already in pixels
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

    // ──── Dispersion-aware refracted color ────
    float dispersionAmount = mix(u_baseDispersion, u_hoverDispersion, u_hovered) * u_transition;
    float blurMix = edgeFactor > 0.0 ? edgeH : 1.0;

    vec4 refractedNew;
    vec4 refractedOld;

    if (edgeFactor > 0.0) {
        refractedNew = getTextureDispersionPoly(
            u_texture, u_blurred, blurMix,
            texUVNew, normal, edgeFactor, dispersionAmount * 2.0
        );
        refractedOld = u_hasOld > 0.5
            ? getTextureDispersionPoly(
                u_textureOld, u_blurred, blurMix,
                texUVOld, normal, edgeFactor, dispersionAmount * 2.0
            )
            : refractedNew;
    } else {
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
    if (u_fresnelFactor > 0.001) {
        vec3 viewDir = vec3(0.0, 0.0, 1.0);
        float NdotV = max(0.0, dot(normal3D, viewDir));
        float fres = pow(1.0 - NdotV, 2.0);
        fres = smoothstep(1.0 - u_fresnelHardness, 1.0, fres);
        vec3 reflectionColor = vec3(1.0) * fres * u_fresnelFactor;
        tintedColor.rgb += reflectionColor;
    }

    // ──── Glare ────
    if (u_glareFactor > 0.001 && u_quality > 1.5) {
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

    // ──── Shine ────
    float highlightMask = mix(0.2, 1.0, u_highlight);
    vec2 toCenter = pixelPos - u_cellCenter;
    float angle = atan(toCenter.y, toCenter.x);
    float shine = pow(max(edgeDistInv - 0.5, 0.0) * 2.0, 3.0) * u_shineStrength * effectStrength * highlightMask;
    vec3 shineColor = vec3(shine);
    shineColor.r += shine * 0.32 * u_hovered;
    shineColor.g += shine * 0.22 * u_hovered;
    tintedColor.rgb += shineColor;

    // ──── Final composite ────
    float glassBlend = pow(smoothstep(0.55, 1.0, edgeDistInv), 0.6);
    vec4 finalColor = mix(clearColor, tintedColor, glassBlend * effectStrength);
    finalColor = mix(clearColor, finalColor, u_transition);

    // 3D curvature lighting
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

// ──────── Organic Voronoi Shader (Restored + Fixed) ────────
export const mainFragmentShaderOrganicVoronoi = `#version 300 es
precision highp float;

#define PI 3.14159265359
#define MAX_CELLS 100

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
uniform vec2 u_textureSizeOld;

// Organic Voronoi parameters
uniform vec2 u_allCenters[MAX_CELLS];
uniform int u_cellCount;
uniform int u_thisCellIndex;
uniform vec2 u_boundsOffset;
uniform float u_gap;
uniform float u_smoothness;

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

// ──────── Organic Voronoi SDF ────────
float sdOrganicVoronoi(vec2 p) {
    if (u_cellCount < 1) return 1000.0;
    
    vec2 thisCenter = u_allCenters[u_thisCellIndex];
    float distToThis = length(p - thisCenter);
    
    if (u_cellCount == 1) {
        float maxRadius = u_smoothness * 4.0;
        return distToThis - maxRadius + u_gap * 0.5;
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
        float maxRadius = u_smoothness * 4.0;
        return distToThis - maxRadius + u_gap * 0.5;
    }
    
    float sdf = (distToThis - distToOthers) * 0.5 + u_gap * 0.5;
    return sdf;
}


// ──────── SDF gradient (2D normal) ────────
vec2 sdfGradient(vec2 p) {
    float eps = 2.0;
    float dx = sdOrganicVoronoi(p + vec2(eps, 0.0)) - sdOrganicVoronoi(p - vec2(eps, 0.0));
    float dy = sdOrganicVoronoi(p + vec2(0.0, eps)) - sdOrganicVoronoi(p - vec2(0.0, eps));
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
vec2 getTexUV(vec2 uv, vec2 size, vec2 resolution) {
    if (size.x <= 0.0 || size.y <= 0.0 || resolution.x <= 0.0 || resolution.y <= 0.0) return uv;
    
    float screenAspect = resolution.x / resolution.y;
    float imageAspect = size.x / size.y;
    float aspect = screenAspect / imageAspect;
    
    vec2 tUV = uv;
    // If screen is wider relative to image (aspect > 1), crop height
    // If screen is taller relative to image (aspect < 1), crop width
    
    if (aspect < 1.0) { 
        // Screen is Taller -> Scale X (width) to cover
        // X coord maps to middle portion of texture
        tUV.x = (uv.x - 0.5) * aspect + 0.5;
    } else {
        // Screen is Wider -> Scale Y (height) to cover
        // Y coord maps to middle portion of texture
        tUV.y = (uv.y - 0.5) * (1.0 / aspect) + 0.5;
    }
    return tUV;
}

// ──────── Angle utility ────────
float vec2ToAngle(vec2 v) {
    float angle = atan(v.y, v.x);
    if (angle < 0.0) angle += 2.0 * PI;
    return angle;
}

// ──────── Chromatic dispersion sampling ────────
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
    // Convert to local pixel space - flip Y to match top-left origin of CSS layout
    vec2 localPixel = vec2(uv.x, 1.0 - uv.y) * u_resolution;
    vec2 globalPixel = localPixel + u_boundsOffset;

    // Compute organic SDF
    float sdf = sdOrganicVoronoi(globalPixel);

    float aa = smoothstep(2.0, -2.0, sdf);
    if (aa < 0.001) {
        fragColor = vec4(0.0);
        return;
    }

    // Depth into the shape
    float depth = -sdf;
    vec2 thisCenter = u_allCenters[u_thisCellIndex];
    float maxD = length(globalPixel - thisCenter) + depth;
    maxD = max(maxD, 50.0);

    float edgeDistNorm = clamp(depth / max(maxD * 0.5, 1.0), 0.0, 1.0);
    float edgeDistInv = 1.0 - edgeDistNorm;

    vec2 grad = sdfGradient(globalPixel);
    vec3 normal3D = getInflatedNormal(grad, depth, maxD * 0.5);
    vec2 normal = normal3D.xy;

    // Texture UVs with aspect correction (Use updated getTexUV)
    vec2 texUVNew = getTexUV(uv, u_textureSize, u_resolution);
    vec2 texUVOld = getTexUV(uv, u_textureSizeOld, u_resolution);

    // ──── Snell's Law edge refraction ────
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

    // ──── Dispersion-aware refracted color ────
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

    // ──── Clear center ────
    vec4 clearNew = texture(u_texture, texUVNew);
    vec4 clearOld = u_hasOld > 0.5 ? texture(u_textureOld, texUVOld) : clearNew;
    vec4 clearColor = mix(clearOld, clearNew, u_imageMix);

    // ──── Tint ────
    vec4 tintedColor = mix(refractedColor, vec4(u_tint.rgb, 1.0), u_tint.a * 0.8);

    // ──── Fresnel reflection ────
    if (u_fresnelFactor > 0.001) {
        vec3 viewDir = vec3(0.0, 0.0, 1.0);
        float NdotV = max(0.0, dot(normal3D, viewDir));
        float fres = pow(1.0 - NdotV, 2.0);
        fres = smoothstep(1.0 - u_fresnelHardness, 1.0, fres);
        vec3 reflectionColor = vec3(1.0) * fres * u_fresnelFactor;
        tintedColor.rgb += reflectionColor;
    }

    // ──── Glare ────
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

    // ──── Shine ────
    float highlightMask = mix(0.2, 1.0, u_highlight);
    vec2 toCenter = globalPixel - thisCenter;
    float angle = atan(toCenter.y, toCenter.x);
    float shine = pow(max(edgeDistInv - 0.5, 0.0) * 2.0, 3.0) * u_shineStrength * effectStrength * highlightMask;
    vec3 shineColor = vec3(shine);
    shineColor.r += shine * 0.32 * u_hovered;
    shineColor.g += shine * 0.22 * u_hovered;
    tintedColor.rgb += shineColor;

    // ──── Final composite ────
    float glassBlend = pow(smoothstep(0.55, 1.0, edgeDistInv), 0.6);
    vec4 finalColor = mix(clearColor, tintedColor, glassBlend * effectStrength);
    finalColor = mix(clearColor, finalColor, u_transition);

    // 3D curvature lighting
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

// ─── Petal glass shader ─────────────────────────────────────────────────────
// Precision polygon SDF (canonical Quilez, no smin scalloping).
// Image is mapped relative to the petal's bounding box — the full image fills
// the petal, not the full canvas — so the image isn't zoomed/cropped.
// Hover highlight is interior-only (shine ring + tint) — no exterior glow,
// no scaling, no size change.
export const mainFragmentShaderPetalGlass = `#version 300 es
precision highp float;

#define PI 3.14159265359
#define MAX_POLY_VERTS 32

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_texture;
uniform sampler2D u_textureOld;
uniform sampler2D u_blurred;

uniform vec2  u_resolution;
uniform float u_time;

uniform float u_hovered;
uniform float u_highlight;
uniform float u_transition;
uniform float u_imageMix;
uniform float u_hasOld;

uniform vec2  u_textureSize;
uniform vec2  u_textureSizeOld;

// Polygon shape
uniform vec2  u_polyVertices[MAX_POLY_VERTS];
uniform int   u_polyCount;
uniform float u_cornerRadius;
uniform vec2  u_cellCenter;
uniform float u_maxDepth;

// Petal bounding box (canvas pixels) — used to map image to petal, not full canvas
uniform vec2  u_boundsMin;
uniform vec2  u_boundsMax;

uniform float u_refThickness;
uniform float u_refFactor;

uniform float u_dispersionR;
uniform float u_dispersionG;
uniform float u_dispersionB;
uniform float u_baseDispersion;
uniform float u_hoverDispersion;

uniform float u_fresnelHardness;
uniform float u_fresnelFactor;

uniform float u_glareAngle;
uniform float u_glareFactor;
uniform float u_glareConvergence;
uniform float u_glareRange;
uniform float u_glareHardness;

uniform float u_shineStrength;
uniform float u_lightingIntensity;

uniform vec4  u_tint;
uniform float u_quality;

// ── Precise polygon SDF (canonical Quilez — no smin, no scalloping) ──────────
float sdPolygonPrecise(vec2 p, vec2 v[MAX_POLY_VERTS], int n) {
    float d = dot(p - v[0], p - v[0]);
    float s = 1.0;
    int j = n - 1;
    for (int i = 0; i < MAX_POLY_VERTS; i++) {
        if (i >= n) break;
        vec2 e = v[j] - v[i];
        vec2 w = p - v[i];
        vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
        d = min(d, dot(b, b));
        bvec3 c = bvec3(p.y >= v[i].y, p.y < v[j].y, e.x * w.y > e.y * w.x);
        if (all(c) || all(not(c))) s *= -1.0;
        j = i;
    }
    return s * sqrt(d);
}

float sdPetal(vec2 p, vec2 v[MAX_POLY_VERTS], int n, float r) {
    return sdPolygonPrecise(p, v, n) - r;
}

vec2 sdfGrad(vec2 p, vec2 v[MAX_POLY_VERTS], int n, float r) {
    float eps = 1.5;
    vec2 g = vec2(
        sdPetal(p + vec2(eps, 0.0), v, n, r) - sdPetal(p - vec2(eps, 0.0), v, n, r),
        sdPetal(p + vec2(0.0, eps), v, n, r) - sdPetal(p - vec2(0.0, eps), v, n, r)
    );
    float l = length(g);
    return l > 0.001 ? g / l : vec2(0.0);
}

vec3 inflatedNormal(vec2 g2d, float depth, float maxD) {
    float t = clamp(depth / max(maxD, 1.0), 0.0, 1.0);
    float z = sqrt(max(0.0, 1.0 - (1.0 - t) * (1.0 - t)));
    return normalize(vec3(g2d * (1.0 - t) * 0.8, max(0.1, z)));
}

// ── Bbox-relative UV mapping ──────────────────────────────────────────────────
// Maps a pixel position to a UV over the petal bounding box, then applies
// cover-mode aspect correction so the image fills the petal without cropping.
vec2 bboxTexUV(vec2 px, vec2 texSize, vec2 bMin, vec2 bMax) {
    vec2 bbox = max(bMax - bMin, vec2(1.0));
    // Local UV within the bounding box (0..1 across the petal)
    vec2 localUV = (px - bMin) / bbox;

    // Cover-mode: scale so image fills whichever bbox dimension is the "short" side
    float bboxAspect = bbox.x / bbox.y;
    float imgAspect  = texSize.x / max(texSize.y, 1.0);
    float ratio = bboxAspect / imgAspect;

    if (ratio < 1.0) {
        // bbox is taller relative to image → scale x
        localUV.x = (localUV.x - 0.5) * ratio + 0.5;
    } else {
        // bbox is wider relative to image → scale y
        localUV.y = (localUV.y - 0.5) * (1.0 / ratio) + 0.5;
    }
    return localUV;
}

float vec2ToAngle(vec2 v) {
    float a = atan(v.y, v.x);
    if (a < 0.0) a += 2.0 * PI;
    return a;
}

// Chromatic dispersion: per-channel UV shift
vec4 sampleDispersion(
    sampler2D texS, sampler2D texB, float blurMix,
    vec2 baseUV, vec2 norm, float ef, float df
) {
    vec2 off = -norm * ef * 0.25;
    float rS = texture(texS, baseUV + off * (1.0 - u_dispersionR * df)).r;
    float gS = texture(texS, baseUV + off * (1.0 - u_dispersionG * df)).g;
    float bS = texture(texS, baseUV + off * (1.0 - u_dispersionB * df)).b;
    float rB = texture(texB, baseUV + off * (1.0 - u_dispersionR * df)).r;
    float gB = texture(texB, baseUV + off * (1.0 - u_dispersionG * df)).g;
    float bB = texture(texB, baseUV + off * (1.0 - u_dispersionB * df)).b;
    return vec4(mix(rS, rB, blurMix), mix(gS, gB, blurMix), mix(bS, bB, blurMix), 1.0);
}

void main() {
    vec2 uv = v_uv;
    // Y-flip: SVG/HTML coordinates have y=0 at top
    vec2 px = vec2(uv.x, 1.0 - uv.y) * u_resolution;

    float sdf = sdPetal(px, u_polyVertices, u_polyCount, u_cornerRadius);

    // Hard discard for pixels outside the shape — no exterior glow
    float aa = smoothstep(1.5, -1.5, sdf);
    if (aa < 0.001) {
        fragColor = vec4(0.0);
        return;
    }

    // Depth inside shape and edge distance
    float depth     = -sdf;
    float maxD      = u_maxDepth;
    float edgeNorm  = clamp(depth / max(maxD, 1.0), 0.0, 1.0);
    float edgeInv   = 1.0 - edgeNorm; // 0 = center, 1 = edge

    // SDF gradient → 3D normal for lighting
    vec2 grad    = sdfGrad(px, u_polyVertices, u_polyCount, u_cornerRadius);
    vec3 n3      = inflatedNormal(grad, depth, maxD);
    vec2 norm2D  = n3.xy;

    // ── Bbox-relative texture UVs ──
    // The image UV is computed relative to the petal bounding box,
    // so the full image fills the petal (cover mode within bbox).
    vec2 texUVNew = bboxTexUV(px, u_textureSize,    u_boundsMin, u_boundsMax);
    vec2 texUVOld = bboxTexUV(px, u_textureSizeOld, u_boundsMin, u_boundsMax);

    // ── Snell's Law edge refraction ──────────────────────────────────────────
    float edgeFactor = 0.0;
    float thickness  = u_refThickness;
    if (depth > 0.0 && depth < thickness) {
        float ratio  = 1.0 - depth / thickness;
        float thetaI = asin(pow(ratio, 2.0));
        float thetaT = asin(1.0 / u_refFactor * sin(thetaI));
        edgeFactor   = -tan(thetaT - thetaI);
    }
    float edgeH   = clamp(depth / thickness, 0.0, 1.0);
    float dispAmt = mix(u_baseDispersion, u_hoverDispersion, u_hovered) * u_transition;
    // blurMix: at sharp edge (edgeH=0) use all-blurred; deep inside use sharp
    float blurMix = edgeFactor > 0.0 ? edgeH : 0.0;

    // ── Chromatic dispersion sampling ────────────────────────────────────────
    vec4 refNew, refOld;
    if (edgeFactor > 0.0) {
        refNew = sampleDispersion(u_texture,    u_blurred, blurMix, texUVNew, norm2D, edgeFactor, dispAmt * 2.0);
        refOld = u_hasOld > 0.5
            ? sampleDispersion(u_textureOld, u_blurred, blurMix, texUVOld, norm2D, edgeFactor, dispAmt * 2.0)
            : refNew;
    } else {
        refNew = texture(u_texture,    texUVNew);
        refOld = u_hasOld > 0.5 ? texture(u_textureOld, texUVOld) : refNew;
    }

    vec4 refracted  = mix(refOld, refNew, u_imageMix);
    vec4 clearNew   = texture(u_texture,    texUVNew);
    vec4 clearOld   = u_hasOld > 0.5 ? texture(u_textureOld, texUVOld) : clearNew;
    vec4 clearColor = mix(clearOld, clearNew, u_imageMix);

    // ── Tint ─────────────────────────────────────────────────────────────────
    vec4 col = mix(refracted, vec4(u_tint.rgb, 1.0), u_tint.a * 0.8);

    // ── Fresnel rim ──────────────────────────────────────────────────────────
    if (u_fresnelFactor > 0.001) {
        float NdotV = max(0.0, dot(n3, vec3(0.0, 0.0, 1.0)));
        float fres  = pow(1.0 - NdotV, 2.0);
        fres = smoothstep(1.0 - u_fresnelHardness, 1.0, fres);
        col.rgb += fres * u_fresnelFactor;
    }

    // ── Glare (angle-dependent highlight) ────────────────────────────────────
    if (u_glareFactor > 0.001 && u_quality > 0.5) {
        float geo = clamp(
            pow(1.0 + sdf / 1500.0 * pow(500.0 / max(u_glareRange, 1.0), 2.0) + u_glareHardness, 5.0),
            0.0, 1.0
        );
        vec2  nd  = length(norm2D) > 0.001 ? normalize(norm2D) : vec2(0.0);
        float ga  = (vec2ToAngle(nd) - PI / 4.0 + u_glareAngle) * 2.0;
        bool  far = (ga > PI * 1.5 && ga < PI * 3.5) || ga < -PI * 0.5;
        float gf  = clamp(
            pow((0.5 + sin(ga) * 0.5) * (far ? 0.8 : 1.2) * u_glareFactor,
                0.1 + u_glareConvergence * 2.0),
            0.0, 1.0
        );
        col.rgb += vec3(gf * geo * 0.5);
    }

    // ── Hover highlight (interior shine ring — no exterior size change) ───────
    // Shine is strongest at the edge band, driven by edgeInv.
    // u_hovered adds a warm tint to the shine ring.
    float hm    = mix(0.2, 1.0, u_highlight);
    vec2  toC   = px - u_cellCenter;
    float angle = atan(toC.y, toC.x);
    float shine = pow(max(edgeInv - 0.5, 0.0) * 2.0, 3.0)
                  * u_shineStrength * u_transition * hm;
    col.rgb += vec3(shine);
    // On hover: warm up the shine ring slightly
    col.r += shine * 0.30 * u_hovered;
    col.g += shine * 0.18 * u_hovered;

    // ── Final composite: blend clear image → glass near edge ─────────────────
    // glassBlend: 0 at center (show image cleanly), 1 near edge (full glass)
    float glassBlend = pow(smoothstep(0.55, 1.0, edgeInv), 0.6);
    vec4 final = mix(clearColor, col, glassBlend * u_transition);
    final = mix(clearColor, final, u_transition);

    // 3D curvature lighting (subtle highlight/shadow arc)
    float hI = u_lightingIntensity * 0.1;
    float lm = pow(edgeInv, 2.0);
    final.rgb += pow(max(0.0, cos(angle - 2.09)), 4.0) * hI * lm;
    final.rgb -= pow(max(0.0, cos(angle + 1.05)), 2.0) * hI * lm;

    final.a *= aa;
    fragColor = final;
}
`;
