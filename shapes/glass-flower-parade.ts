import { defineShape } from '../core/define.ts';

// Fold the face into one petal sector. The bevel, reflected window and hollow
// bowl share a contour, so the reflections stay on the glass as the flower turns.
export const glassCorolla = defineShape({
  name: 'parade-corolla',
  about: 'Blown glass petals with a rolled rim and a travelling reflection.',
  params: { petals: 6, sheen: 0.5, depth: 0.6, unfold: 1 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= 1.28 / max(0.01, p_unfold);
  float r = length(uv);
  float sector = 6.2831853 / p_petals;
  float a = mod(atan(uv.y, uv.x + 0.00001) + 0.5 * sector, sector) - 0.5 * sector;
  vec2 q = vec2(cos(a), sin(a)) * r;
  float w = 0.335 * sin(3.141593 / p_petals) * (1.0 + q.x);
  vec2 bowl = vec2((q.x - 0.48) / 0.403, q.y / w);
  float d = min(r - 0.25, (length(bowl) - 1.0) * w);
  float rim = stroke(d + 0.046, 0.055);
  float flute = stroke(abs(q.y) - 0.29 * (q.x - 0.16), 0.023) * (1.0 - smoothstep(0.31, 0.68, r));
  float shine = stroke(uv.x - 0.42 * uv.y - p_sheen, 0.081);
  float lip = stroke(length(bowl - vec2(0.12, 0.0)) - 0.61, 0.16) * smoothstep(0.49, 0.71, q.x);
  float gleam = max(shine * 0.97, max(lip, flute * 0.68));
  float shade = clamp(0.53 + 0.35 * bowl.y - 0.3 * bowl.x, 0.0, 1.0);
  vec3 glass = mix(c1, c0, shade);
  glass = mix(glass, c2, max(gleam, rim * (PIXEL > 0.0 ? 0.38 : 0.68)));
  float body = EDGE > 0.2 ? mix(p_depth, 1.0, max(rim, gleam)) : 1.0;
  float cover = fillw(d, 0.28) * body;
  float light = EDGE * 0.38 * halo(max(d, 0.0), 0.105);
  vec2 flare = abs(uv - vec2(0.46 * p_sheen, 0.61));
  float star = fillw(flare.x + flare.y + 18.0 * flare.x * flare.y - 0.22, 0.1);
  // Keep the soft edge local to the blossom, including when the opening
  // petals are so small that a single pixel spans several flutes.
  float feather = 1.0 - smoothstep(0.89, 1.09, r);
  return vec4(mix(inked(glass, d * 2.4), c2, star), feather * max(star, max(cover, light)));
}`,
});

export const glassSprig = defineShape({
  name: 'parade-sprig',
  about: 'A bent glass stem with two lance-shaped leaves and a cut pendant.',
  params: { bend: 0.23, spread: 0.56 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= 1.28;
  float t = -uv.y;
  float x = uv.x + p_bend * t * t;
  float stem = max(abs(x) - 0.057, abs(t - 0.49) - 0.39);
  float side = x < 0.0 ? -1.0 : 1.0;
  float s = abs(x) / p_spread;
  float v = t - 0.72 + 0.077 * side + 0.29 * s + 0.065 * sin(3.141593 * s);
  float leaf = max(abs(v) - 0.128 * sin(3.141593 * clamp(s, 0.0, 1.0)), max(-s, s - 1.0));
  float bead = abs(x) + 1.28 * abs(t - 0.884) - 0.109;
  float d = min(bead, min(stem, leaf));
  vec3 tint = mix(c1, c0, smoothstep(-0.06, 0.045, v));
  if (stem < leaf) tint = mix(c1, c2, smoothstep(-0.035, 0.02, x));
  if (bead < min(stem, leaf)) tint = mix(c0, c2, step(0.0, x));
  return vec4(inked(tint, d * 3.0), fillw(d, 0.12));
}`,
});

export const glassHeart = defineShape({
  name: 'parade-heart',
  about: 'A luminous seed pearl ringed by small stamens and light.',
  params: { power: 0.7, petals: 6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float sector = 6.2831853 / p_petals;
  float a = mod(atan(uv.y, uv.x + 0.00001), sector) - 0.5 * sector;
  float dots = length(vec2(r * cos(a) - 0.515, r * sin(a))) - 0.072;
  float d = min(r - 0.354, dots);
  vec3 pearl = mix(c1, c0, smoothstep(0.04, 0.39, length(uv - vec2(-0.08, 0.085))));
  float light = EDGE * p_power * halo(max(0.0, r - 0.23), 0.53);
  return vec4(inked(mix(pearl, c2, step(0.4, r)), 1.8 * d), max(fillw(d, 0.2), light));
}`,
});
