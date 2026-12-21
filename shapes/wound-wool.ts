import { defineShape } from '../core/define.ts';

/** Plies laid on a sphere. Each new bundle crosses the seams of the one below it. */
export const woundWool = defineShape({
  name: 'wound-wool',
  about: 'A fuzzy ball of yarn with crossing bundles of curved, twisted strands.',
  params: { turns: 5, roll: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.86;
  float r = length(q);
  float fuzz = 0.055 * (vnoise(q * 19.0 + PLAY) - 0.5);
  float z = sqrt(max(0.0, 1.0 - dot(q,q)));
  float a = dot(q,vec2(0.81,0.43)) + 0.39*z + p_roll;
  float b = dot(q,vec2(-0.57,0.76)) - 0.32*z - p_roll;
  float c = dot(q,vec2(0.31,0.87)) + 0.37*z;
  float top = 1.0 - smoothstep(0.315,0.35,abs(a-0.32));
  float under = 1.0 - smoothstep(0.38,0.42,abs(b+0.24));
  float row = mix(mix(c,b,under),a,top);
  float thread = fract(row * p_turns + 0.04*sin(26.0*(q.x-q.y)));
  float relief = sin(3.14159 * thread);
  float key = clamp(0.47 + dot(q,vec2(-0.36,0.49)) + 0.28*z,0.0,1.0);
  vec3 yarn = mix(c0,c2,0.08 + 0.75 * top + 0.09 * under);
  vec3 col = mix(c1,yarn, (0.42 + 0.58 * key) * smoothstep(0.11,0.69,relief));
  col = mix(col,c2,0.47 * key * smoothstep(0.74,0.99,relief));
  float d = r - 1.0 + fuzz + 0.025*(1.0-relief);
  return vec4(inked(col,d),fillw(d,0.22));
}`,
});
