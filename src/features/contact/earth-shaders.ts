/**
 * GLSL for the contact globe, ported from the original EarthGlobe component. It is
 * verbatim except for two things: a few constants became uniforms (marked "added")
 * so the toolbox can reach them, with the original constants as their defaults; and
 * the liquid warp is looked up from a texture instead of being recomputed per pixel
 * (see LIQUID_FIELD_FRAGMENT).
 */

/** The contact words: the vertex stage stretches a hovered word along the globe about its pivot. */
export const TEXT_VERTEX = /* glsl */ `
attribute vec2 aTextCoord;
uniform float uHover;
uniform vec2 uStretchScale;
uniform vec2 uStretchPivot;
varying vec3 vWorldPosition;
varying vec3 vWorldNormal;
varying vec2 vTextCoord;
void main() {
    float radius = length(position);
    float longitude = atan(position.x, position.z);
    float latitude = asin(clamp(position.y / max(radius, 0.0001), -1.0, 1.0));
    vec2 animatedScale = mix(vec2(1.0), uStretchScale, uHover);
    longitude = uStretchPivot.x + (longitude - uStretchPivot.x) * animatedScale.x;
    latitude = uStretchPivot.y + (latitude - uStretchPivot.y) * animatedScale.y;
    vec3 stretchedPosition = vec3(
        radius * sin(longitude) * cos(latitude),
        radius * sin(latitude),
        radius * cos(longitude) * cos(latitude)
    );
    vec4 worldPosition = modelMatrix * vec4(stretchedPosition, 1.0);
    vWorldPosition = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vTextCoord = aTextCoord;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`;

/** The contact words: a hand-lit metal look, the sun sweep, and the hover shimmer. */
export const TEXT_FRAGMENT = /* glsl */ `
uniform vec3 uBaseColor;
uniform vec3 uShadowColor;
uniform vec3 uHighlightColor;
uniform vec3 uSunColor;
uniform vec3 uLightDirection;
uniform float uOpacity;
uniform float uEmissive;
uniform float uRoughness;
uniform float uMetalness;
uniform float uHighlightIntensity;
uniform float uHighlightSharpness;
uniform float uRimIntensity;
uniform float uShadowOpacity;
uniform float uShadowSoftness;
uniform float uHover;
uniform float uHoverIntensity;
uniform float uShimmerProgress;
uniform float uShimmerEnabled;
uniform float uShimmerBrightness;
uniform float uShimmerWidth;
uniform float uShimmerColorMix;
// added: the shimmer gradient and the hover pulse were constants
uniform vec3 uShimmerA;
uniform vec3 uShimmerB;
uniform vec3 uShimmerC;
uniform vec3 uShimmerD;
uniform float uPulse;
uniform float uPulseSpeed;
uniform float uTime;
uniform float uSunEnabled;
uniform float uSunAngle;
uniform float uSunPosition;
uniform float uSunWidth;
uniform float uSunIntensity;
uniform float uSunSpeed;
uniform float uEdgeOnly;
varying vec3 vWorldPosition;
varying vec3 vWorldNormal;
varying vec2 vTextCoord;
void main() {
    vec3 normal = normalize(vWorldNormal);
    vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
    vec3 lightDirection = normalize(uLightDirection);
    float lightFacing = dot(normal, lightDirection);
    float diffuse = smoothstep(-0.32, 0.72, lightFacing);
    float shadowWidth = mix(0.12, 0.72, clamp(uShadowSoftness, 0.0, 1.0));
    float shadowMask = 1.0 - smoothstep(-shadowWidth, shadowWidth, lightFacing);
    vec3 color = uBaseColor * mix(0.46, 1.0, diffuse);
    color = mix(color, uShadowColor, shadowMask * uShadowOpacity);

    vec3 halfVector = normalize(lightDirection + viewDirection);
    float specularPower = mix(18.0, 180.0, clamp(uHighlightSharpness, 0.0, 1.0))
        * mix(1.15, 0.42, clamp(uRoughness, 0.0, 1.0));
    float specular = pow(max(dot(normal, halfVector), 0.0), specularPower);
    float fresnel = pow(1.0 - max(dot(normal, viewDirection), 0.0), 2.4);
    float materialHighlight = specular * mix(0.55, 1.25, uMetalness) + fresnel * uRimIntensity;
    color += uHighlightColor * materialHighlight * uHighlightIntensity;

    float sweepAngle = uSunAngle + uTime * uSunSpeed;
    vec2 sweepDirection = vec2(cos(sweepAngle), sin(sweepAngle));
    float sweepCoordinate = dot(vTextCoord - 0.5, sweepDirection) + 0.5;
    float sweepBand = 1.0 - smoothstep(uSunWidth * 0.35, uSunWidth, abs(sweepCoordinate - uSunPosition));
    float bevelPreference = mix(1.0, smoothstep(0.08, 0.72, fresnel + specular), uEdgeOnly);
    color += uSunColor * sweepBand * bevelPreference * uSunIntensity * uSunEnabled;

    float shimmerCenter = mix(-0.24, 1.24, smoothstep(0.0, 1.0, uShimmerProgress));
    float shimmerBand = 1.0 - smoothstep(uShimmerWidth * 0.25, uShimmerWidth, abs(vTextCoord.x - shimmerCenter));
    float shimmerActive = (1.0 - smoothstep(0.88, 1.0, uShimmerProgress)) * uShimmerEnabled;
    float settledHighlight = 1.0 - smoothstep(shimmerCenter - 0.16, shimmerCenter + 0.02, vTextCoord.x);
    settledHighlight = mix(settledHighlight, 1.0, smoothstep(0.84, 1.0, uShimmerProgress));

    float gradientPosition = clamp(vTextCoord.y * 0.82 + shimmerBand * 0.18, 0.0, 1.0);
    vec3 shimmerColor = mix(uShimmerA, uShimmerB, smoothstep(0.0, 0.48, gradientPosition));
    shimmerColor = mix(shimmerColor, uShimmerC, smoothstep(0.48, 0.78, gradientPosition));
    shimmerColor = mix(shimmerColor, uShimmerD, smoothstep(0.78, 1.0, gradientPosition));
    shimmerColor = mix(uHighlightColor, shimmerColor, clamp(uShimmerColorMix, 0.0, 1.0));

    float hoverPulse = (1.0 - uPulse) + uPulse * sin(uTime * uPulseSpeed);
    float hoverLight = uHover * uHoverIntensity * hoverPulse * settledHighlight;
    color = mix(color, uHighlightColor, hoverLight * 0.26);
    color += uHighlightColor * hoverLight * (0.24 + specular * 0.62 + fresnel * 0.42);
    float shimmerLight = smoothstep(0.0, 0.08, uHover) * shimmerBand * shimmerActive * uHoverIntensity * uShimmerBrightness;
    color += shimmerColor * shimmerLight * (0.24 + specular * 0.62 + fresnel * 0.42);
    color += uBaseColor * uEmissive * 0.09;
    gl_FragColor = vec4(color, uOpacity);
}
`;

/**
 * The About page's liquid field, which warps the earth's day, night and cloud
 * maps. His noise and field are verbatim; what changed is where they run. He
 * evaluated the field (up to 24 noise octaves) in every pixel of the globe and
 * again in every pixel of the clouds, which is what held the page to a dozen
 * frames a second on integrated graphics. Here the field is drawn into an
 * equirectangular texture a strip at a time (see liquid-field.ts) and the
 * materials look it up.
 */
export const LIQUID_FIELD_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const LIQUID_FIELD_FRAGMENT = /* glsl */ `
uniform float uLiquidTextureFrequency;
uniform float uLiquidTextureSpeed;
uniform float uLiquidTextureComplexity;
uniform float uLiquidTextureTime;
varying vec2 vUv;

// The About page's liquid overlay field, converted back
// to equirectangular UVs. Working from a unit direction
// prevents a visible seam at longitude ±180° or pole pinch.
float liquidHash(vec3 p) {
   p = fract(p * vec3(0.1031, 0.1030, 0.0973));
   p += dot(p, p.yxz + 33.33);
   return fract((p.x + p.y) * p.z);
}
float liquidNoise(vec3 x) {
   vec3 i = floor(x); vec3 f = fract(x);
   f = f * f * (3.0 - 2.0 * f);
   return mix(mix(mix(liquidHash(i), liquidHash(i + vec3(1.,0.,0.)), f.x), mix(liquidHash(i + vec3(0.,1.,0.)), liquidHash(i + vec3(1.,1.,0.)), f.x), f.y), mix(mix(liquidHash(i + vec3(0.,0.,1.)), liquidHash(i + vec3(1.,0.,1.)), f.x), mix(liquidHash(i + vec3(0.,1.,1.)), liquidHash(i + vec3(1.,1.,1.)), f.x), f.y), f.z);
}
float liquidFbm(vec3 p) {
   float value = 0.0; float amplitude = 0.5; float frequency = 1.0;
   for (int i = 0; i < 4; i++) { value += amplitude * liquidNoise(p * frequency); frequency *= 2.0; amplitude *= 0.5; }
   return value;
}

void main() {
   const float PI = 3.14159265359;
   vec2 uv = vUv;
   vec3 rd = vec3(cos((uv.y - .5) * PI) * cos((uv.x - .5) * 2.0 * PI), sin((uv.y - .5) * PI), cos((uv.y - .5) * PI) * sin((uv.x - .5) * 2.0 * PI));
   vec3 samplePoint = rd * max(uLiquidTextureFrequency, .05);
   float t = uLiquidTextureTime * uLiquidTextureSpeed;
   vec3 warp = vec3(liquidFbm(samplePoint + t * .5), liquidFbm(samplePoint - t * .3 + vec3(100.)), liquidFbm(samplePoint + t * .2 + vec3(-50.))) * 2.0 - 1.0;
   if (uLiquidTextureComplexity > 1.0) warp += (vec3(liquidFbm(samplePoint + warp * uLiquidTextureComplexity), liquidFbm(samplePoint - warp * uLiquidTextureComplexity + vec3(100.)), liquidFbm(samplePoint + warp * uLiquidTextureComplexity + vec3(-50.))) * 2.0 - 1.0);
   // Each component is within ±2; packed into 0..1 so an 8-bit target can hold it too.
   gl_FragColor = vec4(warp * 0.25 + 0.5, 1.0);
}
`;

/** Prepended to the earth and cloud materials: the warp looked up from the field, blended between its two latest snapshots. */
export const LIQUID_LOOKUP = /* glsl */ `
uniform float uLiquidTextureEnabled;
uniform float uLiquidTextureAmount;
uniform float uLiquidDayAmount;
uniform float uLiquidNightAmount;
uniform float uLiquidCloudAmount;
uniform sampler2D tLiquidFieldA;
uniform sampler2D tLiquidFieldB;
uniform float uLiquidFieldMix;

vec2 liquidTextureUv(vec2 uv, float influence) {
   if (uLiquidTextureEnabled < 0.5 || influence <= 0.0001) return uv;
   const float PI = 3.14159265359;
   vec3 rd = vec3(cos((uv.y - .5) * PI) * cos((uv.x - .5) * 2.0 * PI), sin((uv.y - .5) * PI), cos((uv.y - .5) * PI) * sin((uv.x - .5) * 2.0 * PI));
   vec3 warp = (mix(texture2D(tLiquidFieldA, uv).xyz, texture2D(tLiquidFieldB, uv).xyz, uLiquidFieldMix) - 0.5) * 4.0;
   rd = normalize(rd + warp * uLiquidTextureAmount * influence * .5);
   return vec2(atan(rd.z, rd.x) / (2.0 * PI) + .5, asin(clamp(rd.y, -1., 1.)) / PI + .5);
}
`;

/** Prepended to the earth material (after LIQUID_LOOKUP): its uniforms. */
export const EARTH_HEADER = /* glsl */ `
uniform vec3 uSunDirection;
uniform float uTerminatorWidth;
uniform float uNightIntensity;
uniform float uBrightness;
uniform float uContrast;
uniform float uDayVibrancy;
uniform float uNightContrast;
uniform float uNightVibrancy;
uniform float uNightHue;
vec3 textureHue(vec3 c, float degrees) {
   vec3 axis = normalize(vec3(1.0));
   float a = radians(degrees);
   return max(vec3(0.0), c * cos(a) + cross(axis, c) * sin(a) + axis * dot(axis, c) * (1.0 - cos(a)));
}

uniform sampler2D tClouds;
uniform float uCloudRotation;
`;

/** Replaces <map_fragment>: day map grading and cloud shadows. */
export const EARTH_MAP = /* glsl */ `
#ifdef USE_MAP
    vec2 dayUv = liquidTextureUv(vMapUv, uLiquidDayAmount);
    vec4 sampledDiffuseColor = texture2D(map, dayUv);
    diffuseColor *= sampledDiffuseColor;
    if (uBrightness == 0.0) {
        diffuseColor.rgb = vec3(0.0);
    } else {
        float dayContrast = max(uContrast, 0.0);
        if (dayContrast == 0.0) {
            diffuseColor.rgb = vec3(0.5);
        } else {
            // Cloud shadows only contribute on the lit side.
            vec3 wNorm = normalize((viewMatrix * vec4(vNormal, 0.0)).xyz * -1.0);
            float shadowWeight = smoothstep(-0.2, 0.2, dot(wNorm, normalize(uSunDirection)));
            if (shadowWeight > 0.0) {
                vec2 cloudUv = liquidTextureUv(vMapUv, uLiquidCloudAmount);
                cloudUv.x -= uCloudRotation / (2.0 * 3.14159265);
                float cloudShadow = texture2D(tClouds, cloudUv).r;
                diffuseColor.rgb *= 1.0 - cloudShadow * shadowWeight * 0.6;
            }
            float dayLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
            diffuseColor.rgb = mix(vec3(dayLuma), diffuseColor.rgb, uDayVibrancy);
            diffuseColor.rgb = ((diffuseColor.rgb - 0.5) * dayContrast) + 0.5;
        }
        diffuseColor.rgb = clamp(diffuseColor.rgb * uBrightness, 0.0, 1.0);
    }
#endif
`;

/** Replaces <roughnessmap_fragment>: the specular map inverted, so oceans are smooth and land is rough. */
export const EARTH_ROUGHNESS = /* glsl */ `
float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
    vec4 texelRoughness = texture2D(roughnessMap, vRoughnessMapUv);
    // Specular map: white = ocean (reflective), black = land (rough)
    float oceanMask = texelRoughness.r;
    roughnessFactor = mix(0.95, 0.08, oceanMask);
#endif
`;

/** Replaces <emissivemap_fragment>: city lights behind the terminator. */
export const EARTH_EMISSIVE = /* glsl */ `
#ifdef USE_EMISSIVEMAP
    // We can use the normal calculated in normal_fragment_begin here
    vec3 wNormal2 = normalize(inverseTransformDirection(normal, viewMatrix));
    float sunDot2 = dot(wNormal2, normalize(uSunDirection));

    // Multi-band terminator for realistic transition
    float terminatorWidth = max(uTerminatorWidth, 0.02);
    float directCutoff = 1.0 - smoothstep(
        -terminatorWidth * 0.65,
        terminatorWidth * 0.85,
        sunDot2
    );

    vec3 cityLights = vec3(0.0);
    if (directCutoff > 0.0 && uNightIntensity != 0.0) {
        vec4 emissiveColor = texture2D(emissiveMap, liquidTextureUv(vEmissiveMapUv, uLiquidNightAmount));

        // Apply Night Vibrancy
        emissiveColor.rgb = textureHue(emissiveColor.rgb, uNightHue);
        float nightLuma = dot(emissiveColor.rgb, vec3(0.299, 0.587, 0.114));
        emissiveColor.rgb = mix(vec3(nightLuma), emissiveColor.rgb, uNightVibrancy);

        // Apply Night Contrast
        emissiveColor.rgb = ((emissiveColor.rgb - 0.5) * max(uNightContrast, 0.0)) + 0.5;
        emissiveColor.rgb = max(emissiveColor.rgb, vec3(0.0));
        cityLights = emissiveColor.rgb * emissive * uNightIntensity * directCutoff;
    }

    // Add a subtle blue ambient scatter to the dark side
    float deepNight = 1.0 - smoothstep(-0.6, 0.1, sunDot2);
    vec3 nightAmbient = vec3(0.005, 0.008, 0.025) * deepNight;

    totalEmissiveRadiance = cityLights + nightAmbient;
#endif
`;

/** Replaces <lights_physical_fragment>: keeps light from leaking to the night side. */
export const EARTH_LIGHTS = /* glsl */ `
#include <lights_physical_fragment>

// Reduce any remaining light leaking to the night side
vec3 wN = normalize(inverseTransformDirection(normal, viewMatrix));
float dayFade = smoothstep(-0.05, 0.15, dot(wN, normalize(uSunDirection)));
reflectedLight.directDiffuse *= dayFade;
reflectedLight.directSpecular *= dayFade;
`;

/** Prepended to the cloud material (after LIQUID_LOOKUP). */
export const CLOUDS_HEADER = /* glsl */ `
uniform vec3 uSunDirection;
uniform float uCloudOpacity;
uniform float uCloudHue;
uniform float uCloudVibrancy;
uniform float uCloudSaturation;
vec3 textureHue(vec3 c, float degrees) {
   vec3 axis = normalize(vec3(1.0));
   float a = radians(degrees);
   return max(vec3(0.0), c * cos(a) + cross(axis, c) * sin(a) + axis * dot(axis, c) * (1.0 - cos(a)));
}

uniform float uCloudTerminatorWidth;
// added: the twilight and night-side cloud colours were constants
uniform vec3 uCloudTwilight;
uniform vec3 uCloudNight;
`;

/** Replaces <alphamap_fragment>. */
export const CLOUDS_ALPHA = /* glsl */ `
#ifdef USE_ALPHAMAP
    diffuseColor.a *= texture2D(alphaMap, liquidTextureUv(vAlphaMapUv, uLiquidCloudAmount)).g;
    if (diffuseColor.a == 0.0) discard;
#endif
`;

/** Replaces <emissivemap_fragment>: sun-aware cloud colour. */
export const CLOUDS_EMISSIVE = /* glsl */ `
#include <emissivemap_fragment>

// Sun-aware cloud illumination
vec3 cloudWorldNormal = normalize(inverseTransformDirection(normal, viewMatrix));
float cloudSunDot = dot(cloudWorldNormal, normalize(uSunDirection));

// Day side: clouds are bright white, lit by the sun
// Terminator: orange/pink scattering
// Night side: very faint blue-grey from earthshine + moonlight

float cloudBlendWidth = max(uCloudTerminatorWidth, 0.04);
float cloudDay = smoothstep(-cloudBlendWidth, cloudBlendWidth, cloudSunDot);
float cloudNight = 1.0 - cloudDay;
float cloudTerminator = 1.0 - smoothstep(
    cloudBlendWidth * 0.12,
    cloudBlendWidth * 1.8,
    abs(cloudSunDot)
);

// Earthshine: a continuous low-level fill, never a second cutoff.
float earthshine = cloudNight * (1.0 - smoothstep(-0.65, 0.08, cloudSunDot)) * 0.08;

// Mix cloud color based on sun position
vec3 dayColor = vec3(1.0);
vec3 terminatorColor = uCloudTwilight;
vec3 nightColor = uCloudNight;

vec3 cloudColor = mix(nightColor, dayColor, cloudDay);
cloudColor += terminatorColor * cloudTerminator * 0.32;
cloudColor += nightColor * earthshine;

// Override the diffuse color
cloudColor = textureHue(cloudColor, uCloudHue);
float cloudLuma = dot(cloudColor, vec3(0.2126, 0.7152, 0.0722));
float cloudChroma = max(max(cloudColor.r, cloudColor.g), cloudColor.b) - min(min(cloudColor.r, cloudColor.g), cloudColor.b);
float cloudBoost = uCloudSaturation * (1.0 + (uCloudVibrancy - 1.0) * (1.0 - clamp(cloudChroma, 0.0, 1.0)));
diffuseColor.rgb = max(vec3(0.0), mix(vec3(cloudLuma), cloudColor, cloudBoost));
// Standard lighting clamps at N.L=0. Keep a small, smooth
// twilight/earthshine contribution across that boundary.
totalEmissiveRadiance += terminatorColor * cloudTerminator * 0.08
    + nightColor * earthshine;
`;

/** The atmosphere shell. */
export const ATMOSPHERE_VERTEX = /* glsl */ `
varying vec3 vNormal;
varying vec3 vPosition;
varying vec3 vSphereCenter;
void main() {
    vNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vPosition = worldPos.xyz;
    vSphereCenter = modelMatrix[3].xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

/** The atmosphere shell: a Fresnel rim lit from the sun side. */
export const ATMOSPHERE_FRAGMENT = /* glsl */ `
uniform vec3 uSunDirection;
uniform vec3 uAtmoColor;
uniform float uIntensity;
uniform float uAtmosphereSize;
uniform float uAtmosphereFalloff;
uniform float uOrthoBlend;
uniform vec3 uCameraForward;

varying vec3 vNormal;
varying vec3 vPosition;
varying vec3 vSphereCenter;

void main() {
    vec3 perspViewDir = normalize(cameraPosition - vPosition);
    vec3 viewDirection = normalize(mix(perspViewDir, -uCameraForward, uOrthoBlend));
    vec3 normal = normalize(vNormal);

    // Fresnel rim effect
    float dotVN = max(dot(viewDirection, normal), 0.0);
    float edge = 1.0 - dotVN;

    // Tune the falloff power based on atmosphere size.
    // We want the glow to be thick and smooth.
    float glow = pow(edge, max(uAtmosphereFalloff, 0.1));

    // Sun lighting (day/night transition)
    float sunIntensity = dot(normal, normalize(uSunDirection));
    float sunGlow = smoothstep(-0.35, 0.55, sunIntensity);

    // Combine color
    vec3 finalColor = uAtmoColor * glow * sunGlow * uIntensity * 1.5;

    // Fade out at the absolute geometry edge to prevent sharp polygon clipping lines
    float limbFeather = max(fwidth(dotVN) * 2.5, 0.012);
    float geometryFade = smoothstep(0.0, limbFeather, dotVN);
    vec3 finalColorFaded = finalColor * geometryFade;

    // Since the canvas is transparent, outputting alpha=1.0 for black pixels
    // causes the browser compositor to draw black over the HTML background.
    // Instead, use the luminance of the glow as the alpha channel.
    float luminance = max(max(finalColorFaded.r, finalColorFaded.g), finalColorFaded.b);

    gl_FragColor = vec4(finalColorFaded, luminance);
}
`;
