import { defineShape } from '../core/define.ts';

export const mahjongTile = defineShape({
  name: 'mahjong-tile',
  about: 'Rounded two-ply tile with a recessed centre character or five inlaid circles and a moving glaze reflection.',
  params: { dragon: 0, mark: 1, shine: -2, depth: 0.15, back: 0 },
  glsl: `float tileBox(vec2 p, vec2 h, float r) {
  vec2 q = abs(p) - h + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, vec2(0.0))) - r;
}
vec4 shape(vec2 uv) {
  vec2 f = uv - vec2(0.0, 0.5 * p_depth);
  float rim = tileBox(uv, vec2(0.63, 0.79 + 0.5 * p_depth), 0.125);
  if (p_back > 0.01) {
    vec3 slab = mix(c0 * 0.42, c0 * 0.92, smoothstep(-0.95, 0.85, uv.y)) * (1.0 - 0.25 * p_back);
    return vec4(inked(slab, rim), fillw(rim, 0.25));
  }
  float face = tileBox(f, vec2(0.63, 0.79), 0.125);
  float gleam = fillw(abs(f.x - 0.42 * f.y - p_shine) - 0.095, 0.1);
  vec3 base = mix(c0 * 0.48, c0, smoothstep(-0.94, -0.70, uv.y));
  vec3 bevel = mix(c0 * 0.68, c2, clamp(0.55 + f.y * 0.66 - f.x * 0.32, 0.0, 1.0));
  vec3 clay = mix(c2, c1, 0.08 + 0.11 * (0.8 - f.y));
  vec3 body = mix(base, bevel, fillw(face, 0.15));
  body = mix(body, clay, fillw(face + 0.07, 0.15));
  vec2 p = f / p_mark;
  float groove;
  vec3 dye;
  if (p_dragon > 0.5) {
    float box = abs(tileBox(p - vec2(0.0, 0.07), vec2(0.325, 0.25), 0.018)) - 0.062;
    float stem = tileBox(p, vec2(0.068, 0.55), 0.012);
    groove = min(box, stem);
    dye = c0 * 0.65;
  } else {
    float coin = length(abs(p) - vec2(0.247, 0.345));
    float hub = length(p);
    float circle = min(coin, hub);
    if (PIXEL > 0.05) {
      groove = circle - 0.146;
      dye = hub < coin ? c0 * 0.39 : c1 * 0.54;
    } else {
      groove = min(abs(circle - 0.135) - 0.047, circle - 0.042);
      dye = hub < coin ? c0 * 0.68 : c1 * 0.52;
    }
  }
  float pale = smoothstep(0.26, 0.69, (clay.r + 2.0 * clay.g + clay.b) * 0.25);
  vec3 enamel = mix(min(vec3(1.0), dye * 2.9 + 0.32 * c2), dye, pale);
  body = mix(body, enamel, fillw(groove * p_mark, 0.12));
  body = mix(body, c2, 0.48 * gleam * fillw(face + 0.04, 0.1));
  return vec4(inked(body, rim), fillw(rim, 0.25));
}`,
});

export const tileGlint = defineShape({
  name: 'mahjong-glint',
  about: 'A fine four-point reflection with a bright diamond at the centre.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) * vec2(1.25, 1.0);
  float d = min(q.x, q.y) - 0.36 * pow(max(0.0, 1.0 - max(q.x, q.y)), 2.15);
  d = max(d, max(q.x, q.y) - 0.93);
  float a = max(fillw(d, 0.14), 0.45 * EDGE * halo(length(q), 0.42));
  return vec4(mix(c0, c1, smoothstep(0.1, 0.58, length(q))), a);
}`,
});
