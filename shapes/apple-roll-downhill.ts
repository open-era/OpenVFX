import { defineShape } from '../core/index.ts';

/**
 * Front projection of the 3D hillside bank (an extruded wedge of half-width 2.2, ridge height 1.35 and depth 2.3,
 * seen from the ground mesh's 30 degree elevation): a grass-topped parallelogram above an earthen front wall.
 */
export const hillBank = defineShape({
  name: 'hill-bank',
  about: 'A grass-topped hillside bank in front view, with a lit sloping top face over a shaded earthen wall.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * 2.2;
  float y = 0.58458 + uv.y * 1.15958;
  float ridge = 0.00957 - 0.26572 * x;
  float back = 1.15958 - 0.26572 * x;
  float dy = (y - back) * 0.96647;
  float d = max(max(abs(x) - 2.2, -0.575 - y), dy) / 1.15958;
  float band = clamp((y - ridge) / 1.15, 0.0, 1.0);
  float wall = clamp((y + 0.575) / max(ridge + 0.575, 0.001), 0.0, 1.0);
  float grit = vnoise(vec2(x * 2.6 + 17.0, y * 3.4));
  vec3 top = mix(c1, c0, clamp(0.42 + 0.4 * band + 0.18 * grit, 0.0, 1.0));
  vec3 earth = mix(c0, c1, clamp(0.68 - 0.36 * wall + 0.1 * grit, 0.0, 1.0));
  earth = mix(earth, c2, 0.28 * exp(-abs(y - ridge) * 7.0));
  float seam = smoothstep(-0.012, 0.012, y - ridge);
  vec3 col = mix(earth, top, seam);
  float tuft = 0.5 + 0.5 * sin(x * 9.5 + 1.3) * sin(x * 5.1 + 0.4);
  col = mix(col, c2, 0.22 * tuft * smoothstep(0.58, 0.92, band));
  col = mix(col, c1, 0.32 * (1.0 - smoothstep(-0.22, -0.02, d)));
  return vec4(inked(col, d), fill(d));
}`,
});

/** The apple drawn flat for 2D hosts: body, top dimple, stem, leaf and a bright glint, lit from the upper left. */
export const appleMark = defineShape({
  name: 'apple-mark',
  about: 'A round apple with a stem, a leaf and a bright highlight, lit from the upper left.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, -0.06);
  float body = length(q * vec2(1.0, 0.96)) - 0.66;
  body = max(body, 0.24 - length(uv - vec2(0.0, 0.68)));
  vec2 pa = uv - vec2(0.0, 0.44);
  vec2 ba = vec2(0.07, 0.35);
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float stem = length(pa - ba * h) - 0.045;
  vec2 lp = uv - vec2(0.235, 0.71);
  float cl = cos(-0.55), sl = sin(-0.55);
  vec2 lq = vec2(cl * lp.x + sl * lp.y, -sl * lp.x + cl * lp.y);
  float leaf = (length(lq / vec2(0.19, 0.078)) - 1.0) * 0.078;
  float d = min(body, min(stem, leaf));
  float lit = clamp(0.55 - 0.62 * uv.x + 0.34 * uv.y, 0.0, 1.0);
  vec3 skin = mix(c0, c1, 0.05 + 0.44 * lit);
  float glint = length((uv - vec2(-0.24, 0.17)) * vec2(1.0, 1.45)) - 0.095;
  skin = mix(skin, c1, 0.86 * fillw(glint, 0.15));
  vec3 stalk = mix(c2, c0, 0.35);
  float vein = abs(lq.y) / 0.078;
  vec3 lamina = mix(c2, c0, 0.3 * fillw(vein - 0.4, 0.35));
  vec3 col = mix(skin, stalk, fillw(stem, 0.08));
  col = mix(col, lamina, fillw(leaf, 0.12));
  return vec4(inked(col, d), fillw(d, 0.42));
}`,
});

/** Soft oval contact shadow for 2D hosts. */
export const contactShade = defineShape({
  name: 'contact-shade',
  about: 'A soft oval patch of contact shadow.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv * vec2(1.0, 0.94)) - 0.86;
  return vec4(c0, fillw(d, 0.85));
}`,
});
