import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
} from "three";
import {
  createCoronaMaterial,
  createPointsMaterial,
  createStarGeometry,
  lerp,
  loadTexture,
  smoothstep,
  type World,
  type WorldContext,
} from "./shared";

const EARTH_RADIUS = 12;

/** Thin blue haze hugging the planet, brightest at the limb. */
function createAtmosphereMaterial(inner: boolean) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: inner ? undefined : BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: inner
      ? /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float rim = pow(1.0 - max(dot(vNormal, vView), 0.0), 3.2);
        gl_FragColor = vec4(vec3(0.25, 0.5, 1.0) * rim * 1.1, 1.0);
      }`
      : /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float halo = pow(max(dot(-vNormal, vView), 0.0), 5.0);
        gl_FragColor = vec4(vec3(0.2, 0.45, 1.0) * halo * 1.6, 1.0);
      }`,
  });
}

const STREAKS = 150;
const STREAK_DEPTH = 34;

/**
 * Re-entry: hot streaks tearing past the camera. Each is a line along the view
 * axis; the shader slides them towards the viewer and wraps them round.
 */
function createStreaks() {
  const positions = new Float32Array(STREAKS * 6);
  const bases = new Float32Array(STREAKS * 2);
  const tails = new Float32Array(STREAKS * 2);
  for (let i = 0; i < STREAKS; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 1.1 + Math.random() * 5;
    const [x, y] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    positions.set([x, y, 0, x, y, 0], i * 6);
    bases.fill(Math.random() * STREAK_DEPTH, i * 2, i * 2 + 2);
    tails.set([0, 2 + Math.random() * 5], i * 2); // the second vertex trails behind the first
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("aBase", new BufferAttribute(bases, 1));
  geometry.setAttribute("aTail", new BufferAttribute(tails, 1));
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: AdditiveBlending,
    uniforms: { uShift: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float aBase;
      attribute float aTail;
      uniform float uShift;
      varying float vHead;
      void main() {
        // Both ends of a streak share one phase, so it wraps as a whole; it fades out
        // before the wrap and back in after it instead of popping.
        float phase = mod(aBase + uShift, ${STREAK_DEPTH.toFixed(1)}) / ${STREAK_DEPTH.toFixed(1)};
        float fade = smoothstep(0.0, 0.12, phase) * (1.0 - smoothstep(0.88, 1.0, phase));
        vHead = (aTail > 0.0 ? 0.0 : 1.0) * fade;
        vec3 p = position;
        p.z = (phase - 1.0) * ${STREAK_DEPTH.toFixed(1)} - aTail;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vHead;
      void main() {
        gl_FragColor = vec4(mix(vec3(1.0, 0.35, 0.12), vec3(1.0, 0.92, 0.8), vHead) * vHead * uOpacity, 1.0);
      }`,
  });
  const lines = new LineSegments(geometry, material);
  lines.frustumCulled = false; // the shader moves the vertices
  return { lines, geometry, material };
}

/**
 * Layer one: orbit. Night-side Earth below, stars all round, and Ali's eclipse
 * with a chrome four-point star turning in front of it. Scrolling tips the
 * camera over and dives at the planet, with re-entry streaks as it gets close.
 */
export function createOrbit({ environment, pixelRatio, invalidate }: WorldContext): World {
  const scene = new Scene();
  scene.background = new Color("#000000");
  scene.environment = environment;
  const camera = new PerspectiveCamera(38, 1, 0.1, 400);

  // Stars, scattered on a shell far behind everything.
  const count = 4200;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1;
    const angle = Math.random() * Math.PI * 2;
    const radius = 140 + Math.random() * 80;
    const ring = Math.sqrt(1 - u * u);
    positions.set([radius * ring * Math.cos(angle), radius * u, radius * ring * Math.sin(angle)], i * 3);
    sizes[i] = 1.8 + Math.random() ** 5 * 7;
    phases[i] = Math.random();
  }
  const starField = new BufferGeometry();
  starField.setAttribute("position", new BufferAttribute(positions, 3));
  starField.setAttribute("aSize", new BufferAttribute(sizes, 1));
  starField.setAttribute("aPhase", new BufferAttribute(phases, 1));
  const starMaterial = createPointsMaterial(pixelRatio, [0.85, 0.9, 1.0]);
  const stars = new Points(starField, starMaterial);
  scene.add(stars);

  // Earth: city lights only, with a blue rim.
  const earthTexture = loadTexture("/journey/earth-night.webp", invalidate);
  const earthGeometry = new SphereGeometry(EARTH_RADIUS, 96, 64);
  // The texture is only city lights, so it is pushed well past white to read from orbit.
  const earthMaterial = new MeshBasicMaterial({ map: earthTexture, color: new Color().setRGB(2.6, 2.8, 3.6) });
  const earth = new Mesh(earthGeometry, earthMaterial);
  const hazeMaterial = createAtmosphereMaterial(true);
  const haloMaterial = createAtmosphereMaterial(false);
  const haze = new Mesh(earthGeometry, hazeMaterial);
  haze.scale.setScalar(1.005);
  const halo = new Mesh(earthGeometry, haloMaterial);
  halo.scale.setScalar(1.09);
  const planet = new Group();
  planet.add(earth, haze, halo);
  planet.position.set(0, -EARTH_RADIUS - 2.3, -7);
  planet.rotation.x = 0.62; // tip the northern hemisphere towards the camera
  scene.add(planet);

  // The eclipse, with the star as a solid object in front of it.
  const coronaGeometry = new PlaneGeometry(6.8, 5.1);
  const coronaMaterial = createCoronaMaterial();
  const corona = new Mesh(coronaGeometry, coronaMaterial);
  const starGeometry = createStarGeometry();
  const chrome = new MeshStandardMaterial({ color: new Color("#cfc8c4"), metalness: 1, roughness: 0.22, envMapIntensity: 0.75 });
  const star = new Mesh(starGeometry, chrome);
  star.scale.setScalar(1.15);
  star.position.z = 0.5;
  const eclipse = new Group();
  eclipse.add(corona, star);
  eclipse.position.set(0, 1.55, -3);
  scene.add(eclipse);

  // Streaks ride with the camera, so they always rush straight past the viewer.
  const streaks = createStreaks();
  camera.add(streaks.lines);
  scene.add(camera);

  const key = new DirectionalLight(new Color("#ffffff"), 1.5);
  const ember = new DirectionalLight(new Color("#ff3a22"), 6);
  ember.position.set(0, 0.5, -4);
  scene.add(key, ember);

  return {
    scene,
    camera,
    update({ t, time, pointer, aspect, still }) {
      const dive = smoothstep(0, 1, t);
      // Phones stand further back so the whole eclipse fits across the screen.
      const back = aspect < 1 ? 1.75 : 1;
      camera.position.set(pointer.x * 0.5, lerp(0.35, -1.2, dive) + pointer.y * 0.25, lerp(9.5 * back, 3.5, dive));
      camera.lookAt(0, lerp(1.0, -9, dive * dive), -5);

      starMaterial.uniforms.uTime.value = time;
      stars.rotation.y = time * 0.004;
      earth.rotation.y = 4.2 + time * 0.012;

      // Opening: the eclipse lights up and the star spins in from nothing. With reduced
      // motion it is simply there, face on.
      const arrival = still ? 1 : smoothstep(0, 1.6, time);
      coronaMaterial.uniforms.uGlow.value = arrival;
      star.scale.setScalar(1.15 * arrival);

      // The star turns like a coin and leans after the pointer; the light comes from where the pointer is.
      star.rotation.y = (still ? 0 : time * 0.55) + pointer.x * 0.8 + (1 - arrival) * 5;
      star.rotation.x = -pointer.y * 0.35;
      star.position.y = Math.sin(time * 0.7) * 0.05;
      key.position.set(pointer.x * 4, pointer.y * 4 + 1, 5);
      coronaMaterial.uniforms.uLight.value.set(pointer.x || -0.6, pointer.y || -0.4);
      eclipse.position.y = lerp(1.55, 4.2, dive);

      const heat = smoothstep(0.4, 0.95, t);
      streaks.lines.visible = heat > 0.001;
      streaks.material.uniforms.uOpacity.value = heat * 0.9;
      streaks.material.uniforms.uShift.value = t * 260 + time * 22;
    },
    dispose() {
      for (const geometry of [starField, earthGeometry, coronaGeometry, starGeometry, streaks.geometry]) geometry.dispose();
      for (const material of [starMaterial, earthMaterial, hazeMaterial, haloMaterial, coronaMaterial, chrome, streaks.material]) {
        material.dispose();
      }
      earthTexture.dispose();
    },
  };
}
