import {
  Color,
  Mesh,
  MeshBasicMaterial,
  MultiplyBlending,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  type Texture,
  VideoTexture,
} from "three";
import { loadTexture, smoothstep, track, type World, type WorldContext } from "./shared";

const ROBOT_HEIGHT = 6;
const ROBOT_ASPECT = 1536 / 2673;

/**
 * Things hanging in the air around the robot. `ink` panels are line drawings on
 * white and are multiplied onto the scene, so only their lines show. `size` is
 * the longer side in world units; the shorter side follows the image.
 */
const PANELS = [
  { url: "/journey/sketch-first-pose.webp", ink: true, size: 3.3, at: [-3.5, 1.9, -2.2], yaw: 0.25 },
  { url: "/journey/render-feet.webp", ink: false, size: 1.7, at: [2.7, 0.75, 1.1], yaw: -0.3 },
  { url: "/journey/sketch-final-pose.webp", ink: true, size: 3.6, at: [3.6, 2.7, -2.8], yaw: -0.22 },
  { url: "/journey/render-hands.webp", ink: false, size: 1.8, at: [-2.6, 3.0, 1.3], yaw: 0.32 },
  { url: "/journey/sketch-chest-sketches.webp", ink: true, size: 3.2, at: [3.4, 4.35, -0.4], yaw: -0.3 },
  { url: "/journey/sketch-chest-iteration.webp", ink: true, size: 1.7, at: [-3.0, 4.5, -0.6], yaw: 0.28 },
  { url: "/journey/sketch-head-variants.webp", ink: true, size: 2.3, at: [-2.5, 5.75, 0.5], yaw: 0.3 },
  { url: "/journey/render-head-cover.webp", ink: false, size: 1.25, at: [2.2, 5.6, 1.0], yaw: -0.32 },
  { url: "/journey/sketch-back-study.webp", ink: true, size: 1.6, at: [3.6, 6.3, -1.4], yaw: -0.2 },
] as const;

/** Scales a unit plane so its longer side is `size` and its proportions match the texture. */
function fit(mesh: Mesh, size: number, texture: Texture) {
  const { width, height } = texture.image as { width: number; height: number };
  if (width >= height) mesh.scale.set(size, (size * height) / width, 1);
  else mesh.scale.set((size * width) / height, size, 1);
}

/**
 * Layer three: the studio. NOID stands in an endless white room. Scrolling
 * pulls the camera in at the feet and scans up to the head, past the sketches
 * and renders that led there, with the film playing on a screen to one side.
 */
export function createStudio({ invalidate }: WorldContext): World {
  const scene = new Scene();
  scene.background = new Color("#ffffff");
  const camera = new PerspectiveCamera(30, 1, 0.1, 100);

  const unit = new PlaneGeometry(1, 1);
  const textures: Texture[] = [];
  const materials: MeshBasicMaterial[] = [];

  const robotTexture = loadTexture("/journey/noid.webp", invalidate);
  textures.push(robotTexture);
  const robotMaterial = new MeshBasicMaterial({ map: robotTexture, toneMapped: false });
  materials.push(robotMaterial);
  const robot = new Mesh(unit, robotMaterial);
  robot.scale.set(ROBOT_HEIGHT * ROBOT_ASPECT, ROBOT_HEIGHT, 1);
  robot.position.y = ROBOT_HEIGHT / 2;
  scene.add(robot);

  const panels = PANELS.map((panel, index) => {
    const material = new MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false });
    if (panel.ink) {
      material.blending = MultiplyBlending;
      material.premultipliedAlpha = true;
    }
    const mesh = new Mesh(unit, material);
    mesh.visible = false; // until its image arrives
    mesh.position.fromArray(panel.at);
    mesh.renderOrder = index + 1;
    const texture = loadTexture(panel.url, (loaded) => {
      fit(mesh, panel.size, loaded);
      mesh.visible = true;
      invalidate();
    });
    material.map = texture;
    textures.push(texture);
    materials.push(material);
    scene.add(mesh);
    return { mesh, ...panel };
  });

  // The film, looping silently on a screen. It plays only while the screen is showing:
  // this layer is the one on display, the tab is in front, and the film has not faded out yet.
  // With reduced motion it does not play, so the screen never appears.
  const video = document.createElement("video");
  video.src = "/journey/noid-loop.mp4";
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = "none";
  const filmTexture = new VideoTexture(video);
  filmTexture.colorSpace = SRGBColorSpace;
  textures.push(filmTexture);
  const filmMaterial = new MeshBasicMaterial({ map: filmTexture, toneMapped: false });
  materials.push(filmMaterial);
  const film = new Mesh(unit, filmMaterial);
  filmMaterial.transparent = true;
  film.scale.set(3.4, 1.9125, 1);
  film.position.set(3.75, 3.5, -1.2);
  film.rotation.y = -0.34;
  film.visible = false;
  let filmStarted = false;
  let onDisplay = false;
  let filmWanted = false;
  function onFilmStart() {
    filmStarted = true;
    invalidate();
  }
  video.addEventListener("playing", onFilmStart, { once: true });
  // One attempt each time the screen comes into use. If the browser refuses to
  // play, the screen simply stays hidden until the next time.
  function playFilm(wanted: boolean) {
    if (wanted === filmWanted) return;
    filmWanted = wanted;
    if (wanted) void video.play().catch(() => {});
    else video.pause();
  }
  scene.add(film);

  return {
    scene,
    camera,
    update({ t, time, pointer, aspect, still }) {
      // Whole figure first, then in close at the feet, then up the body to the head.
      const narrow = aspect < 1 ? 1.9 : 1; // phones stand further back so the side panels stay in view
      const height = track(t, [[0, 3], [0.14, 3], [0.3, 1.1], [0.92, 5.35], [1, 5.35]]);
      const distance = track(t, [[0, 13.5], [0.14, 13.5], [0.3, 6.8], [0.92, 5], [1, 4.2]]) * narrow;
      camera.position.set(pointer.x * 0.7, height + pointer.y * 0.2, distance);
      camera.lookAt(0, height, 0);

      // The opening shot is the robot and the film. Once the scan starts, each panel
      // slides in from the side as the camera reaches its height, and out again after.
      const scanning = smoothstep(0.16, 0.26, t);
      for (const [index, panel] of panels.entries()) {
        const [x, y] = panel.at;
        const presence = scanning * (1 - smoothstep(0.9, 1.8, Math.abs(height - y)));
        panel.mesh.material.opacity = presence;
        panel.mesh.position.x = x + Math.sign(x) * (1 - presence) * 0.9;
        panel.mesh.position.y = y + Math.sin(time * 0.5 + index * 1.7) * 0.05;
        panel.mesh.rotation.y = panel.yaw + pointer.x * 0.1;
        panel.mesh.rotation.x = pointer.y * -0.05;
      }
      filmMaterial.opacity = 1 - smoothstep(0.17, 0.27, t);
      film.visible = filmStarted && filmMaterial.opacity > 0.001;
      playFilm(onDisplay && !still && filmMaterial.opacity > 0.001);
      film.position.y = 3.5 + Math.sin(time * 0.4) * 0.04;
      film.rotation.y = -0.34 + pointer.x * 0.06;
    },
    setActive(active) {
      onDisplay = active;
      if (!active) playFilm(false);
    },
    dispose() {
      video.removeEventListener("playing", onFilmStart);
      video.pause();
      video.removeAttribute("src");
      video.load();
      unit.dispose();
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
    },
  };
}
