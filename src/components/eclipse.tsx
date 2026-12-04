"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import fallback from "@/assets/home/eclipse.webp";

const VERTEX = `
attribute vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`;

/*
 * Ali's eclipse, drawn as a relief: a soft red lens with a four-point star
 * pressed into it. `uLight` is the direction the light comes from, so moving the
 * pointer moves the bright side of the corona and the crescent on the star's edge.
 */
const FRAGMENT = `
precision highp float;
uniform vec2 uResolution;
uniform vec2 uLight;
uniform float uOpen;

const vec2 LENS = vec2(0.80, 0.585);
const vec2 STAR = vec2(0.37, 0.255);
// Each concave side of the star is an arc of a circle centred just outside it.
const float ARC_CENTRE = 1.045;

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.x;
  vec2 q = p / LENS;
  float r = length(q);
  vec3 light = normalize(vec3(uLight, 0.6));

  // Lens: dark core, corona brightening towards a blurred rim.
  float dome = sqrt(max(0.0, 1.0 - r * r));
  vec3 normal = normalize(vec3(q * 0.95, dome + 0.2));
  float lit = dot(normal, light) * 0.5 + 0.5;
  float rim = pow(smoothstep(0.1, 1.0, r), 1.9);
  vec3 colour = mix(vec3(0.06, 0.004, 0.004), vec3(0.84, 0.16, 0.11), rim);
  colour = mix(colour, vec3(1.0, 0.44, 0.34), rim * pow(lit, 3.0) * 0.8);
  colour *= mix(0.38, 1.1, lit);
  float body = 1.0 - smoothstep(0.86, 1.05, r);
  float fringe = smoothstep(0.95, 1.01, r) * (1.0 - smoothstep(1.01, 1.08, r));
  colour = colour * body + vec3(0.1, 0.16, 0.6) * fringe * 0.3;

  // Star: a four-point dimple. Negative distance is inside it.
  vec2 size = STAR * mix(0.55, 1.0, uOpen);
  vec2 u = abs(p) / size;
  vec2 toCentre = vec2(ARC_CENTRE) - u;
  float arcRadius = length(vec2(ARC_CENTRE - 1.0, ARC_CENTRE));
  float distance = max(arcRadius - length(toCentre), max(u.x, u.y) - 1.0) * size.y;
  vec2 outward = normalize(sign(p) * toCentre / size);

  float inside = 1.0 - smoothstep(-0.003, 0.003, distance);
  colour *= mix(0.12, 1.0, smoothstep(0.5, 1.9, length(p / size)));
  colour = mix(colour, vec3(0.04, 0.01, 0.008), inside);

  // The edge nearest the light catches it: a crescent along one side of the star.
  float facing = max(dot(outward, normalize(uLight + 1e-4)), 0.0);
  float edge = 1.0 - smoothstep(0.0, 0.013, abs(distance + 0.007));
  float tips = 1.0 - smoothstep(0.55, 1.0, max(u.x, u.y));
  colour += vec3(1.0, 0.93, 0.88) * edge * pow(facing, 1.5) * mix(0.35, 1.3, tips);

  gl_FragColor = vec4(colour * uOpen, 1.0);
}`;

const REST_LIGHT: readonly [number, number] = [-0.62, -0.42];

/** Compiles and links the shader pair. Returns null, with nothing left allocated, if that fails. */
function createProgram(gl: WebGLRenderingContext) {
  const program = gl.createProgram();
  const sources = [
    { type: gl.VERTEX_SHADER, source: VERTEX },
    { type: gl.FRAGMENT_SHADER, source: FRAGMENT },
  ];
  const shaders = sources.map(({ type, source }) => {
    const shader = gl.createShader(type);
    if (shader) {
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    return shader;
  });
  gl.linkProgram(program);
  // Once linked, the program keeps what it needs; the shader objects can go.
  for (const shader of shaders) gl.deleteShader(shader);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

/**
 * Home hero. Renders only when something changes (pointer, resize, the opening
 * ramp), then goes idle, so it costs nothing while the visitor reads or once the
 * hero has scrolled away. Falls back to Ali's original render when WebGL is
 * unavailable or the browser takes the context away.
 */
export function Eclipse({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
    const program = gl && createProgram(gl);
    if (!gl || !program) {
      setFailed(true);
      return;
    }

    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uniforms = {
      resolution: gl.getUniformLocation(program, "uResolution"),
      light: gl.getUniformLocation(program, "uLight"),
      open: gl.getUniformLocation(program, "uOpen"),
    };

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const light = [...REST_LIGHT];
    const target = [...REST_LIGHT];
    const start = performance.now();
    let open = reducedMotion ? 1 : 0;
    let visible = true;
    let stopped = false; // set on cleanup or context loss; nothing may draw after it
    let frame = 0;
    let lastFrame = start;
    let running = false; // true while one frame leads straight into the next

    function draw(now: number) {
      frame = 0;
      // Off screen there is nothing to show. A frame is requested when the hero returns.
      if (!gl || stopped || !visible) {
        running = false;
        return;
      }
      if (open < 1) {
        const t = Math.min((now - start) / 1400, 1);
        open = 1 - (1 - t) ** 3;
      }
      // Time-based easing, so the light trails the pointer the same way at any refresh rate.
      const ease = 1 - Math.exp(-6 * Math.min((now - lastFrame) / 1000, 0.1));
      lastFrame = now;
      light[0] += (target[0] - light[0]) * ease;
      light[1] += (target[1] - light[1]) * ease;
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform2f(uniforms.resolution, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform2f(uniforms.light, light[0], light[1]);
      gl.uniform1f(uniforms.open, open);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const settling = Math.abs(target[0] - light[0]) + Math.abs(target[1] - light[1]) > 0.002;
      running = open < 1 || settling;
      if (running) requestDraw();
    }

    function requestDraw() {
      if (stopped || frame) return;
      // Waking from rest: measure time from now, or the first frame would jump.
      if (!running) lastFrame = performance.now();
      frame = requestAnimationFrame(draw);
    }

    const resize = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio, 2);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      requestDraw();
    });
    resize.observe(canvas);

    const visibility = new IntersectionObserver((entries) => {
      visible = entries.at(-1)?.isIntersecting ?? visible;
      if (visible) requestDraw();
    });
    visibility.observe(canvas);

    // The light sits where the pointer is, relative to the centre of the lens.
    function onPointerMove(event: PointerEvent) {
      if (!canvas || !visible) return;
      const box = canvas.getBoundingClientRect();
      const x = (event.clientX - (box.left + box.width / 2)) / (box.width / 2);
      const y = -(event.clientY - (box.top + box.height / 2)) / (box.width / 2);
      const length = Math.max(Math.hypot(x, y), 1);
      target[0] = x / length;
      target[1] = y / length;
      requestDraw();
    }
    if (!reducedMotion) window.addEventListener("pointermove", onPointerMove, { passive: true });

    function stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      visibility.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      canvas?.removeEventListener("webglcontextlost", onContextLost);
    }

    // If the browser takes the context away, show the still instead of a blank canvas.
    function onContextLost() {
      stop();
      setFailed(true);
    }
    canvas.addEventListener("webglcontextlost", onContextLost);

    return () => {
      stop();
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, []);

  return (
    <div className={className} aria-hidden="true">
      {failed ? (
        <Image src={fallback} alt="" preload sizes="(min-width: 768px) 640px, 90vw" className="h-full w-full object-contain" />
      ) : (
        <canvas ref={canvasRef} className="block h-full w-full" />
      )}
    </div>
  );
}
