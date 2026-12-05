import { fitCanvas, watchVisibility } from "@/lib/render/canvas";
import { getDevice } from "@/lib/render/device";
import { type Tick, ticker } from "@/lib/render/ticker";
import {
  BLUR_PASSES,
  createBlurState,
  isBlurSettled,
  isBlurSuspended,
  renderGlassBlur,
  resolveBlurRadius,
  setupBlurPasses,
  snapBlur,
} from "@/lib/webgl/glass-blur";
import { MultiPassRenderer } from "@/lib/webgl/multi-pass-renderer";
import { mainFragmentShader, vertexShader } from "@/lib/webgl/shaders";
import { argoSettings } from "./settings";

/**
 * The build log's circular liquid-glass thumbnails. Every thumbnail is drawn
 * by one hidden WebGL canvas and copied to its own 2D canvas, so the log can
 * grow to any length without running into the browser's limit on WebGL
 * contexts. A thumbnail only draws while something about it is changing.
 */

const FRAME_MS = 1000 / 60;
const QUALITY = { low: 1, medium: 2, high: 3 } as const;

type Shared = {
  canvas: HTMLCanvasElement;
  renderer: MultiPassRenderer;
  /** A 1×1 transparent stand-in for the "previous image" the shader can crossfade from. */
  blank: WebGLTexture;
  users: number;
  lost: boolean;
};

let shared: Shared | null = null;
let nextId = 0;

function acquire(): Shared | null {
  if (shared) {
    shared.users += 1;
    return shared;
  }
  const canvas = document.createElement("canvas");
  const renderer = MultiPassRenderer.create(canvas);
  if (!renderer) return null;
  const { gl } = renderer;
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  setupBlurPasses(renderer);
  const main = renderer.addPass("main", vertexShader, mainFragmentShader, true);
  if (!main.program) {
    renderer.dispose();
    return null;
  }
  const blank = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, blank);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const created: Shared = { canvas, renderer, blank, users: 1, lost: false };
  canvas.addEventListener("webglcontextlost", () => (created.lost = true));
  shared = created;
  return created;
}

function release(instance: Shared) {
  instance.users -= 1;
  if (instance.users > 0) return;
  instance.renderer.gl.deleteTexture(instance.blank);
  instance.renderer.dispose();
  if (shared === instance) shared = null;
}

/**
 * Draw `src` as liquid glass on `target` (a plain canvas) until the returned
 * handle is disposed. Returns null when WebGL is unavailable, so the caller
 * can show the plain image instead; `onLost` reports the same later on.
 */
export function mountGlassThumb(target: HTMLCanvasElement, src: string, onLost: () => void) {
  const context = target.getContext("2d");
  const acquired = context && acquire();
  if (!context || !acquired) return null;
  const instance: Shared = acquired;
  const output: CanvasRenderingContext2D = context;
  const { renderer, canvas } = instance;
  const { gl } = renderer;
  const id = `argo-glass-${nextId++}`;
  const texture = gl.createTexture();
  const blur = createBlurState();
  const textureSize: [number, number] = [1, 1];
  let loaded = false;
  let visible = false;
  let disposed = false;
  let hovered = false;
  let hover = 0;
  let transition = 0;

  function draw({ delta, elapsed }: Tick) {
    if (instance.lost) {
      onLost();
      return false;
    }
    const { glass, log } = argoSettings.get();
    const quality = getDevice().quality;
    const frames = delta / FRAME_MS;
    const ease = (rate: number) => 1 - (1 - rate) ** frames;
    const hoverTarget = hovered ? 1 : 0;
    hover += (hoverTarget - hover) * ease(0.05);
    transition += (1 - transition) * ease(0.06);

    const { width, height } = target;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    renderer.resize(width, height, isBlurSuspended(quality) ? BLUR_PASSES : undefined);
    const resolution = [width, height] as const;
    const blurRadius = resolveBlurRadius(glass.blurRadius, quality);
    const blurred = renderGlassBlur(renderer, blur, texture, resolution, blurRadius, 1, quality);

    const main = renderer.getPass("main");
    gl.useProgram(main.program);
    main.setUniform("u_texture", texture, 0);
    main.setUniform("u_textureOld", instance.blank, 1);
    main.setUniform("u_blurred", blurred, 2);
    main.setUniform("u_resolution", resolution);
    main.setUniform("u_time", elapsed / 1000);
    main.setUniform("u_hovered", hover);
    main.setUniform("u_highlight", log.highlight);
    main.setUniform("u_transition", transition);
    main.setUniform("u_imageMix", 1);
    main.setUniform("u_hasOld", 0);
    main.setUniform("u_textureSize", textureSize);
    main.setUniform("u_textureSizeOld", textureSize);
    main.setUniform("u_maskRadius", 0.5);
    main.setUniform("u_refThickness", glass.refThickness);
    main.setUniform("u_refFactor", glass.refFactor);
    main.setUniform("u_dispersionR", glass.dispersionR);
    main.setUniform("u_dispersionG", glass.dispersionG);
    main.setUniform("u_dispersionB", glass.dispersionB);
    main.setUniform("u_baseDispersion", glass.baseDispersion);
    main.setUniform("u_hoverDispersion", glass.hoverDispersion);
    main.setUniform("u_fresnelRange", 30);
    main.setUniform("u_fresnelHardness", 0.2);
    main.setUniform("u_fresnelFactor", glass.fresnelFactor);
    main.setUniform("u_glareAngle", 0);
    main.setUniform("u_glareFactor", glass.glareFactor);
    main.setUniform("u_glareConvergence", 0.5);
    main.setUniform("u_glareRange", 40);
    main.setUniform("u_glareHardness", 0.15);
    main.setUniform("u_shineStrength", glass.shineStrength);
    main.setUniform("u_lightingIntensity", 0.42);
    main.setUniform("u_tint", [1, 1, 1, 0]);
    main.setUniform("u_imageTransform", [1, 0, 0]);
    main.setUniform("u_imageTransformOld", [1, 0, 0]);
    main.setUniform("u_transparentBg", 0);
    main.setUniform("u_quality", QUALITY[quality]);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    main.render();
    output.clearRect(0, 0, width, height);
    output.drawImage(canvas, 0, 0);

    // Once everything has settled, stop until something wakes this thumbnail again.
    if (Math.abs(hover - hoverTarget) < 0.001 && 1 - transition < 0.001 && isBlurSettled(blur, blurRadius)) {
      hover = hoverTarget;
      transition = 1;
      snapBlur(blur, blurRadius);
      return false;
    }
  }

  function wake() {
    if (!disposed && loaded && visible && !ticker.has(id)) ticker.add(id, draw);
  }

  const image = new Image();
  image.crossOrigin = "anonymous";
  image.onload = () => {
    if (disposed || instance.lost) return;
    textureSize[0] = image.naturalWidth;
    textureSize[1] = image.naturalHeight;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    loaded = true;
    wake();
  };
  image.onerror = onLost;
  image.src = src;

  const stopFitting = fitCanvas(target, wake);
  const stopWatching = watchVisibility(target, (next) => {
    visible = next;
    wake();
  });
  const stopSettings = argoSettings.subscribe(wake);

  return {
    setHovered(next: boolean) {
      hovered = next;
      wake();
    },
    dispose() {
      disposed = true;
      ticker.remove(id);
      stopFitting();
      stopWatching();
      stopSettings();
      image.onload = null;
      image.onerror = null;
      if (!instance.lost) gl.deleteTexture(texture);
      release(instance);
    },
  };
}
