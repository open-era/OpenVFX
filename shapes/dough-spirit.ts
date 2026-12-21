import { defineShape } from '../core/define.ts';

export const proofBowl = defineShape({
  name: 'proof-bowl',
  about: 'A glazed mixing bowl with a thick rolled rim, a foot and a band of diamonds.',
  params: { band: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float cup = max(length(vec2(q.x, (q.y - 0.75) * 0.52)) - 0.85, q.y - 0.68);
  float rim = length(vec2(max(0.0, q.x - 0.83), (q.y - 0.69) * 0.63)) - 0.09;
  float foot = length(vec2(max(0.0, q.x - 0.38), (q.y + 0.74) * 0.65)) - 0.072;
  float d = min(min(cup, rim), foot);
  float h = q.y - 0.30 * q.x * q.x;
  float band = abs(h + 0.03) - 0.10 - 0.12 * p_band;
  float tile = abs(fract(uv.x * 4.0 + 0.5) - 0.5) * 0.25;
  float gem = tile + 0.55 * abs(h + 0.03) - 0.065;
  vec3 paint = mix(c0 * 0.63, c0, smoothstep(-0.48, -0.26, h - 0.28 * uv.x));
  paint = mix(paint, c1, fillw(band, 0.34));
  paint = mix(paint, c2, fillw(gem, 0.12));
  paint = mix(paint, c0 * 0.6, fillw(foot, 0.18));
  paint = mix(paint, mix(c1, c2, smoothstep(0.68, 0.83, uv.y)), fillw(rim, 0.22));
  return vec4(inked(paint, d * 1.35), fillw(d, 0.5));
}`,
});

export const risingDough = defineShape({
  name: 'rising-dough',
  about: 'A soft floury dome with three opening folds and pinprick gas bubbles.',
  params: { proof: 0.5, scatter: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.y += 0.69 + 0.024 * sin(10.0 * q.x + p_scatter * 6.28);
  float d = max(length(vec2(q.x, q.y * 0.55)) - 0.87, -0.80 - uv.y);
  float roll = q.y - 0.72 * q.x * q.x - 0.18 * q.x;
  vec3 paint = mix(c1, c0, smoothstep(-0.12, 0.54, roll));
  paint = mix(paint, c2, 0.76 * smoothstep(0.34, 1.48, roll));
  vec2 cell = vec2(uv.x * 10.0, uv.y * 6.0);
  float seed = hash21(floor(cell) + p_scatter);
  float pit = length(fract(cell) - vec2(0.28 + 0.42 * seed, 0.5)) - 0.21 * seed;
  paint = mix(paint, c1, 0.56 * fillw(pit * 0.12, 0.08) * step(0.55, seed));
  float x = q.x + 0.19 * (q.y - 0.95) + 0.08 * (q.y - 0.95) * (q.y - 0.95);
  float fold = min(abs(x), abs(abs(x) - 0.34));
  float y = q.y - 1.04 + 0.69 * q.x * q.x;
  float seam = length(vec2(fold, y * 0.16)) - (0.032 + 0.035 * p_proof);
  paint = mix(paint, c2, fillw(seam - 0.017, 0.12));
  paint = mix(paint, c1, fillw(seam + 0.009 + 0.035 * y, 0.09));
  return vec4(inked(paint, d * 1.2), fillw(d, 0.45));
}`,
});

export const yeastWisp = defineShape({
  name: 'yeast-wisp',
  about: 'Smiling bread spirit with a flick of flame, raised arms and a curling vapour tail.',
  params: { wave: 0, blink: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  p.x -= 0.18 * sin(6.0 * p.y + p_wave) * smoothstep(0.24, 0.79, -p.y);
  float head = length(p - vec2(0.0, 0.12)) - 0.56;
  float taper = clamp((-p.y - 0.09) / 0.82, 0.0, 1.0);
  float tail = max(abs(p.x) - 0.50 * (1.0 - taper), max(p.y + 0.09, -0.91 - p.y));
  float curl = max(abs(p.x - 0.18 * sin(7.0 * (p.y - 0.46))) - 0.52 * (0.95 - p.y), 0.45 - p.y);
  vec2 a = vec2(abs(p.x), p.y);
  float hand = length(vec2(a.x - 0.60, (a.y - 0.11 - 0.68 * (a.x - 0.60)) * 1.27)) - 0.21;
  float d = min(min(head, hand), min(tail, curl));
  float gleam = smoothstep(-0.26, 0.01, d);
  vec3 paint = mix(c0, c1, 0.38 + 0.47 * gleam + 0.12 * p.y);
  float eye = length(vec2(a.x - 0.205, (a.y - 0.17) / p_blink)) - 0.071;
  float smile = max(abs(length(vec2(p.x, p.y - 0.045)) - 0.105) - 0.024, p.y - 0.029);
  float blush = length(vec2(a.x - 0.31, 1.8 * (a.y - 0.025))) - 0.081;
  paint = mix(paint, c2, fillw(blush, 0.1));
  paint = mix(paint, c2 * 0.22, fillw(min(eye, smile), 0.12));
  return vec4(inked(paint, d * 1.2), fillw(d, 0.38));
}`,
});

export const proofRays = defineShape({
  name: 'proof-rays',
  about: 'A broken crown of solid light for styles without soft bloom.',
  params: { turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = uv - vec2(0.0, 0.07);
  float a = atan(v.y, v.x) - p_turn;
  float ray = abs(fract(a * 1.59155 + 0.5) - 0.5);
  float d = max(ray * 0.48 + 0.57 * abs(length(v) - 0.75 - 0.065 * abs(v.x)) - 0.064, -v.y - 0.09);
  return vec4(mix(c0, c1, smoothstep(0.63, 0.84, length(v))), fillw(d, 0.12));
}`,
});

export const doughGlint = defineShape({
  name: 'dough-glint',
  about: 'A four-point fleck of light with a pinched waist.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float d = a.x + a.y + 3.6 * a.x * a.y - 0.86;
  return vec4(inked(mix(c0, c1, smoothstep(0.0, 0.55, length(a))), d), fill(d));
}`,
});
