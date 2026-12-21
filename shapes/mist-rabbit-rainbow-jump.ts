import { defineShape } from '../core/define.ts';

export const cloudHare = defineShape({
  name: 'cloud-hare',
  about: 'A leaping rabbit in profile with trailing ears, a cotton tail and reaching paws.',
  params: { reach: 1, ears: 0 },
  glsl: `float oval(vec2 v, vec2 rad) {
  return (length(v / rad) - 1.0) * min(rad.x, rad.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.14);
  vec2 earA = rot2(0.26 + p_ears) * (q - vec2(0.32, 0.31));
  vec2 earB = rot2(0.92 + p_ears) * (q - vec2(0.21, 0.31));
  earA.y -= 0.32;
  earB.y -= 0.35;
  float ears = min(oval(earA, vec2(0.115, 0.41)), oval(earB, vec2(0.11, 0.42)));
  float lining = min(oval(earA, vec2(0.054, 0.30)), oval(earB, vec2(0.052, 0.32)));
  float head = min(oval(q - vec2(0.37, 0.18), vec2(0.31, 0.30)), oval(q - vec2(0.57, 0.10), vec2(0.17, 0.14)));
  float haunch = oval(q + vec2(0.29, 0.04), vec2(0.32, 0.32));
  float body = min(haunch, oval(q + vec2(0.045, 0.055), vec2(0.45, 0.255)));
  float tail = length(q + vec2(0.65, -0.075)) - 0.15;
  vec2 rear = rot2(-0.24) * (q + vec2(0.32 + 0.23 * p_reach, 0.285));
  vec2 fore = rot2(0.22) * (q - vec2(0.26 + 0.19 * p_reach, -0.17));
  float paws = min(oval(rear, vec2(0.29, 0.097)), oval(fore, vec2(0.245, 0.086)));
  float d = min(min(head, ears), min(min(body, tail), paws));
  vec3 fur = mix(c1, c0, smoothstep(-0.34, 0.12, q.y + 0.12 * q.x));
  fur = mix(fur, c0, fillw(min(haunch + 0.05, tail), 0.15));
  fur = mix(fur, c2, fillw(max(lining, -head), 0.08));
  float eye = length(q - vec2(0.49, 0.22)) - max(0.058, PIXEL * 0.61);
  float nose = length(q - vec2(0.709, 0.125)) - 0.05;
  fur = mix(fur, c2, fillw(min(eye, nose), 0.06));
  fur = mix(fur, c0, fillw(length(q - vec2(0.50, 0.243)) - 0.016, 0.02));
  return vec4(inked(fur, d), fillw(d, 0.21));
}`,
});

export const prismWake = defineShape({
  name: 'prism-wake',
  about: 'A window moving along a parabola, with six tapered spectral lanes across its normal.',
  params: { head: 1, tail: 0, rise: 0.7, span: 0.8, band: 0.1, spectrum: 1, tuck: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 0.5 + 0.5 * uv.x / p_span;
  float s = clamp((t - p_tail) / max(0.001, p_head - p_tail), 0.0, 1.0);
  float slope = 2.0 * p_rise * (1.0 - 2.0 * t) / p_span;
  float bend = p_tuck * smoothstep(0.0, 0.36, p_head - 0.48) * smoothstep(p_head - 0.34, p_head, t);
  float y = (uv.y + bend - p_rise * (4.0 * t * (1.0 - t) - 0.5)) / sqrt(1.0 + slope * slope);
  float cap = sqrt(smoothstep(0.0, p_band * 0.72, (p_head - t) * p_span));
  float w = p_band * cap * (0.03 + 0.97 * sqrt(s)) * smoothstep(0.0, 0.14, p_head - p_tail);
  float d = max(abs(y) - w, 2.0 * p_span * max(p_tail - t, t - p_head));
  float lane = clamp(0.5 + 0.5 * y / max(0.0001, w), 0.0, 0.999);
  float band = floor(6.0 * lane) / 5.0;
  vec3 base = mix(mix(c1, c0, min(band * 2.0, 1.0)), c2, max(0.0, band * 2.0 - 1.0));
  // Rotate the palette's main hue about the neutral axis; explicit palettes own the whole ramp.
  vec3 axis = normalize(vec3(1.0));
  vec3 neutral = axis * dot(axis, c0);
  float a = 1.65 - 4.73 * band;
  vec3 hue = neutral + (c0 - neutral) * cos(a) + cross(axis, c0) * sin(a);
  vec3 paint = mix(base, clamp(hue, 0.0, 1.0), p_spectrum);
  return vec4(paint, fillw(d, 0.045));
}`,
});

export const rabbitFog = defineShape({
  name: 'rabbit-fog',
  about: 'Wind-combed banks of mist with a scalloped crest and curling streaks near the ground.',
  params: { roll: 0, folds: 5 },
  glsl: `vec4 shape(vec2 uv) {
  // Leave transparent room around the mist for the soft fringe, even at a crest.
  float x = uv.x * 1.28;
  float wave = 0.5 + 0.5 * cos(p_folds * 3.14 * x + p_roll + 0.85 * sin(x * 8.0 + PLAY * 6.28));
  float v = vnoise(vec2(x * 6.0 + p_roll, uv.y * 2.2 + PLAY * 7.0));
  float h = max(0.0, 1.0 - x * x) * (0.26 + 0.24 * wave + 0.38 * v);
  float y = uv.y * 1.22 + 0.13 - 0.1 * sin(8.0 * x - p_roll);
  float d = max(abs(y - 0.32 * h) - 0.68 * h, abs(x) - 0.97);
  float wisp = abs(y + 0.35 + 0.1 * sin(5.0 * x + p_roll)) - 0.073 * max(0.0, 1.0 - 1.5 * x * x);
  d = min(d, max(wisp, abs(x) - 0.79));
  vec3 fog = mix(c1, c0, smoothstep(-0.27, 0.42, y + 0.22 * v));
  float edge = 1.0 - smoothstep(0.82, 0.99, max(abs(uv.x), abs(uv.y)));
  return vec4(fog, mix(fillw(d, 0.32), edge * halo(max(0.0, d + 0.13), 0.38), EDGE));
}`,
});
