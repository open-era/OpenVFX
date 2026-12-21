import { defineShape } from '../core/define.ts';

/** A curved kite shield with a folded face, bevel and inset compass jewel. */
export const spiralEscutcheon = defineShape({
  name: 'spiral-escutcheon',
  about: 'Pointed shield with rolled shoulders and a raised lozenge on its centre ridge.',
  params: { rim: 0.105, jewel: 0.28, gleam: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float roof = uv.y - (0.89 - 0.24 * (1.0 - exp(-4.4 * x)));
  float foot = (0.56 * x + 0.97 * x * x * x - 0.91 - uv.y) / (1.1 + 1.6 * x * x);
  float side = x - 0.69 - 0.05 * uv.y;
  float d = max(max(roof, foot), side);
  float ridge = step(uv.x, 0.0);
  float shine = 1.0 - smoothstep(0.0, 0.16, abs(uv.x + uv.y * 0.42 - p_gleam));
  float edge = 1.0 - smoothstep(0.0, 0.055, abs(d + p_rim));
  vec3 face = mix(c0, c1, 0.06 + 0.23 * ridge + 0.16 * shine);
  float lip = fillw(-d - p_rim, 0.1);
  vec3 frame = mix(c1, c2, clamp(0.24 + 0.28 * uv.y + 0.17 * ridge + 0.46 * shine, 0.0, 1.0));
  vec3 rgb = mix(face, frame, lip);
  rgb = mix(rgb, c0, edge * 0.7);
  rgb = mix(rgb, c1, stroke(d + p_rim + 0.066, 0.021) * 0.85);
  float j = (x * 1.48 + abs(uv.y - 0.06) - p_jewel) * 0.6;
  vec3 gem = mix(c1, c2, 0.15 + ridge * 0.34 + 0.45 * step(0.06, uv.y));
  rgb = mix(rgb, c1, stroke(j - 0.052, 0.022));
  rgb = mix(rgb, gem, fillw(j, 0.18));
  return vec4(inked(rgb, d * 1.65), fillw(d, 0.35));
}`,
});
