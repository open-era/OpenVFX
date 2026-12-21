import { defineShape } from '../core/define.ts';

export const brokenSlate = defineShape({
  name: 'broken-slate',
  about: 'A chipped slab with a split grain, broken bevels and mineral flecks.',
  params: { mineral: 1, exposure: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.04, 1.36);
  vec2 grain = q + PLAY * 8.0;
  float chip = vnoise(grain * 9.0) - 0.5;
  float side = max(abs(q.x + 0.11*q.y) - 0.88, abs(q.y - 0.08*q.x) - 0.79);
  float cut = max(abs(0.78*q.x + 0.64*q.y) - 0.91, abs(0.54*q.x - 0.84*q.y) - 0.86);
  float d = max(side, cut) + 0.075 * chip;
  float vein = q.x + 0.48*q.y + 0.18*abs(q.y + 0.1) + 0.07*chip;
  float split = min(abs(vein + 0.47), abs(vein - 0.53 + 0.35*abs(q.y - 0.2)));
  float facet = vnoise(floor(grain * vec2(6.0, 10.0)));
  float sand = vnoise(grain * 45.0);
  float left = smoothstep(-0.5, -0.45, vein + 0.09*chip);
  float right = smoothstep(0.33, 0.41, vein + 0.35*abs(q.y - 0.2));
  vec3 strata = mix(mix(c1, c0, left), c2, right);
  vec3 stone = mix(strata, mix(c1, c2, facet), 0.13 + 0.09*sand);
  float mineral = 0.3*stone.r + 0.58*stone.g + 0.12*stone.b;
  stone = mix(stone, vec3(mineral), p_mineral);
  float value = 0.67 + 0.22*chip + 0.14*sand + 0.11*step(0.86, sand);
  value *= mix(0.44, 1.0, smoothstep(0.0, 0.019, split));
  value *= mix(1.0, 0.54 + 0.42*q.y - 0.14*q.x, smoothstep(-0.14, -0.10, d + chip*0.07));
  return vec4(inked(stone * value * p_exposure, d * 1.8), fillw(d, 0.23));
}`,
});

export const siltBlot = defineShape({
  name: 'silt-blot',
  about: 'A wet silt blot soaks out into a grainy tide line as its glint goes away.',
  params: { wet: 1, ochre: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 st = uv + SEED * 7.0;
  float grit = vnoise(st * 25.0);
  float lobes = vnoise(st * 4.2) - 0.5;
  float d = length(uv) - 0.59 + lobes * 0.32 + (grit - 0.5)*0.09;
  float flecks = length(uv) - 0.86 + 0.15 * lobes;
  float speck = max(flecks, (0.81 - vnoise(st * 9.5))*0.5);
  d = min(d, speck);
  float edge = smoothstep(-0.16, -0.025, d);
  vec3 clay = mix(c0, c1, 0.22 + 0.3*grit + 0.34*edge);
  clay *= mix(0.61, 0.32, p_ochre) * (0.9 + 0.28*lobes - 0.44*edge + 0.2*grit);
  float glint = abs(length(uv + vec2(0.07, -0.04)) - 0.33) + 0.07*lobes;
  float sheen = (1.0 - smoothstep(0.012, 0.055, glint)) * smoothstep(0.15, 0.41, uv.y - uv.x);
  return vec4(inked(mix(clay, c2, sheen * p_wet * 0.8), d * 2.5), fillw(d, 0.17));
}`,
});
