import { defineShape } from '../core/define.ts';

const profile = { center: 0, phase: 0, travel: 0, waves: 2, height: 0.3, swell: 0.1, strength: 1 };

// Signed height above the moving waterline, in local band radii. The two
// harmonics drift in opposite directions so the troughs catch up and part.
const waterline = `vec3 waterline(vec2 uv) {
  float a = uv.x * p_waves * 3.141593 + p_phase - p_travel;
  float b = uv.x * p_waves * 5.19 - p_phase * 0.7 + p_travel * 0.63;
  float wave = 0.69 * sin(a) + 0.31 * sin(b);
  float pool = 1.0 - 0.22 * wave + 0.08 * cos(b - a);
  float d = (uv.y - p_center - p_swell * wave) / (p_height * pool);
  return vec3(d, a, b);
}`;

export const sinkingLens = defineShape({
  name: 'sinking-ripple-lens',
  about: 'A line of defocus whose sampling direction rolls with the passing wave.',
  params: profile,
  warp: true, taps: 13, symmetric: true,
  glsl: `${waterline}
vec2 warp(vec2 uv) {
  vec3 w = waterline(uv);
  float envelope = 1.0 - smoothstep(0.18, 1.03, abs(w.x));
  float roll = 0.64 * cos(w.y) + 0.34 * cos(w.z) + 0.42 * sin(w.x * 6.0);
  return vec2(sin(roll), cos(roll)) * (0.036 * p_strength * envelope);
}`,
});

export const sinkingMist = defineShape({
  name: 'sinking-ripple-mist',
  about: 'Diffuse colour in the trough, a scalloped leading lip and a thinner echo behind it.',
  params: { ...profile, strip: 0 },
  glsl: `${waterline}
vec4 shape(vec2 uv) {
  vec3 w = waterline(uv);
  float d = w.x;
  float light = 0.5 + 0.5 * cos(w.y + 0.45 * sin(w.z));
  float body = 1.0 - smoothstep(0.0, 1.0, abs(d));
  if (p_strip < 0.5) {
    vec3 shade = mix(c1, c0, smoothstep(-0.55, 0.38, d));
    return vec4(shade, body * (0.26 + 0.12 * light) * p_strength);
  }
  if (p_strip < 1.5) {
    float lip = d + 0.38 - 0.11 * sin(w.z);
    float gleam = halo(abs(lip), 0.17 + 0.23 * light);
    return vec4(mix(c0, c1, light), gleam * (0.20 + 0.34 * light));
  }
  float wake = d - 0.46 - 0.14 * cos(w.y - w.z);
  float gap = 0.23 + 0.11 * sin(w.z + w.y * 0.5);
  float echo = halo(abs(wake), 0.21) + (0.32 + 0.26 * light) * halo(abs(wake - gap), 0.12);
  return vec4(mix(c0, c1, light), echo * (0.56 - 0.32 * light));
}`,
});
