import {
  ACESFilmicToneMapping,
  Color,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createAbyss } from "./abyss";
import { createOrbit } from "./orbit";
import { clamp, smoothstep, type World } from "./shared";
import { createSky } from "./sky";
import { createStudio } from "./studio";

/**
 * Where the visitor is: which layer, how far through it, how far through the
 * whole page, and whether a handover veil is on screen (the fixed chrome needs
 * its own backing then, because what is behind it is changing).
 */
export type JourneyState = { station: number; t: number; progress: number; veiled: boolean };

type Options = {
  /** One element per layer, in page order: orbit, sky, studio, abyss. Their heights set each layer's length. */
  sections: readonly HTMLElement[];
  /** Called on every drawn frame, for the HUD. */
  onFrame(state: JourneyState): void;
  /** The browser took the WebGL context away. The caller should dispose the journey and show its fallback. */
  onContextLost(): void;
};

/**
 * What covers the screen while one layer hands over to the next, indexed by the
 * layer being left. A plain colour fades in and out; `water` rises from the
 * bottom edge as a wobbling waterline instead.
 */
const HANDOVERS = [
  { colour: new Color("#dfeaf6"), water: false },
  { colour: new Color("#ffffff"), water: false },
  { colour: new Color("#176d9e"), water: true }, // the abyss's surface colour, see WATER in abyss.ts
] as const;

/** Pressing an element with this attribute does what a click on the scene does (the sonar ping). */
const INTERACT_SELECTOR = "[data-journey-interact]";

const SCROLL_EASE = 9; // per second
const POINTER_EASE = 5;
const AMBIENT_FRAME_MS = 1000 / 30 - 4;

function createVeil() {
  const material = new ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uColour: { value: new Color() },
      uAlpha: { value: 0 },
      uWater: { value: 0 },
      uLevel: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform vec3 uColour;
      uniform float uAlpha;
      uniform float uWater;
      uniform float uLevel;
      uniform float uTime;
      void main() {
        if (uWater < 0.5) {
          gl_FragColor = vec4(uColour, uAlpha);
        } else {
          // Water: everything below a wobbling line, with a pale lip of foam along it.
          // It thickens to fully opaque as it fills the screen, so the world can swap unseen.
          float line = uLevel + sin(vUv.x * 9.0 + uTime * 1.6) * 0.014 + sin(vUv.x * 23.0 - uTime * 2.3) * 0.006;
          float under = 1.0 - smoothstep(line - 0.002, line + 0.002, vUv.y);
          float foam = 1.0 - smoothstep(0.0, 0.014, abs(vUv.y - line));
          float thickness = mix(0.8, 0.97, clamp((line - vUv.y) * 2.5, 0.0, 1.0));
          thickness = mix(thickness, 1.0, smoothstep(0.8, 1.0, uLevel));
          vec3 colour = mix(uColour, vec3(0.75, 0.95, 1.0), foam * 0.85);
          gl_FragColor = vec4(colour, max(under * thickness, foam * 0.9) * uAlpha);
        }
        // uColour is a linear colour; convert it the way three.js converts the scene behind it.
        #include <colorspace_fragment>
      }`,
  });
  const geometry = new PlaneGeometry(2, 2);
  const scene = new Scene();
  scene.add(new Mesh(geometry, material));
  return { scene, camera: new OrthographicCamera(-1, 1, 1, -1, 0, 1), uniforms: material.uniforms, geometry, material };
}

/**
 * The descent. One canvas, four worlds, driven by how far the page is scrolled.
 * The world for the section under the middle of the viewport is drawn; a veil
 * covers the swap from one to the next. Scroll and pointer are eased so wheel
 * steps never show. It draws at the display rate while something is moving and
 * at 30 fps otherwise, and not at all in a hidden tab or with reduced motion
 * once things have settled. Worlds call `invalidate` when something of theirs
 * arrives late (an image, the hull), so a resting scene still picks it up.
 *
 * Throws if WebGL 2 is unavailable.
 */
export function createJourney(canvas: HTMLCanvasElement, { sections, onFrame, onContextLost }: Options) {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!context) throw new Error("WebGL 2 is not available");
  const renderer = new WebGLRenderer({ canvas, context });
  const pixelRatio = Math.min(window.devicePixelRatio, 1.75);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = ACESFilmicToneMapping;

  // Soft studio reflections for the chrome star and the hull, baked once.
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();

  const factories = [createOrbit, createSky, createStudio, createAbyss];
  const worlds: (World | undefined)[] = [];
  const veil = createVeil();
  const scratch = new WebGLRenderTarget(1, 1); // somewhere to draw warm-up frames that is not the screen
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = motionQuery.matches;
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;

  function worldAt(index: number) {
    const world = (worlds[index] ??= factories[index]({ environment: environment.texture, pixelRatio, invalidate: requestFrame }));
    world.camera.aspect = aspect;
    world.camera.updateProjectionMatrix();
    return world;
  }

  // Page geometry, re-measured whenever the canvas, a section or the window resizes
  // (phone toolbars change the window height without resizing either of the others).
  let viewport = window.innerHeight;
  let aspect = 1;
  let tops: number[] = [];
  let heights: number[] = [];
  function measure() {
    viewport = window.innerHeight;
    tops = sections.map((section) => section.getBoundingClientRect().top + window.scrollY);
    heights = sections.map((section) => section.offsetHeight);
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    aspect = canvas.clientWidth / Math.max(canvas.clientHeight, 1);
    for (const world of worlds) {
      if (!world) continue;
      world.camera.aspect = aspect;
      world.camera.updateProjectionMatrix();
    }
    requestFrame();
  }

  let scroll = window.scrollY;
  let speed = 0;
  // Ambient clock. It does not advance while the visitor prefers reduced motion.
  let time = 0;
  // An interact button was pressed for a layer the eased scroll has not reached yet (-1: none).
  let queuedInteract = -1;
  let active = -1;
  let frame = 0;
  let lastFrame = performance.now();
  let lastInput = lastFrame;
  let running = false; // true while one frame leads straight into the next
  let stopped = false;
  const pointer = new Vector2();
  const pointerTarget = new Vector2();

  function draw(now: number) {
    frame = 0;
    if (stopped || document.hidden) {
      running = false;
      return;
    }
    const target = window.scrollY;
    // Touch screens have no resting pointer, so there the scene steers itself in a slow
    // figure of eight. That is ambient motion: it does not count as the visitor moving things.
    const selfSteering = coarsePointer && !reducedMotion;
    // (With reduced motion the pointer does not steer anything, so it never counts either.)
    const steered = !selfSteering && !reducedMotion && pointer.distanceTo(pointerTarget) > 0.002;
    const moving = Math.abs(target - scroll) > 0.5 || steered || now - lastInput < 250;
    // Nothing is being steered: tick over at 30 fps, or rest entirely with reduced motion.
    if (!moving && now - lastFrame < AMBIENT_FRAME_MS) {
      running = true;
      return requestFrame();
    }
    const elapsed = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;
    if (!reducedMotion) time += elapsed;

    if (selfSteering) pointerTarget.set(Math.sin(time * 0.45) * 0.55, Math.sin(time * 0.9) * 0.4);
    const before = scroll;
    scroll += (target - scroll) * (reducedMotion ? 1 : 1 - Math.exp(-SCROLL_EASE * elapsed));
    const velocity = elapsed > 0 ? Math.abs(scroll - before) / elapsed / viewport : 0;
    speed += (velocity - speed) * (1 - Math.exp(-6 * elapsed));
    pointer.lerp(pointerTarget, reducedMotion ? 0 : 1 - Math.exp(-POINTER_EASE * elapsed));

    // The section under the middle of the viewport decides the world.
    const middle = scroll + viewport / 2;
    let station = 0;
    for (let i = 1; i < tops.length; i++) if (tops[i] <= middle) station = i;
    const t = clamp((scroll - tops[station]) / Math.max(heights[station] - viewport, 1));
    if (station !== active) {
      worlds[active]?.setActive?.(false);
      active = station;
      worldAt(station).setActive?.(true);
    }

    const world = worldAt(station);
    world.update({ t, time, delta: elapsed, pointer, speed, aspect, still: reducedMotion });
    // After the update, so the world has seen the current time before it reacts.
    if (queuedInteract === station) {
      queuedInteract = -1;
      world.interact?.(reducedMotion);
    }
    renderer.render(world.scene, world.camera);

    // Veil: fully drawn at the seam between two sections, gone half a screen either side.
    const seamAhead = station + 1 < tops.length ? (middle - tops[station + 1]) / viewport : -Infinity;
    const seamBehind = station > 0 ? (middle - tops[station]) / viewport : Infinity;
    const leaving = -seamAhead < seamBehind;
    const handover = HANDOVERS[leaving ? station : station - 1];
    const distance = leaving ? seamAhead : seamBehind; // negative before the seam, positive after
    const veiled = Boolean(handover) && Math.abs(distance) < 0.5;
    if (handover && veiled) {
      const near = smoothstep(0, 1, 1 - Math.abs(distance) / 0.5);
      veil.uniforms.uColour.value.copy(handover.colour);
      veil.uniforms.uTime.value = time;
      veil.uniforms.uWater.value = handover.water ? 1 : 0;
      // Water rises to cover the screen before the seam, then thins out after it. A plain veil just fades.
      veil.uniforms.uLevel.value = distance < 0 ? near * 1.12 - 0.06 : 1.06;
      veil.uniforms.uAlpha.value = handover.water && distance < 0 ? 1 : near;
      renderer.autoClear = false;
      renderer.render(veil.scene, veil.camera);
      renderer.autoClear = true;
    }

    const extent = document.documentElement.scrollHeight - viewport;
    onFrame({ station, t, progress: extent > 0 ? clamp(scroll / extent) : 0, veiled });

    running = !reducedMotion || moving;
    if (running) requestFrame();
  }

  function requestFrame() {
    if (stopped || frame) return;
    // Waking from rest: measure time from now, or the first frame would jump.
    if (!running) lastFrame = performance.now();
    frame = requestAnimationFrame(draw);
  }

  function onInput() {
    lastInput = performance.now();
    requestFrame();
  }
  function onPointerMove(event: PointerEvent) {
    if (coarsePointer) return;
    pointerTarget.set((event.clientX / window.innerWidth) * 2 - 1, -((event.clientY / window.innerHeight) * 2 - 1));
    onInput();
  }
  function onClick(event: MouseEvent) {
    const target = event.target instanceof Element ? event.target : null;
    const control = target?.closest(INTERACT_SELECTOR);
    if (control) {
      // A button belongs to the layer it sits in. After a jump the eased scroll may not
      // be there yet, so the press waits for that layer's next frame.
      queuedInteract = sections.findIndex((section) => section.contains(control));
    } else if (!target?.closest("a, button, summary, video")) {
      worlds[active]?.interact?.(reducedMotion);
    }
    onInput();
  }
  function onVisibilityChange() {
    worlds[active]?.setActive?.(!document.hidden);
    requestFrame();
  }
  function onMotionPreference() {
    reducedMotion = motionQuery.matches;
    requestFrame();
  }
  function onLost() {
    stopped = true;
    onContextLost();
  }

  const resize = new ResizeObserver(measure);
  resize.observe(canvas);
  for (const section of sections) resize.observe(section);
  window.addEventListener("scroll", onInput, { passive: true });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("click", onClick);
  window.addEventListener("resize", measure);
  document.addEventListener("visibilitychange", onVisibilityChange);
  motionQuery.addEventListener("change", onMotionPreference);
  canvas.addEventListener("webglcontextlost", onLost);

  measure();

  // Build the layers that are not on screen yet, one per quiet moment. Then, once
  // their images have had time to arrive, draw each once into an off-screen pixel
  // so its shaders are compiled and its textures are on the GPU before the visitor
  // scrolls into it.
  const timers: number[] = [];
  function later(delay: number, run: () => void) {
    timers.push(window.setTimeout(() => !stopped && run(), delay));
  }
  function prime(index: number) {
    if (index === active || document.hidden) return;
    const world = worldAt(index);
    world.update({ t: 0, time, delta: 0, pointer, speed: 0, aspect, still: reducedMotion });
    // Shaders are compiled for the canvas (its output differs from a render target's);
    // the off-screen draw is what uploads the textures.
    renderer.compile(world.scene, world.camera);
    renderer.setRenderTarget(scratch);
    try {
      renderer.render(world.scene, world.camera);
    } finally {
      renderer.setRenderTarget(null);
    }
  }
  factories.forEach((_, index) => {
    later(300 * (index + 1), () => worldAt(index));
    later(2500 + 300 * index, () => prime(index));
  });

  return {
    dispose() {
      stopped = true;
      cancelAnimationFrame(frame);
      for (const timer of timers) clearTimeout(timer);
      resize.disconnect();
      window.removeEventListener("scroll", onInput);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("click", onClick);
      window.removeEventListener("resize", measure);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionQuery.removeEventListener("change", onMotionPreference);
      canvas.removeEventListener("webglcontextlost", onLost);
      for (const world of worlds) {
        world?.setActive?.(false);
        world?.dispose();
      }
      veil.geometry.dispose();
      veil.material.dispose();
      scratch.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}

export type Journey = ReturnType<typeof createJourney>;
