import { defineShape } from '../core/define.ts';

/** The punched edges advance exactly one hole pitch per fraction of a line. */
export const rollEdges = defineShape({
  name: 'roll-edges',
  about: 'Two perforated film edges with opposed registration marks that close on the chosen frame.',
  params: { travel: 0, holes: 9, lock: 0, gauge: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float x = q.x - (0.97 - p_gauge * 0.5);
  float end = q.y - 0.95;
  float side = max(abs(x) - p_gauge * 0.5, end);
  float pitch = 1.90 / p_holes;
  float y = (fract((uv.y - p_travel) / pitch + 0.5) - 0.5) * pitch;
  vec2 hole = abs(vec2(x, y)) - vec2(p_gauge * 0.19, pitch * 0.17);
  float cut = length(max(hole, 0.0)) + min(max(hole.x, hole.y), 0.0) - 0.011;
  float edge = max(side, -cut);
  float point = 0.97 - p_gauge - 0.105 * p_lock;
  float tooth = max(q.y * 0.9 - (q.x - point), q.x - (0.97 - p_gauge));
  float stripe = max(abs(q.y - 0.33) - 0.012, abs(q.x - 0.69) - 0.12);
  float d = min(edge, min(tooth, stripe + 0.05 * (1.0 - p_lock)));
  vec3 dye = mix(c0, c1, 0.35 + 0.55 * q.y);
  dye = mix(dye, c2, 1.0 - smoothstep(0.12, 0.23, q.y));
  return vec4(inked(dye, 4.0 * d), fillw(d, 0.06));
}`,
});

export const rollGrain = defineShape({
  name: 'roll-grain',
  about: 'Two grades of photographic flecks and occasional short emulsion scratches over a stopped print.',
  params: { cells: 88, frame: 0, density: 0.22, offset: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  vec2 grid = uv * vec2(1.0, 0.84) * p_cells;
  vec2 salt = vec2(p_offset, p_frame) * vec2(37.0, 11.0);
  float speck = hash21(floor(grid) + salt);
  float clump = hash21(floor(grid * 0.42) + salt.yx);
  float streak = hash21(floor(grid * vec2(1.7, 0.055)) + salt);
  float noise = min(speck, min(clump * 5.0, streak * 31.0));
  float margin = max(q.x - 0.81, q.y - 0.95);
  float vignette = smoothstep(0.18, 0.85, length(uv * vec2(1.24, 0.76)));
  float weight = p_density * (0.13 + 0.60 * vignette);
  float dust = 1.0 - step(weight, noise);
  vec3 grain = mix(c0, c1, step(0.49, hash21(floor(grid) + salt + 17.0)));
  return vec4(grain, dust * fillw(margin, 0.12));
}`,
});
