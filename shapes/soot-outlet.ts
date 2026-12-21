import { defineShape } from '../core/define.ts';

/** Rolled end of a tailpipe in three-quarter view. The mouth sits at x = 0.6. */
export const sootOutlet = defineShape({
  name: 'soot-outlet',
  about: 'A short exhaust sleeve with a crimped collar and a dark oval bore.',
  params: { patina: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = 1.35 * uv.x, y = 1.35 * uv.y;
  float shaft = max(abs(y) - 0.52, abs(x + 0.18) - 0.75);
  float cap = length(vec2((x + 0.91) * 8.0, y)) - 0.52;
  float band = max(abs(y) - 0.62, abs(x + 0.57 + 0.11 * (1.0 - y*y)) - 0.11);
  float rim = length(vec2((x - 0.60) * 2.18, y));
  float lip = min(rim - 0.68, max(abs(y) - 0.68, abs(x - 0.49) - 0.11));
  float d = min(min(shaft, cap), min(band, lip));
  vec3 steel = mix(c1, c0, 0.14 + 0.58 * smoothstep(-0.35, 0.38, y));
  steel = mix(steel, c2, 0.84 * fillw(abs(y - 0.27) - 0.057, 0.08));
  steel *= 0.48 + 0.52 * smoothstep(-0.34, -0.27, y);
  steel = mix(steel, mix(c1, c2, smoothstep(-0.55, 0.62, y)), fillw(band, 0.11));
  steel = mix(steel, c1 * 0.33, fillw(abs(band) - 0.026, 0.04));
  steel = mix(steel, mix(c1, c2, 0.55 + 0.42*y), fillw(lip, 0.15));
  steel = mix(steel, c1 * (0.055 + 0.18 * smoothstep(0.34, 0.50, rim)), fillw(rim - 0.51, 0.1));
  vec3 metal = mix(steel, vec3((steel.r + steel.g + steel.b) / 3.0), p_patina * 0.82);
  return vec4(inked(metal, d), fillw(d, 0.2));
}`,
});
