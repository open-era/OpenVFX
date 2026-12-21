import { defineShape } from '../core/define.ts';

// The aperture moves in floor coordinates. Its tilt never turns the stone courses.
const aperture = `float windowDistance(vec2 q) {
  vec2 local = rot2(p_angle) * q;
  return length(vec2(local.x, local.y / p_depth)) - 0.76;
}`;

export const sunWindow = defineShape({
  name: 'sun-window',
  about: 'Oblique elliptical daylight with a soft penumbra and a hotter sunward side.',
  params: { angle: 0.18, depth: 0.54, feather: 0.12 },
  glsl: `${aperture}
vec4 shape(vec2 uv) {
  float d = windowDistance(uv);
  float lip = smoothstep(-p_feather * 1.9, 0.0, d);
  float heat = 1.0 - smoothstep(-0.72, -0.04, d - 0.20 * uv.y + 0.12 * uv.x);
  if (EDGE < 0.2) {
    heat = floor(heat * 3.0 + 0.5) / 3.0;
    lip = step(0.56, lip);
  }
  vec3 tint = mix(mix(c0, c1, 0.32 * heat), c2, lip * 0.27);
  float cover = EDGE < 0.2 ? fill(d) : 1.0 - smoothstep(-p_feather, p_feather, d);
  return vec4(inked(tint, d * 2.7), cover);
}`,
});

export const sunPaving = defineShape({
  name: 'sun-paving',
  about: 'Staggered worn flagstones with chipped joints, pitted faces and light catching one bevel.',
  params: { angle: 0.18, depth: 0.54, span: 1, origin: 0, grain: 1, phase: 1, seam: 0.03 },
  glsl: `${aperture}
vec4 shape(vec2 uv) {
  vec2 floorPt = uv * p_span + vec2(p_origin, 0.0);
  vec2 q = floorPt * vec2(2.2, 3.8) * p_grain + vec2(p_phase, p_phase * 0.37);
  q.x += 0.14 * q.y;
  float grit = vnoise(q * 12.0);
  q += 0.029 * (grit - 0.5) + 0.055 * (vnoise(q * 3.4) - 0.5);
  float row = floor(q.y);
  q.x *= 0.8 + 0.53 * hash21(vec2(1.8, row));
  q.x += 0.49 * mod(row, 2.0) + 0.28 * hash21(vec2(row, 3.2));
  float stone = hash21(floor(q));
  vec2 b = (abs(fract(q) - 0.5) - 0.45) * vec2(1.72, 1.0);
  float joint = length(max(b, vec2(0.0))) + min(max(b.x,b.y), 0.0) - 0.05;
  float cut = smoothstep(-p_seam - 0.009, -p_seam + 0.009, joint);
  float bevel = (1.0 - smoothstep(p_seam, p_seam * 2.6, -joint)) * (1.0 - cut);
  float lit = step(0.5, b.x > b.y ? fract(q.x) : fract(q.y));
  float pit = smoothstep(0.78, 0.9, grit);
  float wear = 0.18 * stone + 0.14 * grit + pit * 0.42;
  vec3 rock = mix(c0, c1, stone);
  vec3 tint = mix(rock, c2, bevel * lit);
  tint *= 1.0 - 0.64 * cut;
  float opacity = max(wear, max(cut * 0.9, bevel * (0.4 + lit * 0.55)));
  if (EDGE < 0.2) opacity = step(0.39, opacity);
  return vec4(tint, opacity * fillw(windowDistance(uv) + 0.01, 0.15));
}`,
});
