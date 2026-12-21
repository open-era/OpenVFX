import { defineShape } from '../core/define.ts';

// A dorsal view. Fold across the spine for paired limbs, but not for the tail.
export const bandedGecko = defineShape({
  name: 'banded-gecko',
  about: 'A splayed gecko whose crossbands lose their fine edges first, then their contrast.',
  params: { bars: 6, breadth: 0.42, mist: 0, curl: 0.3, phase: 0, depth: 0.9, ripple: 0.01 },
  glsl: `float limb(vec2 q, vec2 a, vec2 b, float r, float tip) {
  vec2 v = b - a;
  float s = clamp(dot(q-a,v)/dot(v,v),0.0,1.0);
  return length(q-a-v*s)-mix(r,tip,s);
}
float paw(vec2 q, float slant) {
  vec2 foot = vec2(0.41,0.36);
  float d = limb(q, vec2(0.21,0.085), vec2(0.135,0.268), 0.077, 0.049);
  d = min(d, limb(q, vec2(0.135,0.268), foot-vec2(0.057,0.027), 0.047,0.029));
  d = min(d, limb(q, foot-vec2(0.057,0.027),foot,0.027,0.041));
  for(int i=0;i<4;i++) {
    float angle = (float(i)-1.5)*0.65+slant;
    vec2 pad = foot + vec2(cos(angle),sin(angle))*(0.135-0.018*abs(float(i)-1.5));
    d = min(d, limb(q,foot,pad,0.017,0.011));
    d = min(d, length(q-pad)-0.023);
  }
  return d;
}
vec4 shape(vec2 uv) {
  float fog = smoothstep(-0.36,0.36,p_mist-uv.x+0.07*sin(12.0*uv.y+p_phase))*p_depth;
  vec2 q = uv;
  q.x += fog*p_ripple*sin(31.0*uv.y+p_phase+U*18.0);
  q.y -= 0.058*sin(q.x*5.0-0.35)+p_ripple*fog*sin(21.0*q.x-U*11.0);
  vec2 f = vec2(q.x,abs(q.y));
  float legs = min(paw(f,0.43),paw(vec2(-f.x,f.y*0.95),0.72));
  float back = (length((q-vec2(0.012,0.0))/vec2(0.39,0.179))-1.0)*0.179;
  float neck = limb(q, vec2(0.22,0.0), vec2(0.475,0.0), 0.123,0.098);
  float head = limb(q,vec2(0.49,0.0),vec2(0.68,0.0),0.151,0.076);
  float spine = min(back,min(neck,head));
  float tail = 1.0;
  vec2 prev = vec2(-0.235,0.0);
  for(int j=1;j<=8;j++) {
    float t = float(j)*0.125;
    vec2 end = vec2(-0.235-0.64*sin(t*2.06),p_curl*t*t*(1.0+0.07*sin(U*7.0+p_phase)));
    tail = min(tail,limb(q,prev,end,0.108-0.1*(t-0.125),0.108-0.1*t));
    prev = end;
  }
  float skin = min(spine,tail);
  float d = min(skin,legs);
  float w = (q.x+0.05*cos(q.y*15.0)+0.009*sin(26.0*q.x+p_phase+17.0*q.y))*p_bars;
  float wave = cos(6.283185*w);
  float feather = 0.09 + fog*1.34;
  float band = smoothstep(cos(3.14159*p_breadth)-feather,cos(3.14159*p_breadth)+feather,wave);
  float hem = smoothstep(0.18,0.58,sin(6.283185*w))*(1.0-band)*(1.0-fog);
  float fade = (1.0-fog*0.68)*(1.0-smoothstep(0.315,0.45,q.x));
  vec3 body = mix(c0,c1,0.37*smoothstep(0.04,0.18,f.y));
  body = mix(body,c2,hem*fade);
  body = mix(body,c1*0.51,band*fade);
  body = mix(body,c2,0.18*fog);
  vec3 rgb = mix(mix(c1,c0,0.43),body,1.0-smoothstep(-0.015,0.0,skin));
  float eye = length((f-vec2(0.535,0.093))*vec2(0.84,1.0));
  rgb = mix(rgb,c2,fillw(eye-0.048,0.055));
  rgb = mix(rgb,c1*0.14,fillw(eye-0.033,0.04));
  rgb = mix(rgb,c2,fillw(length(f-vec2(0.552,0.103))-0.012,0.02));
  rgb = mix(rgb,c1*0.34,fillw(length(f-vec2(0.685,0.034))-0.011,0.02));
  return vec4(inked(rgb,d*3.8), fillw(d,0.064));
}`,
});

export const mirageWisp = defineShape({
  name: 'mirage-wisp',
  about: 'A long current of refracted air with a feathered centre and tapered moving ends.',
  params: { phase: 0, curl: 0.2, flow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float wave = x*5.0+p_phase-U*5.5*p_flow;
  float y = uv.y - p_curl*(sin(wave)+0.45*sin(1.83*wave+1.3));
  float taper = max(0.0,1.0-x*x*1.12);
  float radius = taper*(0.37+0.17*cos(3.0*x+p_phase-U*4.0));
  float d = abs(y)-radius;
  float a = fillw(d,0.28)*smoothstep(0.0,0.18,taper);
  if (EDGE>0.2) a = halo(abs(y),max(0.01,radius*1.5))*taper;
  return vec4(mix(c0,c1,0.5+0.5*sin(wave)),a);
}`,
});
