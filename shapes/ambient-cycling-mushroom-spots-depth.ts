import { defineShape } from '../core/define.ts';

// Ground layers for the cycling mushroom pair. Both are sized as flat ellipses on the floor: the pool carries the
// same travelling colour cycle as the cap spots, and the shadow anchors each stalk's foot to the lit floor.

/** A pool of cycling light spilled on the floor beneath a spotted cap, with dappled patches that follow the cap's spots. */
export const mushroomPool = defineShape({
  name: 'mushroom-pool',
  about: 'A soft pool of cycling colour on the ground below a spotted mushroom cap, with dappled luminous patches.',
  params: { phase: 0, wave: 0.42, radius: 1, count: 7, light: 1, power: 2 },
  glsl: `vec3 poolDye(float ph) {
  float cyc = 3.0 * fract(ph);
  float f = smoothstep(0.06, 0.94, fract(cyc));
  return cyc < 1.0 ? mix(c0, c1, f) : (cyc < 2.0 ? mix(c1, c2, f) : mix(c2, c0, f));
}
vec2 poolDot(int i) {
  vec2 q = vec2(-0.13, 0.38);
  if (i == 1) q = vec2(0.39, 0.46);
  if (i == 2) q = vec2(-0.63, 0.35);
  if (i == 3) q = vec2(-0.38, 0.69);
  if (i == 4) q = vec2(0.09, 0.762);
  if (i == 5) q = vec2(0.785, 0.275);
  if (i == 6) q = vec2(0.59, 0.635);
  return q * vec2(0.84, 0.74);
}
float poolRad(int i) {
  float r = 0.186;
  if (i == 1) r = 0.158;
  if (i == 2) r = 0.131;
  if (i == 3) r = 0.124;
  if (i == 4) r = 0.135;
  if (i == 5) r = 0.113;
  if (i == 6) r = 0.078;
  return r * max(p_radius, 0.35) * 0.78;
}
vec4 shape(vec2 uv) {
  float gain = clamp(p_light, 0.0, 2.0);
  float r = length(uv);
  if (EDGE <= 0.2) {
    float dPool = r - 0.92;
    vec3 base = mix(c2, c0, 0.38 + 0.30 * uv.y);
    base = mix(base, c1, 0.36 * smoothstep(0.18, 0.88, r));
    float best = 1.0e3;
    vec3 spot = poolDye(p_phase - p_wave * 0.2);
    for (int i = 0; i < 7; i++) {
      if (float(i) + 0.5 < p_count) {
        vec2 q = poolDot(i);
        float rad = poolRad(i);
        float dd = length(uv - q) - rad;
        if (dd < best) {
          best = dd;
          spot = poolDye(p_phase - p_wave * (q.x / 0.84 + 0.48 * q.y / 0.74));
        }
      }
    }
    vec3 col = mix(base, spot, fillw(best, 0.3));
    float d = min(dPool, best);
    return vec4(inked(col, d), fill(d));
  }
  float x = clamp(1.0 - r / 0.97, 0.0, 1.0);
  float pool = pow(x, max(p_power, 0.6));
  float alpha = pool * 0.58 * gain;
  vec3 col = mix(mix(c2, c0, 0.35), poolDye(p_phase - p_wave * 0.25 * uv.x), 0.5 + 0.35 * x);
  for (int i = 0; i < 7; i++) {
    if (float(i) + 0.5 < p_count) {
      vec2 q = poolDot(i);
      float rad = poolRad(i);
      float dd = length(uv - q) - rad;
      float disk = fillw(dd, rad);
      float aura = EDGE * 0.55 * halo(max(dd, 0.0), rad * 1.75);
      float a = max(disk, aura);
      vec3 dye = poolDye(p_phase - p_wave * (q.x / 0.84 + 0.48 * q.y / 0.74));
      vec3 pigment = mix(dye, c0, 0.26 * disk);
      float k = clamp(a * 1.15, 0.0, 1.0);
      col = mix(col, pigment, k);
      alpha = max(alpha, a * 0.9 * gain);
    }
  }
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`,
});

/** A soft contact shadow under a stalk: feathered dark ellipse in soft styles, two-tone opaque patch in flat ones. */
export const mushroomStemShadow = defineShape({
  name: 'mushroom-stem-shadow',
  about: 'A soft contact shadow under a mushroom stalk, dark tinted from the cap colour with a lighter penumbra.',
  params: { dense: 0.55, soft: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rimR = 0.78 + 0.14 * p_soft;
  float innerR = rimR - mix(0.10, 0.46, p_soft);
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float d = clamp(p_dense, 0.0, 1.0);
  float pen = 1.0 - smoothstep(innerR, rimR, r);
  float umb = 1.0 - smoothstep(innerR * 0.32, innerR, r);
  float aSoft = clamp(pen * mix(0.26, 0.58, d) + umb * mix(0.08, 0.22, d), 0.0, 0.82);
  vec3 softCol = mix(mix(c1, c0, 0.34) * 0.14, mix(c0, c1, 0.22) * 0.40, smoothstep(0.0, max(innerR, 0.05), r));
  float dIn = r - innerR;
  float dOut = r - rimR;
  vec3 colInner = mix(c1, c0, 0.12) * mix(0.42, 0.14, d);
  vec3 colOuter = mix(c0, c1, 0.38) * mix(0.86, 0.48, d);
  vec3 colFlat = mix(colOuter, colInner, fillw(dIn, 0.5));
  float aFlat = max(fillw(dIn, 0.5), fillw(dOut, 0.42));
  colFlat = inked(colFlat, dOut);
  return vec4(mix(colFlat, softCol, softTheme), mix(aFlat, aSoft, softTheme));
}`,
});
