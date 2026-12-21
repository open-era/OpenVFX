import { defineShape } from '../core/define.ts';

// Coordinates run from the original end of the walk, not the moving lip.
export const paving = defineShape({
  name: 'sidewalk-paving',
  about: 'Jointed concrete flags with pebbled faces and two rows of bevelled kerbstones.',
  params: { run: 1, count: 6, curb: 0.2, grain: 1, kerbs: 0 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= 1.16;
  float x = (uv.x + 1.0) * 0.5 * p_count * p_run;
  float y = abs(uv.y);
  float edge = 0.98 - p_curb;
  float row = step(0.5, p_kerbs);
  float unit = mix(x, x * 1.5 + 0.25, row);
  float side = mix(y - edge, abs(y - 0.5 * (edge + 0.98)) - p_curb * 0.5, row);
  float seam = abs(fract(unit) - 0.5) - 0.472;
  float d = max(abs(uv.x) - 0.997, side - 0.004);
  float cut = max(seam, side + 0.018);
  float face = smoothstep(-0.012, 0.019, -cut);
  vec2 cell = vec2(floor(unit), row * sign(uv.y) + p_grain);
  float stone = hash21(cell);
  float grit = hash21(floor(vec2(x * 27.0, uv.y * 39.0)) + p_grain);
  float fleck = smoothstep(0.87, 0.98, grit);
  vec3 stoneBase = mix(c0, c1, (1.0 - row) * (0.16 + 0.34 * mod(cell.x, 2.0)));
  vec3 slab = mix(stoneBase, c2, 0.12 + 0.23 * stone + 0.19 * fleck);
  slab *= 0.88 + 0.12 * grit;
  float bevel = max(1.0 - smoothstep(0.0, 0.048, abs(fract(unit) - 0.066)),
                    1.0 - smoothstep(0.0, 0.035, abs(side + 0.065)));
  slab = mix(slab, c2, 0.57 * bevel);
  vec3 rgb = mix(c1 * 0.52, slab, face);
  return vec4(inked(rgb, d * 2.8), fillw(d, 0.12));
}`,
});

export const shoeTread = defineShape({
  name: 'sidewalk-shoe-tread',
  about: 'Split heel and toe with a curved instep and chevron tread.',
  params: { side: 1 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= 1.16;
  vec2 p = vec2(uv.x, uv.y * p_side);
  vec2 toe = vec2((p.x - 0.37) * 1.78, p.y - 0.09 * p.x);
  float front = max(length(toe) - 0.92, -0.095 - p.x);
  vec2 heel = abs(vec2(p.x + 0.6, p.y - 0.06)) - vec2(0.19, 0.46);
  float back = length(max(heel, 0.0)) + min(max(heel.x, heel.y), 0.0) - 0.17;
  float d = min(front, back);
  float rib = abs(fract((p.x - 0.14 * abs(p.y)) * 3.6) - 0.5);
  float groove = (1.0 - smoothstep(0.045, 0.14, rib)) * smoothstep(0.1, 0.24, -d);
  vec3 paint = mix(c0 * 0.36, c1, groove * 0.53);
  return vec4(inked(paint, d), fillw(d, 0.42));
}`,
});

export const rolledEdge = defineShape({
  name: 'sidewalk-rolled-edge',
  about: 'Rounded roll of paving with a moving transverse joint.',
  params: { turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= 1.16;
  float d = max(abs(uv.x) - 0.96, abs(uv.y) - 0.98);
  float light = sqrt(max(0.0, 1.0 - uv.x * uv.x));
  float stripe = abs(fract(0.42 * asin(clamp(uv.x, -1.0, 1.0)) - p_turn) - 0.5);
  vec3 paint = mix(c1, c0, light * (0.86 - 0.14 * uv.x));
  paint = mix(paint, c2, smoothstep(0.76, 0.8, abs(uv.y)));
  paint *= 0.47 + 0.53 * smoothstep(0.01, 0.06, stripe);
  return vec4(inked(paint, d), fillw(d, 0.2));
}`,
});
