import { defineShape } from '../core/define.ts';

/** A foreshortened slope of overlapping barrel tiles with a rolled front edge. */
export const eaveTiles = defineShape({
  name: 'eave-tiles',
  about: 'Fluted roof tiles, seen from just below their raised ends.',
  params: { channels: 7 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y - 0.17 * pow(abs(uv.x), 4.0);
  float t = clamp((y + 0.54) / 1.26, 0.0, 1.0);
  float span = 0.96 - 0.15 * t;
  float cell = (uv.x / span * 0.5 + 0.5) * p_channels;
  float x = fract(cell) - 0.5;
  float arch = cos(6.2831853 * x);
  float lip = y + 0.54 - 0.11 * arch;
  float edge = max(abs(uv.x) - span, max(-lip - 0.17, y - 0.72));
  float ridge = smoothstep(-0.65, 1.0, arch);
  float lightSide = smoothstep(0.02, 0.10, x) * (1.0 - smoothstep(0.12, 0.36, x));
  vec3 tile = mix(c0, c1, 0.48 * ridge + 0.20 * lightSide);
  float seam = abs(lip - 0.62);
  tile = mix(tile, c0 * 0.53, 1.0 - smoothstep(0.025, 0.07, seam));
  tile = mix(tile, c2, 0.58 * lightSide * smoothstep(0.08, 0.30, lip));
  vec3 rim = mix(c0 * 0.50, c1, 0.32 * ridge);
  rim = mix(rim, c2, 0.78 * (1.0 - smoothstep(0.02, 0.065, abs(lip))));
  vec3 col = mix(rim, tile, smoothstep(0.03, 0.08, lip));
  return vec4(inked(col, edge * 2.0), fillw(edge, 0.08));
}`,
});
