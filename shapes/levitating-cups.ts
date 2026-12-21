import { defineShape } from '../core/define.ts';

/** A flared porcelain bowl, a loop handle and an elliptical foot, all in cup space. */
export const teaCup = defineShape({
  name: 'levitating-teacup',
  about: 'A glazed teacup with a scalloped band, a raised foot and a pool of luminous tea.',
  params: { side: 1, heat: 0.5, depth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_side + 0.09, uv.y / p_depth);
  float t = clamp((0.32 - q.y) / 0.77, 0.0, 1.0);
  float radius = 0.615 - 0.073 * t - 0.31 * pow(t, 3.8);
  float bowl = max(abs(q.x) - radius, max(q.y - 0.32, -0.45 - q.y));
  float foot = length(vec2(q.x, (q.y + 0.455) * 3.6)) - 0.32;
  float handle = abs(length((q - vec2(0.662, 0.027)) * vec2(1.06, 0.94)) - 0.226) - 0.058;
  float lip = (length(vec2(q.x, (q.y - 0.32) * 3.65)) - 0.626) * 0.44;
  float d = min(min(bowl, lip), min(handle, foot * 0.45));
  float x = q.x / radius;
  float band = q.y + 0.085 * (1.0 - x * x);
  float light = clamp(0.86 - 0.74 * abs(x + 0.27) - 0.47 * t + 0.36 * p_heat, 0.0, 1.0);
  vec3 glaze = mix(c1, c0, light);
  float trim = abs(band - 0.118 + 0.038 * cos(10.0 * x)) - 0.023;
  float jewel = abs(x) * 0.63 + abs(band + 0.095) - 0.127;
  float shine = length(vec2((x + 0.68) * 2.1, (band + 0.137) * 1.3)) - 0.129;
  glaze = mix(glaze, c2, fillw(min(jewel, trim), 0.1));
  glaze = mix(glaze, c2, fillw(shine, 0.1) * 0.82);
  vec3 porcelain = mix(mix(c0, c2, 0.4 + 0.42 * p_heat), glaze, fillw(bowl, 0.3));
  float tea = length(vec2(q.x, (q.y - 0.32) * 4.5));
  vec3 brew = mix(c1, c2, clamp(p_heat * 0.86 + 0.38 - tea * 0.64, 0.0, 1.0));
  vec3 rim = mix(c2, brew, fillw((tea - 0.538) * 0.42, 0.12));
  vec3 rgb = mix(porcelain, rim, fillw(lip, 0.25));
  return vec4(inked(rgb, d * 1.55), fillw(d, 0.36));
}`,
});

export const teaGleam = defineShape({
  name: 'floating-tea-gleam',
  about: 'A crescent of light travels across the tea and a pair of four-point glints lifts off the rim.',
  params: { heat: 0.5, side: 1, depth: 1, glint: 0.15, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_side + 0.09, uv.y - 0.32 * p_depth);
  float r = length(vec2(q.x, q.y * 4.5 / p_depth));
  float crescent = max(abs(r - 0.416) * 0.26 - 0.018 - 0.012 * p_heat, q.y + 0.012);
  vec2 a = abs(q - vec2(-0.265 + p_drift, 0.26 + 0.18 * p_heat));
  vec2 b = abs(q - vec2(0.31 + p_drift, 0.22 + 0.05 * p_heat));
  float star = min(a.x + 0.68 * a.y + 19.0 * a.x * a.y - p_glint * (0.42 + 0.58 * p_heat),
                   b.x + 0.74 * b.y + 23.0 * b.x * b.y - p_glint * (0.65 - 0.33 * p_heat));
  float d = min(crescent, star);
  float aura = EDGE * (0.14 + 0.7 * p_heat) * halo(max(r * 0.46 - 0.12, 0.0), 0.35);
  return vec4(mix(c0, c1, fillw(d, 0.14)), max(aura, fillw(d, 0.14)));
}`,
});

export const teaAura = defineShape({
  name: 'floating-tea-aura',
  about: 'A breathing nimbus breaks into two bright arcs on either side of the hovering cup.',
  params: { heat: 0.5, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float gap = abs(dot(uv, vec2(cos(p_turn), sin(p_turn))));
  float d = max(abs(r - 0.78) - 0.024 - 0.024 * p_heat, 0.73 - 0.19 * p_heat - gap);
  float ray = fillw(d, 0.1);
  float mist = EDGE * halo(r, 0.86) * (0.28 + 0.72 * p_heat);
  return vec4(mix(c0, c1, ray), max(ray, mist));
}`,
});

export const teaPool = defineShape({
  name: 'floating-tea-pool',
  about: 'Light reflected below the cup with a broken orbital ripple around the centre.',
  params: { heat: 0.5, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float arc = abs(dot(uv, vec2(cos(p_turn), sin(p_turn))));
  float wave = max(abs(r - 0.78) - 0.065, 0.23 - arc);
  float pool = r - 0.36 - 0.17 * p_heat;
  float d = min(wave, pool);
  vec3 rgb = mix(c0, c1, fill(pool) * (0.4 + 0.6 * p_heat));
  return vec4(inked(rgb, d * 1.7), max(fill(d), EDGE * 0.55 * halo(max(pool, 0.0), 0.37)));
}`,
});
