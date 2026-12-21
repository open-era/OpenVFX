import { defineShape } from '../core/define.ts';

// A short chord of a shrinking orbit. The inward bias keeps the samples off
// the clamped border as the shutter sweeps along each side of the picture.
export const turningShutter = defineShape({
  name: 'turning-shutter',
  about: 'Smear the periphery along the local direction of rotation, leaving a sharp eye.',
  params: { reach: 0.45, sweep: 0.16, phase: 0 },
  warp: true, taps: 16,
  glsl: `vec2 warp(vec2 uv) {
  float r = length(uv);
  float rim = smoothstep(1.0 - p_reach, 1.06, r);
  vec2 q = uv * vec2(ASPECT, 1.0);
  float angle = p_sweep * rim * (0.9 + 0.1 * cos(3.0 * atan(uv.y, uv.x + 0.00001) - p_phase));
  vec2 turn = vec2(q.y, -q.x) * sin(angle) + q * (cos(angle) - 1.0 - 0.24 * angle);
  return turn * 0.5;
}`,
});

export const softOrbit = defineShape({
  name: 'soft-orbit',
  about: 'Overlapping fans of defocused colour following the rotating shutter.',
  params: { reach: 0.45, phase: 0, twist: 1.4, blur: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float t = (r - 1.0 + p_reach) / p_reach;
  float a = atan(uv.y, uv.x + 0.00001) - p_phase + t * p_twist;
  float fan = 0.5 + 0.5 * sin(3.0 * a + 0.65 * sin(a + 0.5));
  float wake = 0.5 + 0.5 * cos(7.0 * a - t * 2.0);
  float haze = smoothstep(0.0, 1.28, t) * (0.26 + 0.49 * fan + 0.25 * wake);
  vec3 tint = mix(mix(c1, c0, fan), c2, 0.52 * wake);
  return vec4(tint, haze * (0.48 + 0.88 * p_blur));
}`,
});

export const shutterTrails = defineShape({
  name: 'shutter-trails',
  about: 'Tapered spiral light trails dragged out by the passing lens.',
  params: { reach: 0.45, phase: 0, twist: 1.4, blur: 0.16, count: 5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float t = (r - 1.0 + p_reach) / p_reach;
  float a = atan(uv.y, uv.x + 0.00001) - p_phase;
  float arc = a + p_twist * (1.32 * t / (1.0 + 0.73 * max(t, 0.0))) + 0.09 * sin(3.0 * a + t);
  float ridge = abs(sin(0.5 * p_count * arc));
  float head = 0.5 + 0.5 * cos(3.0 * a - 3.6 * t);
  float width = (0.12 + 1.15 * p_blur) * (0.6 + head);
  float footprint = min(0.46, PIXEL * p_count * p_twist * 0.42 / p_reach);
  float spread = max(width, footprint);
  float trail = 0.64 * halo(ridge, spread) + 0.36 * halo(ridge, 2.1 * spread);
  float mask = smoothstep(0.04, 0.89, t) * (1.0 - smoothstep(1.0, 1.65, t));
  vec3 tint = mix(mix(c1, c0, head), c2, 0.48 * trail);
  return vec4(tint, trail * mask * (0.26 + 0.74 * head));
}`,
});
