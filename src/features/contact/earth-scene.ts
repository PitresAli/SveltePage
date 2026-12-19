import * as THREE from "three";
import { diagnoseWebGL2 } from "@/lib/render/canvas";
import { type Device, getDevice } from "@/lib/render/device";
import type { Tick } from "@/lib/render/ticker";
import type { Scene } from "@/lib/render/use-scene";
import { rgb } from "@/lib/toolbox/schema";
import { surfaceStars } from "./surface-stars";
import { createBloom } from "./bloom";
import * as glsl from "./earth-shaders";
import { createLiquidField } from "./liquid-field";
import { loadOutlineFont, type OutlineFont, outlineFontUrl, textShapes } from "./outline-font";
import { contactSettings, type ContactValues } from "./settings";

/**
 * The contact page's globe: a night-side Earth with clouds and an atmosphere
 * rim, and the contact words extruded from the font's outlines and bent onto
 * the sphere. Ported from the original EarthGlobe component; the maths and
 * GLSL are his, the Svelte reactivity became "re-apply when the settings
 * object changes".
 */

/** Fractions of the stage: 0,0 is its top-left corner. */
export type Box = { left: number; top: number; right: number; bottom: number };

/** Where one contact word is on screen. */
export type WordRegion = {
  /** Its bounding box, for the focus target. */
  box: Box;
  /** A closer-fitting outline (x,y pairs) for pointer hits, since the words sit at an angle. */
  outline: number[];
};

/** What the page and the scene share. The page writes, the scene reads each frame. */
export type SceneLink = {
  /** The words to show. A new array rebuilds the text. */
  items: readonly { text: string }[];
  /** Index of the word under the pointer or holding focus, -1 for none. */
  hovered: number;
  /** The navigation cover is still up, so the intro waits. */
  covered: boolean;
  /** What the words are kept clear of. A new object re-fits them. */
  keepOut: {
    /** The page title's box. */
    title: Box | null;
    /** How far the safe area (notch, home indicator) reaches in from each edge. */
    inset: Box;
  } | null;
  onRegions(regions: WordRegion[]): void;
};

export type TextureTier = "low" | "balanced" | "high";

/** How fast the connection seems, going by the (non-standard) Network Information API. A data-saver counts as slow. */
function connectionSpeed(): "slow" | "medium" | "fast" {
  if (typeof navigator === "undefined") return "fast";
  const connection: unknown = "connection" in navigator ? navigator.connection : undefined;
  if (typeof connection !== "object" || connection === null) return "fast";
  const saveData = "saveData" in connection && connection.saveData === true;
  const type = "effectiveType" in connection ? connection.effectiveType : undefined;
  const downlink = "downlink" in connection && typeof connection.downlink === "number" ? connection.downlink : 0;
  if (saveData || type === "slow-2g" || type === "2g" || (downlink > 0 && downlink < 2.5)) return "slow";
  return type === "3g" ? "medium" : "fast";
}

/** Pick the first download. Automatic mode refines it after the first frame. */
export function textureTier(setting: ContactValues["planet"]["textureQuality"], device: Device): TextureTier {
  const capable = !device.isMobile && !device.isLowEnd && !device.hasTouch;
  if (setting !== "auto") return setting;
  const speed = connectionSpeed();
  if (speed === "slow" || device.quality === "low") return "low";
  return device.quality === "high" && capable && speed === "fast" ? "high" : "balanced";
}

function texturePath(tier: TextureTier, name: string) {
  if (tier === "low") return `/images/earth/1k_earth_${name}.webp`;
  if (tier === "balanced" || name === "normal_map" || name === "specular_map") return `/images/earth/2k_earth_${name}.jpg`;
  return `/images/earth/4k_earth_${name}.webp`;
}

const RADIUS = 2;
const SEGMENTS = 96;
const { degToRad, lerp, clamp } = THREE.MathUtils;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** The patch of the sphere one word covers, in the text group's own coordinates. */
type Patch = {
  minLongitude: number;
  maxLongitude: number;
  minLatitude: number;
  maxLatitude: number;
  minRadius: number;
  maxRadius: number;
};

/** One word, extruded and bent onto the sphere around (longitude, latitude). */
function curvedTextGeometry(
  shapes: THREE.Shape[],
  longitude: number,
  latitude: number,
  arcWidth: number,
  surfaceRadius: number,
  material: ContactValues["material"],
) {
  const depth = material.bevelDepth;
  const bevelSize = Math.min(material.bevelSize, depth * 0.48);
  const geometry = new THREE.ExtrudeGeometry(shapes, {
    curveSegments: 24,
    steps: 1,
    depth,
    bevelEnabled: bevelSize > 0.0001,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 3,
  });
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  if (!bounds || bounds.isEmpty()) {
    geometry.dispose();
    return null;
  }

  const width = Math.max(bounds.max.x - bounds.min.x, 0.001);
  const centerX = (bounds.min.x + bounds.max.x) * 0.5;
  const centerY = (bounds.min.y + bounds.max.y) * 0.5;
  const height = Math.max(bounds.max.y - bounds.min.y, 0.001);
  const angularScale = arcWidth / width;
  const positions = geometry.attributes.position;
  const textCoords = new Float32Array(positions.count * 2);
  const patch: Patch = {
    minLongitude: Infinity,
    maxLongitude: -Infinity,
    minLatitude: Infinity,
    maxLatitude: -Infinity,
    minRadius: Infinity,
    maxRadius: -Infinity,
  };
  for (let vertex = 0; vertex < positions.count; vertex++) {
    const localX = positions.getX(vertex);
    const localY = positions.getY(vertex);
    const localZ = positions.getZ(vertex);
    const vertexLongitude = longitude + (localX - centerX) * angularScale;
    const vertexLatitude = latitude + (localY - centerY) * angularScale;
    const cosLatitude = Math.cos(vertexLatitude);
    const radius = surfaceRadius + localZ * angularScale * 0.45;
    patch.minLongitude = Math.min(patch.minLongitude, vertexLongitude);
    patch.maxLongitude = Math.max(patch.maxLongitude, vertexLongitude);
    patch.minLatitude = Math.min(patch.minLatitude, vertexLatitude);
    patch.maxLatitude = Math.max(patch.maxLatitude, vertexLatitude);
    patch.minRadius = Math.min(patch.minRadius, radius);
    patch.maxRadius = Math.max(patch.maxRadius, radius);
    positions.setXYZ(
      vertex,
      radius * Math.sin(vertexLongitude) * cosLatitude,
      radius * Math.sin(vertexLatitude),
      radius * Math.cos(vertexLongitude) * cosLatitude,
    );
    textCoords[vertex * 2] = (localX - bounds.min.x) / width;
    textCoords[vertex * 2 + 1] = (localY - bounds.min.y) / height;
  }
  geometry.setAttribute("aTextCoord", new THREE.BufferAttribute(textCoords, 2));
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return { geometry, patch };
}

/** Uniforms every word shares. */
function createTextUniforms() {
  return {
    uShadowColor: { value: new THREE.Color() },
    uHighlightColor: { value: new THREE.Color() },
    uSunColor: { value: new THREE.Color() },
    uLightDirection: { value: new THREE.Vector3(1, 0.25, 1).normalize() },
    uEmissive: { value: 0 },
    uRoughness: { value: 0 },
    uMetalness: { value: 0 },
    uHighlightIntensity: { value: 0 },
    uHighlightSharpness: { value: 0 },
    uRimIntensity: { value: 0 },
    uShadowOpacity: { value: 0 },
    uShadowSoftness: { value: 0 },
    uHoverIntensity: { value: 0 },
    uShimmerEnabled: { value: 1 },
    uShimmerBrightness: { value: 1 },
    uShimmerWidth: { value: 0.22 },
    uShimmerColorMix: { value: 1 },
    uShimmerA: { value: new THREE.Color() },
    uShimmerB: { value: new THREE.Color() },
    uShimmerC: { value: new THREE.Color() },
    uShimmerD: { value: new THREE.Color() },
    uPulse: { value: 0 },
    uPulseSpeed: { value: 0 },
    uStretchScale: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uSunEnabled: { value: 0 },
    uSunAngle: { value: 0 },
    uSunPosition: { value: 0 },
    uSunWidth: { value: 0.01 },
    uSunIntensity: { value: 0 },
    uSunSpeed: { value: 0 },
    uEdgeOnly: { value: 0 },
  };
}

/** Uniforms each word has to itself. */
function createLineUniforms() {
  return {
    uBaseColor: { value: new THREE.Color() },
    uOpacity: { value: 1 },
    uHover: { value: 0 },
    uShimmerProgress: { value: 1 },
    uStretchPivot: { value: new THREE.Vector2() },
  };
}

type Line = {
  /** Position in the page's list of items. */
  index: number;
  mesh: THREE.Mesh<THREE.ExtrudeGeometry, THREE.ShaderMaterial>;
  uniforms: ReturnType<typeof createLineUniforms>;
  patch: Patch;
  hover: number;
  hoverTarget: number;
  shimmerStartedAt: number;
};

/** Replace a three.js shader chunk, loudly if a three upgrade renamed it. */
function replaceChunk(source: string, chunk: string, replacement: string) {
  const include = `#include <${chunk}>`;
  if (!source.includes(include)) console.warn(`[contact] three.js no longer has the shader chunk ${chunk}`);
  return source.replace(include, replacement);
}

/** The scale and slide that bring the words inside `safe` and clear of the title, in stage fractions. */
function solveFit(boxes: Box[], safe: Box, title: Box | null) {
  const union = boxes.reduce((all, box) => ({
    left: Math.min(all.left, box.left),
    top: Math.min(all.top, box.top),
    right: Math.max(all.right, box.right),
    bottom: Math.max(all.bottom, box.bottom),
  }));
  let scale = Math.min(
    1,
    (safe.right - safe.left) / Math.max(union.right - union.left, 0.001),
    (safe.bottom - safe.top) / Math.max(union.bottom - union.top, 0.001),
  );
  let x = 0;
  let y = 0;
  for (let attempt = 0; attempt < 16; attempt++) {
    const at = (value: number) => 0.5 + scale * (value - 0.5);
    // The block fits the safe area, so at most one term of each pair is non-zero.
    x = Math.max(0, safe.left - at(union.left)) + Math.min(0, safe.right - at(union.right));
    y = Math.max(0, safe.top - at(union.top)) + Math.min(0, safe.bottom - at(union.bottom));
    if (!title) break;
    let overlap = 0;
    for (const box of boxes) {
      const top = at(box.top) + y;
      const underTitle = at(box.right) + x > title.left && at(box.left) + x < title.right;
      if (underTitle && top < title.bottom && at(box.bottom) + y > title.top) overlap = Math.max(overlap, title.bottom - top);
    }
    if (overlap <= 0) break;
    if (safe.bottom - (at(union.bottom) + y) >= overlap) {
      y += overlap;
      break;
    }
    // No room to drop the words below the title at this size.
    scale *= 0.94;
  }
  return { scale, x, y };
}

const EDGE_STEPS = 10;

export async function createEarthScene(
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
  tier: TextureTier,
  link: SceneLink,
): Promise<Scene> {
  // Unmounted before it began (React mounts twice in development): do not start the downloads.
  if (signal.aborted) throw new Error("Contact globe was unmounted before loading");
  if (diagnoseWebGL2() !== "ok") throw new Error("WebGL2 is unavailable");

  // Everything is downloaded before the renderer exists, so a start that is
  // aborted meanwhile never leaves a second renderer on the canvas.
  const loader = new THREE.TextureLoader();
  const initial = contactSettings.get();
  const names = ["daymap", "nightmap", "clouds", "normal_map", "specular_map"];
  const [textures] = await Promise.all([
    Promise.all(
      names.map((name) => loader.loadAsync(texturePath(tier, name))),
    ),
    // Also warms the cache, so the words are built before the first frame.
    loadOutlineFont(outlineFontUrl(initial.text.fontFamily, initial.text.fontWeight)),
  ]);
  const [day, night, cloudMap, normal, specular] = textures;
  if (signal.aborted) {
    for (const texture of textures) texture.dispose();
    throw new Error("Contact globe was unmounted while loading");
  }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  // The canvas is sized in device pixels by `fitCanvas`.
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  for (const texture of textures) texture.anisotropy = maxAnisotropy;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
  const perspCam = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
  const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);

  const ambientLight = new THREE.AmbientLight(0x0a0a1a, 0);
  const sunLight = new THREE.DirectionalLight(0xfff5e6, 0);
  const tiltGroup = new THREE.Group();
  scene.add(ambientLight, sunLight, tiltGroup);

  // ── Shared by the earth and cloud shaders ──
  const sunDirection = { value: new THREE.Vector3(1, 0, 0) };
  const liquidField = createLiquidField(renderer, getDevice().quality);
  const liquid = {
    ...liquidField.uniforms,
    uLiquidTextureEnabled: { value: 0 },
    uLiquidTextureAmount: { value: 0 },
    uLiquidDayAmount: { value: 1 },
    uLiquidNightAmount: { value: 1 },
    uLiquidCloudAmount: { value: 1 },
  };

  // ── Earth (MeshPhysicalMaterial, for the sheen) ──
  const earthUniforms = {
    ...liquid,
    uSunDirection: sunDirection,
    uTerminatorWidth: { value: 0 },
    uNightIntensity: { value: 0 },
    uBrightness: { value: 1 },
    uContrast: { value: 1 },
    uDayVibrancy: { value: 1 },
    uNightContrast: { value: 1 },
    uNightVibrancy: { value: 1 },
    uNightHue: { value: 0 },
    tClouds: { value: cloudMap },
    uCloudRotation: { value: 0 },
  };
  const earthMaterial = new THREE.MeshPhysicalMaterial({
    map: day,
    normalMap: normal,
    roughnessMap: specular,
    emissiveMap: night,
    emissive: new THREE.Color(0xffffcc),
    emissiveIntensity: 1.0,
    roughness: 0.8,
    metalness: 0.1,
    clearcoat: 0.1,
    clearcoatRoughness: 0.4,
    sheenColor: new THREE.Color(0xffffff),
    transparent: true,
  });
  // Called once per program variant (the canvas and the bloom target differ); all share the same uniform objects.
  earthMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, earthUniforms);
    let fragment = glsl.LIQUID_LOOKUP + glsl.EARTH_HEADER + shader.fragmentShader;
    fragment = replaceChunk(fragment, "map_fragment", glsl.EARTH_MAP);
    fragment = replaceChunk(fragment, "roughnessmap_fragment", glsl.EARTH_ROUGHNESS);
    fragment = replaceChunk(fragment, "emissivemap_fragment", glsl.EARTH_EMISSIVE);
    fragment = replaceChunk(fragment, "lights_physical_fragment", glsl.EARTH_LIGHTS);
    shader.fragmentShader = fragment;
  };
  const sphere = new THREE.SphereGeometry(RADIUS, SEGMENTS, SEGMENTS);
  const earthMesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(sphere, earthMaterial);
  const surface = surfaceStars(RADIUS, signal, () => { needsRender = true; });
  tiltGroup.add(earthMesh, surface.points);

  // ── Clouds ──
  const cloudUniforms = {
    ...liquid,
    uSunDirection: sunDirection,
    uCloudSaturation: { value: 1 },
    uCloudVibrancy: { value: 1 },
    uCloudHue: { value: 0 },
    uCloudTerminatorWidth: { value: 0.02 },
    uCloudTwilight: { value: new THREE.Color() },
    uCloudNight: { value: new THREE.Color() },
  };
  const cloudMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    alphaMap: cloudMap,
    blending: THREE.NormalBlending,
    depthWrite: false,
    roughness: 1.0,
    metalness: 0.0,
  });
  cloudMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, cloudUniforms);
    let fragment = glsl.LIQUID_LOOKUP + glsl.CLOUDS_HEADER + shader.fragmentShader;
    fragment = replaceChunk(fragment, "alphamap_fragment", glsl.CLOUDS_ALPHA);
    fragment = replaceChunk(fragment, "emissivemap_fragment", glsl.CLOUDS_EMISSIVE);
    shader.fragmentShader = fragment;
  };
  const cloudsMesh = new THREE.Mesh(sphere, cloudMaterial);
  tiltGroup.add(cloudsMesh);

  // ── Contact words ──
  // Built from the font's real outlines and bent onto the globe. The group
  // stays put while the Earth turns beneath it.
  const textGroup = new THREE.Group();
  tiltGroup.add(textGroup);
  const textUniforms = createTextUniforms();
  let lines: Line[] = [];

  // ── Atmosphere (Fresnel rim glow) ──
  const atmosphereUniforms = {
    uSunDirection: sunDirection,
    uAtmoColor: { value: new THREE.Color() },
    uIntensity: { value: 0 },
    uAtmosphereSize: { value: 1 },
    uAtmosphereFalloff: { value: 1 },
    uOrthoBlend: { value: 0 },
    uCameraForward: { value: new THREE.Vector3(0, 0, -1) },
  };
  const atmosphereMaterial = new THREE.ShaderMaterial({
    uniforms: atmosphereUniforms,
    vertexShader: glsl.ATMOSPHERE_VERTEX,
    fragmentShader: glsl.ATMOSPHERE_FRAGMENT,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    depthWrite: false,
  });
  const atmosphereGeometry = new THREE.SphereGeometry(RADIUS, SEGMENTS * 2, SEGMENTS * 2);
  const atmosphereMesh = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial);
  tiltGroup.add(atmosphereMesh);

  let bloom: ReturnType<typeof createBloom> | null = null;

  // ── State ──
  let values = initial;
  let items = link.items;
  let device = getDevice();
  let keepOut = link.keepOut;
  let width = 1;
  let height = 1;
  let textKey = "";
  let textVersion = 0;
  let spinEarth = 0;
  let spinClouds = 0;
  let lastElapsed: number | null = null;
  let lastMinute = -1;
  let uncoveredAt: number | null = null;
  let revealStartedAt: number | null = null;
  let reveal = 0;
  let scaleReveal = 0;
  let shownOpacity = -1;
  /** Settings, size or text changed: refit the words and re-pose the camera. */
  let layoutDirty = true;
  let regionsDirty = true;
  let regionsSentAt = 0;
  let needsRender = true;
  let upgrading = false;
  let pixelRatio = 1;

  async function refineTextures() {
    const connection = "connection" in navigator ? navigator.connection as { saveData?: boolean } : null;
    if (initial.planet.textureQuality !== "auto" || connection?.saveData) return;
    const limit = renderer.capabilities.maxTextureSize;
    const target = limit >= 4096 ? "high" : limit >= 2048 ? "balanced" : "low";
    if (tier === "high" || target === "low") return;
    // Replace one map at a time to keep the globe interactive during the upgrade.
    for (const index of [1, 0, 2, 3, 4]) {
      if (signal.aborted) return;
      const path = texturePath(target, names[index]);
      if (path === texturePath(tier, names[index])) continue;
      const next = await loader.loadAsync(path).catch(() => null);
      if (!next) continue;
      if (signal.aborted) { next.dispose(); return; }
      next.anisotropy = maxAnisotropy;
      switch (index) {
        case 0: earthMaterial.map = next; break;
        case 1: earthMaterial.emissiveMap = next; break;
        case 2: cloudMaterial.alphaMap = earthUniforms.tClouds.value = next; break;
        case 3: earthMaterial.normalMap = next; break;
        case 4: earthMaterial.roughnessMap = next; break;
      }
      textures[index].dispose();
      textures[index] = next;
      needsRender = true;
    }
  }
  /** Scales and slides the finished picture so the words stay on screen (see `solveFit`). */
  const fit = new THREE.Matrix4();
  const point = new THREE.Vector3();

  function disposeLines() {
    for (const line of lines) {
      textGroup.remove(line.mesh);
      line.mesh.geometry.dispose();
      line.mesh.material.dispose();
    }
    lines = [];
  }

  function buildLines(font: OutlineFont) {
    disposeLines();
    const { layout, text, material } = values;
    const centerLongitude = degToRad(layout.wrapLongitude);
    const centerLatitude = degToRad(layout.wrapLatitude);
    const lineSpacing = degToRad(layout.wrapLineSpacingDegrees);
    const baseArc = degToRad(layout.wrapArcDegrees);
    const textScale = text.fontScale * layout.wrapTextScale;
    const surfaceRadius = RADIUS * (1 + layout.wrapSurfaceOffset);
    const middle = (items.length - 1) / 2;
    const longitudeStep = layout.lineStepX * Math.PI;

    items.forEach((item, index) => {
      const lengthFactor = Math.min(0.94, 0.7 + item.text.length * 0.025);
      const built = curvedTextGeometry(
        textShapes(font, item.text),
        centerLongitude + (index - middle) * longitudeStep,
        centerLatitude - (index - middle) * lineSpacing,
        baseArc * lengthFactor * textScale,
        surfaceRadius,
        material,
      );
      if (!built) return;
      const uniforms = createLineUniforms();
      const mesh = new THREE.Mesh(
        built.geometry,
        new THREE.ShaderMaterial({
          uniforms: { ...textUniforms, ...uniforms },
          vertexShader: glsl.TEXT_VERTEX,
          fragmentShader: glsl.TEXT_FRAGMENT,
          depthWrite: true,
          depthTest: true,
          side: THREE.FrontSide,
          toneMapped: false,
        }),
      );
      mesh.renderOrder = 4;
      textGroup.add(mesh);
      lines.push({ index, mesh, uniforms, patch: built.patch, hover: 0, hoverTarget: 0, shimmerStartedAt: 0 });
    });
    layoutDirty = true;
    needsRender = true;
  }

  /** Rebuild the words if anything their geometry depends on has changed. */
  function updateText() {
    const { layout, text, material } = values;
    textGroup.visible = layout.wrapEnabled;
    const key = layout.wrapEnabled
      ? JSON.stringify([
          text.fontFamily,
          text.fontWeight,
          text.fontScale,
          material.bevelDepth,
          material.bevelSize,
          items.map((item) => item.text),
          layout.wrapLongitude,
          layout.wrapLatitude,
          layout.wrapArcDegrees,
          layout.wrapLineSpacingDegrees,
          layout.wrapTextScale,
          layout.wrapSurfaceOffset,
          layout.lineStepX,
        ])
      : "";
    if (key === textKey) return;
    textKey = key;
    const version = ++textVersion;
    if (!key) return disposeLines();
    loadOutlineFont(outlineFontUrl(text.fontFamily, text.fontWeight))
      .then((font) => {
        if (version === textVersion) buildLines(font);
      })
      .catch((error: unknown) => console.warn("[contact]", error));
  }

  /** Everything that follows from the settings alone (the original's `updateScene`, minus the camera). */
  function applySettings() {
    const { planet, textures: maps, clouds, atmosphere, layout } = values;

    tiltGroup.rotation.x = degToRad(planet.tiltX);
    tiltGroup.rotation.z = degToRad(planet.tiltZ);
    textGroup.rotation.x = degToRad(layout.wrapTiltX);
    textGroup.rotation.y = degToRad(layout.wrapTiltY);
    cloudsMesh.scale.setScalar(clouds.size);

    renderer.toneMappingExposure = planet.exposure;
    ambientLight.intensity = planet.ambientLight;
    sunLight.intensity = planet.sunIntensity;
    sunLight.color.set(planet.sunColor);

    // Sun position from the time of day.
    let hour = planet.manualHour;
    if (planet.timeMode === "realtime") {
      const now = new Date();
      lastMinute = Math.floor(now.getTime() / 60000);
      hour = now.getHours() + now.getMinutes() / 60;
    }
    const angle = ((hour - 12) / 24) * Math.PI * 2;
    sunLight.position.set(Math.sin(angle) * 5, 0, Math.cos(angle) * 5);
    sunDirection.value.copy(sunLight.position).normalize();

    earthUniforms.uTerminatorWidth.value = planet.dayNightBlend;
    earthUniforms.uNightIntensity.value = maps.nightEmissive *
      (values.surface.source === "stars" ? 0 : values.surface.source === "hybrid" ? .32 : 2.5);
    earthUniforms.uBrightness.value = maps.brightness;
    earthUniforms.uContrast.value = maps.contrast;
    earthUniforms.uDayVibrancy.value = maps.dayVibrancy;
    earthUniforms.uNightContrast.value = maps.nightContrast;
    earthUniforms.uNightVibrancy.value = maps.nightVibrancy;
    earthUniforms.uNightHue.value = maps.nightHue;
    earthMaterial.normalScale.set(planet.bumpScale * 5, planet.bumpScale * 5);
    earthMaterial.opacity = planet.opacity;
    earthMaterial.sheen = planet.sheen;
    earthMaterial.emissive.set(planet.cityColor);

    cloudMaterial.opacity = clouds.opacity;
    cloudUniforms.uCloudSaturation.value = clouds.saturation;
    cloudUniforms.uCloudVibrancy.value = clouds.vibrancy;
    cloudUniforms.uCloudHue.value = clouds.hue;
    cloudUniforms.uCloudTerminatorWidth.value = Math.max(planet.dayNightBlend, 0.02);
    cloudUniforms.uCloudTwilight.value.setRGB(...rgb(clouds.twilightColor));
    cloudUniforms.uCloudNight.value.setRGB(...rgb(clouds.nightColor));

    const liquidAmount = Math.max(0, values.liquid.amount);
    liquid.uLiquidTextureEnabled.value = values.liquid.enabled && liquidAmount > 0.00001 ? 1 : 0;
    liquid.uLiquidTextureAmount.value = liquidAmount;
    liquid.uLiquidDayAmount.value = values.liquid.day;
    liquid.uLiquidNightAmount.value = values.liquid.night;
    liquid.uLiquidCloudAmount.value = values.liquid.cloud;

    const atmosphereScale = 1.0 + atmosphere.size * 0.15;
    atmosphereUniforms.uIntensity.value = atmosphere.intensity;
    atmosphereUniforms.uAtmoColor.value.setRGB(...rgb(atmosphere.color));
    atmosphereUniforms.uAtmosphereSize.value = atmosphereScale;
    atmosphereUniforms.uAtmosphereFalloff.value = atmosphere.falloff;
    atmosphereUniforms.uOrthoBlend.value = planet.orthoBlend;
    atmosphereMesh.scale.setScalar(atmosphereScale);

    updateText();
    layoutDirty = true;
    needsRender = true;
  }

  function applyRotation() {
    const earthRotation = degToRad(values.planet.rotationY) + spinEarth;
    const cloudOffset = degToRad(values.clouds.rotation) + spinClouds;
    earthMesh.rotation.y = earthRotation;
    surface.points.rotation.y = earthRotation;
    cloudsMesh.rotation.y = earthRotation + cloudOffset;
    earthUniforms.uCloudRotation.value = cloudOffset;
  }

  /** Put the camera where a globe of `size` belongs, blending perspective into orthographic. */
  function poseCamera(size: number) {
    const { planet, clouds, atmosphere, layout, material, surface: surfaceCfg } = values;
    const aspect = width / height;
    const targetDistance = 5 / (Math.max(size, 0.01) / 100);
    const safeZoom = Math.max(0.1, Number.isFinite(planet.cameraZoom) ? planet.cameraZoom : 1);
    const cloudsRadius = RADIUS * Math.max(1, clouds.size);
    const atmosphereRadius = RADIUS * (1 + Math.max(0, atmosphere.size) * 0.15);
    const surfaceRadius = RADIUS * (1 + Math.max(0, surfaceCfg.altitude));
    const textRadius = layout.wrapEnabled
      ? RADIUS * (1 + Math.max(0, layout.wrapSurfaceOffset) + Math.max(0, material.bevelDepth) * 0.5)
      : RADIUS;
    const outerRadius = Math.max(RADIUS, cloudsRadius, atmosphereRadius, surfaceRadius, textRadius);
    const nearPlane = 0.1;
    // Keep the camera outside the planet shell (clouds, text, surface stars, atmosphere)
    // and convert any extra closeness into optical zoom so the near plane never clips.
    const minCameraDistance = outerRadius + nearPlane + 0.15;
    const cameraDistance = Math.max(targetDistance, minCameraDistance);
    const autoZoom = cameraDistance / targetDistance;
    const effectiveZoom = safeZoom * autoZoom;
    const viewDistance = targetDistance / safeZoom;

    // A scale near zero puts the camera far away. Keep the sphere inside
    // both projection ranges so it cannot suddenly cross the far plane.
    perspCam.far = orthoCam.far = Math.max(1000, cameraDistance + outerRadius + 100);
    camera.position.set(-(planet.positionX / 100) * viewDistance * 0.5, -(planet.positionY / 100) * viewDistance * 0.5, cameraDistance);

    perspCam.aspect = aspect;
    perspCam.zoom = effectiveZoom;
    perspCam.updateProjectionMatrix();
    const viewHeight = 2 * Math.tan((45 * Math.PI) / 180 / 2) * cameraDistance;
    orthoCam.left = (-viewHeight * aspect) / 2;
    orthoCam.right = (viewHeight * aspect) / 2;
    orthoCam.top = viewHeight / 2;
    orthoCam.bottom = -viewHeight / 2;
    orthoCam.zoom = effectiveZoom;
    orthoCam.updateProjectionMatrix();
    camera.zoom = effectiveZoom;

    const blend = planet.orthoBlend;
    if (blend <= 0) camera.projectionMatrix.copy(perspCam.projectionMatrix);
    else if (blend >= 1) camera.projectionMatrix.copy(orthoCam.projectionMatrix);
    else {
      for (let i = 0; i < 16; i++) {
        camera.projectionMatrix.elements[i] =
          perspCam.projectionMatrix.elements[i] * (1 - blend) + orthoCam.projectionMatrix.elements[i] * blend;
      }
    }
    camera.updateMatrixWorld();
    camera.getWorldDirection(atmosphereUniforms.uCameraForward.value);
  }

  /** Where a word is on screen with the camera as it stands (unclamped). `hover` applies its hover stretch. */
  function measure(line: Line, hover: number): WordRegion {
    const { patch } = line;
    const scale = textUniforms.uStretchScale.value;
    const pivot = line.uniforms.uStretchPivot.value;
    const stretchX = lerp(1, scale.x, hover);
    const stretchY = lerp(1, scale.y, hover);
    const box: Box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    const outline: number[] = [];
    // A little slack so the pointer (or a fingertip) does not have to be exactly on a glyph.
    const slack = (patch.maxLatitude - patch.minLatitude) * 0.18;

    function project(longitude: number, latitude: number, radius: number) {
      const stretchedLongitude = pivot.x + (longitude - pivot.x) * stretchX;
      const stretchedLatitude = pivot.y + (latitude - pivot.y) * stretchY;
      const cosLatitude = Math.cos(stretchedLatitude);
      point
        .set(
          radius * Math.sin(stretchedLongitude) * cosLatitude,
          radius * Math.sin(stretchedLatitude),
          radius * Math.cos(stretchedLongitude) * cosLatitude,
        )
        .applyMatrix4(line.mesh.matrixWorld)
        .project(camera);
      return [(point.x + 1) * 0.5, (1 - point.y) * 0.5] as const;
    }

    // Walk the patch's edge: the extremes of a patch this small are on its boundary.
    for (let step = 0; step < EDGE_STEPS * 4; step++) {
      const side = Math.floor(step / EDGE_STEPS);
      const t = (step % EDGE_STEPS) / EDGE_STEPS;
      const u = side === 0 ? t : side === 1 ? 1 : side === 2 ? 1 - t : 0;
      const v = side === 0 ? 0 : side === 1 ? t : side === 2 ? 1 : 1 - t;
      const longitude = lerp(patch.minLongitude, patch.maxLongitude, u);
      const latitude = lerp(patch.minLatitude, patch.maxLatitude, v);
      for (const radius of [patch.minRadius, patch.maxRadius]) {
        const [x, y] = project(longitude, latitude, radius);
        box.left = Math.min(box.left, x);
        box.top = Math.min(box.top, y);
        box.right = Math.max(box.right, x);
        box.bottom = Math.max(box.bottom, y);
      }
      outline.push(
        ...project(
          lerp(patch.minLongitude - slack, patch.maxLongitude + slack, u),
          lerp(patch.minLatitude - slack, patch.maxLatitude + slack, v),
          patch.maxRadius,
        ),
      );
    }
    return { box, outline };
  }

  /** Tell the page where the words are, with his small optical allowance around the glyphs. */
  function sendRegions() {
    regionsDirty = false;
    const regions = !textGroup.visible ? [] : lines.map((line) => {
      const { box, outline } = measure(line, line.hover);
      return {
        outline,
        box: {
          left: Math.max(0, box.left - 0.012),
          top: Math.max(0, box.top - 0.015),
          right: Math.min(1, box.right + 0.012),
          bottom: Math.min(1, box.bottom + 0.015),
        },
      };
    });
    surface.shade(regions);
    link.onRegions(regions);
  }

  /** The camera for a globe of `size`, with the fit applied. */
  function setCamera(size: number) {
    poseCamera(size);
    camera.projectionMatrix.premultiply(fit);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  /** Work out `fit` for the finished pose, so the intro's zoom plays inside it. */
  function updateFit() {
    fit.identity();
    scene.updateMatrixWorld();
    if (!values.fit.enabled || !textGroup.visible || lines.length === 0) return;
    poseCamera(finalSize());
    const marginPx = values.fit.margin * Math.min(width, height);
    const inset = keepOut?.inset ?? { left: 0, top: 0, right: 0, bottom: 0 };
    const safe = {
      left: Math.max(marginPx / width, inset.left),
      top: Math.max(marginPx / height, inset.top),
      right: 1 - Math.max(marginPx / width, inset.right),
      bottom: 1 - Math.max(marginPx / height, inset.bottom),
    };
    const title = keepOut?.title;
    const clearance = title ? { ...title, bottom: title.bottom + values.fit.titleGap } : null;
    const { scale, x, y } = solveFit(
      lines.map((line) => measure(line, 0).box),
      safe,
      clearance,
    );
    // Stage fractions to clip space: x doubles, y doubles and flips.
    fit.set(scale, 0, 0, 2 * x, 0, scale, 0, -2 * y, 0, 0, 1, 0, 0, 0, 0, 1);
  }

  /** The size the globe settles at: with the scale reveal on, its end value replaces Size (as in the original). */
  const finalSize = () => (values.scale.enabled ? values.scale.to : values.planet.size);

  /** Light direction, hover easing, shimmer and the sun sweep. Returns whether a word is still animating. */
  function updateTextUniforms(tick: Tick) {
    const { text, material, highlight, shadow, sun, hover, shimmer } = values;
    const azimuth = degToRad(highlight.lightAzimuth);
    const elevation = degToRad(highlight.lightElevation);
    const u = textUniforms;
    u.uLightDirection.value
      .set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation))
      .normalize();
    u.uShadowColor.value.setRGB(...rgb(shadow.color));
    u.uHighlightColor.value.setRGB(...rgb(highlight.color));
    u.uSunColor.value.setRGB(...rgb(sun.color));
    u.uEmissive.value = material.emissiveIntensity;
    u.uRoughness.value = material.roughness;
    u.uMetalness.value = material.metalness;
    u.uHighlightIntensity.value = highlight.enabled ? highlight.intensity : 0;
    u.uHighlightSharpness.value = highlight.sharpness;
    u.uRimIntensity.value = highlight.rim;
    u.uShadowOpacity.value = shadow.enabled ? shadow.opacity : 0;
    u.uShadowSoftness.value = shadow.softness;
    u.uHoverIntensity.value = hover.innerGlowOpacity;
    u.uPulse.value = hover.pulse;
    u.uPulseSpeed.value = hover.pulseSpeed;
    u.uShimmerEnabled.value = shimmer.enabled ? 1 : 0;
    u.uShimmerBrightness.value = shimmer.brightness;
    u.uShimmerWidth.value = shimmer.width;
    u.uShimmerColorMix.value = shimmer.colorMix;
    u.uShimmerA.value.setRGB(...rgb(shimmer.colorA));
    u.uShimmerB.value.setRGB(...rgb(shimmer.colorB));
    u.uShimmerC.value.setRGB(...rgb(shimmer.colorC));
    u.uShimmerD.value.setRGB(...rgb(shimmer.colorD));
    u.uStretchScale.value.set(hover.stretchEnabled ? hover.longitudeScale : 1, hover.stretchEnabled ? hover.latitudeScale : 1);
    u.uTime.value = tick.elapsed * 0.001;
    u.uSunEnabled.value = sun.enabled ? 1 : 0;
    u.uSunAngle.value = degToRad(sun.angle);
    u.uSunPosition.value = sun.position / 100;
    u.uSunWidth.value = Math.max(0.01, sun.spread / 100);
    u.uSunIntensity.value = sun.intensity;
    u.uSunSpeed.value = sun.speed;
    u.uEdgeOnly.value = sun.edgeOnly ? 1 : 0;

    const [red, green, blue] = rgb(material.color);
    const hoverStep = 1 - Math.exp(-tick.delta * Math.max(0.02, hover.stretchSpeed) * 0.055);
    let animating = false;
    for (const line of lines) {
      // Each word is a little greyer and fainter than the one above it.
      const progress = line.index / Math.max(items.length - 1, 1);
      const grey = (255 - progress * (255 - text.bottomGrey)) / 255;
      const alpha = text.topOpacity + progress * (text.bottomOpacity - text.topOpacity);
      line.uniforms.uBaseColor.value.setRGB(red * grey, green * grey, blue * grey);
      line.uniforms.uOpacity.value = alpha;
      line.mesh.material.transparent = alpha < 0.999;

      const target = line.index === link.hovered ? 1 : 0;
      if (target === 1 && line.hoverTarget === 0) line.shimmerStartedAt = tick.timestamp;
      if (target === 0) line.shimmerStartedAt = 0;
      line.hoverTarget = target;
      const next = line.hover + (target - line.hover) * hoverStep;
      const eased = Math.abs(target - next) < 0.002 ? target : next;
      if (eased !== line.hover && hover.stretchEnabled) regionsDirty = true;
      line.hover = eased;
      if (eased !== target) animating = true;
      // The glow pulses for as long as a word is lit.
      if (eased > 0 && !tick.still && hover.pulse > 0) animating = true;
      line.uniforms.uHover.value = eased;

      const shimmerProgress =
        target === 1 && line.shimmerStartedAt > 0
          ? clamp((tick.timestamp - line.shimmerStartedAt) / Math.max(150, shimmer.duration), 0, 1)
          : 1;
      line.uniforms.uShimmerProgress.value = shimmerProgress;
      if (shimmerProgress < 1) animating = true;

      const { patch } = line;
      line.uniforms.uStretchPivot.value.set(
        hover.longitudeOrigin === "left"
          ? patch.minLongitude
          : hover.longitudeOrigin === "right"
            ? patch.maxLongitude
            : (patch.minLongitude + patch.maxLongitude) * 0.5,
        hover.latitudeOrigin === "bottom"
          ? patch.minLatitude
          : hover.latitudeOrigin === "top"
            ? patch.maxLatitude
            : (patch.minLatitude + patch.maxLatitude) * 0.5,
      );
    }
    return animating;
  }

  function frame(tick: Tick) {
    const latest = contactSettings.get();
    if (latest !== values || link.items !== items || getDevice() !== device) {
      values = latest;
      items = link.items;
      device = getDevice();
      applySettings();
    }
    surface.update(values.surface, tick.elapsed, pixelRatio);
    if (link.keepOut !== keepOut) {
      keepOut = link.keepOut;
      layoutDirty = true;
    }
    if (values.planet.timeMode === "realtime" && Math.floor(Date.now() / 60000) !== lastMinute) applySettings();

    // ── Intro: wait for the cover to lift, then fade and scale the globe in ──
    if (tick.still) {
      revealStartedAt ??= tick.timestamp;
      if (reveal < 1 || scaleReveal < 1) layoutDirty = true;
      reveal = scaleReveal = 1;
    } else if (revealStartedAt === null && !link.covered) {
      uncoveredAt ??= tick.timestamp;
      if (tick.timestamp - uncoveredAt >= values.planet.revealDelay) revealStartedAt = tick.timestamp;
    }
    const revealing = revealStartedAt !== null && reveal < 1;
    if (revealStartedAt !== null && revealing) {
      reveal = smooth(Math.min(1, (tick.timestamp - revealStartedAt) / Math.max(values.planet.fadeDuration, 100)));
    }
    const scaling = values.scale.enabled && revealStartedAt !== null && scaleReveal < 1;
    if (revealStartedAt !== null && scaling) {
      scaleReveal = smooth(Math.min(1, (tick.timestamp - revealStartedAt) / Math.max(values.scale.duration, 100)));
    }
    if (reveal !== shownOpacity) {
      shownOpacity = reveal;
      canvas.style.opacity = String(reveal);
    }

    // ── Ambient motion (holds still when the ambient clock does) ──
    const ambientDelta = lastElapsed === null ? 0 : tick.elapsed - lastElapsed;
    lastElapsed = tick.elapsed;
    const { planet, clouds, sun, bloom: bloomAmounts } = values;
    const spinning = planet.speedY !== 0 || clouds.speed !== 0;
    spinEarth += planet.speedY * 0.0001 * ambientDelta;
    spinClouds += clouds.speed * 0.0001 * ambientDelta;
    applyRotation();
    const liquidMoved =
      liquid.uLiquidTextureEnabled.value === 1 &&
      liquidField.update({
        frequency: Math.max(0.05, values.liquid.frequency),
        speed: values.liquid.speed,
        // Above 1 the field is warped a second time, doubling its cost: low-quality devices skip that.
        complexity: device.quality === "low" ? 1 : values.liquid.complexity,
        time: tick.elapsed * 0.001,
      });
    const sunSweeping = textGroup.visible && sun.enabled && Math.abs(sun.speed) > 0.0001;
    const ambient = liquidMoved || (!tick.still && (spinning || sunSweeping || (surface.points.visible && values.surface.speed > 0)));

    const wordsAnimating = updateTextUniforms(tick);

    // ── Camera ──
    if (layoutDirty) updateFit();
    if (layoutDirty || scaling || (revealing && !values.scale.enabled)) {
      // Invisible words must never intercept taps in their final positions.
      const waiting = reveal === 0;
      if (waiting) link.onRegions([]);
      setCamera(values.scale.enabled ? lerp(values.scale.from, values.scale.to, scaleReveal) : planet.size);
      layoutDirty = false;
      regionsDirty = !waiting;
      needsRender = true;
    }
    // The targets follow the words; throttle DOM updates during the entrance.
    const zooming = values.scale.enabled && scaleReveal < 1;
    if (regionsDirty && (!zooming || tick.timestamp - regionsSentAt >= 33)) {
      regionsSentAt = tick.timestamp;
      sendRegions();
    }

    // Nothing moved since the last frame: leave the picture as it is.
    if (!needsRender && !ambient && !wordsAnimating && !revealing) return;
    needsRender = false;

    renderer.render(scene, camera);
    if (!upgrading) { upgrading = true; void refineTextures(); }
    const layers = [
      { object: earthMesh, amount: bloomAmounts.planet },
      { object: surface.points, amount: bloomAmounts.surface },
      { object: cloudsMesh, amount: bloomAmounts.clouds },
      { object: atmosphereMesh, amount: bloomAmounts.atmosphere },
      { object: textGroup, amount: bloomAmounts.text },
    ];
    if (layers.some(({ object, amount }) => amount > 0 && object.visible)) {
      bloom ??= createBloom(renderer);
      bloom.render(scene, camera, earthMesh, layers);
    }
  }

  applySettings();

  return {
    frame,
    resize(nextWidth, nextHeight) {
      width = nextWidth;
      height = nextHeight;
      renderer.setSize(width, height, false);
      pixelRatio = width / (canvas.clientWidth || width || 1);
      layoutDirty = true;
    },
    dispose() {
      textVersion++;
      disposeLines();
      surface.dispose();
      sphere.dispose();
      atmosphereGeometry.dispose();
      for (const material of [earthMaterial, cloudMaterial, atmosphereMaterial]) material.dispose();
      for (const texture of textures) texture.dispose();
      bloom?.dispose();
      liquidField.dispose();
      // Next keeps a page's DOM while another route is shown, so this canvas and its WebGL
      // context are handed to a new scene on return: leave both as a fresh one would find them.
      renderer.resetState();
      renderer.dispose();
      canvas.style.opacity = "";
    },
  };
}
