import { defineShape } from '../core/define.ts';

/** A hollow-eyed wisp with raised sleeves and a rippling, three-lobed hem. */
export const forkWisp = defineShape({
  name: 'fork-wisp',
  about: 'A little sheet ghost with a luminous seam and flowing tails.',
  params: { wave: 0, reach: 0.2, gaze: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float hem = smoothstep(-0.1, 0.72, -q.y);
  q.x += hem * 0.095 * sin(5.0*q.y + p_wave);
  float brow = length(vec2(q.x, max(q.y - 0.2, 0.0))) - 0.48 - 0.055*hem;
  float fold = -q.y - 0.56 - 0.105*cos(17.0*q.x + 0.65*sin(p_wave)) - 0.04*sin(p_wave + q.x*6.0);
  float body = max(brow, fold * 0.65);
  vec2 a = vec2(abs(q.x),q.y) - vec2(0.38,-0.09);
  vec2 arm = vec2(0.31,p_reach);
  float sleeve = length(a - arm * clamp(dot(a,arm)/dot(arm,arm),0.0,1.0)) - 0.123;
  float d = min(body,sleeve) - 0.045*pow(max(0.0,1.0-abs(body-sleeve)/0.18),2.0);
  vec2 face = q - vec2(p_gaze,0.21);
  float eyes = length(vec2(abs(face.x)-0.18,face.y*0.64)) - max(0.102,0.58*PIXEL);
  float seam = smoothstep(-0.115,-0.02,d);
  vec3 cloth = mix(c1,c0,smoothstep(-0.53,0.44,q.y + 0.25*q.x));
  vec3 col = mix(cloth,c2,seam);
  col = mix(col,c1,fillw(eyes,0.13));
  float hole = fillw(eyes+0.034,0.11);
  float mist = EDGE*0.28*halo(max(0.0,d),0.155);
  float coverage = max(fillw(d,0.43),mist)*(1.0-hole);
  return vec4(inked(col,1.6*d),coverage);
}`,
});
