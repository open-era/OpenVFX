import { defineShape } from '../core/define.ts';

/** Side view, with the near ski and glove slightly below the far pair. */
export const queueSkier = defineShape({
  name: 'queue-skier',
  about: 'A helmeted skier plants a pole and bends at the hips for a short push.',
  params: { push: 0, reach: 1, stride: 0 },
  glsl: `float skiLink(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  float bend = p_push;
  float slide = p_stride;
  vec2 hip = vec2(-0.12 - 0.06*bend, -0.08 - 0.10*bend);
  vec2 neck = hip + vec2(0.13 + 0.19*bend, 0.48 - 0.08*bend);
  vec2 head = neck + vec2(0.06, 0.21);
  vec2 glove = neck + vec2(0.32 - 0.44*bend, -0.19 - 0.08*bend);
  vec2 tip = vec2(-0.19 - p_reach*(0.32 + 0.24*bend), -0.75);
  float fine = max(0.034, PIXEL * 0.61);
  float pole = skiLink(uv,tip,glove + (glove-tip)*0.09) - fine;
  vec2 basket = mix(tip,glove,0.09);
  pole = min(pole, skiLink(uv,basket-vec2(0.061,-0.015),basket+vec2(0.061,-0.015))-fine);
  float d = pole;
  vec3 col = c2;
  for (int j=0; j<2; j++) {
    float side = float(j)*2.0-1.0;
    vec2 boot = vec2(-side*(0.10+slide),-0.62-0.06*side);
    vec2 q = uv-boot;
    vec2 toe = vec2(0.59,-0.09);
    float runner = min(skiLink(q,vec2(-0.60,-0.09),toe),skiLink(q,toe,vec2(0.72,-0.02))) - max(0.033,fine);
    vec2 knee = vec2(0.11+0.07*bend-0.11*side,-0.32-0.04*bend);
    float leg = min(skiLink(uv,hip,knee)-0.101,skiLink(uv,knee,boot)-0.079);
    float shoe = skiLink(q,vec2(-0.03,0.015),vec2(0.11,-0.01))-0.066;
    if (leg < 0.0) col = mix(c1,c0,0.15+0.14*side);
    if (runner < 0.0 || shoe < 0.0) col = j==0 ? c0 : c2;
    d = min(d,min(runner,min(leg,shoe)));
  }
  float coat = skiLink(uv,hip,neck)-0.164;
  float sleeve = min(skiLink(uv,neck,neck+vec2(-0.02,-0.21)),skiLink(uv,neck+vec2(-0.02,-0.21),glove))-0.076;
  float cuff = length(uv-glove)-0.084;
  float hem = abs(uv.y-hip.y+0.021)-0.033;
  if (coat < 0.0) col = hem < 0.0 ? c2 : c0;
  if (sleeve < 0.0) col = mix(c0,c1,0.51);
  if (cuff < 0.0) col = c2;
  d = min(d,min(coat,min(sleeve,cuff)));
  vec2 h = uv-head;
  float helmet = length(h)-0.195;
  float visor = skiLink(h,vec2(0.044,0.016),vec2(0.178,0.016))-0.065;
  if (helmet < 0.0) col = h.y < -0.062 ? c1 : c0;
  if (visor < 0.0) col = c2;
  d = min(d,min(helmet,visor));
  return vec4(inked(col,d*2.6),fillw(d,0.12));
}`,
});
