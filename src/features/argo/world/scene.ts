import * as THREE from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { diagnoseWebGL2 } from "@/lib/render/canvas";
import { getDevice, type Quality } from "@/lib/render/device";
import type { Tick } from "@/lib/render/ticker";
import type { Scene } from "@/lib/render/use-scene";
import { argoChallenges } from "../content";
import { argoSettings, type ArgoValues } from "../settings";
import { applyWorldUniforms, createCausticUniforms } from "./caustics";
import { SeaBedChallenges } from "./sea-bed-challenges";
import {
  CAMERA_LENS_SHADER,
  CAUSTIC_GLSL,
  FLOOR_FRAGMENT,
  FLOOR_VERTEX,
  LIGHT_FRAGMENT,
  LIGHT_VERTEX,
  LIQUID_POST_SHADER,
  PARTICLE_FRAGMENT,
  PARTICLE_VERTEX,
} from "./shaders";
import { challengePointer, stage } from "./stage";

const HULL_URL = "/models/argo-hull.glb";
const PARTICLE_COUNT = 200;
/** His easing rates were tuned per frame at 60 Hz. */
const FRAME_MS = 1000 / 60;
/** Share of the pixel ratio the low quality tier draws at. */
const LOW_QUALITY_SCALE = 0.85;
/** Clicks on these are for the page's own controls, not the sea bed. */
const INTERFACE = "button, a, input, select, label, dialog, .toolbox, .toolbox-trigger";
const { degToRad, lerp, clamp, smoothstep } = THREE.MathUtils;

/**
 * The hull as the scene wants it: centred and scaled so its bounding sphere
 * has radius 1, which is how the original normalised the CAD export.
 */
async function loadHull() {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(HULL_URL);
  const mesh = gltf.scene.getObjectByProperty("isMesh", true);
  if (!(mesh instanceof THREE.Mesh)) throw new Error("The hull model has no mesh");
  // Only the geometry is kept; the loader's default material goes.
  for (const material of [mesh.material].flat()) if (material instanceof THREE.Material) material.dispose();
  const geometry: THREE.BufferGeometry = mesh.geometry;
  geometry.computeBoundingBox();
  const center = geometry.boundingBox?.getCenter(new THREE.Vector3()) ?? new THREE.Vector3();
  geometry.translate(-center.x, -center.y, -center.z);
  geometry.computeBoundingSphere();
  const normalization = 1 / Math.max(geometry.boundingSphere?.radius ?? 1, 1e-6);
  geometry.scale(normalization, normalization, normalization);
  return geometry;
}

/** The hull's physical material, with the sea floor's caustics projected onto it. */
function createHullMaterial(uniforms: Record<string, THREE.IUniform>) {
  const material = new THREE.MeshPhysicalMaterial({
    color: 0x010205,
    roughness: 0.48,
    metalness: 0.12,
    clearcoat: 0.38,
    clearcoatRoughness: 0.32,
    side: THREE.DoubleSide,
    transparent: true,
    fog: true,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `varying vec3 vArgoWorldPosition;\n${shader.vertexShader}`.replace(
      "#include <project_vertex>",
      `#include <project_vertex>\nvArgoWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vArgoWorldPosition;
        uniform float uTime, uCausticIntensity, uCausticScale, uCausticFlow, uWaveAmplitude, uWavePacket, uWavePeriod;
        uniform float uNormalStrength, uSeabedDepth, uWaterIor, uSunX, uSunY, uSunSize;
        uniform float uFocusThreshold, uFocusRange, uCausticSharpness, uHaloStrength, uAbsorption;
        uniform float uStretchX, uStretchY;
        uniform float uHullCausticDiffuse, uHullCausticSpecular;
        uniform vec3 uCausticColor;
        ${CAUSTIC_GLSL}`,
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        float receiverDepth = max(0.35, uSeabedDepth * 0.52 - vArgoWorldPosition.z * 0.22);
        float projectedCaustic = argoCaustic(vArgoWorldPosition.xy, receiverDepth, uTime);
        vec3 sunVector = normalize(vec3(-uSunX, -uSunY, 1.0));
        float surfaceFacing = max(dot(normal, sunVector), 0.0);
        vec3 causticRadiance = uCausticColor * projectedCaustic * uCausticIntensity * surfaceFacing;
        reflectedLight.directDiffuse += causticRadiance * uHullCausticDiffuse;
        reflectedLight.directSpecular += causticRadiance * uHullCausticSpecular;`,
      );
  };
  material.customProgramCacheKey = () => "argo-physical-caustics-v2";
  return material;
}

// The liquid pass's noise, repeated on the CPU so a pointer can be traced back through the warp.
const fract = (value: number) => value - Math.floor(value);
function hash21(x: number, y: number) {
  const px = fract(x * 123.34);
  const py = fract(y * 456.21);
  const d = px * (px + 45.32) + py * (py + 45.32);
  return fract((px + d) * (py + d));
}
function noise2(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let fx = fract(x);
  let fy = fract(y);
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = lerp(hash21(ix, iy), hash21(ix + 1, iy), fx);
  const b = lerp(hash21(ix, iy + 1), hash21(ix + 1, iy + 1), fx);
  return lerp(a, b, fy);
}
function fbm(x: number, y: number, complexity: number) {
  let value = 0;
  let amplitude = 0.5;
  for (let i = 0; i < 5; i += 1) {
    if (i >= complexity + 1) break;
    value += noise2(x, y) * amplitude;
    const nextX = (0.8 * x - 0.6 * y) * 2.03 + 17.1;
    y = (0.6 * x + 0.8 * y) * 2.03 + 17.1;
    x = nextX;
    amplitude *= 0.5;
  }
  return value;
}

/** Where a point on screen (-1..1) lands in the scene once the lens and the liquid warp have bent it. */
function throughLens(point: THREE.Vector2, elapsed: number, aspect: number, { cameraLens: lens, liquidFilter: liquid }: ArgoValues) {
  let { x, y } = point;
  if (lens.enabled) {
    let px = (x - lens.centerX) * aspect;
    let py = y - lens.centerY;
    const r2 = px * px + py * py;
    const factor = 1 + lens.strength * r2 + lens.cubicStrength * r2 * r2;
    px = (px * factor) / Math.max(lens.zoom, 0.01);
    py = (py * factor) / Math.max(lens.zoom, 0.01);
    x = px / aspect + lens.centerX;
    y = py + lens.centerY;
  }
  if (liquid.enabled) {
    const ux = x * 0.5 + 0.5;
    const uy = y * 0.5 + 0.5;
    const t = elapsed * liquid.speed * 0.12;
    const wx = fbm(ux * liquid.scale + t, uy * liquid.scale - t * 0.7, liquid.complexity) - 0.5;
    const wy = fbm(ux * liquid.scale + 19.4 - t * 0.6, uy * liquid.scale - 7.2 + t, liquid.complexity) - 0.5;
    const edge = Math.min(0.5 - Math.abs(ux - 0.5), 0.5 - Math.abs(uy - 0.5));
    const safeEdge = smoothstep(edge, 0, 0.055);
    x = (ux + wx * liquid.strength * 0.075 * safeEdge) * 2 - 1;
    y = (uy + wy * liquid.strength * 0.075 * safeEdge) * 2 - 1;
  }
  return point.set(x, y);
}

/**
 * The underwater world behind all four ARGO pages: a sea floor lit by
 * refracted sunlight, drifting particles, the hull riding the swell, three
 * light shafts for the hub's last slide and the challenge cells on the sea
 * bed, all seen through a liquid warp. Which of those are on stage follows
 * `stage`; every number comes from the toolbox.
 */
export async function createArgoWorld(canvas: HTMLCanvasElement, signal: AbortSignal): Promise<Scene> {
  if (diagnoseWebGL2() !== "ok") throw new Error("WebGL2 is unavailable");
  // Loaded before anything touches the canvas, so an aborted start leaves no GL state behind.
  const hullGeometry = await loadHull().catch((error: unknown) => {
    console.warn("[argo] The hull model could not be loaded", error);
    return null;
  });
  if (signal.aborted) {
    hullGeometry?.dispose();
    throw new Error("Aborted");
  }

  const context = canvas.getContext("webgl2", {
    alpha: false,
    // The scene is drawn into the composer's own targets, where canvas multisampling has no effect.
    antialias: false,
    powerPreference: "high-performance",
    stencil: false,
  });
  if (!context) throw new Error("WebGL2 is unavailable");

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const physicalFog = new THREE.FogExp2(0x020812, 0.02);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.05, 60);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const liquidPass = new ShaderPass(LIQUID_POST_SHADER);
  composer.addPass(liquidPass);
  const lensPass = new ShaderPass(CAMERA_LENS_SHADER);
  composer.addPass(lensPass);
  composer.addPass(new OutputPass());

  const causticUniforms = createCausticUniforms();
  const hullUniforms = { uHullCausticDiffuse: { value: 0.18 }, uHullCausticSpecular: { value: 0.62 } };

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 11, 1, 1),
    new THREE.ShaderMaterial({
      vertexShader: FLOOR_VERTEX,
      fragmentShader: FLOOR_FRAGMENT,
      uniforms: causticUniforms,
      depthWrite: true,
      depthTest: true,
    }),
  );
  floor.position.z = -2.35;
  scene.add(floor);

  let needsDraw = true;
  // A cell's image arriving is a reason to redraw even when nothing is moving.
  const seaBed = new SeaBedChallenges(scene, camera, argoChallenges, () => (needsDraw = true));

  const sun = new THREE.DirectionalLight(0xffffff, 3.8);
  sun.target.position.set(0, 0, 0);
  scene.add(sun, sun.target);

  const particleGeometry = new THREE.BufferGeometry();
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const phases = new Float32Array(PARTICLE_COUNT);
  const sizes = new Float32Array(PARTICLE_COUNT);
  for (let index = 0; index < PARTICLE_COUNT; index += 1) {
    positions[index * 3] = (Math.random() - 0.5) * 8.5;
    positions[index * 3 + 1] = (Math.random() - 0.5) * 5.2;
    positions[index * 3 + 2] = -1.8 + Math.random() * 3.1;
    phases[index] = Math.random();
    sizes[index] = 0.55 + Math.random() * 1.7;
  }
  particleGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  particleGeometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  particleGeometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  const particleUniforms = {
    uTime: { value: 0 },
    uSpeed: { value: 0.25 },
    uSize: { value: 1.6 },
    uBurst: { value: 0 },
    uColor: { value: new THREE.Color("#bcd8ff") },
  };
  const particles = new THREE.Points(
    particleGeometry,
    new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX,
      fragmentShader: PARTICLE_FRAGMENT,
      uniforms: particleUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  // The shader moves the points, so the geometry's own bounds say nothing about where they are.
  particles.frustumCulled = false;
  scene.add(particles);

  const rig = new THREE.Group();
  scene.add(rig);
  const hullMaterial = createHullMaterial({ ...causticUniforms, ...hullUniforms });
  const hull = hullGeometry ? new THREE.Mesh(hullGeometry, hullMaterial) : null;
  if (hull) rig.add(hull);

  // Smooth area-light projections for the last slide. These are camera-facing
  // shader surfaces, so there are no polygonal cone silhouettes.
  const lightGeometry = new THREE.PlaneGeometry(1, 1);
  const lights = [0, 1, 2].map((index) => {
    const uniforms = {
      uColor: { value: new THREE.Color("#bfe3ff") },
      uIntensity: { value: 0 },
      uTime: { value: 0 },
      uPhase: { value: index * 2.1 },
      uSourceWidth: { value: 0.18 },
      uSpread: { value: 0.25 },
      uSoftness: { value: 0.08 },
      uTurbulence: { value: 0.5 },
      uFloorGlow: { value: 0.7 },
    };
    const mesh = new THREE.Mesh(
      lightGeometry,
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: LIGHT_VERTEX,
        fragmentShader: LIGHT_FRAGMENT,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
      }),
    );
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 20;
    scene.add(mesh);
    return { mesh, uniforms, level: 0 };
  });
  const lightProjection = new THREE.Vector3();
  const lightRay = new THREE.Vector3();
  let lightVisible = 0;

  let exitProgress = 0;
  // Arriving straight on a section: the hull is already gone.
  let routeExitProgress = stage.page === "hub" ? 0 : 1;
  let burst = 0;
  let burstTarget = 0;
  let shakesSeen = stage.shakes;
  let tugX = 0;
  let tugY = 0;
  let posed = false;

  // Where the pointer is on the canvas, -1..1 with y up, or null when it is elsewhere.
  let pointer: THREE.Vector2 | null = null;
  const raycaster = new THREE.Raycaster();
  const ray = new THREE.Vector2();
  let aspect = 1;
  let cssWidth = 1;
  let cssHeight = 1;
  let devicePixelRatio = 1;
  let appliedRatio = 0;
  let appliedCap = 0;
  let appliedQuality: Quality = "high";
  let lastSettings: ArgoValues | null = null;
  let lastTick: Tick | null = null;
  let lastElapsed = -1;
  let cursorSet = false;

  const picking = () => stage.page === "challenges" && !stage.leavingSection;

  function locate(event: MouseEvent) {
    if (event.target instanceof Element && event.target.closest(INTERFACE)) return null;
    const rect = canvas.getBoundingClientRect();
    return new THREE.Vector2(
      ((event.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1,
      -((event.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1,
    );
  }

  /** The challenge cell under a point on screen, or -1. */
  function cellAt(point: THREE.Vector2, elapsed: number, settings: ArgoValues) {
    raycaster.setFromCamera(throughLens(ray.copy(point), elapsed, aspect, settings), camera);
    return seaBed.cellAt(raycaster);
  }

  function onPointerMove(event: PointerEvent) {
    pointer = picking() ? locate(event) : null;
  }
  function onPointerGone(event: PointerEvent) {
    // A finger leaves no pointer behind; a mouse only when it leaves the window.
    if (event.type === "pointerleave" || event.pointerType !== "mouse") pointer = null;
  }
  function onClick(event: MouseEvent) {
    if (!picking()) return;
    const point = locate(event);
    if (!point) return;
    // Hit-tested here rather than taken from the last frame, so a tap opens the cell it landed on.
    const index = cellAt(point, Math.max(lastElapsed, 0), argoSettings.get());
    if (index >= 0) challengePointer.pick(index);
  }
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onPointerMove, { passive: true });
  window.addEventListener("pointerup", onPointerGone, { passive: true });
  window.addEventListener("pointercancel", onPointerGone, { passive: true });
  document.documentElement.addEventListener("pointerleave", onPointerGone, { passive: true });
  window.addEventListener("click", onClick);

  /** Match the drawing buffer to the canvas, under both the device's budget and the toolbox's cap. */
  function applySize(settings: ArgoValues) {
    appliedCap = settings.render.pixelRatio;
    appliedQuality = getDevice().quality;
    // The scene is soft by nature (fog, liquid warp), so the low tier draws it a little smaller.
    const ratio = Math.min(devicePixelRatio, appliedCap) * (appliedQuality === "low" ? LOW_QUALITY_SCALE : 1);
    if (ratio !== appliedRatio) {
      appliedRatio = ratio;
      renderer.setPixelRatio(ratio);
      composer.setPixelRatio(ratio);
    }
    renderer.setSize(cssWidth, cssHeight, false);
    composer.setSize(cssWidth, cssHeight);
    causticUniforms.uResolution.value.set(cssWidth * ratio, cssHeight * ratio);
    aspect = cssWidth / cssHeight;
    needsDraw = true;
  }

  function frame(tick: Tick) {
    const settings = argoSettings.get();
    const { vehicle: v, motion, sun: sunSettings, camera: view, particles: dust, columnLights, liquidFilter, cameraLens } = settings;
    const elapsed = tick.elapsed / 1000;
    const frames = tick.delta / FRAME_MS;
    /** A per-frame easing rate, as this frame's share whatever the refresh rate. */
    const ease = (rate: number) => 1 - (1 - Math.min(Math.max(rate, 0), 1)) ** frames;
    let moved = 0;
    const approach = (current: number, target: number, rate: number) => {
      const step = (target - current) * ease(rate);
      moved += Math.abs(step);
      return current + step;
    };

    if (settings.render.pixelRatio !== appliedCap || getDevice().quality !== appliedQuality) applySize(settings);
    if (settings !== lastSettings || elapsed !== lastElapsed) needsDraw = true;
    lastSettings = settings;
    lastElapsed = elapsed;
    lastTick = tick;

    applyWorldUniforms(causticUniforms, elapsed, settings);
    hullUniforms.uHullCausticDiffuse.value = v.causticDiffuse;
    hullUniforms.uHullCausticSpecular.value = v.causticSpecular;

    physicalFog.color.set(settings.colors.fogColor);
    physicalFog.density = settings.fog.density * 0.095;
    scene.fog = settings.fog.enabled ? physicalFog : null;
    renderer.toneMappingExposure = settings.render.exposure;

    camera.position.set(view.positionX, view.positionY, view.positionZ);
    camera.rotation.set(degToRad(view.rotationX), degToRad(view.rotationY), degToRad(view.rotationZ), "ZYX");
    const halfFrustum = view.frustumHeight * 0.5;
    camera.left = -halfFrustum * aspect;
    camera.right = halfFrustum * aspect;
    camera.top = halfFrustum;
    camera.bottom = -halfFrustum;
    // On a narrow screen the camera pulls back just far enough to keep the hull whole.
    const zoom = view.fitWidth > 0 ? Math.min(view.zoom, (view.frustumHeight * aspect) / view.fitWidth) : view.zoom;
    camera.zoom = zoom;
    camera.near = view.near;
    camera.far = view.far;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    const azimuth = degToRad(sunSettings.azimuth);
    const elevation = degToRad(sunSettings.elevation);
    sun.position.set(
      Math.cos(elevation) * Math.cos(azimuth) * 8,
      Math.cos(elevation) * Math.sin(azimuth) * 8,
      Math.sin(elevation) * 8,
    );
    sun.color.set(sunSettings.color);
    sun.intensity = sunSettings.intensity * Math.max(0, 1 - Math.max(exitProgress, routeExitProgress) * motion.exitDim);

    const onHub = stage.page === "hub";
    const exitTarget = onHub && stage.lastSlide ? 1 : 0;
    exitProgress = approach(exitProgress, exitTarget, motion.exitSpeed);
    if (onHub) stage.leavingSection = false;
    else stage.openingSection = false;
    routeExitProgress = approach(routeExitProgress, !onHub || stage.openingSection ? 1 : 0, motion.leaveSpeed);

    // The hull rides four points on the swell: their mean lifts it, their differences tilt it.
    const waterHeight = (x: number, y: number, time: number) =>
      (Math.sin(x * 1.17 + y * 0.43 + time * 0.72) * 0.55 +
        Math.sin(x * -0.62 + y * 1.31 - time * 0.48 + 1.7) * 0.3 +
        Math.sin((x + y) * 0.38 + time * 0.25) * 0.15) *
      motion.swayAmount;
    const swayTime = elapsed * motion.swaySpeed;
    if (hull) {
      const spread = motion.anchorSpread;
      const left = waterHeight(-spread, 0, swayTime);
      const right = waterHeight(spread, 0, swayTime);
      const bow = waterHeight(0, spread, swayTime);
      const stern = waterHeight(0, -spread, swayTime);
      const centerHeight = (left + right + bow + stern) * 0.25;
      // A drag on the hub leans the hull toward the pointer and lets it go when released.
      tugX = approach(tugX, onHub && !stage.lastSlide ? stage.tugX : 0, 0.12);
      tugY = approach(tugY, onHub && !stage.lastSlide ? stage.tugY : 0, 0.12);
      const tilt = degToRad(motion.dragTilt);
      const targetX = degToRad(v.rotationX) + (bow - stern) * motion.waterCoupling + tugY * tilt;
      const targetY = degToRad(v.rotationY) - (right - left) * motion.waterCoupling + tugX * tilt;
      // With ambient motion off the hull starts in its pose instead of easing up into it.
      const rate = tick.still && !posed ? 1 : Math.min(1, 0.035 * motion.damping);
      posed = true;
      rig.rotation.x = approach(rig.rotation.x, targetX, rate);
      rig.rotation.y = approach(rig.rotation.y, targetY, rate);
      rig.rotation.z = degToRad(v.rotationZ) + Math.sin(swayTime * 0.31) * motion.yawDrift;
      rig.position.x = v.positionX + tugX * motion.dragShift;
      rig.position.y = approach(rig.position.y, v.positionY + centerHeight * motion.heave - tugY * motion.dragShift, rate);
      rig.position.z = v.positionZ;
      rig.scale.setScalar(v.scale);
      hull.visible = v.enabled && routeExitProgress < 0.995;
      hullMaterial.color.set(v.color);
      hullMaterial.roughness = v.roughness;
      hullMaterial.metalness = v.metalness;
      hullMaterial.clearcoat = v.clearcoat;
      hullMaterial.opacity = Math.max(0, 1 - routeExitProgress);
    }

    // A page change stirs the particles: the burst swells, then settles.
    if (stage.shakes !== shakesSeen) {
      shakesSeen = stage.shakes;
      burstTarget = Math.max(burstTarget, dust.shake);
    }
    burst = approach(burst, burstTarget, dust.shakeAttack);
    burstTarget *= dust.shakeDecay ** frames;

    const lightRate = Math.min(1, 0.025 + columnLights.transitionSpeed);
    lightVisible = approach(lightVisible, columnLights.enabled ? exitTarget : 0, lightRate);
    const hoveredColumn = exitTarget === 0 ? -1 : stage.hoveredColumn;
    const halfHeight = halfFrustum / Math.max(zoom, 0.001);
    const lightTop = view.positionY + halfHeight + columnLights.topOffset;
    const lightBottom = view.positionY - halfHeight * 0.95;
    const lightHeight = Math.max(0.1, (lightTop - lightBottom) * columnLights.coneLength);
    const sourceWidth = clamp(columnLights.sizeX, 0.03, 0.7);
    const spread = clamp(columnLights.spread, 0, 0.85);
    // Extra transparent margin keeps shader feathering away from the quad
    // boundary, avoiding a visible rectangular crop.
    const quadWidth = sourceWidth + spread + 0.22;
    const lightWidth = lightHeight * quadWidth;
    lights.forEach((light, index) => {
      lightProjection.set((index - 1) * (2 / 3), 0, 0.5).unproject(camera);
      lightRay.copy(lightProjection).sub(camera.position);
      const planeT = Math.abs(lightRay.z) > 0.0001 ? (0.6 - camera.position.z) / lightRay.z : 0;
      const columnX = camera.position.x + lightRay.x * planeT;
      const target = lightVisible * (hoveredColumn === index ? columnLights.hoverBrightness : columnLights.idleGlow);
      light.level = approach(light.level, target, lightRate);
      light.mesh.position.set(
        columnX + (index - 1) * columnLights.gap + columnLights.offsetX,
        lightTop - lightHeight * 0.5 + columnLights.offsetY,
        0.65 + columnLights.offsetZ,
      );
      light.mesh.rotation.z = degToRad(columnLights.rotationZ);
      light.mesh.scale.set(lightWidth, lightHeight, 1);
      light.uniforms.uColor.value.set(columnLights.color);
      light.uniforms.uIntensity.value = Math.min(1, Math.max(0, light.level) * 0.2);
      light.uniforms.uTime.value = elapsed;
      light.uniforms.uSourceWidth.value = sourceWidth / Math.max(quadWidth, 0.01);
      light.uniforms.uSpread.value = spread / Math.max(quadWidth, 0.01);
      light.uniforms.uSoftness.value = columnLights.edgeSoftness;
      light.uniforms.uTurbulence.value = columnLights.turbulence;
      light.uniforms.uFloorGlow.value = columnLights.floorGlow;
      light.mesh.visible = columnLights.showShaft && light.level > 0.003 && stage.page !== "challenges";
    });

    particleGeometry.setDrawRange(0, dust.enabled ? Math.min(PARTICLE_COUNT, Math.floor(dust.count)) : 0);
    particleUniforms.uTime.value = elapsed;
    particleUniforms.uSpeed.value = dust.speed;
    particleUniforms.uSize.value = dust.size;
    particleUniforms.uBurst.value = burst;
    particleUniforms.uColor.value.set(settings.colors.causticColor);

    // A pass that is switched off is skipped outright rather than run as a full-screen copy.
    liquidPass.enabled = liquidFilter.enabled;
    lensPass.enabled = cameraLens.enabled;
    liquidPass.uniforms.uTime.value = elapsed;
    liquidPass.uniforms.uEnabled.value = liquidFilter.enabled ? 1 : 0;
    liquidPass.uniforms.uStrength.value = liquidFilter.strength;
    liquidPass.uniforms.uScale.value = liquidFilter.scale;
    liquidPass.uniforms.uSpeed.value = liquidFilter.speed;
    liquidPass.uniforms.uComplexity.value = liquidFilter.complexity;

    lensPass.uniforms.uEnabled.value = cameraLens.enabled ? 1 : 0;
    lensPass.uniforms.uStrength.value = cameraLens.strength;
    lensPass.uniforms.uCubicStrength.value = cameraLens.cubicStrength;
    lensPass.uniforms.uZoom.value = cameraLens.zoom;
    lensPass.uniforms.uAspect.value = aspect;
    lensPass.uniforms.uCenter.value.set(cameraLens.centerX, cameraLens.centerY);

    const active = picking();
    const hit = active && pointer ? cellAt(pointer, elapsed, settings) : -1;
    challengePointer.setPointed(hit);
    if (cursorSet !== hit >= 0) {
      cursorSet = hit >= 0;
      document.body.style.cursor = cursorSet ? "pointer" : "";
    }
    moved += seaBed.update(active, active ? challengePointer.hovered() : -1, aspect, elapsed, settings, ease);

    // With ambient motion off and nothing easing, the last frame is still right.
    if (!needsDraw && moved < 1e-5) return;
    needsDraw = false;
    composer.render();
  }

  // Build every program now, behind the page cover, instead of hitching when a layer first appears.
  scene.fog = argoSettings.get().fog.enabled ? physicalFog : null;
  renderer.compile(scene, camera);

  return {
    frame,
    resize(_width, _height, pixelRatio) {
      cssWidth = Math.max(canvas.clientWidth, 1);
      cssHeight = Math.max(canvas.clientHeight, 1);
      devicePixelRatio = pixelRatio;
      applySize(argoSettings.get());
      // Resizing clears the canvas, so redraw now rather than show a blank frame.
      if (lastTick) frame({ ...lastTick, delta: 0 });
    },
    dispose() {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerMove);
      window.removeEventListener("pointerup", onPointerGone);
      window.removeEventListener("pointercancel", onPointerGone);
      document.documentElement.removeEventListener("pointerleave", onPointerGone);
      window.removeEventListener("click", onClick);
      if (cursorSet) document.body.style.cursor = "";
      challengePointer.setPointed(-1);
      seaBed.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      particleGeometry.dispose();
      particles.material.dispose();
      lightGeometry.dispose();
      for (const light of lights) light.mesh.material.dispose();
      hullGeometry?.dispose();
      hullMaterial.dispose();
      liquidPass.dispose();
      lensPass.dispose();
      composer.dispose();
      // The canvas (and so this context) can be handed to a new scene when the page is shown again.
      renderer.resetState();
      renderer.dispose();
    },
  };
}
