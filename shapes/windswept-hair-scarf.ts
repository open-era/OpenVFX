import { defineShape } from '../core/define.ts';

// The cheek, nose and chin follow the right edge of the profile from brow to neck.
export const windProfile = defineShape({
  name: 'wind-profile',
  about: 'A side profile with a swept fringe, an ear and a downturned eyelash.',
  params: { fold: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv * 0.82 + vec2(0.0, 0.48)) / max(p_fold, 0.001);
  float head = length((q - vec2(-0.035, 0.62)) * vec2(1.0, 1.02)) - 0.48;
  float nose = 0.48 - abs(q.y - 0.454) * (q.y > 0.454 ? 0.62 : 2.4);
  float jaw = min(0.395 + 0.13 * (q.y - 0.4), 0.338 + 0.9 * (q.y - 0.203));
  float face = max(q.x - max(nose, jaw), max(0.195 + 0.17 * (0.3 - q.x) - q.y, q.y - 0.63));
  face = max(face, -q.x);
  float neck = max(abs(q.x + 0.045) - 0.2, abs(q.y - 0.15) - 0.25);
  float d = min(neck, min(head, face));
  float part = 0.72 + q.x * 0.37 - 0.08 * sin(8.0 * q.x);
  float hair = min(part - q.y, q.x - 0.02 - 0.38 * (q.y - 0.45));
  hair = min(hair, max(abs(q.x - 0.114 - 0.24 * (q.y - 0.5)) - 0.16 * (q.y - 0.33), 0.33 - q.y));
  float ear = length((q - vec2(0.028, 0.482)) * vec2(1.2, 0.94)) - 0.093;
  vec3 rgb = mix(c0, c1, fillw(max(hair, -ear), 0.2));
  float eye = max(abs(q.y - 0.556 - 0.26 * (q.x - 0.29)) - 0.018, abs(q.x - 0.31) - 0.08);
  float brow = max(abs(q.y - 0.633 + 0.29 * (q.x - 0.28)) - 0.012, abs(q.x - 0.29) - 0.076);
  float curl = max(abs(ear + 0.043) - 0.011, 0.474 - q.y);
  rgb = mix(rgb, c1, fillw(min(curl, min(eye, brow)), 0.075));
  rgb = mix(rgb, c2, fillw(max(abs(q.x - 0.015) - 0.025, abs(q.y - 0.398) - 0.035), 0.08));
  return vec4(inked(rgb, d * 1.6), fillw(d, 0.5));
}`,
});

export const windCollar = defineShape({
  name: 'wind-collar', about: 'Overlapping folds of a snug scarf with a knot behind the neck.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y + 0.13 * uv.x + 0.12 * cos(3.6 * uv.x));
  float wrap = length(max(abs(q) - vec2(0.46, 0.32), 0.0)) - 0.3;
  float knot = length((q + vec2(0.61, 0.0)) * vec2(1.58, 0.86)) - 0.49;
  float d = min(wrap, knot);
  float fold = q.y + 0.17 * sin(3.0 * q.x);
  vec3 cloth = mix(c0, c1, fillw(fold + 0.15, 0.28));
  cloth = mix(cloth, c2, fillw(abs(fold - 0.35) - 0.058, 0.14));
  vec3 tie = mix(c1, c0, fillw(abs(q.x + 0.61 + q.y * 0.16) - 0.17, 0.3));
  return vec4(inked(mix(cloth, tie, fillw(knot, 0.36)), d), fillw(d, 0.5));
}`,
});

export const windLock = defineShape({
  name: 'wind-lock', about: 'A single loose tapered lock, with a highlight following its curve.',
  params: { phase: 0, wave: 0, turn: 0, fan: 0, lane: 0, bend: 0, width: 0.1, reach: 1, gust: 0.2, offset: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = (1.0 - uv.x - p_offset * p_reach) / (1.94 - p_offset);
  float s = clamp(x / max(p_reach, 0.001), 0.0, 1.0);
  float a = 7.3 * s - p_wave + p_lane * 0.45;
  float root = 0.06 + 0.13 * p_lane + 0.145 * sin(5.6 * min(s, 0.86) + 0.2);
  float drift = p_fan * p_lane * s + p_gust * (sin(a) + 0.32 * sin(2.0 * a + p_phase - p_turn));
  float y = root * (1.0 - s) + s * (0.14 + drift + p_bend * sin(s * 4.8 + p_phase));
  float w = p_width * (1.0 - s * s) * (0.88 + 0.16 * cos(10.0 * s - p_phase));
  float h = uv.y + 0.59434 * (1.0 - p_reach) - y * p_reach;
  float d = max(abs(h) - w, max(-x, x - p_reach));
  vec3 rgb = mix(c1, c0, smoothstep(-0.84, 0.25, h / max(w, 0.001)));
  float streak = abs(h - w * 0.52) - w * (0.11 + 0.075 * sin(17.0 * s + p_phase));
  rgb = mix(rgb, c2, fillw(streak, 0.055) * 0.65);
  return vec4(inked(rgb, 3.8 * d), fillw(d, 0.14));
}`,
});

export const windScarf = defineShape({
  name: 'wind-scarf', about: 'A rolling cloth tail with a double woven border and five loose tassels.',
  params: { phase: 0, wave: 0, drop: 0, width: 0.18, reach: 1, gust: 0.3, twist: 0, offset: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = (1.0 - uv.x * 1.14 - p_offset * p_reach) / (2.0 - p_offset);
  float s = clamp(x / max(p_reach, 0.001), 0.0, 1.2);
  float a = 7.6 * s - p_wave + p_phase;
  float bend = 0.62 * sin(3.3 * s) + 0.48 * s;
  float y = p_gust * (sin(a) + 0.2 * sin(2.0 * a + p_twist)) * bend - p_drop * s;
  float w = p_width * (0.8 + 0.19 * cos(a - 0.8) + 0.16 * s);
  float v = (uv.y * (1.42 / 1.14) - y * p_reach) / max(0.001, w);
  float t = s - 0.024 * v * sin(a) + 0.008 * sin(6.0 * v + p_twist);
  float hem = max(abs(v) - 1.0, (t - 0.93) * 10.0);
  float fringe = abs(fract((v + 1.0) * 2.5) - 0.5) - 0.3;
  float thread = max(max(fringe, abs(v) - 1.0), 12.0 * (t - 0.985 - 0.014 * cos(9.0 * v)));
  float d = max(-x, min(hem, thread) * w);
  vec3 rgb = mix(c1, c0, smoothstep(-0.68, -0.15, cos(a - 0.5) + 0.52 * v));
  float trim = min(abs(t - 0.85) - 0.025, abs(t - 0.9) - 0.009);
  rgb = mix(rgb, c2, fillw(min(trim * 3.0, abs(v - 0.74) * w - 0.009), 0.055));
  return vec4(inked(rgb, d * 2.8), fillw(d, 0.16));
}`,
});
