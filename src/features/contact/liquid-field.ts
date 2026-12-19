import {
  ClampToEdgeWrapping,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import type { Quality } from "@/lib/render/device";
import { LIQUID_FIELD_FRAGMENT, LIQUID_FIELD_VERTEX } from "./earth-shaders";

/** What a snapshot of the field was drawn with. */
export type LiquidParams = { frequency: number; speed: number; complexity: number; time: number };

const same = (a: LiquidParams, b: LiquidParams) =>
  a.frequency === b.frequency && a.speed === b.speed && a.complexity === b.complexity && a.time === b.time;

/** A snapshot is drawn over this many frames, one strip per frame. */
const STRIPS = 10;

/**
 * The liquid warp as a texture the earth and cloud materials look up.
 *
 * The field is expensive, slow-moving and the same for both materials, so
 * instead of every pixel recomputing it every frame, snapshots of the whole
 * sphere are drawn a strip per frame and the materials blend from one
 * snapshot to the next. The cost no longer grows with the screen.
 */
export function createLiquidField(renderer: WebGLRenderer, quality: Quality) {
  const width = quality === "high" ? 2048 : 1024;
  const height = width / 2;
  const precise = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float");
  const createTarget = () =>
    new WebGLRenderTarget(width, height, {
      type: precise ? HalfFloatType : UnsignedByteType,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      // Longitude wraps; the poles do not.
      wrapS: RepeatWrapping,
      wrapT: ClampToEdgeWrapping,
      depthBuffer: false,
    });
  /** What the materials blend from, what they blend to, and the snapshot being drawn. */
  let [older, newer, building] = [createTarget(), createTarget(), createTarget()];
  let olderParams: LiquidParams | null = null;
  let newerParams: LiquidParams | null = null;
  let buildingParams: LiquidParams | null = null;
  let strip = 0;

  const pass = {
    uLiquidTextureFrequency: { value: 1 },
    uLiquidTextureSpeed: { value: 0 },
    uLiquidTextureComplexity: { value: 1 },
    uLiquidTextureTime: { value: 0 },
  };
  const material = new ShaderMaterial({
    uniforms: pass,
    vertexShader: LIQUID_FIELD_VERTEX,
    fragmentShader: LIQUID_FIELD_FRAGMENT,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new Scene();
  scene.add(quad);
  const camera = new OrthographicCamera();

  /** For the earth and cloud materials (see LIQUID_LOOKUP). */
  const uniforms = {
    tLiquidFieldA: { value: older.texture },
    tLiquidFieldB: { value: newer.texture },
    uLiquidFieldMix: { value: 0 },
  };

  function draw(target: WebGLRenderTarget, params: LiquidParams, fromStrip: number, toStrip: number) {
    pass.uLiquidTextureFrequency.value = params.frequency;
    pass.uLiquidTextureSpeed.value = params.speed;
    pass.uLiquidTextureComplexity.value = params.complexity;
    pass.uLiquidTextureTime.value = params.time;
    const top = Math.round((fromStrip * height) / STRIPS);
    const bottom = Math.round((toStrip * height) / STRIPS);
    target.scissorTest = true;
    target.scissor.set(0, top, width, bottom - top);
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.autoClear = autoClear;
  }

  return {
    uniforms,
    /**
     * Call once per frame, before drawing the globe, with the field as it
     * should be now. Returns whether what the materials see has changed.
     */
    update(now: LiquidParams) {
      if (!olderParams || !newerParams) {
        draw(older, now, 0, STRIPS);
        draw(newer, now, 0, STRIPS);
        olderParams = newerParams = now;
        return true;
      }
      if (!buildingParams) {
        // Both snapshots already show exactly this field (motion is paused): nothing to draw.
        if (same(olderParams, now) && same(newerParams, now)) return false;
        buildingParams = now;
        strip = 0;
      }
      draw(building, buildingParams, strip, strip + 1);
      strip++;
      uniforms.uLiquidFieldMix.value = strip / STRIPS;
      if (strip === STRIPS) {
        // The blend has arrived at `newer` just as the next snapshot is finished.
        [older, newer, building] = [newer, building, older];
        olderParams = newerParams;
        newerParams = buildingParams;
        buildingParams = null;
        uniforms.tLiquidFieldA.value = older.texture;
        uniforms.tLiquidFieldB.value = newer.texture;
        uniforms.uLiquidFieldMix.value = 0;
      }
      return true;
    },
    dispose() {
      for (const target of [older, newer, building]) target.dispose();
      quad.geometry.dispose();
      material.dispose();
    },
  };
}
