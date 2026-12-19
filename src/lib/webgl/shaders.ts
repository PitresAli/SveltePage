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
uniform vec3 u_imageTransform;
uniform vec3 u_imageTransformOld;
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

// Transparent background
uniform float u_transparentBg;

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

vec2 applyTransform(vec2 baseUV, vec3 transform) {
    vec2 uv = (baseUV - 0.5) / transform.x + 0.5;
    uv.x -= transform.y;
    uv.y += transform.z;
    return uv;
}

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
    float aa = 1.0 - smoothstep(-0.002, 0.002, sdf);
    if (aa < 0.001) {
        fragColor = vec4(0.0);
        return;
    }

    // Distances and normalized measures
    float dist = length(toCenter);
    float nmerged = -sdf * u_resolution.y; // distance inside glass in pixels
    float dpr = 1.0; // we handle DPR in canvas sizing

    // Texture UVs with aspect correction
    vec2 texUVNew = applyTransform(getTexUV(uv, u_textureSize), u_imageTransform);
    vec2 texUVOld = applyTransform(getTexUV(uv, u_textureSizeOld), u_imageTransformOld);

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
    float edgeFade = smoothstep(0.0, 10.0, nmerged);
    if (u_fresnelFactor > 0.001) { // Removed quality check to force simplify debugging
        vec3 viewDir = vec3(0.0, 0.0, 1.0);
        float NdotV = max(0.0, dot(normal3D, viewDir));

        // Brighter Fresnel (power 2.0 instead of 3.0)
        fresnelFactor = pow(1.0 - NdotV, 2.0);

        // Modulate by hardness/range settings
        fresnelFactor = smoothstep(1.0 - u_fresnelHardness, 1.0, fresnelFactor);

        // Additive mix for "glowing" reflection instead of just mix-to-white
        // This ensures it adds light even if the base is dark
        vec3 reflectionColor = vec3(1.0) * fresnelFactor * u_fresnelFactor * edgeFade;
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

        tintedColor.rgb += vec3(glareAngleFactor * glareGeoFactor * 0.5 * edgeFade);
    }

    // ──── Legacy shine (edge highlight with angle) ────
    float highlightMask = mix(0.2, 1.0, u_highlight);
    float angle = atan(toCenter.y, toCenter.x);
    float edgeDistNorm = dist / radius;
    float shine = pow(max(edgeDistNorm - 0.5, 0.0) * 2.0, 3.0) * u_shineStrength * effectStrength * highlightMask;
    vec3 shineColor = vec3(shine * edgeFade);
    // Contact hover is glyph-only; do not brighten the glass/background.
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

    if (u_transparentBg > 0.5) {
        float luma = max(finalColor.r, max(finalColor.g, finalColor.b));
        finalColor.a *= clamp(luma, 0.0, 1.0);
    }

    fragColor = finalColor;
}
`;

// ─── Polygon glass shader (Voronoi cells) ───
export const mainFragmentShaderPolygon = `#version 300 es
precision highp float;

#define PI 3.14159265359
#define MAX_POLY_VERTS 8

in vec2 v_uv;
out vec4 fragColor;

// Textures
uniform sampler2D u_texture;
uniform sampler2D u_textureOld;
uniform sampler2D u_blurred;
uniform sampler2D u_textMask;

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
uniform float u_imageRotation;
uniform float u_brightness;
uniform float u_contrast;
uniform float u_vibrance;
uniform float u_saturation;

// Polygon shape
uniform vec2 u_polyVertices[MAX_POLY_VERTS];
uniform int u_polyCount;
uniform float u_cornerRadius;
uniform vec2 u_cellCenter;   // centroid in pixel space
uniform float u_maxDepth;    // max inscribed distance for normalization

// The rectangle this cell's image is mapped across, in pixel space with y
// measured from the top: (x, y, width, height). Lets several cells share one
// canvas and still each fill their own box with their own image. Set it to
// (0, 0, resolution) and the mapping is identical to using the whole canvas.
uniform vec4 u_cellBox;

// Refraction
uniform float u_refThickness;
uniform float u_refFactor;
uniform vec2 u_refractionGradient;
uniform float u_refractionGradientCurve;
uniform float u_surfaceProfile;
uniform float u_surfaceFrequency;
uniform float u_surfaceAmplitude;
uniform float u_surfaceSpeed;
uniform float u_edgeRefraction;
uniform float u_borderShape;
uniform float u_borderRadius;
uniform float u_borderThickness;
uniform float u_borderSoftness;
uniform vec2 u_fieldCenter;
uniform vec2 u_fieldSize;
uniform float u_textSunEnabled;
uniform float u_textSunAngle;
uniform float u_textSunPosition;
uniform float u_textSunWidth;
uniform float u_textSunIntensity;
uniform float u_textSunSpeed;
uniform vec3 u_textSunColor;
uniform float u_textSunEdgeOnly;
uniform float u_textSunEdgeWidth;
uniform float u_textHoverIndex;
uniform float u_textHoverEdgeOnly;
uniform float u_textHoverEdgeWidth;
uniform float u_textHoverIntensity;
uniform vec4 u_textHoverBounds0;
uniform vec4 u_textHoverBounds1;
uniform vec4 u_textHoverBounds2;
uniform vec4 u_textHoverBounds3;
uniform float u_textContentTop;
uniform float u_textLineGap;
uniform vec4 u_textStretch;
uniform vec2 u_textOffset;
uniform float u_textAlignment;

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

// Transparent background
uniform float u_transparentBg;

// Smooth minimum function (polynomial)
float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

// Returns signed distance to a polygon (negative = inside)
float sdPolygon(vec2 p, vec2 v[MAX_POLY_VERTS], int n) {
    float d = dot(p - v[0], p - v[0]);
    float s = 1.0;

    for (int i = 0, j = n - 1; i < MAX_POLY_VERTS; i++) {
        if (i >= n) break;

        vec2 e = v[j] - v[i];
        vec2 w = p - v[i];
        vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);

        d = min(d, dot(b, b));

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

vec2 applyTransform(vec2 baseUV, vec3 transform, float rotation) {
    vec2 uv = baseUV - 0.5;
    if (abs(rotation) > 0.0001) {
        float c = cos(rotation);
        float s = sin(rotation);
        uv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);
    }
    uv = uv / max(transform.x, 0.001) + 0.5;
    uv.x -= transform.y;
    uv.y += transform.z;
    return uv;
}

vec3 adjustColor(vec3 col, float brightness, float contrast, float vibrance, float saturation) {
    col = clamp(col * brightness, 0.0, 1.0);
    col = clamp((col - 0.5) * contrast + 0.5, 0.0, 1.0);
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = clamp(mix(vec3(luma), col, saturation), 0.0, 1.0);
    float maxC = max(col.r, max(col.g, col.b));
    float minC = min(col.r, min(col.g, col.b));
    float sat = maxC - minC;
    float vibFactor = vibrance * (1.0 - sat);
    col = clamp(mix(col, mix(vec3(luma), col, 1.0 + vibFactor), 1.0), 0.0, 1.0);
    return col;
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

// ──────── Angle utility ────────
float vec2ToAngle(vec2 v) {
    float angle = atan(v.y, v.x);
    if (angle < 0.0) angle += 2.0 * PI;
    return angle;
}

float textBoundsMask(vec4 bounds, vec2 point, float feather) {
    if (bounds.z <= bounds.x || bounds.w <= bounds.y) return 0.0;
    return smoothstep(bounds.x - feather, bounds.x + feather, point.x)
        * (1.0 - smoothstep(bounds.z - feather, bounds.z + feather, point.x))
        * smoothstep(bounds.y - feather, bounds.y + feather, point.y)
        * (1.0 - smoothstep(bounds.w - feather, bounds.w + feather, point.y));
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

    // Compute raw polygon SDF (strict bounds, replicating CSS clip-path: polygon)
    float rawSdf = sdPolygon(pixelPos, u_polyVertices, u_polyCount);

    // Compute rounded polygon SDF for glass depth and visual edges
    float sdf = rawSdf - u_cornerRadius;

    // Anti-aliased edge: combine rounded visual edge with strict boundary mask.
    // The band is wider than a single pixel because these shapes taper to very
    // acute points, and a 1px ramp leaves those tips crawling with aliasing as
    // the shape animates. Still comfortably inside the rasterisation margin.
    float maskAa = 1.0 - smoothstep(-1.75, 1.75, rawSdf);
    float aa = (1.0 - smoothstep(-1.75, 1.75, sdf)) * maskAa;
    if (aa < 0.001) {
        fragColor = vec4(0.0);
        return;
    }

    // Depth into the shape (pixels, positive = inside)
    float depth = -sdf;
    float maxD = u_maxDepth;

    // Normalized edge distance (0 = edge, 1 = center)
    float edgeDistNorm = clamp(depth / max(maxD, 1.0), 0.0, 1.0);
    // Invert: 0 = center, 1 = edge
    float edgeDistInv = 1.0 - edgeDistNorm;

    // SDF gradient (outward pointing 2D normal at this pixel)
    vec2 grad = sdfGradient(pixelPos, u_polyVertices, u_polyCount, u_cornerRadius);

    // 3D inflated surface normal
    vec3 normal3D = getInflatedNormal(grad, depth, maxD);
    vec2 normal = normal3D.xy;

    // Position within this cell's own box, in the same orientation as v_uv.
    vec2 boxUV = vec2(
        (pixelPos.x - u_cellBox.x) / max(u_cellBox.z, 1.0),
        1.0 - (pixelPos.y - u_cellBox.y) / max(u_cellBox.w, 1.0)
    );
    vec2 outputBoxUV = boxUV;
    vec2 fieldUV = (boxUV - u_fieldCenter) / max(u_fieldSize, vec2(0.001)) + 0.5;
    float outputScreenY = 1.0 - outputBoxUV.y;
    float textRowY = clamp((outputScreenY - u_textContentTop) / max(1.0 - u_textContentTop, 0.01), 0.0, 0.9999);
    float rowIndex = floor(textRowY * 4.0);
    float rowStretch = rowIndex < 0.5 ? u_textStretch.x
        : rowIndex < 1.5 ? u_textStretch.y
        : rowIndex < 2.5 ? u_textStretch.z : u_textStretch.w;
    float alignmentAnchor = u_textAlignment < 0.5 ? 0.025
        : u_textAlignment < 1.5 ? 0.5 : 0.975;
    // Text layout now happens while building the source texture. Transforming
    // boxUV here also moved the stars and planet, which made a text offset act
    // like a full-page camera control.

    // Texture UVs with aspect correction
    vec2 texUVNew = applyTransform(getTexUV(boxUV, u_textureSize, u_cellBox.zw), u_imageTransform, u_imageRotation);
    vec2 texUVOld = applyTransform(getTexUV(boxUV, u_textureSizeOld, u_cellBox.zw), u_imageTransformOld, u_imageRotation);

    // ──── Combined refraction: Snell edge + spherical-lens center ────
    // Edge-band Snell refraction
    float nmerged = depth;
    float edgeFactor = 0.0;
    float thickness = u_refThickness;
    if (nmerged > 0.0 && nmerged < thickness) {
        float x_R_ratio = 1.0 - nmerged / thickness;
        float thetaI = asin(pow(x_R_ratio, 2.0));
        float thetaT = asin(1.0 / u_refFactor * sin(thetaI));
        edgeFactor = -1.0 * tan(thetaT - thetaI);
    }

    // Whole-surface displacement. Profile 0 is the established spherical lens;
    // the optional profiles are alternate smooth glass surfaces, not a second
    // post-processing effect.
    vec2 fieldCenterPixel = u_cellBox.xy + vec2(u_fieldCenter.x, 1.0 - u_fieldCenter.y) * u_cellBox.zw;
    vec2 centerVec = pixelPos - fieldCenterPixel;
    float fieldRadius = max(min(u_fieldSize.x * u_cellBox.z, u_fieldSize.y * u_cellBox.w) * 0.5, 1.0);
    float centerDist = length(centerVec) / fieldRadius;
    float screenY = clamp(pixelPos.y / max(u_resolution.y, 1.0), 0.0, 1.0);
    float verticalRefraction = mix(
        u_refractionGradient.x,
        u_refractionGradient.y,
        pow(clamp(fieldUV.y, 0.0, 1.0), max(u_refractionGradientCurve, 0.05))
    );
    vec2 centeredUV = fieldUV - 0.5;
    float profileBoost = u_surfaceProfile > 0.5 ? 2.4 : 1.0;
    float fieldMask = 1.0 - smoothstep(0.65, 1.25, length(centeredUV / vec2(0.5)));
    float lensStrength = (u_refFactor - 1.0) * 0.55 * profileBoost * mix(0.16, 1.0, fieldMask)
        * u_surfaceAmplitude * verticalRefraction;
    float profilePhase = u_time * u_surfaceSpeed;
    float profileFrequency = max(u_surfaceFrequency, 0.05);
    vec2 surfaceDirection = normalize(centerVec + vec2(0.001));

    if (u_surfaceProfile > 0.5 && u_surfaceProfile < 1.5) {
        // Liquid sheet: broad, coupled curves with no concentric ripple rings.
        surfaceDirection = vec2(
            sin((centeredUV.y * profileFrequency + profilePhase * 0.08) * PI),
            cos((centeredUV.x * profileFrequency - profilePhase * 0.06) * PI) * 0.72
        );
    } else if (u_surfaceProfile > 1.5 && u_surfaceProfile < 2.5) {
        // Vertical cylinder.
        surfaceDirection = vec2(centeredUV.x * 2.0, 0.0);
    } else if (u_surfaceProfile > 2.5 && u_surfaceProfile < 3.5) {
        // Horizontal cylinder.
        surfaceDirection = vec2(0.0, centeredUV.y * 2.0);
    } else if (u_surfaceProfile > 3.5 && u_surfaceProfile < 4.5) {
        // Soft bulge.
        surfaceDirection = normalize(centeredUV + vec2(0.001))
            * pow(clamp(length(centeredUV) * 1.6, 0.0, 1.0), 0.65);
    } else if (u_surfaceProfile > 4.5) {
        // Saddle / opposing fold.
        surfaceDirection = vec2(centeredUV.x * 2.0, -centeredUV.y * 2.0);
    }

    vec2 lensOffset = -surfaceDirection * lensStrength;
    lensOffset /= u_cellBox.zw; // convert to the cell's UV space

    // Total displacement = Snell edge bend + spherical lens center
    float effectStrength = u_transition;
    float surfaceHover = u_textHoverIndex >= 0.0 ? 0.0 : u_hovered;
    float dispersionAmount = mix(u_baseDispersion, u_hoverDispersion, surfaceHover)
        * u_transition * verticalRefraction;

    float edgeDistance;
    if (u_borderShape > 2.5) {
        edgeDistance = 1.0 - length(centeredUV / vec2(0.5));
    } else if (u_borderShape > 1.5) {
        edgeDistance = 0.5 - abs(centeredUV.y);
    } else {
        vec2 q = abs(centeredUV) - (vec2(0.5 - u_borderRadius) - u_borderRadius);
        edgeDistance = min(0.5 - max(q.x, q.y), 0.5);
    }
    float customEdge = 1.0 - smoothstep(0.0, max(u_borderSoftness, 0.001), edgeDistance);
    edgeFactor *= verticalRefraction * u_edgeRefraction;
    // A selected border field becomes a genuine second refracting edge inside
    // the rectangular page, rather than merely dimming the page perimeter.
    vec2 borderNormal = normalize(centeredUV + vec2(0.0001));
    float borderRefraction = customEdge * clamp(u_borderThickness, 0.0, 1.0)
        * (u_refFactor - 1.0) * u_surfaceAmplitude * 0.32 * verticalRefraction;
    float combinedEdgeFactor = edgeFactor + borderRefraction;
    vec2 combinedNormal = normalize(mix(normal, borderNormal, clamp(borderRefraction * 1.5, 0.0, 1.0)));

    // Edge factor drives directional bend; add lens offset for center
    float edgeH = clamp(nmerged / thickness, 0.0, 1.0);
    // blurMix: blend sharp→blurred as we approach edge
    float blurMix = clamp(edgeDistInv * 0.8, 0.0, 1.0);

    vec4 refractedNew;
    vec4 refractedOld;
    vec2 textMaskUV;

    if (combinedEdgeFactor > 0.0) {
        // Edge zone: Snell refraction dominates
        refractedNew = getTextureDispersionPoly(
            u_texture, u_blurred, blurMix,
            texUVNew + lensOffset, combinedNormal, combinedEdgeFactor, dispersionAmount * 2.0
        );
        refractedOld = u_hasOld > 0.5
            ? getTextureDispersionPoly(
                u_textureOld, u_blurred, blurMix,
                texUVOld + lensOffset, combinedNormal, combinedEdgeFactor, dispersionAmount * 2.0
            )
            : refractedNew;
        textMaskUV = texUVNew + lensOffset
            - combinedNormal * combinedEdgeFactor * 0.25
                * (1.0 - u_dispersionG * dispersionAmount * 2.0);
    } else {
        // Interior: spherical lens displacement + blur frosting
        vec2 disp = lensOffset * 3.0;
        float bgR_s = texture(u_texture, texUVNew + disp + vec2(dispersionAmount * 0.001 * u_dispersionR, 0.0)).r;
        float bgG_s = texture(u_texture, texUVNew + disp).g;
        float bgB_s = texture(u_texture, texUVNew + disp - vec2(dispersionAmount * 0.001 * u_dispersionB, 0.0)).b;
        float bgR_b = texture(u_blurred, texUVNew + disp).r;
        float bgG_b = texture(u_blurred, texUVNew + disp).g;
        float bgB_b = texture(u_blurred, texUVNew + disp).b;
        refractedNew = vec4(
            mix(bgR_s, bgR_b, blurMix),
            mix(bgG_s, bgG_b, blurMix),
            mix(bgB_s, bgB_b, blurMix),
            1.0
        );
        if (u_hasOld > 0.5) {
            float oR = texture(u_textureOld, texUVOld + disp).r;
            float oG = texture(u_textureOld, texUVOld + disp).g;
            float oB = texture(u_textureOld, texUVOld + disp).b;
            refractedOld = vec4(oR, oG, oB, 1.0);
        } else {
            refractedOld = refractedNew;
        }
        textMaskUV = texUVNew + disp;
    }

    vec4 refractedColor = mix(refractedOld, refractedNew, u_imageMix);
    refractedColor.rgb = adjustColor(refractedColor.rgb, u_brightness, u_contrast, u_vibrance, u_saturation);

    // ──── Tint ────
    vec4 tintedColor = mix(refractedColor, vec4(u_tint.rgb, 1.0), u_tint.a * 0.8);

    // ──── Fresnel reflection ────
    float edgeFade = smoothstep(0.0, 10.0, depth);
    if (u_fresnelFactor > 0.001) {
        vec3 viewDir = vec3(0.0, 0.0, 1.0);
        float NdotV = max(0.0, dot(normal3D, viewDir));
        float fres = pow(1.0 - NdotV, 2.0);
        fres = smoothstep(1.0 - u_fresnelHardness, 1.0, fres);
        vec3 reflectionColor = vec3(1.0) * fres * u_fresnelFactor * edgeFade;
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

        tintedColor.rgb += vec3(glareAngleFactor * glareGeoFactor * 0.5 * edgeFade);
    }

    // ──── Shine (edge rim highlight) ────
    float highlightMask = mix(0.2, 1.0, u_highlight);
    vec2 toCenter = pixelPos - u_cellCenter;
    float angle = atan(toCenter.y, toCenter.x);
    float shine = pow(max(edgeDistInv - 0.5, 0.0) * 2.0, 3.0) * u_shineStrength * effectStrength * highlightMask;
    vec3 shineColor = vec3(shine * edgeFade);
    // Full-page contact hover is applied to refracted glyphs below.
    tintedColor.rgb += shineColor;

    // ──── Final composite: full-surface refraction, no flat center ────
    // The glass effect now applies uniformly across the whole surface
    vec4 finalColor = mix(tintedColor, tintedColor * effectStrength, 0.0);
    finalColor = tintedColor;

    // 3D curvature lighting
    float hIntensity = u_lightingIntensity * 0.1;
    float highlight3D = pow(max(0.0, cos(angle - 2.09)), 4.0) * hIntensity;
    float shadow3D = pow(max(0.0, cos(angle - (-1.05))), 2.0) * hIntensity;
    float lightingMask = pow(edgeDistInv, 2.0);
    finalColor.rgb += highlight3D * lightingMask;
    finalColor.rgb -= shadow3D * lightingMask;

    // Animated sun-edge highlight clipped by the source text luminance. This
    // stays inside the refracted glyphs and never requires replacing the source
    // texture on hover or on each animation tick.
    if (u_textSunEnabled > 0.5 && u_textSunIntensity > 0.001) {
        float textCoverage = texture(u_textMask, textMaskUV).r;
        float textAA = max(fwidth(textCoverage) * 1.5, 0.01);
        float textGradient = length(vec2(dFdx(textCoverage), dFdy(textCoverage)));
        float gradientThreshold = mix(0.22, 0.018, clamp(u_textSunEdgeWidth, 0.0, 1.0));
        float textEdge = smoothstep(gradientThreshold, gradientThreshold * 2.2 + 0.01, textGradient);
        float textFill = smoothstep(0.08 - textAA, 0.55 + textAA, textCoverage);
        vec2 textPoint = vec2(outputBoxUV.x, outputScreenY);
        float boundsFeather = 0.006;
        float line0 = textBoundsMask(u_textHoverBounds0, textPoint, boundsFeather);
        float line1 = textBoundsMask(u_textHoverBounds1, textPoint, boundsFeather);
        float line2 = textBoundsMask(u_textHoverBounds2, textPoint, boundsFeather);
        float line3 = textBoundsMask(u_textHoverBounds3, textPoint, boundsFeather);
        float textBounds = max(max(line0, line1), max(line2, line3));
        vec2 local0 = (textPoint - u_textHoverBounds0.xy) / max(u_textHoverBounds0.zw - u_textHoverBounds0.xy, vec2(0.001));
        vec2 local1 = (textPoint - u_textHoverBounds1.xy) / max(u_textHoverBounds1.zw - u_textHoverBounds1.xy, vec2(0.001));
        vec2 local2 = (textPoint - u_textHoverBounds2.xy) / max(u_textHoverBounds2.zw - u_textHoverBounds2.xy, vec2(0.001));
        vec2 local3 = (textPoint - u_textHoverBounds3.xy) / max(u_textHoverBounds3.zw - u_textHoverBounds3.xy, vec2(0.001));
        float lineWeight = max(line0 + line1 + line2 + line3, 0.001);
        vec2 localTextUV = (local0 * line0 + local1 * line1 + local2 * line2 + local3 * line3) / lineWeight;
        float animatedAngle = u_textSunAngle + u_time * u_textSunSpeed;
        vec2 sunDir = vec2(cos(animatedAngle), sin(animatedAngle));
        float sunCoordinate = dot(localTextUV - 0.5, sunDir) + 0.5;
        float sunWidth = max(u_textSunWidth, 0.005);
        float sunBand = 1.0 - smoothstep(0.0, sunWidth, abs(sunCoordinate - u_textSunPosition));
        float sunGlyphMask = mix(textFill, textEdge, clamp(u_textSunEdgeOnly, 0.0, 1.0));
        float sunAlpha = sunGlyphMask * textBounds * sunBand * u_textSunIntensity * effectStrength;
        float visibleSun = clamp(sunAlpha * 1.8, 0.0, 1.0);
        finalColor.rgb = mix(finalColor.rgb, u_textSunColor * 1.15, visibleSun * 0.55);
        finalColor.rgb += u_textSunColor * visibleSun * 0.35;
    }

    // Hover is evaluated from the already-refracted glyph pixels, so the
    // light follows the bent letter edge rather than the original canvas text.
    vec4 hoverBounds = u_textHoverIndex < 0.5 ? u_textHoverBounds0
        : u_textHoverIndex < 1.5 ? u_textHoverBounds1
        : u_textHoverIndex < 2.5 ? u_textHoverBounds2 : u_textHoverBounds3;
    vec2 hoverPoint = vec2(outputBoxUV.x, outputScreenY);
    float hoverFeather = 0.008;
    float hoverLineMask = smoothstep(hoverBounds.x - hoverFeather, hoverBounds.x + hoverFeather, hoverPoint.x)
        * (1.0 - smoothstep(hoverBounds.z - hoverFeather, hoverBounds.z + hoverFeather, hoverPoint.x))
        * smoothstep(hoverBounds.y - hoverFeather, hoverBounds.y + hoverFeather, hoverPoint.y)
        * (1.0 - smoothstep(hoverBounds.w - hoverFeather, hoverBounds.w + hoverFeather, hoverPoint.y));
    if (u_textHoverIndex >= 0.0 && hoverLineMask > 0.001 && u_hovered > 0.001) {
        float hoverCoverage = texture(u_textMask, textMaskUV).r;
        float hoverAA = max(fwidth(hoverCoverage) * 1.5, 0.01);
        float hoverText = smoothstep(0.08 - hoverAA, 0.55 + hoverAA, hoverCoverage);
        float hoverGradient = length(vec2(dFdx(hoverCoverage), dFdy(hoverCoverage)));
        float hoverThreshold = mix(0.22, 0.018, clamp(u_textHoverEdgeWidth, 0.0, 1.0));
        float hoverEdge = smoothstep(hoverThreshold, hoverThreshold * 2.2 + 0.01, hoverGradient);
        float hoverMask = mix(hoverText, hoverEdge, clamp(u_textHoverEdgeOnly, 0.0, 1.0));
        finalColor.rgb += vec3(1.0, 0.82, 0.9) * hoverMask * hoverLineMask * u_textHoverIntensity * u_hovered;
    }

    // Fade in with transition
    vec3 rawTexture = adjustColor(texture(u_texture, texUVNew).rgb, u_brightness, u_contrast, u_vibrance, u_saturation);
    finalColor = mix(vec4(rawTexture, 1.0), finalColor, effectStrength);

    finalColor.a *= aa;

    if (u_transparentBg > 0.5) {
        float luma = max(finalColor.r, max(finalColor.g, finalColor.b));
        finalColor.a *= clamp(luma, 0.0, 1.0);
    }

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
uniform vec3 u_imageTransform;
uniform vec3 u_imageTransformOld;
uniform vec2 u_textureSizeOld;

// Organic Voronoi parameters
uniform vec2 u_allCenters[MAX_CELLS];
uniform int u_cellCount;
uniform int u_thisCellIndex;
uniform vec2 u_boundsOffset;
// Optional log drum: radius, source top relative to the axis, projected top and height.
uniform vec4 u_drum;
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

vec2 applyTransform(vec2 baseUV, vec3 transform) {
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
    if (u_drum.x > 0.) {
        float y = u_drum.z + (1. - uv.y) * u_drum.w;
        float angle = asin(clamp(y / u_drum.x, -1., 1.));
        uv.y = 1. - (u_drum.x * angle - u_drum.y) / u_resolution.y;
    }
    // Convert to local pixel space - flip Y to match top-left origin of CSS layout
    vec2 localPixel = vec2(uv.x, 1.0 - uv.y) * u_resolution;
    vec2 globalPixel = localPixel + u_boundsOffset;

    // Compute organic SDF
    float sdf = sdOrganicVoronoi(globalPixel);

    float aa = 1.0 - smoothstep(-2.0, 2.0, sdf);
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
    vec2 texUVNew = applyTransform(getTexUV(uv, u_textureSize, u_resolution), u_imageTransform);
    vec2 texUVOld = applyTransform(getTexUV(uv, u_textureSizeOld, u_resolution), u_imageTransformOld);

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

    // A grazing reflection follows the glass boundary without moving the image.
    finalColor.rgb += vec3(.32,.44,.55) * u_hovered * pow(edgeDistInv, 4.0);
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
// Precision polygon SDF (no smin scalloping), supports up to 32 vertices.
// Corner radius drives the "liquid edge radius" transition on hover.
// Outer hover glow emitted as additive alpha bleed outside shape.
export const mainFragmentShaderPetalGlass = `#version 300 es
precision highp float;

#define PI 3.14159265359
// 32 vertices to cleanly approximate bezier petal outlines
#define MAX_POLY_VERTS 32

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

// Polygon shape
uniform vec2 u_polyVertices[MAX_POLY_VERTS];
uniform int u_polyCount;
uniform float u_cornerRadius;
uniform vec2 u_cellCenter;
uniform float u_maxDepth;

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

// Mode toggle
uniform float u_isCarousel;

// ──── Precise polygon SDF (no smin — hard edges, then corner radius subtracts) ────
// This is the canonical Inigo Quilez polygon SDF. No smoothing.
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
        bvec3 cond = bvec3(p.y >= v[i].y, p.y < v[j].y, e.x * w.y > e.y * w.x);
        if (all(cond) || all(not(cond))) s *= -1.0;
        j = i;
    }
    return s * sqrt(d);
}

// Rounded polygon: subtract corner radius from the hard polygon SDF
float sdRoundedPetalPolygon(vec2 p, vec2 v[MAX_POLY_VERTS], int n, float r) {
    return sdPolygonPrecise(p, v, n) - r;
}

// SDF gradient via central differences (for 3D normal)
vec2 sdfGradientPetal(vec2 p, vec2 v[MAX_POLY_VERTS], int n, float r) {
    float eps = 1.5;
    float dx = sdRoundedPetalPolygon(p + vec2(eps, 0.0), v, n, r)
             - sdRoundedPetalPolygon(p - vec2(eps, 0.0), v, n, r);
    float dy = sdRoundedPetalPolygon(p + vec2(0.0, eps), v, n, r)
             - sdRoundedPetalPolygon(p - vec2(0.0, eps), v, n, r);
    vec2 g = vec2(dx, dy);
    float len = length(g);
    return len > 0.001 ? g / len : vec2(0.0);
}

// 3D inflated normal from SDF depth (lens-like surface)
vec3 getInflatedNormal(vec2 grad2D, float depth, float maxD) {
    float t = clamp(depth / max(maxD, 1.0), 0.0, 1.0);
    float zFactor = sqrt(max(0.0, 1.0 - (1.0 - t) * (1.0 - t)));
    vec2 lateral = grad2D * (1.0 - t) * 0.8;
    return normalize(vec3(lateral, max(0.1, zFactor)));
}

// Aspect-correct UV (cover) — applied in petal-relative space

vec2 applyTransform(vec2 baseUV, vec3 transform) {
    vec2 uv = (baseUV - 0.5) / transform.x + 0.5;
    uv.x -= transform.y;
    uv.y += transform.z;
    return uv;
}

vec2 getTexUV(vec2 petalUV, vec2 size) {
    // petalUV is [0,1] within the petal's inscribed area
    if (size.x <= 0.0 || size.y <= 0.0) return petalUV;
    float texAspect = size.x / size.y;
    // Petal bounding box is taller than wide (roughly 0.5 aspect)
    // We want to cover the petal area, scaling image to fill
    float petalAspect = 0.55; // approximate petal width/height ratio
    float combined = texAspect / petalAspect;
    vec2 tUV = petalUV;
    if (combined > 1.0) {
        // Image wider than petal aspect — crop sides, fit height
        tUV.x = (petalUV.x - 0.5) / combined + 0.5;
    } else {
        // Image taller than petal aspect — crop top/bottom, fit width
        tUV.y = (petalUV.y - 0.5) * combined + 0.5;
    }
    return tUV;
}

// Aspect-correct cover for rectangular pods

vec2 applyTransform(vec2 baseUV, vec3 transform) {
    vec2 uv = (baseUV - 0.5) / transform.x + 0.5;
    uv.x -= transform.y;
    uv.y += transform.z;
    return uv;
}

vec2 getTexUVRect(vec2 rawUV, vec2 texSize, vec2 canvasSize) {
    if (texSize.x <= 0.0 || texSize.y <= 0.0) return rawUV;
    float texAspect = texSize.x / texSize.y;
    float canvasAspect = canvasSize.x / canvasSize.y;
    float combined = texAspect / canvasAspect;
    vec2 tUV = rawUV;
    if (combined > 1.0) {
        // Image wider than canvas — crop sides
        tUV.x = (rawUV.x - 0.5) / combined + 0.5;
    } else {
        // Image taller than canvas — crop top/bottom
        tUV.y = (rawUV.y - 0.5) * combined + 0.5;
    }
    return tUV;
}

float vec2ToAngle(vec2 v) {
    float a = atan(v.y, v.x);
    if (a < 0.0) a += 2.0 * PI;
    return a;
}

// Chromatic dispersion sampling
vec4 getDispersion(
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
    // Y-flip: SVG/HTML top-left origin
    vec2 px = vec2(uv.x, 1.0 - uv.y) * u_resolution;

    // Calculate both rounded distance (for glass effects) and strict raw distance (for bounds)
    float rawDist = sdPolygonPrecise(px, u_polyVertices, u_polyCount);
    float sdf = rawDist - u_cornerRadius;

    // Combine rounded AA with a strict raw bounds mask (replicating CSS clip-path: polygon)
    float maskAa = clamp(0.5 - rawDist, 0.0, 1.0);
    float aa = clamp(0.5 - sdf, 0.0, 1.0) * maskAa;
    if (aa < 0.001) {
        fragColor = vec4(0.0);
        return;
    }

    // Depth inside shape
    float depth = -sdf;
    float maxD = u_maxDepth;
    float edgeDistNorm = clamp(depth / max(maxD, 1.0), 0.0, 1.0);
    float edgeDistInv = 1.0 - edgeDistNorm;

    // SDF gradient & 3D normal
    vec2 grad = sdfGradientPetal(px, u_polyVertices, u_polyCount, u_cornerRadius);
    vec3 normal3D = getInflatedNormal(grad, depth, maxD);
    vec2 normal = normal3D.xy;

    // Texture UVs
    vec2 texUVNew;
    vec2 texUVOld;
    if (u_isCarousel > 0.5) {
        // Carousel uses exact canvas resolution for cover mapping
        // uv is the raw varying (usually 0->1 from bottom to top in WebGL)
        // No need to use 'px' which is flipped for SDF math.
        vec2 rawUV = uv;
        texUVNew = applyTransform(getTexUVRect(rawUV, u_textureSize, u_resolution), u_imageTransform);
        texUVOld = applyTransform(getTexUVRect(rawUV, u_textureSizeOld, u_resolution), u_imageTransformOld);
    } else {
        // Petal uses local circular centroid mapping
        float petalDiam = u_maxDepth * 2.4;
        vec2 petalRelUV = (px - u_cellCenter) / petalDiam + 0.5;
        texUVNew = applyTransform(getTexUV(petalRelUV, u_textureSize), u_imageTransform);
        texUVOld = applyTransform(getTexUV(petalRelUV, u_textureSizeOld), u_imageTransformOld);
    }

    // ──── Snell edge refraction ────
    float edgeFactor = 0.0;
    float thickness = u_refThickness;
    if (depth > 0.0 && depth < thickness) {
        float ratio = 1.0 - depth / thickness;
        float thetaI = asin(pow(ratio, 2.0));
        float thetaT = asin(1.0 / u_refFactor * sin(thetaI));
        edgeFactor = -tan(thetaT - thetaI);
    }

    float edgeH = clamp(depth / thickness, 0.0, 1.0);
    float effectStrength = u_transition;
    float dispAmt = mix(u_baseDispersion, u_hoverDispersion, u_hovered) * u_transition;
    // blurMix: 0 = sharp, 1 = blurred
    // Only blur at the very outer rim of the Snell band — center image stays sharp
    float blurMix = edgeFactor > 0.0 ? (1.0 - edgeH) * 0.6 : 0.0;

    vec4 refractedNew, refractedOld;
    if (edgeFactor > 0.0) {
        refractedNew = getDispersion(u_texture, u_blurred, blurMix, texUVNew, normal, edgeFactor, dispAmt * 2.0);
        refractedOld = u_hasOld > 0.5
            ? getDispersion(u_textureOld, u_blurred, blurMix, texUVOld, normal, edgeFactor, dispAmt * 2.0)
            : refractedNew;
    } else {
        refractedNew = texture(u_texture, texUVNew);
        refractedOld = u_hasOld > 0.5 ? texture(u_textureOld, texUVOld) : refractedNew;
    }

    vec4 refractedColor = mix(refractedOld, refractedNew, u_imageMix);
    vec4 clearNew = texture(u_texture, texUVNew);
    vec4 clearOld = u_hasOld > 0.5 ? texture(u_textureOld, texUVOld) : clearNew;
    vec4 clearColor = mix(clearOld, clearNew, u_imageMix);

    // ──── Tint ────
    vec4 tintedColor = mix(refractedColor, vec4(u_tint.rgb, 1.0), u_tint.a * 0.8);

    // ──── Fresnel ────
    // On hover: amplify Fresnel so the glass edge glows brighter
    float hoverFresnelBoost = 1.0 + u_hovered * 1.2;
    if (u_fresnelFactor > 0.001) {
        float NdotV = max(0.0, dot(normal3D, vec3(0.0, 0.0, 1.0)));
        float fres = pow(1.0 - NdotV, 2.0);
        fres = smoothstep(1.0 - u_fresnelHardness, 1.0, fres);
        tintedColor.rgb += vec3(1.0) * fres * u_fresnelFactor * hoverFresnelBoost;
    }

    // ──── Glare ────
    if (u_glareFactor > 0.001 && u_quality > 0.5) {
        float geo = clamp(pow(1.0 + sdf / 1500.0 * pow(500.0 / max(u_glareRange, 1.0), 2.0) + u_glareHardness, 5.0), 0.0, 1.0);
        vec2 nd = length(normal) > 0.001 ? normalize(normal) : vec2(0.0);
        float ga = (vec2ToAngle(nd) - PI / 4.0 + u_glareAngle) * 2.0;
        bool far = (ga > PI * 1.5 && ga < PI * 3.5) || ga < -PI * 0.5;
        float gf = clamp(pow((0.5 + sin(ga) * 0.5) * (far ? 0.8 : 1.2) * u_glareFactor, 0.1 + u_glareConvergence * 2.0), 0.0, 1.0);
        tintedColor.rgb += vec3(gf * geo * 0.5);
    }

    // ──── Hover inner rim highlight ────
    // On hover: add a bright inner-edge ring that stays inside the petal
    // This is the "glow" effect — purely internal, no background bleed
    float rimHighlight = smoothstep(0.0, 0.28, edgeDistInv) * (1.0 - smoothstep(0.28, 0.55, edgeDistInv));
    tintedColor.rgb += vec3(rimHighlight * u_hovered * 0.35);

    // ──── Shine ────
    float highlightMask = mix(0.2, 1.0, u_highlight);
    vec2 toC = px - u_cellCenter;
    float angle = atan(toC.y, toC.x);
    float shine = pow(max(edgeDistInv - 0.5, 0.0) * 2.0, 3.0) * u_shineStrength * effectStrength * highlightMask;
    tintedColor.rgb += vec3(shine);
    tintedColor.r += shine * 0.32 * u_hovered;
    tintedColor.g += shine * 0.22 * u_hovered;

    // ──── Final composite ────
    float glassBlend = pow(smoothstep(0.55, 1.0, edgeDistInv), 0.6);
    vec4 finalColor = mix(clearColor, tintedColor, glassBlend * effectStrength);
    finalColor = mix(clearColor, finalColor, u_transition);

    float hI = u_lightingIntensity * 0.1;
    finalColor.rgb += pow(max(0.0, cos(angle - 2.09)), 4.0) * hI * pow(edgeDistInv, 2.0);
    finalColor.rgb -= pow(max(0.0, cos(angle + 1.05)), 2.0) * hI * pow(edgeDistInv, 2.0);

    finalColor.a *= aa;
    fragColor = finalColor;
}
`;
