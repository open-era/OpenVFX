// Shapes for the core sample: a cut-away block of stacked rock, the cylinder of rock a drill leaves standing in it,
// the hollow bit that cuts it, and the spoil that piles beside the hole. The colours come only from the layer's
// `color`, `color2` and `color3`; the stripes are the same function of height in the block and in the cylinder, so
// a band runs on unbroken from one to the other.
import { defineShape } from '../core/define.ts';

/**
 * Where a height falls among the bands. `p_top` is the surface, `p_bands` how many bands there are down to the floor
 * of the block (uv y of -1). A slow, monotone wave makes the bands uneven in thickness while every edge stays a clean
 * horizontal line.
 */
const BANDS = `
float bandCoord(float y) {
  float t = clamp((p_top - y) / (p_top + 1.0), 0.0, 1.0);
  float s = t * p_bands;
  return s + 0.2 * sin(s * 2.1 + PLAY * 6.2831853);
}
vec3 bandColour(float s, vec2 q) {
  float bi = floor(max(s, 0.0));
  float m = mod(bi, 3.0);
  vec3 col = m < 0.5 ? c0 : (m < 1.5 ? c1 : c2);
  float shade = 0.86 + 0.28 * hash21(vec2(bi + 3.0, floor(PLAY * 97.0)));
  float grain = (vnoise(q * 7.0 + bi * 5.3) - 0.5) * p_grain;
  float seam = 1.0 - 0.28 * (1.0 - smoothstep(0.0, 0.07, fract(s)));
  return col * shade * (1.0 + grain) * seam;
}
`;

/**
 * The block of rock in section: stacked bands, a dark kerf where the bit has cut (the cylinder is drawn over it by
 * `rock`). `top` is the surface in uv y, `bore` the half-width of the cut in units, `cut` the uv y of the bit's tip.
 */
export const strata = defineShape({
  name: 'strata',
  about: 'A cut-away block of rock in horizontal bands (c0, c1, c2 in turn), with a dark hole cut down from the surface to `cut`.',
  params: { top: 0.62, bands: 5, grain: 0.5, bore: 0.55, cut: 1 },
  glsl: `${BANDS}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float dx = abs(q.x) - SIZE.x * 0.96;
  float dy = max(q.y - p_top * SIZE.y, -q.y - SIZE.y * 0.96);
  float d = max(dx, dy) / SIZE.y;
  vec3 rock = bandColour(bandCoord(uv.y), q) * 0.6;
  float dk = max(abs(q.x) - p_bore, (p_cut - uv.y) * SIZE.y) / SIZE.y;
  vec3 col = mix(rock, rock * 0.12, fillw(dk, 0.15));
  return vec4(inked(col, d), fillw(d, 0.25));
}`,
});

/**
 * The cylinder left standing: the same bands, bright and rounded, from the surface down to `low`. `shine` is where a
 * band of light crosses it (uv y) and `amt` how bright.
 */
export const rock = defineShape({
  name: 'rock-core',
  about: 'A vertical cylinder of banded rock, shaded round, from `top` down to `low`, with a moving band of light.',
  params: { top: 0.62, bands: 5, grain: 0.5, low: 1, shine: 2, amt: 0 },
  glsl: `${BANDS}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float nx = uv.x / 0.94;
  float rnd = sqrt(max(1.0 - nx * nx, 0.0));
  float bot = p_low - 0.05 * rnd;
  float dx = (abs(uv.x) - 0.94) * SIZE.x;
  float dy = max(uv.y - p_top, bot - uv.y) * SIZE.y;
  float d = max(dx, dy) / SIZE.y;
  vec3 col = bandColour(bandCoord(uv.y), q);
  float lit = 0.6 + 0.5 * rnd - 0.1 * nx + 0.3 * exp(-pow(abs((nx + 0.5) * 5.0), 2.0));
  float sh = exp(-pow(abs((uv.y + uv.x * 0.5 - p_shine) * 6.0), 2.0)) * p_amt;
  col = col * lit * (1.0 + 1.1 * sh);
  return vec4(inked(col, d), fillw(d, 0.12));
}`,
});

/**
 * A hollow core bit seen in section: two walls with a crown of diamonds at the tip (uv y of -1), a collar and the drive
 * shaft above. A helix of stripes runs up the walls and turns with `phase`, which is how it reads as spinning.
 * `inner` and `wall` are in units, `barrel` is the uv y of the top of the walls.
 */
export const bit = defineShape({
  name: 'core-bit',
  about: 'A hollow drill bit in section: striped walls that turn with `phase`, a bright crown at the tip, a collar and a shaft.',
  params: { inner: 0.45, wall: 0.18, barrel: 0.33, shaft: 0.11, phase: 0, flutes: 4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float ax = abs(q.x);
  float outer = p_inner + p_wall;
  float tipY = -SIZE.y * 0.9;
  float topY = p_barrel * SIZE.y;
  float dWall = max(abs(ax - (p_inner + p_wall * 0.5)) - p_wall * 0.5, max(tipY - q.y, q.y - topY));
  float dCollar = max(ax - outer - 0.03, max(topY - 0.03 - q.y, q.y - topY - 0.1));
  float dShaft = max(ax - p_shaft, max(topY - q.y, q.y - SIZE.y * 0.9));
  float d = min(min(dWall, dCollar), dShaft) / SIZE.y;
  float v = q.y * p_flutes * 0.5 + q.x * 0.9 + p_phase;
  vec3 body = mix(c0, c1, step(0.5, fract(v)));
  float across = 1.0 - abs(ax - (p_inner + p_wall * 0.5)) / (p_wall * 0.5 + 0.001);
  body *= 0.72 + 0.4 * clamp(across, 0.0, 1.0);
  float crown = step(q.y, tipY + 0.17);
  body = mix(body, c2, crown);
  vec3 shaftCol = mix(c0, c1, step(0.5, fract(q.y * 3.0 - p_phase))) * 0.9;
  vec3 col = dShaft < 0.0 ? shaftCol : (dCollar < 0.0 && dWall > 0.0 ? c0 * 0.8 : body);
  return vec4(inked(col, d), fillw(d, 0.1));
}`,
});

/** Two mounds of loose rock either side of the hole, on the surface. `pile` is their height in units, 0 for none. */
export const spoil = defineShape({
  name: 'spoil-pile',
  about: 'Two heaps of rubble (c0 mixed with c1, a rim of c2) either side of a hole of half-width `bore`, on a surface at `top`.',
  params: { top: 0.62, bore: 0.55, pile: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float ax = abs(q.x);
  float xc = p_bore + 0.4;
  float g = max(0.0, 1.0 - pow(abs((ax - xc) / 0.55), 2.0));
  g = g * sqrt(g);
  float rough = 0.8 + 0.4 * vnoise(vec2(q.x * 6.0, 1.7 + floor(PLAY * 50.0)));
  float surf = p_top * SIZE.y + p_pile * g * rough;
  float d = max(q.y - surf, p_top * SIZE.y - 0.05 - q.y);
  d = max(d, (0.03 - g) * 0.6) / SIZE.y;
  float n = vnoise(q * 9.0);
  vec3 col = mix(c0, c1, n) * 0.85;
  col = mix(col, c2, 0.4 * (1.0 - smoothstep(0.0, 0.35, surf - q.y)));
  return vec4(inked(col, d), fillw(d, 0.2));
}`,
});
