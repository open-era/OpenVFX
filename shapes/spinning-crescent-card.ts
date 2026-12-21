import { defineShape } from '../core/define.ts';

// Intersect the viewing ray with the turning card. Both prints use the same
// local coordinates, including the change of handedness on the reverse.
const projection = `
  float cs = cos(p_yaw);
  float sn = sin(p_yaw);
  float side = cs < 0.0 ? -1.0 : 1.0;
  float denom = max(0.006, side * (cs - uv.x * sn * 0.25));
  float x = side * uv.x / denom;
  vec2 q = vec2(x, uv.y * (1.0 + x * sn * 0.25));
`;

export const moonFoil = defineShape({
  name: 'moon-foil',
  about: 'A two-sided card with a rolled foil edge, corner stars and inset ruled lines.',
  params: { yaw: 0, breadth: 0.47, rim: 0.043 },
  glsl: `vec4 shape(vec2 uv) {
  ${projection}
  vec2 box = abs(q) - vec2(p_breadth, 0.76) + 0.065;
  float d = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0) - 0.065;
  float endA = -cs * p_breadth / (1.0 - sn * p_breadth * 0.25);
  float endB = cs * p_breadth / (1.0 + sn * p_breadth * 0.25);
  float lip = 0.019 * abs(sn);
  float localX = clamp(uv.x, min(endA,endB), max(endA,endB));
  float apparentHeight = 0.74 * (1.0 - sn * localX * side * 0.25 / max(0.006,abs(cs)));
  float edge = max(max(min(endA,endB) - uv.x, uv.x - max(endA,endB)) - lip,
                   abs(uv.y) - apparentHeight);
  float shear = q.x + 0.32 * q.y + sn * 0.74;
  float shine = halo(abs(shear), 0.14);
  vec3 foil = mix(c2, c1, 0.13 + 0.66 * shine);
  float facets = smoothstep(0.46, 0.49, abs(q.x) * 0.8 + abs(q.y) * 0.55);
  vec3 paper = c0 * (0.52 + 0.29 * length(q) + 0.16 * shine) + c2 * (0.17 * facets);
  float rule = stroke(d + p_rim + 0.038, 0.012);
  vec2 corner = abs(q) - vec2(p_breadth - 0.145, 0.598);
  float star = abs(corner.x) + 0.72 * abs(corner.y) - 0.041;
  float clasp = abs(q.x) + abs(abs(q.y) - 0.555) - 0.052;
  float bar = max(abs(abs(q.y) - 0.555) - 0.008, abs(q.x) - p_breadth * 0.45);
  float ornaments = max(rule, fillw(min(min(star,clasp),bar), 0.055));
  vec3 face = mix(paper, foil, ornaments);
  face = mix(face, foil, fillw(-d - p_rim, 0.055));
  float cover = fillw(d, 0.17) * smoothstep(0.005, 0.036, abs(cs));
  float sidewall = fillw(edge, 0.04) * smoothstep(0.01, 0.22, abs(sn));
  return vec4(mix(c1, inked(face, d * 3.5), cover), max(cover,sidewall));
}`,
});

export const moonInlay = defineShape({
  name: 'moon-inlay',
  about: 'A luminous crescent cut from two offset circles with a star in its hollow.',
  params: { yaw: 0, radius: 0.3, phase: 0.44, radiance: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  ${projection}
  vec2 v = q / p_radius;
  vec2 cut = v - vec2(p_phase, 0.24);
  float d = max(length(v) - 1.0, 0.91 - length(cut)) * p_radius;
  vec2 ray = abs(v - vec2(0.46, 0.23));
  float jewel = (ray.x + 0.67 * ray.y + 4.5 * ray.x * ray.y - 0.19) * p_radius;
  float dist = min(d, jewel);
  float band = fillw(dist, 0.11);
  float aura = halo(max(dist,0.0), p_radiance);
  vec3 moon = mix(c0, c1, smoothstep(-0.92, 0.55, v.y));
  moon = mix(moon, c2, 0.76 * stroke(d + 0.02, 0.025));
  vec3 body = mix(c0, jewel < d ? c2 : moon, band);
  return vec4(body, max(band, EDGE * 0.86 * aura) * smoothstep(0.05, 0.22, abs(cs)));
}`,
});
