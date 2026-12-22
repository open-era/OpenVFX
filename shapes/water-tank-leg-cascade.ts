import { defineShape } from '../core/define.ts';

export const tankPool = defineShape({
  name: 'tank-pool',
  about: 'A wet floor puddle under a tank, with rings spreading from the feet of its legs.',
  params: { phase: 0, legX: 0.3, legY: 0.5, foam: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_phase * 6.2831853;
  float ang = atan(uv.y, uv.x);
  float r = length(uv);
  float wob = 0.05 * sin(3.0 * ang + t) + 0.028 * sin(5.0 * ang - t + 1.3);
  float rim = r + wob;
  float d = (rim - 0.92) * 0.42;
  vec3 water = mix(c1, c0, clamp(0.58 - 0.32 * uv.y + 0.16 * uv.x, 0.0, 1.0));
  float sheen = sin(8.0 * uv.x + 3.5 * uv.y + 1.3 * sin(4.5 * uv.y - t) - t * 2.0);
  water = mix(water, c0, 0.26 * smoothstep(0.35, 0.92, sheen) * (1.0 - smoothstep(0.72, 0.92, rim)));
  float rings = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 foot = vec2(i == 0 ? p_legX : (i == 1 ? -p_legX : 0.0), i == 2 ? -p_legY : (i == 3 ? p_legY : 0.0));
    float q = length(uv - foot);
    float fall = 1.0 - smoothstep(0.12, 0.62, q);
    float w = sin(q * 21.0 - t * 3.0 + float(i) * 1.7);
    rings += smoothstep(0.72, 0.97, w) * fall;
  }
  float lip = smoothstep(0.72, 0.97, rim);
  float foam = clamp(rings * 0.9 * p_foam + lip * 0.55, 0.0, 1.0);
  vec3 col = mix(water, c2, foam);
  return vec4(inked(col, d), fillw(d, 0.16));
}`,
});
