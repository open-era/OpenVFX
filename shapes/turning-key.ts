import { defineShape } from '../core/define.ts';

/** A skeleton key in profile: ringed bow, collared shaft and two teeth, with a solid beveled edge. */
export const turningKey = defineShape({
  name: 'turning-key',
  about: 'A skeleton key in profile with a ringed bow, collared shaft and two comb teeth, shaded with a solid beveled side face.',
  params: { bow: 0.3, cut: 0.28, bulk: 1, echo: 0, sheen: 1 },
  glsl: `float keyBox(vec2 p, vec2 halfSize, float r) {
  vec2 q = abs(p) - halfSize + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float keyDist(vec2 p) {
  vec2 bc = p - vec2(-0.58, 0.0);
  float bow = max(length(bc) - p_bow, p_bow * 0.46 - length(bc));
  float bar = keyBox(p - vec2(0.61, -0.030), vec2(0.25, 0.050), 0.022);
  float toothA = keyBox(p - vec2(0.485, -0.052 - p_cut * 0.5), vec2(0.095, p_cut * 0.5), 0.020);
  float toothB = keyBox(p - vec2(0.722, -0.052 - p_cut * 0.36), vec2(0.082, p_cut * 0.36), 0.020);
  float teeth = min(min(bar, toothA), toothB);
  float shaft = keyBox(p - vec2(0.25, 0.0), vec2(0.61, 0.052), 0.028);
  float collarA = keyBox(p - vec2(-0.305, 0.0), vec2(0.052, 0.108), 0.022);
  float collarB = keyBox(p - vec2(-0.175, 0.0), vec2(0.027, 0.084), 0.016);
  float collarC = keyBox(p - vec2(0.34, 0.0), vec2(0.045, 0.090), 0.020);
  float full = min(min(min(shaft, collarA), min(collarB, collarC)), min(bow, teeth));
  float ghosts = min(bow, teeth);
  return mix(full, ghosts, clamp(p_echo, 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 off = vec2(0.034, -0.027) * p_bulk;
  float dFront = keyDist(uv);
  float dBack = keyDist(uv - off);
  float d = min(dFront, dBack);
  float teethD = min(min(
    keyBox(uv - vec2(0.61, -0.030), vec2(0.25, 0.050), 0.022),
    keyBox(uv - vec2(0.485, -0.052 - p_cut * 0.5), vec2(0.095, p_cut * 0.5), 0.020)),
    keyBox(uv - vec2(0.722, -0.052 - p_cut * 0.36), vec2(0.082, p_cut * 0.36), 0.020));
  float g = smoothstep(-0.36, 0.26, uv.y);
  vec3 face = mix(c1, c0, 0.30 + 0.70 * g);
  float teethSurf = 1.0 - smoothstep(-0.010, 0.010, teethD);
  face = mix(face, mix(c2, c0, 0.34), 0.82 * p_sheen * teethSurf);
  float rim = smoothstep(-0.030, 0.0, dFront);
  float lit = clamp(0.5 - uv.y * 1.05 - uv.x * 0.42, 0.0, 1.0);
  face = mix(face, mix(c1, c2, 0.25 + 0.75 * lit), 0.62 * rim * p_sheen);
  float tips = 1.0 - smoothstep(-0.32, -0.10, uv.y);
  face = mix(face, c2, 0.55 * tips * p_sheen * teethSurf);
  float band = 1.0 - smoothstep(0.05, 0.15, abs(uv.x * 0.72 + uv.y - 0.05));
  face = mix(face, c2, 0.22 * band * p_sheen);
  vec3 shade = mix(c1, c0, 0.14) * 0.74;
  float front = 1.0 - smoothstep(-0.007, 0.007, dFront);
  vec3 paint = mix(shade, face, front);
  float a = fillw(d, 0.22);
  return vec4(inked(paint, d * 1.8), a);
}`,
});

/** A round lock escutcheon with a beveled rim, groove, four rivets and a glowing keyhole. */
export const lockPlate = defineShape({
  name: 'lock-plate',
  about: 'A round beveled lock escutcheon plate with a rim groove, four rivets and a glowing keyhole.',
  params: { lit: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float plate = r - 0.86;
  float lit = clamp(p_lit, 0.0, 1.6);
  float rimMask = smoothstep(0.67, 0.71, r);
  vec3 face = c0 * (0.46 + 0.08 * (1.0 - smoothstep(0.05, 0.68, r)));
  float groove = 1.0 - smoothstep(0.0, 0.020, abs(r - 0.6));
  face = mix(face, c0 * 0.24, groove * 0.8);
  float ring = 1.0 - smoothstep(0.0, 0.016, abs(r - 0.4));
  face = mix(face, mix(c0, c1, 0.55), ring * 0.5);
  float hl = clamp(0.5 - uv.y * 1.15 - uv.x * 0.6, 0.0, 1.0);
  vec3 rimPaint = mix(c1, c2, 0.18 + 0.62 * hl);
  vec3 paint = mix(face, rimPaint, rimMask);
  vec2 q = abs(uv);
  float rivet = length(q - vec2(0.515, 0.515)) - 0.058;
  float rivetMask = fillw(rivet, 0.12);
  paint = mix(paint, mix(c1, c2, 0.25 + 0.6 * hl), rivetMask);
  float rivetDot = 1.0 - smoothstep(-0.018, 0.018, rivet);
  paint = mix(paint, c0 * 0.28, rivetDot * 0.8);
  float head = length(uv - vec2(0.0, 0.17)) - 0.14;
  float hw = mix(0.07, 0.175, clamp((0.17 - uv.y) / 0.56, 0.0, 1.0));
  float slot = max(abs(uv.x) - hw, max(uv.y - 0.17, -0.39 - uv.y));
  float hole = min(head, slot);
  float lip = 1.0 - smoothstep(0.0, 0.045, abs(hole - 0.035));
  paint = mix(paint, c0 * 0.2, lip * 0.85);
  float holeMask = 1.0 - smoothstep(-0.008, 0.008, hole);
  float glow = halo(max(hole + 0.02, 0.0), 0.34) * (0.3 + 0.7 * clamp(lit, 0.0, 1.0));
  paint = mix(paint, c2, 0.5 * glow);
  vec3 holePaint = mix(mix(c2, c0 * 0.42, 0.5), c2, clamp(lit * 0.9, 0.0, 1.0));
  paint = mix(paint, holePaint, holeMask);
  float a = fillw(plate, 0.28);
  return vec4(inked(paint, plate * 1.8), a);
}`,
});
