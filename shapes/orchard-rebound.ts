import { defineShape } from '../core/define.ts';

export const orchardFork = defineShape({
  name: 'orchard-fork',
  about: 'A root flare and two tapered branches bowing from a low fork.',
  params: { bend: 0, lean: 0, girth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp((uv.y + 0.93) / 1.1, 0.0, 1.0);
  float x = uv.x - p_lean * h - 0.036 * sin(h * 5.0);
  float r = p_girth * (0.105 - 0.069*h + 0.15*exp(-h*23.0));
  float stem = max(abs(x)-r, max(-0.94-uv.y, uv.y-0.37+0.34*p_bend));
  float t = clamp(abs(uv.x) / 0.68, 0.0, 1.0);
  float y = -0.49 + 1.02*t - 0.32*t*t - p_bend*(0.1+0.53*t*t);
  float limb = max(abs(uv.y-y)*0.72 - p_girth*(0.069-0.046*t), abs(uv.x)-0.69);
  float d = min(stem,limb);
  float sun = mix(step(x,-0.017),step(y,uv.y),step(limb,stem));
  vec3 bark = mix(c0,c1,0.42*sun);
  return vec4(inked(bark,2.6*d),fillw(d,0.12));
}`,
});

export const orchardCrown = defineShape({
  name: 'orchard-crown',
  about: 'Scalloped tiers of foliage with lower outer branches that flex more than the leader.',
  params: { bend: 0, lean: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_lean,0.0);
  q.y += p_bend * (0.34 + 0.61*q.x*q.x);
  q.y += 0.023*sin(q.x*8.0 + p_phase);
  float a = abs(q.x);
  float crown = length((q-vec2(-0.035,0.48))*vec2(0.83,1.0))-0.313;
  float middle = length((vec2(a,q.y)-vec2(0.399,0.394))*vec2(0.98,1.0))-0.321;
  float tips = length((vec2(a,q.y)-vec2(0.623,0.217))*vec2(1.0,1.16))-0.248;
  float skirt = length((vec2(a,q.y)-vec2(0.277,0.225))*vec2(0.8,1.04))-0.281;
  float ripple = 0.018*sin(q.x*28.0+q.y*9.0+p_phase)*cos(q.y*24.0-q.x*6.0);
  float d = min(min(crown,middle),min(tips,skirt))+ripple;
  float scallop = 0.062*cos(15.0*q.x+p_phase)+ripple;
  float light = q.y + 0.42*a*a - 0.11*q.x + scallop;
  vec3 shade = mix(c1,c0,0.6)*0.76;
  vec3 leaf = mix(shade,c0,smoothstep(0.285,0.32,light));
  leaf = mix(leaf,c2,0.55*smoothstep(0.58,0.61,light));
  return vec4(inked(leaf,d*1.7),fillw(d,0.34));
}`,
});

export const orchardCrop = defineShape({
  name: 'orchard-crop',
  about: 'Five round fruits, each with a stem, leaf and small reflected glint.',
  params: { bend: 0, lean: 0, phase: 0, radius: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_lean,0.0);
  float d = 2.0;
  float leaf = 2.0;
  float spot = 2.0;
  for (int i=0; i<5; i++) {
    float j = float(i);
    float x = (j-2.0)*0.305 + 0.04*sin(p_phase+j*7.2);
    float y = 0.145 + 0.292*mod(j,2.0) + 0.055*cos(p_phase+3.7*j);
    y -= p_bend*(0.34+0.61*x*x);
    vec2 v = (q-vec2(x,y))/p_radius;
    float fruit = length(vec2(v.x,v.y*1.06))-0.94+0.14*exp(-14.0*v.x*v.x);
    d = min(d,fruit);
    spot = min(spot,length(v-vec2(-0.34,0.32))-0.21);
    vec2 sprig = v-vec2(0.38,1.03);
    leaf = min(leaf,length(vec2(sprig.x,2.2*(sprig.y-0.54*sprig.x)))-0.48);
  }
  vec3 paint = mix(c0,c1,1.0-smoothstep(-0.04,0.06,spot));
  paint = mix(paint,c2,step(leaf,d));
  float edge = min(d,leaf)*p_radius;
  return vec4(inked(paint,edge*2.65),fillw(edge,0.08));
}`,
});
