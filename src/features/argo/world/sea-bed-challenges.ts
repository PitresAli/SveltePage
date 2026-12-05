import * as THREE from "three";
import { type ArgoChallengeEntry, MAX_CHALLENGES } from "../content";
import type { ArgoValues } from "../settings";
import { type CausticUniforms, createCausticUniforms } from "./caustics";
import { CELL_FRAGMENT, CELL_VERTEX } from "./shaders";

function smin(a: number, b: number, k: number) {
  if (k < 0.0001) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function smax(a: number, b: number, k: number) {
  if (k < 0.0001) return Math.max(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

type Point = readonly [number, number];

/**
 * Centres for `count` cells inside `width` × `height`, and the cell diameter
 * that fits. Six, seven and eight cells have hand-made symmetrical layouts
 * (rows when the view is wide, columns when it is tall); any other count gets
 * a centred grid.
 */
function layout(count: number, width: number, height: number, spacing: number, portrait: boolean) {
  // How many cell-spacings the layout spans along the view's long and short sides.
  const span = (long: number, short: number) =>
    portrait
      ? Math.min(width / (short * spacing + 1), height / (long * spacing + 1))
      : Math.min(width / (long * spacing + 1), height / (short * spacing + 1));

  if (count === 6) {
    const diameter = span(2, 1);
    const S = spacing * diameter;
    const h = S * 0.5;
    // prettier-ignore
    const points: Point[] = portrait
      ? [[-h, S], [h, S], [-h, 0], [h, 0], [-h, -S], [h, -S]]
      : [[-S, h], [0, h], [S, h], [-S, -h], [0, -h], [S, -h]];
    return { diameter, points };
  }
  if (count === 7) {
    // A hexagonal cluster: 2, 3, 2.
    const diameter = span(2, 2 * 0.866);
    const S = spacing * diameter;
    const d = S * 0.866;
    // prettier-ignore
    const points: Point[] = portrait
      ? [[0, S], [-d, S * 0.5], [d, S * 0.5], [0, 0], [-d, -S * 0.5], [d, -S * 0.5], [0, -S]]
      : [[-S * 0.5, d], [S * 0.5, d], [-S, 0], [0, 0], [S, 0], [-S * 0.5, -d], [S * 0.5, -d]];
    return { diameter, points };
  }
  if (count === 8) {
    const diameter = span(3, 1);
    const S = spacing * diameter;
    const h = S * 0.5;
    // prettier-ignore
    const points: Point[] = portrait
      ? [[-h, 1.5 * S], [h, 1.5 * S], [-h, 0.5 * S], [h, 0.5 * S], [-h, -0.5 * S], [h, -0.5 * S], [-h, -1.5 * S], [h, -1.5 * S]]
      : [[-1.5 * S, h], [-0.5 * S, h], [0.5 * S, h], [1.5 * S, h], [-1.5 * S, -h], [-0.5 * S, -h], [0.5 * S, -h], [1.5 * S, -h]];
    return { diameter, points };
  }

  const columns = Math.ceil(Math.sqrt((count * width) / height));
  const rows = Math.ceil(count / columns);
  const diameter = Math.min(
    width / (Math.max(1, columns - 1) * spacing + 1),
    height / (Math.max(1, rows - 1) * spacing + 1),
  );
  const S = spacing * diameter;
  const points = Array.from({ length: count }, (_, i): Point => {
    const row = Math.floor(i / columns);
    const column = i % columns;
    return [(column - (columns - 1) / 2) * S, ((rows - 1) / 2 - row) * S];
  });
  return { diameter, points };
}

/**
 * The challenge cells lying on the sea bed: one textured quad per challenge,
 * each cut to a smooth Voronoi cell by its fragment shader and lit by its own
 * copy of the caustic uniforms, so tuning the cells never alters the floor.
 */
export class SeaBedChallenges {
  readonly group = new THREE.Group();
  readonly meshes: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  /** How far the layer has faded in, 0..1. */
  visibility = 0;

  private geometry = new THREE.PlaneGeometry(1, 1, 1, 1);
  private textures: THREE.Texture[] = [];
  private centers = Array.from({ length: MAX_CHALLENGES }, () => new THREE.Vector2());
  private hover: number[];
  private caustics: CausticUniforms = createCausticUniforms();
  private look = {
    uBrightness: { value: 1.65 },
    uContrast: { value: 1.15 },
    uSaturation: { value: 1.2 },
    uAmbient: { value: 0.15 },
    uFogBlend: { value: 0.2 },
    uTintStrength: { value: 0.25 },
    uCellCausticIntensity: { value: 1 },
    uRimWidth: { value: 0.03 },
    uRimIntensity: { value: 0.85 },
    uHoverGlow: { value: 1.2 },
    uEdgeSoftness: { value: 0.012 },
    uDiscOpacity: { value: 1 },
  };
  // The cell metrics in layer units, kept for the hit test.
  private gap = 0.038;
  private smoothness = 0.1;
  private maxRadius = 0.4;

  constructor(
    private scene: THREE.Scene,
    private camera: THREE.OrthographicCamera,
    challenges: readonly ArgoChallengeEntry[],
    onImage: () => void,
  ) {
    this.group.position.z = -2.3;
    this.group.visible = false;
    scene.add(this.group);
    this.hover = challenges.map(() => 0);

    const loader = new THREE.TextureLoader();
    challenges.forEach((challenge, index) => {
      const texture = loader.load(challenge.image, onImage);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      this.textures.push(texture);

      const [r, g, b, a] = challenge.theme.tint;
      const accent = challenge.theme.accent;
      const material = new THREE.ShaderMaterial({
        vertexShader: CELL_VERTEX,
        fragmentShader: CELL_FRAGMENT,
        uniforms: {
          uTexture: { value: texture },
          uHovered: { value: 0 },
          uTint: { value: new THREE.Vector4(r / 255, g / 255, b / 255, a) },
          uAccent: { value: new THREE.Color().setRGB(accent[0] / 255, accent[1] / 255, accent[2] / 255, THREE.SRGBColorSpace) },
          uThisCenter: { value: this.centers[index] },
          uQuadSize: { value: 1 },
          uAllCenters: { value: this.centers },
          uCellCount: { value: challenges.length },
          uThisCellIndex: { value: index },
          uGap: { value: this.gap },
          uSmoothness: { value: this.smoothness },
          uMaxRadius: { value: this.maxRadius },
          ...this.look,
          uLayerOpacity: { value: 0 },
          ...this.caustics,
        },
        transparent: true,
        depthWrite: false,
        // The tilted layer dips below the floor plane at its far edge; tested against it, the
        // back row of cells was cut off ragged. Draw order alone puts them over the floor.
        depthTest: false,
      });

      const mesh = new THREE.Mesh(this.geometry, material);
      this.meshes.push(mesh);
      this.group.add(mesh);
    });
  }

  /** Signed distance from a point on the layer to cell `index`'s boundary (negative inside). */
  private distance(index: number, point: THREE.Vector2) {
    const toThis = point.distanceTo(this.centers[index]);
    const outer = toThis - this.maxRadius;
    let toOthers: number | null = null;
    for (let i = 0; i < this.meshes.length; i++) {
      if (i === index) continue;
      const other = point.distanceTo(this.centers[i]);
      toOthers = toOthers === null ? other : smin(toOthers, other, this.smoothness);
    }
    if (toOthers === null) return outer;
    const voronoi = (toThis - toOthers) * 0.5 + this.gap * 0.5;
    return smax(voronoi, outer, Math.max(this.smoothness * 0.5, 0.008));
  }

  /** The cell a ray hits, judged by the same shape the shader draws, or -1. */
  cellAt(raycaster: THREE.Raycaster) {
    if (!this.group.visible) return -1;
    for (const hit of raycaster.intersectObjects(this.meshes, false)) {
      const index = this.meshes.findIndex((mesh) => mesh === hit.object);
      const local = this.group.worldToLocal(hit.point.clone());
      if (index >= 0 && this.distance(index, new THREE.Vector2(local.x, local.y)) <= 0) return index;
    }
    return -1;
  }

  /**
   * Lay the cells out for the current view and settings and advance the
   * fades. `ease(rate)` turns a per-frame rate into this frame's share.
   * Returns how much moved, so a still scene knows whether to redraw.
   */
  update(
    active: boolean,
    hovered: number,
    aspect: number,
    elapsed: number,
    settings: ArgoValues,
    ease: (rate: number) => number,
  ) {
    const { cells, layer, cellLook, cellCaustics, rim, camera: view, fog } = settings;
    const before = this.visibility;
    this.visibility += ((active ? 1 : 0) - this.visibility) * ease(active ? cells.reveal : 0.14);
    if (!active && this.visibility < 0.002) {
      this.visibility = 0;
      this.group.visible = false;
      return before;
    }
    this.group.visible = true;
    let moved = Math.abs(this.visibility - before);

    const zoom = this.camera.zoom || 1;
    const worldHeight = view.frustumHeight / zoom;
    const worldWidth = (view.frustumHeight * aspect) / zoom;
    const portrait = aspect < 0.95;
    const count = this.meshes.length;

    const { diameter, points } = layout(
      count,
      worldWidth * (portrait ? cells.fitWidthPortrait : cells.fitWidth),
      worldHeight * (portrait ? cells.fitHeightPortrait : cells.fitHeight),
      cells.spacing,
      portrait,
    );
    const centerX = cells.offsetX;
    const centerY = worldHeight * -0.035 + cells.offsetY;

    this.group.position.set(layer.positionX, layer.positionY, layer.positionZ);
    this.group.rotation.set(
      THREE.MathUtils.degToRad(layer.rotationX),
      THREE.MathUtils.degToRad(layer.rotationY),
      THREE.MathUtils.degToRad(layer.rotationZ),
      "ZYX",
    );
    this.group.scale.set(layer.scaleX, layer.scaleY, 1);

    // The toolbox's cell metrics, converted to layer units.
    this.maxRadius = diameter * 0.58 * (cells.maxRadius / 175);
    this.gap = (cells.gap / 1000) * worldHeight;
    this.smoothness = (cells.smoothness / 1000) * worldHeight;

    const look = this.look;
    look.uBrightness.value = cellLook.brightness;
    look.uContrast.value = cellLook.contrast;
    look.uSaturation.value = cellLook.saturation;
    look.uAmbient.value = cellLook.ambient;
    look.uFogBlend.value = cellLook.fogBlend;
    look.uTintStrength.value = cellLook.tintStrength;
    look.uRimWidth.value = rim.width * diameter;
    look.uRimIntensity.value = rim.intensity;
    look.uHoverGlow.value = rim.hoverGlow;
    look.uEdgeSoftness.value = rim.edgeSoftness * diameter;
    look.uDiscOpacity.value = rim.discOpacity;

    const cu = this.caustics;
    cu.uTime.value = elapsed * cellCaustics.speed;
    cu.uCausticColor.value.set(cellCaustics.color);
    cu.uStretchX.value = cellCaustics.stretchX;
    cu.uStretchY.value = cellCaustics.stretchY;
    cu.uCausticIntensity.value = cellCaustics.enabled ? cellCaustics.intensity : 0;
    cu.uCausticScale.value = cellCaustics.scale;
    cu.uCausticFlow.value = cellCaustics.flow;
    cu.uWaveAmplitude.value = cellCaustics.surfaceAmplitude;
    cu.uWavePacket.value = cellCaustics.pulseAmount;
    cu.uWavePeriod.value = cellCaustics.pulsePeriod;
    cu.uNormalStrength.value = cellCaustics.normalStrength;
    cu.uSeabedDepth.value = cellCaustics.depth;
    cu.uWaterIor.value = cellCaustics.waterIor;
    cu.uSunX.value = cellCaustics.sunX;
    cu.uSunY.value = cellCaustics.sunY;
    cu.uSunSize.value = cellCaustics.sunSize;
    cu.uFocusThreshold.value = cellCaustics.focusThreshold;
    cu.uFocusRange.value = cellCaustics.focusRange;
    cu.uCausticSharpness.value = cellCaustics.sharpness;
    cu.uHaloStrength.value = cellCaustics.haloStrength;
    cu.uAbsorption.value = cellCaustics.absorption;
    cu.uFogEnabled.value = fog.enabled ? 1 : 0;

    const quad = this.maxRadius * 2.3;
    const hoverEase = ease(rim.hoverSpeed);
    this.meshes.forEach((mesh, index) => {
      const [x, y] = points[index];
      this.centers[index].set(x + centerX, y + centerY);
      mesh.position.set(x + centerX, y + centerY, 0);

      const uniforms = mesh.material.uniforms;
      uniforms.uLayerOpacity.value = THREE.MathUtils.clamp(this.visibility * 1.55 - index * cells.stagger, 0, 1);
      uniforms.uCellCount.value = count;
      uniforms.uGap.value = this.gap;
      uniforms.uSmoothness.value = this.smoothness;
      uniforms.uMaxRadius.value = this.maxRadius;

      const target = hovered === index ? 1 : 0;
      const step = (target - this.hover[index]) * hoverEase;
      this.hover[index] += step;
      moved += Math.abs(step);
      uniforms.uHovered.value = this.hover[index];

      const size = quad * (1 + (rim.hoverScale - 1) * this.hover[index]);
      uniforms.uQuadSize.value = size;
      mesh.scale.set(size, size, 1);
    });
    return moved;
  }

  dispose() {
    this.scene.remove(this.group);
    this.geometry.dispose();
    for (const texture of this.textures) texture.dispose();
    for (const mesh of this.meshes) mesh.material.dispose();
  }
}
