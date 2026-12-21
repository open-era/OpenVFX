import { defineShape } from '../core/define.ts';

/** The stalk end is fixed. The bend moves the tip more than the wet midrib. */
export const rainBlade = defineShape({
  name: 'rain-blade',
  about: 'A folded, pointed leaf with paired veins and a flexible drip tip.',
  params: { side: 1, bend: 0, slope: 0.22, breadth: 0.45 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * p_side;
  float s = clamp(0.5 + x * 0.54, 0.0, 1.0);
  float arch = 4.0 * s * (1.0 - s);
  float mid = p_slope * x + 0.13 * arch - p_bend * s * s;
  float y = uv.y - mid;
  float halfBlade = p_breadth * arch * (1.18 - 0.52 * s);
  float d = max(abs(x) - 0.926, abs(y) - halfBlade);
  float z = abs(y) / max(0.02, halfBlade);
  float stripe = 5.0 * (s - 0.33 * abs(y) - 0.06 * z * z);
  float veins = fillw(abs(fract(stripe) - 0.5) * 0.32 - 0.016, 0.036) * (1.0 - smoothstep(0.51, 0.97, z));
  float top = smoothstep(-0.012, 0.012, y);
  vec3 blade = mix(c1, c0, (0.14 + 0.65 * top) * (1.0 - 0.32 * z));
  float fold = smoothstep(0.37, 0.58, z + 0.1 * sin(6.28318 * stripe));
  blade = mix(blade, c2, max(0.65 * veins, 0.74 * top * fold));
  blade = mix(blade, c2, 0.9 * fillw(abs(y) - 0.032 * (1.0 - 0.7 * s), 0.04));
  return vec4(inked(blade, d), fillw(d, 0.33));
}`,
});
