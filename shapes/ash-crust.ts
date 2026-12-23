import { defineShape } from '../core/define.ts';

// A dry mound of ash on the ground, pushed open from the middle by a clump of shoots: ragged crumbly rim,
// radial cracks that widen as the gap opens, and a wear control that eats it away in crumbly patches.
export const ashCrust = defineShape({
  name: 'ash-crust',
  about: 'A dry cracked ash mound pushed open from the middle into a ragged clearing with crumbling lips.',
  params: { gap: 0.05, grain: 17, ridges: 7, grey: 1, wear: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  vec2 dir = vec2(cos(a), sin(a));
  float seed = PLAY * 7.31;
  float lobes = vnoise(dir * 2.4 + vec2(seed, -seed));
  float crumble = vnoise(dir * 7.0 + vec2(-seed, seed * 1.7));
  float coarse = vnoise(uv * 3.2 - seed);
  float grit = vnoise(uv * p_grain + seed);
  float crumb = hash21(floor(uv * p_grain * 1.7 + seed));
  float outer = clamp(0.79 + 0.21 * (lobes - 0.5) + 0.06 * (crumble - 0.5) + 0.05 * sin(a * 5.0 + seed), 0.55, 0.94);
  float inner = p_gap * (0.58 + 0.22 * vnoise(dir * 4.6 - vec2(seed, seed)) + 0.05 * sin(a * p_ridges + seed * 2.0));
  float d = max((r - outer) * 0.7, (inner - r) * 0.7);
  d += 0.05 * (grit - 0.5) + 0.07 * (lobes - 0.5) + 0.035 * (crumble - 0.5);
  float open = smoothstep(0.12, 0.7, p_gap);
  float crack = abs(sin(a * p_ridges + seed + 1.4 * sin(r * 5.0 - seed) + 0.4 * coarse));
  d += open * (0.08 + 0.06 * coarse) * (1.0 - smoothstep(0.0, 0.24, crack));
  d += p_wear * (0.32 + 0.5 * crumb) + p_wear * p_wear * 2.4;
  float shade = clamp(0.5 + 0.62 * (coarse - 0.5) + 0.42 * (grit - 0.5) + 0.35 * (inner - r), 0.0, 1.0);
  vec3 ash = mix(c0, c1, shade);
  float lip = (1.0 - smoothstep(0.0, 0.3, r - inner - 0.06)) * smoothstep(0.04, 0.18, p_gap);
  float rim = (1.0 - smoothstep(0.0, 0.2, outer - r)) * smoothstep(0.5, 0.82, grit);
  ash = mix(ash, c2, 0.5 * lip + 0.34 * rim);
  ash = mix(ash, ash * 0.5, 0.35 * smoothstep(0.68, 0.9, 1.0 - grit));
  float crackTone = 1.0 - smoothstep(0.0, 0.22, crack);
  ash = mix(ash, ash * 0.42, 0.65 * crackTone * open * smoothstep(0.1, 0.3, r - inner));
  float tone = ash.r * 0.299 + ash.g * 0.587 + ash.b * 0.114;
  ash = mix(ash, vec3(tone), p_grey);
  return vec4(inked(ash, d * 1.5), fillw(d * 1.15, 0.35));
}`,
});
