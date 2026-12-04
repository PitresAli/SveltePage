import {
  AdditiveBlending,
  ExtrudeGeometry,
  type PerspectiveCamera,
  type Scene,
  ShaderMaterial,
  Shape,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector2,
  Vector3,
} from "three";

/** What every world is told each frame. */
export type Frame = {
  /** Progress through this world's section of the page, 0 to 1. */
  t: number;
  /** Seconds of ambient time. It does not advance while the visitor prefers reduced motion. */
  time: number;
  /** Pointer position, eased, from -1 to 1 on both axes (y up). */
  pointer: Vector2;
  /** Seconds since the previous frame. */
  delta: number;
  /** How fast the page is scrolling, eased, in viewport heights per second. */
  speed: number;
  /** Width over height of the canvas. */
  aspect: number;
  /** The visitor prefers reduced motion: nothing should move unless they move it. */
  still: boolean;
};

/** What the journey gives a world when it builds it. */
export type WorldContext = {
  /** Reflections for metal and glossy surfaces. */
  environment: Texture;
  pixelRatio: number;
  /** Ask for a new frame, for when something arrives after the scene has come to rest. */
  invalidate(): void;
};

/** One layer of the descent. The journey renders whichever world the page is scrolled to. */
export type World = {
  scene: Scene;
  camera: PerspectiveCamera;
  update(frame: Frame): void;
  /** A click or tap on the scene, or a press of the layer's interact button. `still`: reduced motion is on. */
  interact?(still: boolean): void;
  /** Told when this world becomes, or stops being, the one on screen. */
  setActive?(active: boolean): void;
  dispose(): void;
};

/** Reads a value off a list of [t, value] keyframes, easing between neighbours. */
export function track(t: number, keys: readonly (readonly [number, number])[]) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      return lerp(v0, v1, smoothstep(t0, t1, t));
    }
  }
  return keys[keys.length - 1][1];
}

export const clamp = (value: number, min = 0, max = 1) => Math.min(Math.max(value, min), max);
export const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;
export const smoothstep = (edge0: number, edge1: number, value: number) => {
  const x = clamp((value - edge0) / (edge1 - edge0));
  return x * x * (3 - 2 * x);
};

const loader = new TextureLoader();

/** Loads a colour texture. The returned texture is usable straight away and fills in when the file arrives. */
export function loadTexture(url: string, onLoad?: (texture: Texture) => void) {
  const texture = loader.load(url, onLoad);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Ali's four-point star as a solid, about 2 units wide. Traced from his mark. */
export function createStarGeometry(depth = 0.1) {
  const shape = new Shape();
  const [w, h] = [1, 0.69];
  shape.moveTo(0, h);
  shape.bezierCurveTo(0, h * 0.055, w * 0.433, 0, w, 0);
  shape.bezierCurveTo(w * 0.433, 0, 0, -h * 0.055, 0, -h);
  shape.bezierCurveTo(0, -h * 0.055, -w * 0.433, 0, -w, 0);
  shape.bezierCurveTo(-w * 0.433, 0, 0, h * 0.055, 0, h);
  const geometry = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 40,
  });
  geometry.center();
  return geometry;
}

/**
 * The red eclipse: a soft lens with a dark core and a corona that brightens on
 * the side facing `uLight`. Drawn on a 4:3 plane; transparent outside the lens.
 */
export function createCoronaMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uLight: { value: new Vector2(-0.6, -0.4) }, uGlow: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform vec2 uLight;
      uniform float uGlow;
      const vec2 LENS = vec2(0.80, 0.585);
      void main() {
        vec2 p = (vUv * 2.0 - 1.0) * vec2(1.0, 0.75);
        vec2 q = p / LENS;
        float r = length(q);
        vec3 light = normalize(vec3(uLight, 0.6));
        float dome = sqrt(max(0.0, 1.0 - r * r));
        vec3 normal = normalize(vec3(q * 0.95, dome + 0.2));
        float lit = dot(normal, light) * 0.5 + 0.5;
        float rim = pow(smoothstep(0.1, 1.0, r), 1.9);
        vec3 colour = mix(vec3(0.05, 0.003, 0.003), vec3(0.9, 0.17, 0.11), rim);
        colour = mix(colour, vec3(1.0, 0.5, 0.38), rim * pow(lit, 3.0) * 0.85);
        colour *= mix(0.4, 1.15, lit);
        colour *= mix(0.1, 1.0, smoothstep(0.15, 0.75, r));
        float body = 1.0 - smoothstep(0.86, 1.05, r);
        float fringe = smoothstep(0.95, 1.01, r) * (1.0 - smoothstep(1.01, 1.1, r));
        colour = colour * body + vec3(0.12, 0.2, 0.7) * fringe * 0.35;
        gl_FragColor = vec4(colour * uGlow, max(body, fringe * 0.5));
      }`,
  });
}

/**
 * Soft round points that twinkle; used for stars and for marine snow. Set `uSpan`
 * to wrap them vertically around the camera, and `uBeam` to light those inside a lamp cone.
 */
export function createPointsMaterial(pixelRatio: number, colour: [number, number, number]) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uOpacity: { value: 1 },
      uOffset: { value: 0 },
      uSpan: { value: 0 },
      uBeamOrigin: { value: new Vector3() },
      uBeamDirection: { value: new Vector3(0, 0, -1) },
      uBeam: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uOffset;
      uniform float uSpan;
      uniform vec3 uBeamOrigin;
      uniform vec3 uBeamDirection;
      uniform float uBeam;
      varying float vTwinkle;
      varying float vLit;
      void main() {
        vec3 p = position;
        // With a span set, points wrap vertically around the camera so the field never runs out.
        if (uSpan > 0.0) p.y = mod(p.y + uOffset + uSpan * 0.5, uSpan) - uSpan * 0.5 + cameraPosition.y;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        // Inside the lamp's cone a point lights up; outside it only has the ambient level.
        float inBeam = smoothstep(0.9, 0.99, dot(normalize(p - uBeamOrigin), uBeamDirection));
        vLit = 1.0 + uBeam * inBeam;
        vTwinkle = 0.65 + 0.35 * sin(uTime * (0.6 + aPhase) + aPhase * 40.0);
        gl_PointSize = aSize * uPixelRatio * vTwinkle * (uSpan > 0.0 ? 30.0 / -mv.z : 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vTwinkle;
      varying float vLit;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float alpha = 1.0 - smoothstep(0.0, 0.5, d);
        gl_FragColor = vec4(vec3(${colour.map((c) => c.toFixed(3)).join(", ")}) * alpha * alpha * vTwinkle * uOpacity * vLit, 1.0);
      }`,
  });
}
