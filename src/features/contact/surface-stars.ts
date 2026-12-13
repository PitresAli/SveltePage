import * as THREE from "three";
import type { ContactValues } from "./settings";

const capacity = 48000;

/** lights.bin stores little-endian UV pairs and luminance from scripts/surface-lights.py. */
export function surfaceStars(radius: number, signal: AbortSignal, invalidate: () => void) {
  const seeds = new Float32Array(capacity * 3);
  for (let i = 0; i < seeds.length; i++) {
    const n = Math.sin(i * 127.1 + 31.7) * 43758.5453;
    seeds[i] = n - Math.floor(n);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
  const cities = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3);
  geometry.setAttribute("city", cities);
  let ready = false;
  void fetch("/images/earth/lights.bin", { signal }).then(async response => {
    if (!response.ok) return;
    const data = new DataView(await response.arrayBuffer());
    if (signal.aborted || data.byteLength !== capacity * 5) return;
    for (let i = 0; i < capacity; i++) {
      const offset = i * 5;
      cities.setXYZ(i, Math.PI * (1 - data.getUint16(offset, true) / 32768),
        Math.PI * (.5 - data.getUint16(offset + 2, true) / 65536), data.getUint8(offset + 4) / 255);
    }
    cities.needsUpdate = ready = true;
    invalidate();
  }).catch(() => { /* Keep the procedural sky offline. */ });
  // Dim projected points near the words without drawing a panel behind them.
  const words = Array.from({ length: 12 }, () => new THREE.Vector4());
  const uniforms = {
    words: { value: words }, wordCount: { value: 0 },
    mapped: { value: false },
    time: { value: 0 }, radius: { value: radius }, drift: { value: 0 },
    tint: { value: new THREE.Color() }, size: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute vec3 city;
      uniform bool mapped;
      uniform vec4 words[12];
      uniform int wordCount;
      uniform float time, radius, drift, size;
      varying float light;
      void main() {
        float phase = time * (0.5 + position.z) + 32.0 * position.x;
        float a = (mapped ? city.x : position.x * 6.283185) + drift * sin(phase);
        float b = (mapped ? city.y : asin(position.y * 2.0 - 1.0)) + drift * cos(phase * 1.3);
        vec3 dir = vec3(cos(a)*cos(b), sin(b), sin(a)*cos(b));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(dir*radius, 1.);
        float power = mapped ? sqrt(city.z) : position.z;
        gl_PointSize = size * (.32 + power);
        light = (.15 + power) * (.8 + .2 * sin(phase * 2.));
        vec2 uv = gl_Position.xy / gl_Position.w * vec2(.5, -.5) + .5;
        for (int i = 0; i < wordCount; i++) {
          float d = length((uv - words[i].xy) / words[i].zw);
          light *= mix(.13, 1., smoothstep(.7, 1.5, d));
        }
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float light;
      void main() {
        float r = length(gl_PointCoord - .5);
        gl_FragColor = vec4(tint, light * (1. - smoothstep(.05,.5,r)));
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return {
    points,
    shade(regions: { box: { left: number; top: number; right: number; bottom: number } }[]) {
      uniforms.wordCount.value = Math.min(words.length, regions.length);
      for (let i = 0; i < uniforms.wordCount.value; i++) {
        const { left, top, right, bottom } = regions[i].box;
        words[i].set((left + right) / 2, (top + bottom) / 2,
          Math.max(.01, (right - left) / 2), Math.max(.01, (bottom - top) / 2));
      }
    },
    update(s: ContactValues["surface"], elapsed: number, ratio: number) {
      uniforms.mapped.value = ready && s.source !== "random";
      geometry.setDrawRange(0, uniforms.mapped.value ? s.count : Math.min(s.count, 5000));
      uniforms.time.value = elapsed * .001 * s.speed;
      uniforms.size.value = s.size * ratio;
      uniforms.drift.value = s.drift;
      uniforms.radius.value = radius * (1 + s.altitude);
      uniforms.tint.value.set(s.tint).multiplyScalar(s.brightness);
      points.visible = s.source !== "texture" && s.count > 0;
    },
    dispose() { material.dispose(); geometry.dispose(); },
  };
}
