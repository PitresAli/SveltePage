import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  SpotLight,
  Vector3,
} from "three";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  createCoronaMaterial,
  createPointsMaterial,
  createStarGeometry,
  lerp,
  smoothstep,
  track,
  type World,
  type WorldContext,
} from "./shared";

/** Water colour by depth: sunlit turquoise at the surface, black at the bottom. */
const WATER = [
  [0, new Color("#176d9e")], // also the colour of the waterline veil in index.ts
  [0.1, new Color("#0f6291")],
  [0.28, new Color("#062c4f")],
  [0.5, new Color("#020d1c")],
  [0.78, new Color("#000207")],
  [1, new Color("#000000")],
] as const;

const SNOW = 1600;
const SNOW_SPAN = 26;
const PING_SECONDS = 1.6;
const PING_REACH = 2.0;
/** Where the floor begins: the hull leaves and the eclipse rises out of the dark. */
const FLOOR = 0.86;

function waterColour(t: number, out: Color) {
  for (let i = 1; i < WATER.length; i++) {
    if (t <= WATER[i][0]) {
      const [t0, c0] = WATER[i - 1];
      const [t1, c1] = WATER[i];
      return out.lerpColors(c0, c1, smoothstep(t0, t1, t));
    }
  }
  return out.copy(WATER[WATER.length - 1][1]);
}

/** A shaft of sunlight: bright along its centre, fading towards its foot. */
function createRayMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms: { uOpacity: { value: 1 }, uTime: { value: 0 }, uSeed: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uOpacity;
      uniform float uTime;
      uniform float uSeed;
      void main() {
        float across = 1.0 - smoothstep(0.0, 0.5, abs(vUv.x - 0.5));
        float along = smoothstep(0.0, 0.9, vUv.y);
        float shimmer = 0.7 + 0.3 * sin(uTime * 0.6 + uSeed * 9.0 + vUv.y * 3.0);
        gl_FragColor = vec4(vec3(0.6, 0.9, 1.0) * across * across * along * shimmer * uOpacity * 0.22, 1.0);
      }`,
  });
}

/** The hull's mesh lines, visible only where the sonar ring is passing, and through the hull. */
function createPingMaterial() {
  return new ShaderMaterial({
    wireframe: true,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: { uRadius: { value: -1 }, uStrength: { value: 0 }, uReveal: { value: 0 } },
    vertexShader: /* glsl */ `
      varying float vDistance;
      void main() {
        vDistance = length(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vDistance;
      uniform float uRadius;
      uniform float uStrength;
      uniform float uReveal;
      void main() {
        // A bright ring at the wavefront and a fading wake behind it. uReveal shows the
        // whole mesh at once instead, for visitors who prefer reduced motion.
        float ring = 1.0 - smoothstep(0.0, 0.2, abs(vDistance - uRadius));
        float wake = (1.0 - smoothstep(0.0, 0.9, uRadius - vDistance)) * step(vDistance, uRadius);
        float alpha = (ring * 0.5 + wake * 0.12) * uStrength + uReveal * 0.16;
        gl_FragColor = vec4(mix(vec3(0.2, 0.75, 1.0), vec3(0.8, 1.0, 1.0), ring), alpha);
      }`,
  });
}

/**
 * Layer four: the abyss. You sink beside the ARGO hull while the water goes
 * from turquoise to black. In the dark the pointer aims a dive lamp, and a
 * click sends a sonar ring through the hull that shows its mesh (with reduced
 * motion the click shows or hides the whole mesh instead). At the very bottom
 * the hull is gone and the eclipse is waiting.
 */
export function createAbyss({ environment, pixelRatio, invalidate }: WorldContext): World {
  const scene = new Scene();
  const water = new Color();
  const fog = new FogExp2(water, 0.02); // keeps its own copy of the colour, updated every frame
  scene.background = water;
  scene.fog = fog;
  scene.environment = environment;
  scene.environmentIntensity = 0.5;
  const camera = new PerspectiveCamera(40, 1, 0.1, 120);
  scene.add(camera);

  const daylight = new HemisphereLight(new Color("#bfeaff"), new Color("#03263f"), 1);
  const sun = new DirectionalLight(new Color("#e8fbff"), 2);
  sun.position.set(1.5, 8, 2);
  // The dive lamp travels with the camera and points where the pointer is.
  const lamp = new SpotLight(new Color("#e2f6ff"), 0, 40, 0.25, 0.6, 1.1);
  lamp.position.set(0.4, 0.3, 0.2);
  camera.add(lamp, lamp.target);
  // A faint cold edge so the hull keeps a silhouette when everything else is black.
  const edge = new DirectionalLight(new Color("#3fb4e6"), 2.2);
  edge.position.set(-3, 2, -5);
  scene.add(daylight, sun, edge);

  // Hull, plus a copy that only shows its mesh where the sonar ring is.
  const hull = new Group();
  const cad = new Group();
  cad.rotation.x = -Math.PI / 2; // CAD is Z-up
  hull.add(cad);
  let meshLines: Group | null = null;
  const shell = new MeshPhysicalMaterial({
    color: new Color("#31526f"),
    metalness: 0.55,
    roughness: 0.36,
    clearcoat: 0.7,
    clearcoatRoughness: 0.25,
    side: DoubleSide,
  });
  const pingMaterial = createPingMaterial();
  const hullGeometries: BufferGeometry[] = [];
  let disposed = false;
  new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync("/models/argo-hull.glb")
    .then((gltf) => {
      // Two copies of the model sharing its geometry, each keeping the file's own node
      // transforms: the shell, and the mesh lines the sonar shows.
      const body = gltf.scene;
      const lines = body.clone();
      body.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        const geometry: BufferGeometry = object.geometry;
        hullGeometries.push(geometry);
        object.material = shell;
      });
      if (disposed) {
        for (const geometry of hullGeometries) geometry.dispose();
        return;
      }
      lines.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        object.material = pingMaterial;
        object.renderOrder = 2;
      });
      cad.add(body, lines);
      meshLines = lines;
      invalidate();
    })
    // Without the model the dive still works; there is just no hull in it.
    .catch(() => {});
  scene.add(hull);

  // Marine snow, wrapped around the camera so it never runs out.
  const positions = new Float32Array(SNOW * 3);
  const sizes = new Float32Array(SNOW);
  const phases = new Float32Array(SNOW);
  for (let i = 0; i < SNOW; i++) {
    positions.set([(Math.random() - 0.5) * 30, (Math.random() - 0.5) * SNOW_SPAN, (Math.random() - 0.5) * 30], i * 3);
    sizes[i] = 1 + Math.random() ** 3 * 5;
    phases[i] = Math.random();
  }
  const snowGeometry = new BufferGeometry();
  snowGeometry.setAttribute("position", new BufferAttribute(positions, 3));
  snowGeometry.setAttribute("aSize", new BufferAttribute(sizes, 1));
  snowGeometry.setAttribute("aPhase", new BufferAttribute(phases, 1));
  const snowMaterial = createPointsMaterial(pixelRatio, [0.75, 0.92, 1.0]);
  snowMaterial.uniforms.uSpan.value = SNOW_SPAN;
  const snow = new Points(snowGeometry, snowMaterial);
  snow.frustumCulled = false; // the shader moves the points, so the box three.js knows is wrong
  scene.add(snow);

  // Sunbeams near the surface.
  const rayGeometry = new PlaneGeometry(2.4, 30);
  const rays = Array.from({ length: 8 }, (_, i) => {
    const material = createRayMaterial();
    material.uniforms.uSeed.value = i;
    const mesh = new Mesh(rayGeometry, material);
    mesh.position.set((i - 3.5) * 2.6 + Math.sin(i * 12.9) * 1.2, 6, -6 - (i % 3) * 3);
    mesh.rotation.z = 0.22 + (i % 2) * 0.08;
    scene.add(mesh);
    return { mesh, material };
  });

  // The eclipse at the bottom, fixed in front of the camera and faded in at the floor.
  const coronaGeometry = new PlaneGeometry(7.2, 5.4);
  const coronaMaterial = createCoronaMaterial();
  coronaMaterial.fog = false;
  const corona = new Mesh(coronaGeometry, coronaMaterial);
  const starGeometry = createStarGeometry();
  const chrome = new MeshStandardMaterial({ color: new Color("#f3ebe6"), metalness: 1, roughness: 0.18, envMapIntensity: 1.6, fog: false });
  const star = new Mesh(starGeometry, chrome);
  star.scale.setScalar(1.4);
  star.position.z = 0.6;
  const eclipse = new Group();
  eclipse.add(corona, star);
  eclipse.position.set(0, 0.2, -11);
  eclipse.visible = false;
  camera.add(eclipse);

  const lampDirection = new Vector3();
  const lampOrigin = new Vector3();
  let pingStart = -Infinity;
  let revealed = false;
  let now = 0;
  let motionless = false;

  return {
    scene,
    camera,
    update({ t, time, pointer, aspect, still }) {
      now = time;
      // If the motion preference changes mid-dive, start clean: no half-finished ping, no leftover reveal.
      if (still !== motionless) {
        pingStart = -Infinity;
        revealed = false;
      }
      motionless = still;
      const depth = Math.min(t / FLOOR, 1);
      const floor = smoothstep(FLOOR, 0.97, t);
      fog.color.copy(waterColour(depth, water));

      // Circle the hull on the way down. On wide screens it sits to the right, leaving room for text.
      const angle = lerp(-0.7, 2.5, depth);
      const radius = aspect < 1 ? 11.5 : 6.2;
      camera.position.set(Math.sin(angle) * radius, lerp(1.6, -0.6, depth) + pointer.y * 0.3, Math.cos(angle) * radius);
      const aside = aspect < 1 ? 0 : -2;
      camera.lookAt(Math.cos(angle) * aside, aspect < 1 ? -1.4 : 0, -Math.sin(angle) * aside);
      camera.rotateY(pointer.x * -0.05);

      hull.rotation.y = time * 0.08;
      hull.rotation.z = Math.sin(time * 0.35) * 0.05;
      hull.position.y = Math.sin(time * 0.5) * 0.12 + floor * floor * 14;

      // Daylight dies with depth and the lamp takes over.
      const dark = smoothstep(0.12, 0.5, depth);
      daylight.intensity = lerp(1.25, 0.14, dark);
      sun.intensity = lerp(2.2, 0, smoothstep(0, 0.4, depth));
      // (The reflections come back at the floor to light the chrome star.)
      scene.environmentIntensity = lerp(lerp(0.5, 0.1, dark), 0.8, floor);
      lamp.intensity = dark * 230 * (1 - floor);
      // With the pointer at rest the lamp rests on the hull, wherever the layout puts it.
      lamp.target.position.set(pointer.x * 6 + (aspect < 1 ? 0 : 2), pointer.y * 3.6 + (aspect < 1 ? 1.1 : 0), -8);

      snowMaterial.uniforms.uTime.value = time;
      snowMaterial.uniforms.uOffset.value = t * 90 + time * 0.25;
      snowMaterial.uniforms.uOpacity.value = lerp(0.5, 0.16, dark);
      snowMaterial.uniforms.uBeam.value = dark * 9 * (1 - floor);
      lamp.getWorldPosition(lampOrigin);
      lamp.target.getWorldPosition(lampDirection).sub(lampOrigin).normalize();
      snowMaterial.uniforms.uBeamOrigin.value.copy(lampOrigin);
      snowMaterial.uniforms.uBeamDirection.value.copy(lampDirection);

      const shafts = 1 - smoothstep(0.02, 0.3, depth);
      for (const ray of rays) {
        ray.mesh.visible = shafts > 0.001;
        ray.material.uniforms.uOpacity.value = shafts;
        ray.material.uniforms.uTime.value = time;
      }

      const ping = (time - pingStart) / PING_SECONDS;
      const pinging = !still && ping >= 0 && ping <= 1.4;
      pingMaterial.uniforms.uRadius.value = ping * PING_REACH;
      pingMaterial.uniforms.uStrength.value = pinging ? track(ping, [[0, 1], [1, 0.9], [1.4, 0]]) : 0;
      pingMaterial.uniforms.uReveal.value = still && revealed ? 1 : 0;
      if (meshLines) meshLines.visible = pinging || (still && revealed);

      eclipse.visible = floor > 0.001;
      coronaMaterial.uniforms.uGlow.value = floor;
      coronaMaterial.uniforms.uLight.value.set(pointer.x || -0.6, pointer.y || -0.4);
      star.rotation.y = time * 0.5 + pointer.x * 0.8;
      star.rotation.x = -pointer.y * 0.35;
      star.scale.setScalar(1.4 * floor);
      eclipse.scale.setScalar(aspect < 1 ? 0.62 : 1);
      eclipse.position.y = lerp(-3.5, aspect < 1 ? 2.2 : 1.5, floor);
    },
    interact(still) {
      if (still) revealed = !revealed;
      else pingStart = now;
    },
    dispose() {
      disposed = true;
      for (const geometry of [snowGeometry, rayGeometry, coronaGeometry, starGeometry, ...hullGeometries]) geometry.dispose();
      for (const material of [shell, pingMaterial, snowMaterial, coronaMaterial, chrome]) material.dispose();
      for (const ray of rays) ray.material.dispose();
    },
  };
}
