import { defineShape } from '../core/define.ts';

/** Front face of a rounded suitcase: strap bands, corner patches and a round emblem. */
export const suitcaseFace = defineShape({
  name: 'glowing-luggage-suitcase',
  about: 'Rounded suitcase face with two ribbed strap bands, corner patches and a round emblem.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = abs(uv) - vec2(0.61, 0.73);
  float d = length(max(p, 0.0)) + min(max(p.x, p.y), 0.0) - 0.15;
  float rib = fillw(abs(abs(uv.x) - 0.3) - 0.055, 0.18) * fillw(abs(uv.y) - 0.66, 0.34);
  float corner = fillw(max(0.52 - abs(uv.x), 0.62 - abs(uv.y)), 0.18);
  float badge = abs(length(uv - vec2(0.0, 0.06)) - 0.13) - 0.042;
  vec3 col = mix(c0, c2, 0.26 * smoothstep(-0.8, 0.8, uv.y) + 0.08 * smoothstep(0.1, 0.7, abs(uv.x)));
  col = mix(col, c1, 0.85 * max(rib, 0.75 * corner));
  col = mix(col, c2, fillw(badge, 0.1));
  return vec4(inked(col, d), fill(d));
}`,
});

/** Front face of a soft duffel: belly highlight, zip band, zipper pull and side seams. */
export const duffelFace = defineShape({
  name: 'glowing-luggage-duffel',
  about: 'Rounded duffel bag face with a zip band, a pull and two curved side seams.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = abs(uv) - vec2(0.64, 0.52);
  float d = length(max(p, 0.0)) + min(max(p.x, p.y), 0.0) - 0.22;
  float zip = fillw(abs(uv.y - 0.3) - 0.045, 0.16) * fillw(abs(uv.x) - 0.62, 0.3);
  float pull = fillw(max(abs(uv.x - 0.16) - 0.05, abs(uv.y - 0.3) - 0.07), 0.12);
  float seam = fillw(abs(abs(uv.x) - 0.52) - 0.038, 0.15) * fillw(abs(uv.y + 0.06) - 0.36, 0.3);
  float belly = (1.0 - smoothstep(0.1, 0.78, abs(uv.x))) * (0.55 + 0.45 * (1.0 - smoothstep(-0.35, 0.55, uv.y)));
  vec3 col = mix(c0, c2, 0.42 * belly);
  col = mix(col, c1, 0.8 * max(zip, seam));
  col = mix(col, c2, pull);
  return vec4(inked(col, d), fill(d));
}`,
});

/** Front face of a round pouch: belly highlight, drawstring band, seams and a small label. */
export const pouchFace = defineShape({
  name: 'glowing-luggage-pouch',
  about: 'Round pouch bag face with a drawstring band, gathered seams and a small label.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.86;
  float band = fillw(abs(uv.y - 0.46) - 0.05, 0.16) * fillw(abs(uv.x) - 0.54, 0.3);
  float seam = fillw(abs(abs(uv.x) - 0.3) - 0.035, 0.15) * fillw(abs(uv.y + 0.12) - 0.34, 0.3);
  float label = fillw(max(abs(uv.x) - 0.15, abs(uv.y + 0.1) - 0.1), 0.12);
  vec3 col = mix(c0, c2, 0.45 * (1.0 - smoothstep(0.0, 0.82, r)) * (0.6 + 0.4 * (1.0 - smoothstep(-0.4, 0.5, uv.y))));
  col = mix(col, c1, 0.82 * max(band, 0.7 * seam));
  col = mix(col, c1, 0.8 * label);
  return vec4(inked(col, d), fill(d));
}`,
});
