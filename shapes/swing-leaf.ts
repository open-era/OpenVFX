import { defineShape } from '../core/define.ts';

export const swingLeaf = defineShape({
  name: 'swing-leaf',
  about: 'A pointed leaf with a curved spine, short stalk and two banks of slanting veins.',
  params: { bend: 0.12, fold: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float x = (uv.x - 0.07) / 0.86;
  float arch = 1.0 - x*x;
  float y = uv.y - p_bend * arch;
  float span = arch * (0.5 - 0.085*x) * p_fold;
  float edge = max(abs(y) - span, abs(uv.x - 0.07) - 0.86);
  float stalk = max(abs(y) - 0.032, abs(uv.x + 0.81) - 0.16);
  float d = min(edge, stalk);
  float side = smoothstep(-0.035, 0.035, y);
  vec3 flesh = mix(c1, c0, 0.14 + 0.82*side) * (0.58 + 0.42*side);
  float rib = stroke(y, 0.047 - 0.023*x);
  float forks = abs(fract((x - 1.2*abs(y) + 0.08*side)*2.35 + 0.5) - 0.5);
  float veins = (1.0 - smoothstep(0.018, 0.09, forks)) * smoothstep(0.02, 0.18, span-abs(y));
  flesh = mix(flesh, c2, max(0.84*rib, 0.51*veins));
  return vec4(inked(flesh, d), fillw(d, 0.43));
}`,
});
