import { defineShape } from '../core/define.ts';

// The crest samples ground distance before the patch is turned into the sprig's frame.
export const shadeSprig = defineShape({
  name: 'shade-sprig',
  about: 'Three leaf shadows with a sliver of transmitted light along their moving edges.',
  params: { x: 0, y: 0, turn: 0, span: 0.3, crest: 0.5, bend: 0.1, fullness: 1, open: 1 },
  glsl: `float blade(vec2 q, float width) {
  float along = q.x + 0.06;
  float belly = (1.0 - along*along) * (1.0 - 0.2*along);
  float mid = q.y - 0.09*belly;
  float edge = abs(mid) - width*belly;
  float split = 0.029*(1.0 - along) - abs(mid + 0.024);
  return max(max(edge, min(split, 0.48 - along)), abs(along) - 1.0);
}
vec4 shape(vec2 uv) {
  vec2 local = uv*1.5;
  vec2 ground = vec2(p_x, p_y) + local*p_span;
  float delta = (length(ground) - p_crest) / 0.15;
  float wave = exp(-delta*delta);
  vec2 n = ground / max(0.001, length(ground));
  vec2 q = rot2(p_turn) * (local - n*(p_bend/p_span)*wave);
  float w = p_fullness*p_open;
  float d = blade((q - vec2(0.33,0.025))/0.52, 0.43*w)*0.52;
  d = min(d, blade(rot2(-1.19)*(q-vec2(-0.14,0.34))/0.40, 0.46*w)*0.40);
  d = min(d, blade(rot2(0.92)*(q-vec2(-0.04,-0.31))/0.42, 0.41*w)*0.42);
  float stem = length(vec2(q.x-clamp(q.x,-0.72,-0.09), q.y - 0.16*(q.x+0.1))) - 0.03*p_open;
  d = min(d,stem) + (1.0-p_open)*0.062;
  float lip = smoothstep(-0.065,-0.008,d);
  vec3 shade = mix(c0*0.42, c1*0.67, 0.28 + 0.44*lip);
  vec3 tint = mix(shade, mix(c1,c2,lip), wave*(0.32 + 0.64*lip));
  return vec4(inked(tint, d*2.7),fillw(d,0.28));
}`,
});

export const shadeTread = defineShape({
  name: 'shade-tread',
  about: 'A rounded toe and a separate heel with angled compression grooves.',
  params: { erase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x += 0.105*q.y;
  float ball = length((q - vec2(0.025,0.36))*vec2(0.69,1.0)) - 0.515;
  float heel = length((q - vec2(-0.08,-0.56))*vec2(0.54,1.0)) - 0.315;
  float d = min(max(ball,-q.y-0.09),max(heel,q.y+0.3));
  float cuts = abs(fract((q.y-0.17*abs(q.x))*3.35+0.28)-0.5)*0.298;
  d += p_erase;
  float tread = (1.0 - smoothstep(0.018,0.047,cuts))*smoothstep(0.06,0.19,abs(q.x));
  float edge = smoothstep(-0.041,0.0,d);
  return vec4(inked(mix(c0*0.63,c1,max(edge,0.64*tread)),d*2.0),fillw(d,0.4));
}`,
});
