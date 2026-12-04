import { BackSide, DoubleSide, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, SphereGeometry } from "three";
import { clamp, lerp, loadTexture, smoothstep, type World, type WorldContext } from "./shared";

const WISPS = 16;
const FALL_SPAN = 44; // vertical range the wisps wrap within

/** A puff of cloud: layered noise with a soft round edge. */
function createWispMaterial(seed: number) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { uSeed: { value: seed }, uOpacity: { value: 1 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uSeed;
      uniform float uOpacity;
      uniform float uTime;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
        return v;
      }
      void main() {
        vec2 p = vUv - 0.5;
        float body = fbm(vUv * 3.2 + uSeed * 17.0 + vec2(uTime * 0.03, 0.0));
        float alpha = smoothstep(0.42, 0.78, body) * (1.0 - smoothstep(0.12, 0.5, length(p)));
        gl_FragColor = vec4(vec3(1.0), alpha * uOpacity);
      }`,
  });
}

/**
 * Layer two: the sky. Ali's own cloud render wrapped around the camera, seen
 * through a wide lens that widens further the faster you fall, with puffs of
 * cloud streaming upward past you.
 */
export function createSky({ invalidate }: WorldContext): World {
  const scene = new Scene();
  const camera = new PerspectiveCamera(80, 1, 0.1, 200);
  camera.rotation.order = "YXZ";

  const skyTexture = loadTexture("/journey/sky.webp", invalidate);
  const domeGeometry = new SphereGeometry(90, 64, 32);
  const domeMaterial = new MeshBasicMaterial({ map: skyTexture, side: BackSide, toneMapped: false });
  scene.add(new Mesh(domeGeometry, domeMaterial));

  const wispGeometry = new PlaneGeometry(1, 1);
  const wisps = Array.from({ length: WISPS }, (_, i) => {
    const material = createWispMaterial(i + 1);
    const mesh = new Mesh(wispGeometry, material);
    const angle = (i / WISPS) * Math.PI * 2 + Math.random();
    const radius = 5 + Math.random() * 16;
    const size = 9 + Math.random() * 12;
    mesh.scale.set(size * 1.5, size, 1);
    mesh.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    scene.add(mesh);
    return { mesh, material, start: Math.random() * FALL_SPAN, rate: 0.6 + Math.random() * 0.8 };
  });

  return {
    scene,
    camera,
    update({ t, time, delta, pointer, speed, still }) {
      // Start looking up into the blue, end looking down into the cloud bank.
      const fall = smoothstep(0, 1, t);
      camera.rotation.y = pointer.x * -0.3 + time * 0.012 + t * 0.9;
      camera.rotation.x = lerp(0.42, -0.72, fall) + pointer.y * 0.12;
      camera.rotation.z = pointer.x * -0.05;
      // The lens widens with falling speed, eased by time. With reduced motion it stays put.
      const lens = still ? 78 : 78 + clamp(speed, 0, 3) * 11;
      camera.fov = still ? lens : lerp(camera.fov, lens, 1 - Math.exp(-5 * delta));
      camera.updateProjectionMatrix();

      for (const wisp of wisps) {
        // Falling means the clouds go up; they wrap round so the stream never ends.
        const travelled = wisp.start + (t * 130 + time * 0.8) * wisp.rate;
        const y = (travelled % FALL_SPAN) - FALL_SPAN / 2;
        wisp.mesh.position.y = y;
        wisp.mesh.quaternion.copy(camera.quaternion);
        const edge = 1 - Math.abs(y) / (FALL_SPAN / 2);
        wisp.material.uniforms.uOpacity.value = smoothstep(0, 0.25, edge) * lerp(0.55, 1, fall);
        wisp.material.uniforms.uTime.value = time;
      }
    },
    dispose() {
      domeGeometry.dispose();
      domeMaterial.dispose();
      skyTexture.dispose();
      wispGeometry.dispose();
      for (const wisp of wisps) wisp.material.dispose();
    },
  };
}
