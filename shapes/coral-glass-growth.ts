import { defineShape } from '../core/define.ts';

export const reefPane = defineShape({
  name: 'reef-pane',
  about: 'Bevelled aquarium glass with paired slant reflections and a clear centre.',
  params: { reveal: 1, glint: 0.04 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.88, 0.66);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.05;
  float rim = abs(d) - max(0.013, PIXEL*0.57);
  float bevel = max(abs(d+0.036)-0.005, min(uv.y+0.42, 0.68-uv.x));
  float slant = uv.x - 0.49*uv.y;
  float bands = min(abs(slant+0.79)-p_glint, abs(slant+0.68)-0.28*p_glint);
  float gleam = min(max(bands, 0.16-uv.y), max(abs(slant-0.39)-p_glint*0.45, 0.38-uv.y));
  float shine = max(gleam, d+0.025);
  float edge = min(rim, min(bevel, shine));
  float wipe = uv.x + 0.15*uv.y + 1.07 - p_reveal*2.14;
  float cover = fillw(max(edge, wipe), 0.026);
  vec3 glass = mix(c0, c1, smoothstep(-0.6, 0.86, uv.y-uv.x*0.34));
  glass = mix(glass, c2, 0.7*fillw(shine, 0.04));
  float tint = EDGE * 0.093 * fill(max(d, wipe));
  return vec4(glass, max(tint, cover*(1.0-0.46*EDGE)));
}`,
});

// Distances are in units of frond height. Clamp each segment to the advancing tip,
// so a new fork grows out of its parent instead of appearing at its final length.
export const reefFan = defineShape({
  name: 'reef-fan',
  about: 'A staghorn with arched fingers, budding forks and luminous corallites.',
  params: { growth: 1, girth: 0.05, lean: 0, spread: 0.22, seed: 1, buds: 1, crown: 1 },
  glsl: `float finger(vec2 p, vec2 a, vec2 b, float t, float r) {
  vec2 v = b-a;
  float h = clamp(dot(p-a, v)/max(dot(v,v), 0.00001), 0.0, t);
  return length(p-a-h*v) - r*(1.0-0.36*h)*smoothstep(0.0,0.15,t);
}
float bend(float h) {
  return p_lean*h + 0.036*sin(h*7.2+p_seed)*sin(h*3.14159);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x*0.65, uv.y*0.91+0.49);
  float g = p_growth;
  float r = max(0.0001,p_girth);
  float h = clamp(p.y, 0.0, g);
  float body = length(p-vec2(bend(h), h)) - r*(1.44-0.79*h+0.08*sin(24.0*h+p_seed));
  float cap = length(p-vec2(bend(g),g))-r*1.04*p_buds*p_crown;
  float mouths = cap;
  for (int i=0; i<6; i++) {
    float fi = float(i);
    float roll = hash21(vec2(fi+0.4,p_seed));
    float side = mod(fi,2.0)*2.0-1.0;
    float root = 0.12+fi*0.123+0.048*roll;
    float t = clamp((g-root)/0.24,0.0,1.0);
    vec2 a = vec2(bend(root),root);
    float span = side*p_spread*(0.7+0.32*roll)*(1.2-0.55*root);
    vec2 b = a + vec2(span*0.76, 0.055+roll*0.04);
    vec2 c = b + vec2(span*0.24, 0.092+0.062*roll);
    vec2 bud = b + vec2(-span*0.34,0.13-0.042*roll);
    float joint = min(1.0,t*1.9);
    float tip = max(0.0,2.1*t-1.1);
    float fork = max(0.0,2.8*t-1.8);
    float w = r*(0.95-0.29*root);
    float limb = finger(p,a,b,joint,w);
    limb = min(limb, max(finger(p,b,c,tip,w*0.87), 0.001-tip));
    limb = min(limb, max(finger(p,b,bud,fork,w*0.69), 0.001-fork));
    body = min(body, max(limb, 0.02-t));
    float endCap = length(p-mix(b,c,tip)) - w*0.84*p_buds;
    float sprout = length(p-mix(b,bud,fork)) - w*0.63*p_buds;
    mouths = min(mouths, min(max(endCap,0.08-tip),max(sprout,0.08-fork)));
  }
  float d = min(body,mouths);
  float roundness = smoothstep(0.0, r*1.08, -body);
  float pore = length(fract(p*vec2(23.0,20.0)+p_seed)-0.5);
  vec3 flesh = mix(c0,c1,clamp(roundness*0.72+0.42*h,0.0,1.0));
  flesh = mix(flesh,c2,0.47*(1.0-smoothstep(0.08,0.23,pore))*roundness);
  vec3 lip = mix(c2,c1,0.8*smoothstep(0.28*r,0.66*r,-mouths));
  vec3 col = mix(flesh,lip,fillw(mouths,0.035));
  float light = EDGE*0.54*halo(max(0.0,mouths),r*1.6);
  float corona = EDGE*halo(max(0.0,cap),r*2.35);
  col = mix(col,c2,max(0.86*corona,fillw(cap,0.04)));
  return vec4(inked(col,d*5.0),max(fillw(d,0.052),max(light,corona)));
}`,
});
