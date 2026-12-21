import { defineShape } from '../core/define.ts';

export const sandStep = defineShape({
  name: 'sand-step-wells',
  about: 'A scooped heel, arch and five separate toe wells cut into a broken granular bank.',
  params: { side: 1, bank: 0.13, grit: 1, seed: 0, wear: 0 },
  glsl: `float hollow(vec2 p, vec2 centre, vec2 radii) {
  return (length((p-centre)/radii)-1.0)*min(radii.x,radii.y);
}
float sole(vec2 q) {
  float heel = hollow(q,vec2(0.015,-0.468),vec2(0.222,0.248));
  float ball = hollow(vec2(q.x,q.y+0.19*q.x),vec2(0.0,0.255),vec2(0.335,0.224));
  float arch = hollow(q,vec2(0.103,-0.115),vec2(0.155,0.43));
  float d = min(heel,ball);
  d = min(d,arch)-0.055*pow(max(0.0,1.0-abs(d-arch)/0.22),2.0);
  d = min(d,hollow(q,vec2(-0.229,0.65),vec2(0.102,0.125)));
  d = min(d,hollow(q,vec2(-0.032,0.65),vec2(0.069,0.093)));
  d = min(d,hollow(q,vec2(0.119,0.61),vec2(0.062,0.078)));
  d = min(d,hollow(q,vec2(0.252,0.546),vec2(0.055,0.068)));
  return min(d,hollow(q,vec2(0.351,0.447),vec2(0.049,0.059)));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x*p_side*0.93,uv.y*1.25);
  vec2 sand = q+vec2(p_seed,PLAY);
  float grit = hash21(floor(sand*57.0));
  float ripple = vnoise(sand*14.0);
  float edge = (grit-0.5)*0.016*p_grit+(ripple-0.5)*0.021;
  float d = sole(q)+edge;
  float face = sole(q+vec2(0.028*p_side,0.045))+edge;
  float wall = smoothstep(-0.025,0.014,face);
  float lip = 1.0-smoothstep(0.01,0.063,abs(d-0.028));
  float light = smoothstep(-0.035,0.028,d-face);
  vec3 pit = mix(c1,c0,0.15+0.18*grit+0.09*ripple)*(0.52+0.16*ripple-0.36*wall);
  vec3 beach = mix(c0,c2,0.16+0.52*lip*light+0.16*ripple);
  beach *= 0.46+0.26*grit+0.12*ripple;
  vec3 col = mix(pit,beach,smoothstep(-0.011,0.009,d));
  float rim = d-p_bank*(0.45+0.64*ripple+0.40*(grit-0.5)*p_grit);
  float sweep = 0.23*sin(q.x*6.1+q.y*2.2+p_seed)+0.34*(ripple-0.5)+0.18*(grit-0.5);
  float cut = max(rim, p_wear*2.55-1.37-q.y+sweep);
  return vec4(inked(col,cut*3.0),fillw(cut,0.08));
}`,
});

export const trackSpark = defineShape({
  name: 'track-spark', about: 'A sharp four-point spark with a round hot centre and a soft outer gleam.',
  params: { radius: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv)/max(p_radius,0.001);
  float r = length(q);
  float d = min(r-0.29, max(max(q.x,q.y)-0.88, (q.x+0.112)*(q.y+0.112)-0.112)*2.9);
  vec3 rays = mix(c0,c1,smoothstep(0.29,0.77,r));
  vec3 hot = mix(c2,rays,smoothstep(0.12,0.25,r));
  float gleam = 0.8*EDGE*halo(r,0.82);
  return vec4(inked(hot,d),max(fillw(d,0.18),gleam)*(1.0-smoothstep(0.76,0.96,r)));
}`,
});
