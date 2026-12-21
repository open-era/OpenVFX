import { defineShape } from '../core/define.ts';

// The inner edge tears first. Each curl keeps its place around the ring as the front expands.
export const ashCrest = defineShape({
  name: 'ash-crest',
  about: 'A rolling annulus of powder with a lit outer lip and a crumbling wake.',
  params: { radius: 0.68, width: 0.15, breakup: 0, grey: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 ray = uv / max(r, 0.04);
  vec2 q = ray * 4.2 + vec2(PLAY * 19.0, SEED * 11.0);
  float lobes = vnoise(q);
  float roll = r - p_radius - (lobes - 0.5) * 0.085;
  vec2 fold = q * 1.8 + uv * 7.0 + ray * (U * 1.8 - p_radius * 7.0);
  float curl = vnoise(fold);
  float grain = vnoise(fold * 2.1 - 2.0 * U);
  float ridge = roll + (curl - 0.5) * 0.072 + (grain - 0.5) * 0.022;
  float thickness = p_width * (0.44 + 0.58 * lobes + 0.45 * curl + 0.18 * grain - p_breakup);
  float d = max(ridge, -ridge * 0.74) - thickness * 0.5;
  float light = smoothstep(-0.065, 0.125, ridge + (curl - 0.5) * 0.16 + (grain - 0.5) * 0.07);
  vec3 paint = mix(mix(c2, c1, smoothstep(0.0, 0.48, light)), c0, smoothstep(0.33, 0.92, light));
  float grey = (paint.r + paint.g + paint.b) / 3.0;
  paint = mix(paint, vec3(grey), p_grey);
  return vec4(inked(paint, d * 3.0), fillw(d, 0.24));
}`,
});
