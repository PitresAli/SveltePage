import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/** Camera presets as [azimuth, polar] in radians. Polar 0 looks straight down. */
export const HULL_VIEWS = {
  iso: [0.72, 1.08],
  top: [0, 0.001],
  front: [0, Math.PI / 2],
  side: [Math.PI / 2, Math.PI / 2],
  back: [Math.PI, Math.PI / 2],
} as const satisfies Record<string, readonly [number, number]>;

export type HullView = keyof typeof HULL_VIEWS;

const DISTANCE = 6.4;
const EASE_RATE = 9; // per second; higher settles faster
const TURNTABLE_SPEED = 0.12; // radians per second, until the visitor takes over
const TURNTABLE_FRAME_MS = 1000 / 30;

/**
 * The ARGO hull inspector. Owns the WebGL scene on `canvas` and returns the few
 * controls the UI needs. It renders only while something is moving: a drag, a
 * preset tween, or the slow idle turntable (which stops for good on first input).
 * Nothing is drawn while the canvas is off screen or the tab is hidden.
 *
 * Rejects if WebGL is unavailable, the model fails to load, or `signal` aborts
 * while it loads, in each case before any GPU resources exist. `onContextLost`
 * fires if the browser later takes the context away; the caller should dispose
 * the scene and show its still instead.
 */
export async function createHullScene(
  canvas: HTMLCanvasElement,
  modelUrl: string,
  { signal, onContextLost }: { signal: AbortSignal; onContextLost: () => void },
) {
  signal.throwIfAborted();
  // Ask for the context ourselves so a missing WebGL fails quietly instead of three.js logging errors.
  const context = canvas.getContext("webgl2", { antialias: true, alpha: true });
  if (!context) throw new Error("WebGL 2 is not available");
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl);
  signal.throwIfAborted();

  const renderer = new WebGLRenderer({ canvas, context });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = ACESFilmicToneMapping;

  // Soft studio reflections, baked once from a throwaway room.
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.55;

  scene.add(new HemisphereLight(new Color("#9fd4ff"), new Color("#01060d"), 1.1));
  const key = new DirectionalLight(new Color("#ffffff"), 2.6);
  key.position.set(2.5, 5, 3.5);
  const rim = new DirectionalLight(new Color("#58b8e6"), 3.2);
  rim.position.set(-4, 1.5, -4);
  scene.add(key, rim);

  const shaded = new MeshPhysicalMaterial({
    color: new Color("#2c4a66"),
    metalness: 0.55,
    roughness: 0.34,
    clearcoat: 0.7,
    clearcoatRoughness: 0.25,
    side: DoubleSide,
  });
  const wire = new MeshBasicMaterial({ color: new Color("#7cc7e8"), wireframe: true, transparent: true, opacity: 0.45 });

  const hull = new Group();
  hull.add(gltf.scene);
  hull.rotation.x = -Math.PI / 2; // CAD is Z-up, three.js is Y-up
  scene.add(hull);
  const meshes: Mesh[] = [];
  hull.traverse((object) => {
    if (object instanceof Mesh) {
      object.material = shaded;
      meshes.push(object);
    }
  });

  const camera = new PerspectiveCamera(24, 1, 0.1, 50);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let [azimuth, polar]: readonly [number, number] = HULL_VIEWS.iso;
  let [targetAzimuth, targetPolar] = [azimuth, polar];
  let turntable = !reducedMotion;
  let visible = true;
  let stopped = false; // set on dispose or context loss; nothing may draw after it
  let frame = 0;
  let lastFrame = performance.now();
  let running = false; // true while one frame leads straight into the next

  function render(now: number) {
    frame = 0;
    // Off screen or in a background tab there is nothing to show. A frame is requested on return.
    if (stopped || !visible || document.hidden) {
      running = false;
      return;
    }
    // The turntable is ambient, so it runs at 30 fps rather than the display rate. The
    // tolerance keeps a frame that lands a hair early (33.3 ms on a 60 Hz display) from being skipped.
    if (turntable && now - lastFrame < TURNTABLE_FRAME_MS - 4) {
      running = true;
      return requestRender();
    }
    const elapsed = Math.min((now - lastFrame) / 1000, 0.1);
    lastFrame = now;
    if (turntable) targetAzimuth += TURNTABLE_SPEED * elapsed;
    // Time-based easing, so the motion feels the same at 60 Hz and 144 Hz.
    const ease = reducedMotion ? 1 : 1 - Math.exp(-EASE_RATE * elapsed);
    azimuth += (targetAzimuth - azimuth) * ease;
    polar += (targetPolar - polar) * ease;

    // Pull the camera back on narrow screens so the hull always fits.
    const distance = DISTANCE / Math.min(1, camera.aspect / 1.25);
    camera.position.set(
      distance * Math.sin(polar) * Math.sin(azimuth),
      distance * Math.cos(polar),
      distance * Math.sin(polar) * Math.cos(azimuth),
    );
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);

    const settling = Math.abs(targetAzimuth - azimuth) + Math.abs(targetPolar - polar) > 0.0005;
    running = turntable || settling;
    if (running) requestRender();
  }

  function requestRender() {
    if (stopped || frame) return;
    // Waking from rest: measure time from now, or the first frame would jump.
    if (!running) lastFrame = performance.now();
    frame = requestAnimationFrame(render);
  }

  const resize = new ResizeObserver(() => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / Math.max(canvas.clientHeight, 1);
    camera.updateProjectionMatrix();
    requestRender();
  });
  resize.observe(canvas);

  const visibility = new IntersectionObserver((entries) => {
    visible = entries.at(-1)?.isIntersecting ?? visible;
    if (visible) requestRender();
  });
  visibility.observe(canvas);
  document.addEventListener("visibilitychange", requestRender);

  function onLost() {
    stopped = true;
    onContextLost();
  }
  canvas.addEventListener("webglcontextlost", onLost);

  function rotate(deltaAzimuth: number, deltaPolar: number) {
    turntable = false;
    targetAzimuth += deltaAzimuth;
    targetPolar = Math.min(Math.max(targetPolar + deltaPolar, 0.001), Math.PI - 0.001);
    requestRender();
  }

  // Drag to orbit, one pointer at a time. `touch-action: pan-y` on the canvas keeps
  // vertical swipes scrolling the page.
  let dragging: { id: number; x: number; y: number } | null = null;
  function onPointerDown(event: PointerEvent) {
    if (dragging || !event.isPrimary) return;
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  }
  function onPointerMove(event: PointerEvent) {
    if (dragging?.id !== event.pointerId) return;
    rotate(-(event.clientX - dragging.x) * 0.008, -(event.clientY - dragging.y) * 0.008);
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }
  function onPointerEnd(event: PointerEvent) {
    if (dragging?.id === event.pointerId) dragging = null;
  }
  function onKeyDown(event: KeyboardEvent) {
    const step = 0.2;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    rotate(...move);
  }
  const pointerEnds = ["pointerup", "pointercancel", "lostpointercapture"] as const;
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  for (const type of pointerEnds) canvas.addEventListener(type, onPointerEnd);
  canvas.addEventListener("keydown", onKeyDown);

  requestRender();

  return {
    /** Tween to a preset, taking the short way round from wherever the camera is now. */
    setView(view: HullView) {
      const [nextAzimuth, nextPolar] = HULL_VIEWS[view];
      turntable = false;
      const turn = Math.PI * 2;
      const delta = ((((nextAzimuth - azimuth) % turn) + turn + Math.PI) % turn) - Math.PI;
      targetAzimuth = azimuth + delta;
      targetPolar = nextPolar;
      requestRender();
    },
    setWireframe(enabled: boolean) {
      for (const mesh of meshes) mesh.material = enabled ? wire : shaded;
      requestRender();
    },
    dispose() {
      stopped = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", requestRender);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      for (const type of pointerEnds) canvas.removeEventListener(type, onPointerEnd);
      canvas.removeEventListener("keydown", onKeyDown);
      for (const mesh of meshes) mesh.geometry.dispose();
      shaded.dispose();
      wire.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}

export type HullScene = Awaited<ReturnType<typeof createHullScene>>;
