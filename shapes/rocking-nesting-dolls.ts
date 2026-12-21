import { defineShape } from '../core/define.ts';

/** Front elevation of a turned shell. The split crosses the widest part of the lathe profile. */
export const paintedDoll = defineShape({
  name: 'painted-nesting-doll',
  about: 'A round-bottomed nesting doll with a tied kerchief, a flower and a fitted waist seam.',
  params: { flower: 1, shine: 0, petals: 5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(0.61, 1.0);
  float x = abs(p.x);
  float belly = length((p + vec2(0.0, 0.35)) * vec2(1.03, 1.0)) - 0.57;
  float hood = length((p - vec2(0.0, 0.46)) * vec2(1.08, 1.0)) - 0.46;
  float joinery = max(0.39 - abs(belly - hood), 0.0);
  float d = min(belly, hood) - joinery * joinery / 1.56;
  vec3 line = min(c0, min(c1, c2)) * 0.16;
  vec3 ivory = max(c2, max(c0, c1));
  float scallop = p.y - 0.012 - 0.59 * x + 0.012 * cos(48.0 * p.x);
  vec3 paint = mix(c1, c0 * 0.76, fillw(-scallop, 0.08));
  paint = mix(paint, ivory, fillw(abs(scallop) - 0.018, 0.04));

  // Scarf opening, parted fringe, apple cheeks and a tiny painted smile.
  vec2 f = vec2(x, p.y - 0.458);
  float face = length(f * vec2(0.98, 1.04)) - 0.312;
  paint = mix(paint, line, fillw(face - 0.028, 0.05));
  vec3 skin = mix(ivory, c0, 0.06);
  float fringe = f.y - 0.235 + 0.118 * sin(10.8 * x);
  skin = mix(skin, mix(c1, line, 0.52), fillw(-fringe, 0.07));
  skin = mix(skin, c0, fillw(length((f - vec2(0.194, -0.083)) * vec2(0.87, 1.18)) - 0.064, 0.08));
  float eye = length((f - vec2(0.121, 0.012)) * vec2(1.0, 0.73)) - max(0.036, PIXEL * 0.36);
  float smile = length(vec2(f.x - min(x, 0.076), f.y + 0.134 - 4.9 * min(x*x, 0.00578))) - 0.016;
  skin = mix(skin, line, fillw(min(smile, eye), 0.043));
  skin = mix(skin, ivory, fillw(length(f - vec2(0.112, 0.031)) - 0.011, 0.013));
  paint = mix(paint, skin, fillw(face, 0.1));

  // Looped bow under the chin, then a rosette between two leaves.
  vec2 b = vec2(x - 0.094, p.y - 0.045);
  float bow = length(vec2(b.x * 0.59, b.y - 0.38 * b.x)) - 0.058;
  paint = mix(paint, mix(line, c1, 0.33), fillw(bow - 0.025, 0.04));
  paint = mix(paint, ivory, fillw(bow, 0.065));
  paint = mix(paint, c1, fillw(length(p - vec2(0.0, 0.045)) - 0.047, 0.055));
  vec2 petal = (p + vec2(0.0, 0.429)) / p_flower;
  float blossom = length(petal) - 0.162 - 0.038 * cos(p_petals * atan(petal.x, petal.y + 0.0001));
  vec2 leaf = vec2(x - 0.306, p.y + 0.507);
  float foliage = length(vec2(leaf.x * 0.52, leaf.y - 0.82 * leaf.x)) - 0.065;
  paint = mix(paint, c0 * 0.54, fillw(foliage - 0.015, 0.07));
  paint = mix(paint, ivory, fillw(foliage + 0.023, 0.06));
  paint = mix(paint, c0 * 0.52, fillw(blossom - 0.017, 0.08));
  paint = mix(paint, ivory, fillw(blossom, 0.12));
  paint = mix(paint, c0, fillw(length(petal) - 0.079, 0.05));
  float seam = p.y + 0.192 - 0.156 * x * x;
  paint = mix(paint, line, fillw(abs(seam) - 0.025, 0.03));
  float piping = min(abs(seam - 0.047), abs(seam + 0.562));
  paint = mix(paint, ivory, fillw(piping - 0.013, 0.025));

  // Narrow reflected window slides across the varnish in counterpoint to the tilt.
  float glint = p.x + 0.352 + 0.56 * (p.y + 0.31) * (p.y + 0.31) - p_shine;
  float highlight = length(vec2(glint, (p.y + 0.363) * 0.18)) - 0.041;
  paint *= 1.0 - 0.34 * smoothstep(0.12, 0.56, p.x) - 0.18 * smoothstep(-0.12, 0.0, d);
  paint = mix(paint, ivory, 0.66 * fillw(highlight, 0.06));
  paint = mix(paint, line, 0.68 * fillw(-d - 0.02, 0.035));
  return vec4(inked(paint, d * 1.55), fillw(d, 0.16));
}`,
});

export const rockerTicks = defineShape({
  name: 'rocker-ticks',
  about: 'Two short curved brush strokes follow the outgoing side of a rocking toy.',
  params: { lean: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(abs(uv.x), uv.y);
  float side = clamp(0.5 + 0.5 * sign(uv.x) * p_lean, 0.0, 1.0);
  float a = length(vec2(p.x - 0.69 + 0.14 * p.y * p.y, max(abs(p.y) - 0.53 * side, 0.0))) - 0.028 * side;
  float b = length(vec2(p.x - 0.796 + 0.11 * p.y * p.y, max(abs(p.y + 0.16) - 0.24 * side, 0.0))) - 0.022 * side;
  return vec4(mix(c0, c1, side), fillw(min(a, b), 0.045) * smoothstep(0.1, 0.48, side));
}`,
});
