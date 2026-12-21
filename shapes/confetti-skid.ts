import { defineShape } from '../core/define.ts';

/** A worn band of tarmac: irregular slab, aggregate chips, fine grit and a paler swept track. */
export const tarmacSlab = defineShape({
  name: 'tarmac-slab',
  about: 'A worn band of tarmac with broken edges, aggregate chips and a lighter swept track through the middle.',
  params: { grit: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + 0.055 * vec2(vnoise(uv * 3.2 + PLAY * 5.0), vnoise(uv * 3.2 + 7.3 + PLAY * 5.0)) - 0.028;
  vec2 r = abs(q) - vec2(0.87, 0.84);
  float raw = length(max(r, 0.0)) + min(max(r.x, r.y), 0.0) - 0.06;
  float d = raw + 0.03 * (vnoise(uv * 6.1 + PLAY * 9.0) - 0.5);
  float track = exp(-uv.y * uv.y * 5.2) * (0.42 + 0.58 * vnoise(vec2(uv.x * 2.2, 3.7) + PLAY * 6.0));
  float cloud = fbm(uv * 2.7 + PLAY * 4.0) - 0.5;
  vec2 cell = uv * 15.0 + PLAY * 11.0;
  vec2 id = floor(cell);
  vec2 f = fract(cell) - 0.5;
  float pick = hash21(id);
  float pebble = (1.0 - smoothstep(0.1, 0.38, length(f) + 0.1 * pick)) * step(0.58, pick);
  float fine = hash21(floor(uv * 60.0 + PLAY * 5.0)) - 0.5;
  vec3 base = mix(c0, c1, clamp(0.16 + 0.24 * cloud + 0.22 * track, 0.0, 1.0));
  base = mix(base, c2, clamp(0.16 + 0.4 * track + 0.3 * pebble, 0.0, 0.72));
  base *= 1.0 + fine * 0.09 * p_grit;
  base *= 0.56 + 0.16 * track;
  base *= 0.82 + 0.18 * smoothstep(-0.1, 0.0, -d);
  return vec4(inked(base, d * 1.8), fillw(d, 0.34));
}`,
});

/** Chalky scrape streaks and paper dust left across the tarmac as loose paper skids. */
export const tarmacScuffs = defineShape({
  name: 'tarmac-scuffs',
  about: 'Chalky scrape streaks and paper dust across a tarmac patch, swept from left to right.',
  params: { lanes: 6, front: 1, seed: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float v = (uv.y + 0.72) / 1.44;
  float rowF = v * p_lanes;
  float row = floor(rowF);
  float fy = fract(rowF) - 0.5;
  float inBand = step(0.0, v) * step(v, 1.0);
  float h0 = hash21(vec2(row + 3.0, p_seed * 17.0));
  float h1 = hash21(vec2(row + 41.0, p_seed * 29.0));
  float h2 = hash21(vec2(row + 89.0, p_seed * 43.0));
  float x0 = -0.84 + 0.44 * h0;
  float span = 0.6 + 1.08 * h1;
  float x1 = min(0.86, x0 + span * p_front);
  float along = clamp((uv.x - x0) / max(0.02, span), 0.0, 1.0);
  float live = step(x0, uv.x) * step(uv.x, x1) * inBand;
  float laneY = (h2 - 0.5) * 0.52;
  float wave = 0.075 * sin(uv.x * (5.0 + 4.0 * h1) + row * 2.7 + PLAY * 6.0);
  float wob = fy - laneY - wave * 0.58;
  float fibre = vnoise(vec2(uv.x * (16.0 + 12.0 * h2) + row * 5.0, row * 3.7 + fy * 4.0) + PLAY * 8.0);
  float width = 0.03 + 0.11 * fibre * fibre;
  float taper = smoothstep(0.0, 0.09, along) * (1.0 - smoothstep(0.66, 1.0, along));
  float cover = fillw(abs(wob) - width, 0.16) * live * taper;
  vec3 col = mix(c1, c0, clamp(0.2 + 0.55 * fibre, 0.0, 1.0));
  col = mix(col, c2, 0.25 * (1.0 - smoothstep(0.0, 0.12, abs(wob) - width * 0.5)));
  float speck = step(0.87, hash21(floor(uv * 62.0) + row + p_seed)) * (1.0 - smoothstep(0.0, 0.14, abs(wob))) * live * taper;
  return vec4(col, clamp(cover + speck * 0.55, 0.0, 1.0));
}`,
});
