import * as THREE from "three";
import type { ArgoValues } from "../settings";

/**
 * The uniforms behind `CAUSTIC_GLSL` and the floor's fog. The sea floor and
 * the hull share one set; the challenge cells keep their own.
 */
export const createCausticUniforms = () => ({
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uTopColor: { value: new THREE.Color() },
  uBottomColor: { value: new THREE.Color() },
  uCausticColor: { value: new THREE.Color() },
  uFogColor: { value: new THREE.Color() },
  uStretchX: { value: 1 },
  uStretchY: { value: 1 },
  uCausticIntensity: { value: 1 },
  uCausticScale: { value: 1 },
  uCausticFlow: { value: 1 },
  uWaveAmplitude: { value: 1 },
  uWavePacket: { value: 0.4 },
  uWavePeriod: { value: 10 },
  uNormalStrength: { value: 1.5 },
  uSeabedDepth: { value: 2.8 },
  uWaterIor: { value: 1.333 },
  uSunX: { value: -0.16 },
  uSunY: { value: 0.11 },
  uSunSize: { value: 0.53 },
  uFocusThreshold: { value: 1.15 },
  uFocusRange: { value: 1.5 },
  uCausticSharpness: { value: 2 },
  uHaloStrength: { value: 0.1 },
  uAbsorption: { value: 0.25 },
  uFogEnabled: { value: 1 },
  uFogDensity: { value: 0.2 },
  uFogScattering: { value: 0.3 },
  uFogAnisotropy: { value: 0.4 },
  uFogDepthFalloff: { value: 0.7 },
  uFogNoiseScale: { value: 1.3 },
  uFogNoiseSpeed: { value: 0.18 },
});

export type CausticUniforms = ReturnType<typeof createCausticUniforms>;

/** Copy the world's colours, caustics and fog from the toolbox into the shared uniforms. */
export function applyWorldUniforms(uniforms: CausticUniforms, elapsed: number, { colors, caustics: c, fog }: ArgoValues) {
  uniforms.uTime.value = elapsed * c.speed;
  uniforms.uTopColor.value.set(colors.bgTop);
  uniforms.uBottomColor.value.set(colors.bgBottom);
  uniforms.uCausticColor.value.set(colors.causticColor);
  uniforms.uFogColor.value.set(colors.fogColor);
  uniforms.uStretchX.value = c.stretchX;
  uniforms.uStretchY.value = c.stretchY;
  uniforms.uCausticIntensity.value = c.enabled ? c.intensity : 0;
  uniforms.uCausticScale.value = c.scale;
  uniforms.uCausticFlow.value = c.flow;
  uniforms.uWaveAmplitude.value = c.surfaceAmplitude;
  uniforms.uWavePacket.value = c.pulseAmount;
  uniforms.uWavePeriod.value = c.pulsePeriod;
  uniforms.uNormalStrength.value = c.normalStrength;
  uniforms.uSeabedDepth.value = c.seabedDepth;
  uniforms.uWaterIor.value = c.waterIor;
  uniforms.uSunX.value = c.sunX;
  uniforms.uSunY.value = c.sunY;
  uniforms.uSunSize.value = c.sunSize;
  uniforms.uFocusThreshold.value = c.focusThreshold;
  uniforms.uFocusRange.value = c.focusRange;
  uniforms.uCausticSharpness.value = c.sharpness;
  uniforms.uHaloStrength.value = c.haloStrength;
  uniforms.uAbsorption.value = c.absorption;
  uniforms.uFogEnabled.value = fog.enabled ? 1 : 0;
  uniforms.uFogDensity.value = fog.density;
  uniforms.uFogScattering.value = fog.scattering;
  uniforms.uFogAnisotropy.value = fog.anisotropy;
  uniforms.uFogDepthFalloff.value = fog.depthFalloff;
  uniforms.uFogNoiseScale.value = fog.noiseScale;
  uniforms.uFogNoiseSpeed.value = fog.noiseSpeed;
}
