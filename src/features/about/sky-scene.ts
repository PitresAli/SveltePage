import { getDevice } from "@/lib/render/device";
import type { Tick } from "@/lib/render/ticker";
import type { Scene } from "@/lib/render/use-scene";
import { renderSettings } from "@/lib/toolbox/shared";
import { aboutSettings, skyImages } from "./settings";

const VERTEX = `#version 300 es
in vec2 a_position;
void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
}`;

// His skybox shader, unchanged: an equirectangular panorama seen through a
// camera with lens distortion, the view direction warped by drifting noise.
const FRAGMENT = `#version 300 es
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform sampler2D u_panorama;
uniform float u_rotY;
uniform float u_rotX;
uniform float u_rotZ;
uniform float u_fov;
uniform float u_lensDistortion;

uniform float u_liquidFilter;
uniform float u_liquidStrength;
uniform float u_liquidScale;
uniform float u_liquidSpeed;
uniform float u_liquidComplexity;
uniform int   u_fbmOctaves;
uniform float u_allowComplexity;

out vec4 fragColor;

const float PI = 3.14159265359;
const float TWO_PI = 6.28318530718;

float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
}

float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
            mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
        mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
            mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
        f.z
    );
}

// Octave count is a uniform so quality can drop without a shader rebuild.
// The loop bound stays constant for the compiler; the break does the work.
float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    float freq = 1.0;
    for (int i = 0; i < 5; i++) {
        if (i >= u_fbmOctaves) break;
        v += a * noise(p * freq);
        freq *= 2.0;
        a *= 0.5;
    }
    return v;
}

void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;

    float f = 1.0;
    if (u_lensDistortion != 0.0) {
        float r2 = dot(uv, uv);
        f += r2 * u_lensDistortion;
    }
    uv *= f;

    vec3 rd = normalize(vec3(uv.x / u_fov, uv.y / u_fov, 1.0));

    float cx = cos(u_rotX); float sx = sin(u_rotX);
    rd = vec3(rd.x, cx*rd.y - sx*rd.z, sx*rd.y + cx*rd.z);

    float cy = cos(u_rotY); float sy = sin(u_rotY);
    rd = vec3(cy*rd.x + sy*rd.z, rd.y, -sy*rd.x + cy*rd.z);

    float cz = cos(u_rotZ); float sz = sin(u_rotZ);
    rd = vec3(cz*rd.x - sz*rd.y, sz*rd.x + cz*rd.y, rd.z);

    if (u_liquidFilter > 0.5) {
        vec3 n_rd = rd * u_liquidScale;
        float n1 = fbm(n_rd + u_time * u_liquidSpeed * 0.5);
        float n2 = fbm(n_rd - u_time * u_liquidSpeed * 0.3 + vec3(100.0));
        float n3 = fbm(n_rd + u_time * u_liquidSpeed * 0.2 + vec3(-50.0));
        vec3 warp = vec3(n1, n2, n3) * 2.0 - 1.0;

        // Second warp pass triples fbm cost — first thing dropped when slow.
        if (u_allowComplexity > 0.5 && u_liquidComplexity > 1.0) {
            float n4 = fbm(n_rd + warp * u_liquidComplexity);
            float n5 = fbm(n_rd - warp * u_liquidComplexity + vec3(100.0));
            float n6 = fbm(n_rd + warp * u_liquidComplexity + vec3(-50.0));
            warp += vec3(n4, n5, n6) * 2.0 - 1.0;
        }
        rd = normalize(rd + warp * u_liquidStrength * 0.5);
    }

    float phi = atan(rd.z, rd.x);
    float theta = asin(rd.y);

    vec2 panoUV = vec2(phi / TWO_PI + 0.5, theta / PI + 0.5);
    fragColor = texture(u_panorama, panoUV);
}`;

const UNIFORMS = [
  "u_resolution",
  "u_time",
  "u_panorama",
  "u_rotY",
  "u_rotX",
  "u_rotZ",
  "u_fov",
  "u_lensDistortion",
  "u_liquidFilter",
  "u_liquidStrength",
  "u_liquidScale",
  "u_liquidSpeed",
  "u_liquidComplexity",
  "u_fbmOctaves",
  "u_allowComplexity",
] as const;

/**
 * Quality ladder. The governor only ever steps down: stepping back up invites
 * oscillation, and a stable lower tier beats a stuttering high one. Tier 0 is
 * full, tier 3 is the cheapest that still shows the panorama.
 */
const TIERS = [
  { octaves: 5, complexity: true, scale: 1.0 },
  { octaves: 4, complexity: true, scale: 0.85 },
  { octaves: 3, complexity: false, scale: 0.7 },
  { octaves: 2, complexity: false, scale: 0.55 },
] as const;

function startingTier() {
  const device = getDevice();
  if (device.quality === "high") return 0;
  if (device.quality === "medium") return 1;
  // A capable phone keeps the tier it always had; a weak device, or "low" picked in the toolbox, drops one more.
  return device.isLowEnd || renderSettings.get().render.quality === "low" ? 2 : 1;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Could not create a shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(`Skybox shader: ${gl.getShaderInfoLog(shader) ?? "compile failed"}`);
  }
  return shader;
}

export type SkyScene = Scene & {
  /** Turn the view by a pointer movement, in CSS pixels. */
  look(dx: number, dy: number): void;
};

/**
 * The about page's sky: one full-screen quad that looks around inside a
 * pre-rendered cloud panorama. Rejects when WebGL2 or the panorama is not
 * available, and the page shows its still instead.
 */
export async function createSkyScene(canvas: HTMLCanvasElement, signal: AbortSignal): Promise<SkyScene> {
  const context = canvas.getContext("webgl2", {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    // Only a hint, but on hybrid-GPU laptops it picks the discrete chip over a struggling integrated one.
    powerPreference: "high-performance",
  });
  if (!context) throw new Error("WebGL2 is unavailable");
  const gl = context;

  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`Skybox shader: ${gl.getProgramInfoLog(program) ?? "link failed"}`);
  }
  gl.useProgram(program);
  const uniform = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]));

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const panorama = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, panorama);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  // No mipmaps: they seam at the equirect wraparound.
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  // The sky is drawn small (his "resolution" is a quarter) into this buffer and
  // stretched onto the canvas, which keeps the canvas itself at the size the
  // shared sizing code gave it.
  const target = gl.createFramebuffer();
  const colour = gl.createRenderbuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.bindRenderbuffer(gl.RENDERBUFFER, colour);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, colour);
  const maxTargetSize: number = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
  const maxTextureSize: number = gl.getParameter(gl.MAX_TEXTURE_SIZE);

  let disposed = false;
  let width = 1;
  let height = 1;
  let targetWidth = 0;
  let targetHeight = 0;
  let needsDraw = true;
  let seen = aboutSettings.get();

  // The view drifts and is dragged away from the toolbox's values; the settings themselves are never written per frame.
  let yawOffset = 0;
  let pitchOffset = 0;
  let lens = seen.lens.enabled ? 0 : seen.lens.amount;
  let lensTimer = 0;
  let introTime = 0;
  let introFinished = false;
  let time = 0;
  let lastElapsed: number | null = null;

  // Frame-time average. Raw deltas are far too noisy to act on: one GC pause would drop a tier.
  let frameAverage = 16.7;
  let slowFrames = 0;
  let stepsDown = 0;

  let requestedUrl = "";

  async function load(url: string) {
    requestedUrl = url;
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`Panorama: ${response.status} ${response.statusText}`);
    // Decodes off the main thread; inline, a panorama this size stalls the page.
    const bitmap = await createImageBitmap(await response.blob());
    if (!disposed && url === requestedUrl) {
      gl.bindTexture(gl.TEXTURE_2D, panorama);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
      needsDraw = true;
    }
    bitmap.close();
  }

  function panoramaUrl(tier: number) {
    const choice = aboutSettings.get().performance.panorama;
    const device = getDevice();
    // Video memory is set by dimensions, so the small panorama is what keeps integrated graphics alive.
    const small =
      choice === "2k" ||
      maxTextureSize < 4096 ||
      (choice === "auto" && (device.isLowEnd || device.isMobile || tier >= 2));
    return small ? skyImages.low : skyImages.high;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    gl.deleteTexture(panorama);
    gl.deleteFramebuffer(target);
    gl.deleteRenderbuffer(colour);
    gl.deleteProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    gl.deleteBuffer(quad);
    gl.deleteVertexArray(vao);
    // Give the context back once the canvas has really left the page. A page
    // that is only hidden keeps its canvas and gets a new scene on it later,
    // and a lost context could not be used again.
    setTimeout(() => {
      if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
    });
  }

  function draw(tier: number) {
    const settings = aboutSettings.get();
    const wanted = settings.performance.resolution * TIERS[tier].scale;
    const scale = Math.min(wanted, maxTargetSize / Math.max(width, height));
    const drawWidth = Math.max(1, Math.floor(width * scale));
    const drawHeight = Math.max(1, Math.floor(height * scale));
    if (drawWidth !== targetWidth || drawHeight !== targetHeight) {
      targetWidth = drawWidth;
      targetHeight = drawHeight;
      gl.bindRenderbuffer(gl.RENDERBUFFER, colour);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, drawWidth, drawHeight);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, drawWidth, drawHeight);
    gl.useProgram(program);
    gl.uniform2f(uniform.u_resolution, drawWidth, drawHeight);
    gl.uniform1f(uniform.u_time, time);
    gl.uniform1f(uniform.u_rotY, settings.view.yaw + yawOffset);
    gl.uniform1f(uniform.u_rotX, settings.view.pitch + pitchOffset);
    gl.uniform1f(uniform.u_rotZ, settings.view.roll);
    gl.uniform1f(uniform.u_fov, settings.view.fov);
    gl.uniform1f(uniform.u_lensDistortion, settings.lens.enabled ? lens : 0);
    gl.uniform1f(uniform.u_liquidFilter, settings.liquid.enabled ? 1 : 0);
    gl.uniform1f(uniform.u_liquidStrength, settings.liquid.strength);
    gl.uniform1f(uniform.u_liquidScale, settings.liquid.scale);
    gl.uniform1f(uniform.u_liquidSpeed, settings.liquid.speed);
    gl.uniform1f(uniform.u_liquidComplexity, settings.liquid.complexity);
    gl.uniform1i(uniform.u_fbmOctaves, Math.min(TIERS[tier].octaves, settings.liquid.octaves));
    gl.uniform1f(uniform.u_allowComplexity, TIERS[tier].complexity ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, panorama);
    gl.uniform1i(uniform.u_panorama, 0);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, drawWidth, drawHeight, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
  }

  /** Move the lens: a single ease-in when the page opens, then (if animated) a slow breathe between min and max. */
  function animateLens(dt: number, still: boolean) {
    const settings = aboutSettings.get().lens;
    if (!introFinished) {
      introTime += dt;
      // With motion off the intro is skipped and the lens rests where it would have ended.
      if (!still && introTime < settings.intro) {
        const ease = (1 - Math.cos((introTime / settings.intro) * Math.PI)) / 2;
        lens = ease * settings.max;
      } else {
        introFinished = true;
        needsDraw = true;
        lens = settings.max;
        lensTimer = Math.max(0, settings.hold) + Math.max(0.01, settings.transition);
      }
    } else if (settings.animate) {
      const hold = Math.max(0, settings.hold);
      const transition = Math.max(0.01, settings.transition);
      lensTimer = (lensTimer + dt) % (2 * hold + 2 * transition);

      let t: number;
      if (lensTimer < hold) t = 0;
      else if (lensTimer < hold + transition) t = (Math.sin(((lensTimer - hold) / transition - 0.5) * Math.PI) + 1) / 2;
      else if (lensTimer < 2 * hold + transition) t = 1;
      else t = 1 - (Math.sin(((lensTimer - (2 * hold + transition)) / transition - 0.5) * Math.PI) + 1) / 2;

      lens = settings.min + t * (settings.max - settings.min);
    }
  }

  try {
    await load(panoramaUrl(startingTier()));
  } catch (error) {
    dispose();
    throw error;
  }

  return {
    resize(nextWidth, nextHeight) {
      width = nextWidth;
      height = nextHeight;
      needsDraw = true;
    },

    frame(tick: Tick) {
      const settings = aboutSettings.get();

      // Governor: sustained slow frames step the quality down. 40 ms is about
      // 25 fps, far short of the GPU watchdog, so it reacts long before a reset.
      frameAverage = frameAverage * 0.9 + tick.delta * 0.1;
      if (frameAverage <= 40) slowFrames = 0;
      else if (++slowFrames > 90) {
        slowFrames = 0;
        frameAverage = 16.7;
        if (startingTier() + stepsDown < TIERS.length - 1) {
          stepsDown++;
          needsDraw = true;
        }
      }
      const tier = Math.min(TIERS.length - 1, startingTier() + stepsDown);

      // The ambient clock stops when motion is off, and everything that drifts follows it.
      const dt = Math.min(Math.max(tick.elapsed - (lastElapsed ?? tick.elapsed), 0), 100) / 1000;
      lastElapsed = tick.elapsed;
      time += dt;

      if (settings !== seen) {
        // Moving the Amount slider sets the lens by hand until the animation next moves it.
        if (settings.lens.amount !== seen.lens.amount) lens = settings.lens.amount;
        seen = settings;
        needsDraw = true;
      }

      const lensMoving = settings.lens.enabled && (!introFinished || settings.lens.animate);
      if (settings.rotate.yaw) yawOffset = (yawOffset + settings.rotate.yawSpeed * dt) % 6.283185;
      if (settings.rotate.pitch) pitchOffset = (pitchOffset + settings.rotate.pitchSpeed * dt) % 6.283185;
      if (lensMoving) animateLens(dt, tick.still);

      // A lower tier or another toolbox choice may want the other panorama. The current one stays up if it fails.
      const url = panoramaUrl(tier);
      if (url !== requestedUrl) load(url).catch(() => {});

      // A still sky draws once and then leaves the GPU alone until something changes.
      const animated = dt > 0 && (settings.rotate.yaw || settings.rotate.pitch || lensMoving || settings.liquid.enabled);
      if (!animated && !needsDraw) return;
      needsDraw = false;
      draw(tier);
    },

    look(dx, dy) {
      const { pitch, drag } = aboutSettings.get().view;
      yawOffset += dx * drag;
      pitchOffset = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch + pitchOffset + dy * drag)) - pitch;
      needsDraw = true;
    },

    dispose,
  };
}
