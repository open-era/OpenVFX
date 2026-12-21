import { defineShape } from '../core/define.ts';

// Sample latitude on the visible hemisphere, so the weather belts turn away at the limb.
export const polarGlobe = defineShape({
  name: 'polar-globe',
  about: 'A sidelit gas giant with cloud belts curving away around a tilted pole.',
  params: { phase: 0, turn: 0, bands: 5, tilt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float cs = cos(p_tilt), sn = sin(p_tilt);
  vec2 q = vec2(uv.x * cs + uv.y * sn, uv.y * cs - uv.x * sn) * 1.08;
  float d = length(uv) - 1.0 / 1.08;
  float z = sqrt(max(0.0, 1.0 - dot(q, q)));
  float lat = 0.954 * q.y + 0.3 * z;
  float drift = q.x * cos(p_turn) + z * sin(p_turn);
  float shear = vnoise(vec2(3.0 * drift + p_phase, lat * 8.0));
  float belt = (lat + 0.065 * shear) * p_bands * 3.14 + p_phase;
  float cloud = 0.5 + 0.32 * sin(belt) + 0.18 * sin(belt * 2.1 + 3.0 * shear);
  float sun = -0.62 * q.x + 0.72 * q.y + 0.31 * z;
  float day = smoothstep(-0.22, 0.76, sun);
  float rim = pow(1.0 - z, 3.0);
  if (EDGE < 0.2) {
    day = 0.32 * step(0.0, sun) + 0.68 * step(0.44, sun);
    cloud = 0.65 * step(0.45, cloud) + 0.35 * step(0.78, cloud);
  }
  vec3 gas = mix(c0, c1, 0.12 + 0.65 * cloud);
  vec3 rgb = gas * (0.32 + 0.68 * day);
  rgb = mix(rgb, c2, day * (0.28 * smoothstep(0.69, 0.92, cloud) + 0.6 * rim));
  return vec4(inked(rgb, d), fillw(d, 0.12));
}`,
});

export const polarVeil = defineShape({
  name: 'polar-veil',
  about: 'A backlit polar atmosphere with waves that travel along a spherical limb.',
  params: { phase: 0, time: 0, span: 1, height: 0.31, wobble: 0.1, folds: 5, tilt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float cs = cos(p_tilt), sn = sin(p_tilt);
  vec2 q = vec2(uv.x * cs + uv.y * sn, uv.y * cs - uv.x * sn) * 1.7;
  float a = atan(q.x, max(q.y, 0.001));
  float t = p_time;
  float s = a - p_wobble * sin(t + p_phase);
  float cap = 1.0 - smoothstep(p_span * 0.38, p_span, abs(s));
  float w = s * p_folds + p_phase;
  float wave = 0.8 * sin(w + 2.0 * t) + 0.2 * sin(2.1 * w - 3.0 * t);
  float h = length(q) - 1.0;
  float lace = vnoise(vec2(9.0 * s + 0.65 * sin(t), 6.0 * h + cos(t) + p_phase));
  float top = cap * (p_height * (0.86 + 0.3 * lace) + p_wobble * wave);
  float base = cap * (-0.14 + 0.026 * wave);
  float f = clamp((h - base) / max(0.01, top - base), 0.0, 1.0);
  float edge = max(max(base - h, h - top), max(abs(s) - p_span, 0.1 - q.y));
  float ridge = abs(h - 0.035 - cap * p_wobble * wave * 0.47);
  float bright = halo(ridge, 0.09 * cap + 0.01);
  vec3 rgb = mix(c0, c1, smoothstep(0.13, 0.8, f));
  rgb = mix(rgb, c2, bright * 0.85);
  float alpha = cap * (0.7 + 0.3 * lace) * (1.0 - smoothstep(0.26, 1.0, f));
  alpha *= smoothstep(0.0, 0.36, f);
  if (EDGE < 0.2) {
    rgb = mix(c0, c1, step(0.62, f));
    rgb = mix(rgb, c2, step(ridge, 0.035 * cap));
    return vec4(inked(rgb, edge * 1.7), fillw(edge, 0.08));
  }
  return vec4(rgb, fillw(edge, 0.12) * max(alpha, cap * bright));
}`,
});
