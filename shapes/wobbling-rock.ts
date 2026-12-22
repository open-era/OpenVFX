import { defineShape } from '../core/define.ts';

/**
 * Faceted boulder silhouette, used where the rock is drawn flat (Canvas 2D, lite hosts and fallback).
 * A flat base, a tapered top and a lumpy outline, shaded in four facet bands lit from the upper left.
 * c0 is the lit body, c1 the shaded side, c2 the sunlit highlight.
 */
export const wobblingRock = defineShape({
  name: 'wobbling-rock',
  about: 'A lumpy faceted boulder silhouette with a flat base and a lit upper left, for a wobbling stone.',
  params: { lump: 0.5, facet: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float taper = clamp((uv.y + 0.86) / 1.72, 0.0, 1.0);
  float halfW = 0.80 * (1.0 - 0.40 * taper * taper) + 0.045 * sin(uv.y * 2.4 + 1.1);
  float dx = abs(uv.x - 0.045 * uv.y) - (halfW - 0.16);
  float dy = abs(uv.y) - 0.69;
  float dBox = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0) - 0.16;
  float lumps = 0.055 * cos(3.0 * ang + 0.9) + 0.035 * cos(5.0 * ang - 1.3) + 0.024 * cos(2.0 * ang + 2.6);
  float d = dBox - p_lump * 1.35 * lumps;
  d = max(d, -0.86 - uv.y);
  float sector = floor((atan(uv.y + 0.16, uv.x) + 3.14159265) * 1.90985932);
  float tier = floor((uv.y + 0.86) * 3.4);
  float hsh = hash21(vec2(sector + 4.0, tier + 2.0));
  float light = clamp(0.58 - 0.46 * uv.x + 0.44 * uv.y, 0.0, 1.0);
  float shade = clamp(light * (1.0 - 0.4 * p_facet) + hsh * (0.4 * p_facet), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, smoothstep(0.16, 0.68, shade));
  rgb = mix(rgb, c2, smoothstep(0.73, 0.93, shade));
  rgb *= 0.82 + 0.18 * smoothstep(-0.86, -0.08, uv.y);
  return vec4(inked(rgb, d), fill(d));
}`,
});

/**
 * The rock itself: an original low-poly boulder of 34 vertices and 64 flat-shaded triangles.
 * Local axes are right, away and up; it stands on z = 0, is 1 unit tall and about 1.6 wide.
 */
export const ROCK_SOLID = {
  kind: 'custom' as const,
  positions: [
    0.02, -0.02, 0.0, 0.6, 0.05, 0.0, 0.52, 0.42, 0.0, 0.1, 0.66, 0.0, -0.42, 0.5, 0.0, -0.66, 0.08, 0.0,
    -0.48, -0.44, 0.0, -0.04, -0.64, 0.0, 0.44, -0.46, 0.0, 0.76, 0.1, 0.36, 0.62, 0.54, 0.36, 0.14, 0.8, 0.36,
    -0.48, 0.62, 0.36, -0.78, 0.12, 0.36, -0.56, -0.52, 0.36, -0.06, -0.76, 0.36, 0.5, -0.54, 0.36, 0.58, 0.12, 0.7,
    0.44, 0.46, 0.7, 0.02, 0.58, 0.7, -0.4, 0.42, 0.7, -0.6, 0.04, 0.7, -0.42, -0.42, 0.7, 0.0, -0.56, 0.7,
    0.42, -0.4, 0.7, 0.26, 0.04, 0.9, 0.22, 0.24, 0.9, 0.02, 0.3, 0.9, -0.18, 0.22, 0.9, -0.28, 0.02, 0.9,
    -0.16, -0.22, 0.9, 0.06, -0.26, 0.9, 0.22, -0.16, 0.9, 0.06, -0.05, 1.0,
  ],
  indices: [
    0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4, 0, 6, 5, 0, 7, 6, 0, 8, 7, 0, 1, 8,
    1, 2, 10, 1, 10, 9, 2, 3, 11, 2, 11, 10, 3, 4, 12, 3, 12, 11, 4, 5, 13, 4, 13, 12,
    5, 6, 14, 5, 14, 13, 6, 7, 15, 6, 15, 14, 7, 8, 16, 7, 16, 15, 8, 1, 9, 8, 9, 16,
    9, 10, 18, 9, 18, 17, 10, 11, 19, 10, 19, 18, 11, 12, 20, 11, 20, 19, 12, 13, 21, 12, 21, 20,
    13, 14, 22, 13, 22, 21, 14, 15, 23, 14, 23, 22, 15, 16, 24, 15, 24, 23, 16, 9, 17, 16, 17, 24,
    17, 18, 26, 17, 26, 25, 18, 19, 27, 18, 27, 26, 19, 20, 28, 19, 28, 27, 20, 21, 29, 20, 29, 28,
    21, 22, 30, 21, 30, 29, 22, 23, 31, 22, 31, 30, 23, 24, 32, 23, 32, 31, 24, 17, 25, 24, 25, 32,
    33, 25, 26, 33, 26, 27, 33, 27, 28, 33, 28, 29, 33, 29, 30, 33, 30, 31, 33, 31, 32, 33, 32, 25,
  ],
};
