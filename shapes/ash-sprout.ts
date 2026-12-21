import { defineShape } from '../core/define.ts';

// Split a single mound into two banks. Compress the texture against each moving lip.
export const ashBanks = defineShape({
  name: 'ash-banks',
  about: 'A powdery crust splitting outwards from the point where a shoot breaks through.',
  params: { gap: 0, grain: 18, grey: 1, wear: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float lip = p_gap * (0.92 - 0.32 * q.y * q.y);
  float x = (q.x - lip) / (1.0 - lip);
  vec2 st = vec2(sign(uv.x) * max(x, 0.0), q.y * 0.36) + PLAY * 7.0;
  float lumps = vnoise(st * 6.5) - 0.5;
  float grit = vnoise(st * p_grain) - 0.5;
  float dust = hash21(floor(st * p_grain * 2.7));
  float crest = 0.36 * exp(-12.0 * x * x) * smoothstep(0.0, 0.22, p_gap);
  float roof = 0.54 - 0.44 * x + crest + 0.37 * lumps + 0.21 * grit;
  float base = -0.37 * (1.0 - x * x) + 0.17 * lumps;
  float d = max((q.y - roof) * 0.46, (base - q.y) * 0.46);
  d = max(d, q.x - 0.87 + 0.09 * lumps);
  d = max(d, lip - q.x - 0.055 + 0.08 * grit);
  d += 0.045 * (dust - 0.5) + p_wear * (0.22 + 0.34 * dust);
  float shade = smoothstep(-0.35, 0.58, q.y + 0.35 * lumps + 0.22 * grit);
  vec3 ash = mix(c0, c1, shade);
  ash = mix(ash, c2, 0.56 * step(0.77, dust) + 0.35 * smoothstep(-0.19, 0.0, q.y - roof));
  float tone = ash.r * 0.30 + ash.g * 0.59 + ash.b * 0.11;
  return vec4(inked(mix(ash, vec3(tone), p_grey), d * 1.8), fillw(d, 0.24));
}`,
});
