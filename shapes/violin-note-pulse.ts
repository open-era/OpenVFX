import { defineShape } from '../core/define.ts';

export const fiddle = defineShape({
  name: 'violin-soundboard',
  about: 'A carved double bout with purfling, sound holes, strings and four tuning pegs.',
  params: { attack: 0 },
  glsl: `float oval(vec2 q, vec2 r) {
  return (length(q / r) - 1.0) * min(r.x, r.y);
}
float boxV(vec2 q, vec2 r) {
  vec2 d = abs(q) - r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(abs(uv.x), uv.y);
  float upper = oval(p - vec2(0.0,-0.115), vec2(0.263,0.245));
  float lower = oval(p + vec2(0.0,0.586), vec2(0.325,0.3));
  float plate = min(min(upper,lower),boxV(p + vec2(0.0,0.34),vec2(0.235,0.155)));
  float cut = oval(p - vec2(0.305,-0.323),vec2(0.157,0.129));
  plate = max(plate,-cut);
  float neck = boxV(p - vec2(0.0,0.285), vec2(0.082 - 0.046*p.y,0.455));
  float peg = boxV(vec2(p.x,abs(p.y-0.674)),vec2(0.128,0.014));
  peg = min(peg,boxV(p - vec2(0.0,0.548),vec2(0.128,0.014)));
  peg = min(peg,oval(vec2(p.x-0.13,abs(p.y-0.611)-0.063),vec2(0.032,0.046)));
  float scroll = length(p-vec2(0.0,0.811))-0.096;
  float silhouette = min(min(plate,neck),min(peg,scroll));
  float arch = 0.25 + 0.58*smoothstep(-0.24,0.22,uv.x) + 0.16*p_attack;
  vec3 wood = mix(c1,c0,arch);
  wood = mix(wood,c2,fillw(abs(plate+0.039)-0.009,0.03));
  vec3 col = mix(c1,wood,fillw(plate,0.12));
  col = mix(col,c2,fillw(min(neck,abs(scroll+0.048)-0.015),0.06));
  vec2 f = p - vec2(0.123,-0.377);
  float slit = max(abs(f.x + f.y*0.32)-0.015,abs(f.y)-0.106);
  slit = min(slit,length(abs(vec2(f.x,f.y))-vec2(0.039,0.106))-0.023 + 0.04*step(0.0,f.x*f.y));
  float tail = boxV(p + vec2(0.0,0.71),vec2(0.077+0.26*(p.y+0.71),0.139));
  col = mix(col,c1,fillw(min(tail,slit),0.04));
  float strings = max(abs(p.x-0.036+0.018*p.y)-0.009,abs(p.y-0.033)-0.64);
  float bridge = boxV(p+vec2(0.0,0.36),vec2(0.098,0.018));
  col = mix(col,c2,fillw(min(bridge,strings),0.035));
  return vec4(inked(col,silhouette*2.4),fillw(silhouette,0.18));
}`,
});

export const quaver = defineShape({
  name: 'violin-quaver',
  about: 'An eighth note with an inclined oval head and curved single flag.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.185,0.5);
  float head = length(vec2(q.x*0.69,q.y-0.36*q.x))-0.252;
  float stem = max(abs(uv.x-0.103)-max(0.108,0.56*PIXEL),abs(uv.y-0.194)-0.607);
  float t = clamp((0.8-uv.y)/0.73,0.0,1.0);
  float x = 0.104 + 0.43*sin(t*2.04);
  float flag = max(abs(uv.x-x) - max(0.17-0.092*t,0.58*PIXEL),abs(uv.y-0.435)-0.365);
  float d = min(head,min(stem,flag));
  vec3 paint = mix(c0,c1,smoothstep(-0.74,0.81,uv.y));
  paint = mix(paint,c2,fillw(length(q-vec2(-0.102,0.054))-0.073,0.09));
  return vec4(inked(paint,d),fillw(d,0.24));
}`,
});
