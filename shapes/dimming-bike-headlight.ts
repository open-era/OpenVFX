import { defineShape } from '../core/define.ts';

export const bikeFront = defineShape({
  name: 'bike-front',
  about: 'Raised grips, brake cables and a treaded front wheel seen over the fork crown.',
  params: { rise: 0.28 },
  glsl: `float tube(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float h = p_rise;
  float bar = min(tube(q, vec2(0.0,0.08), vec2(0.32,0.11)), tube(q, vec2(0.32,0.11), vec2(0.56,h)));
  bar = min(bar, tube(q, vec2(0.56,h), vec2(0.9,h+0.04))) - 0.036;
  float grip = tube(q, vec2(0.65,h+0.011), vec2(0.91,h+0.042)) - 0.064;
  float brake = tube(q, vec2(0.58,h), vec2(0.65,h-0.12)) - 0.024;
  brake = min(brake, tube(q, vec2(0.65,h-0.12), vec2(0.83,h-0.09)) - 0.022);
  float cable = abs(q.y - (h+0.37)*pow(abs(q.x/0.58),2.0) + 0.37) - 0.015;
  cable = max(cable, q.x - 0.58);
  float stem = tube(q, vec2(0.0,0.12), vec2(0.0,-0.37)) - 0.099;
  float fork = min(tube(q, vec2(0.0,-0.32), vec2(0.161,-0.4)), tube(q, vec2(0.161,-0.4), vec2(0.144,-0.77))) - 0.037;
  float tyre = length(vec2(q.x, max(0.0,abs(q.y+0.678)-0.143))) - 0.118;
  float d = min(min(bar,min(brake,grip)),min(min(cable,stem),min(fork,tyre)));
  vec3 metal = mix(c1,c0,0.28 + 0.72*smoothstep(-0.035,-0.008,bar));
  if (grip < 0.0) metal = mix(c1,c2,0.25 + 0.58*step(0.66,fract(q.x*22.0)));
  if (tyre < 0.0) metal = mix(c1,c0,0.16 + 0.52*step(0.68,fract((q.y+0.8*q.x)*12.0)));
  if (fork < 0.0) metal = mix(c0,c2,smoothstep(-0.03,0.0,fork));
  return vec4(inked(metal,d*3.2),fillw(d,0.16));
}`,
});

export const bikeLens = defineShape({
  name: 'bike-lens',
  about: 'A knurled bezel and a fluted glass reflector around a single lamp.',
  params: { charge: 1, flutes: 12, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float angle = atan(uv.y,uv.x+0.0001);
  float facets = cos(p_flutes * angle + p_phase);
  float glint = smoothstep(0.66,0.96,cos(angle-2.15));
  vec3 rim = mix(c1,c0,0.24+0.19*facets+0.57*glint);
  vec3 glass = mix(c1,c2,(0.24 + 0.16*facets + 0.51*p_charge) * (1.0-smoothstep(0.49,0.69,r)));
  vec3 col = mix(glass,rim,smoothstep(0.686,0.70,r));
  col = mix(col,c2,stroke(r-0.82,0.034)*(0.25+0.75*glint));
  col = mix(col,c0,stroke(r-0.56,0.042)*(0.36+0.55*p_charge));
  return vec4(inked(col,r-0.924),fill(r-0.924));
}`,
});

export const bikeThrow = defineShape({
  name: 'bike-throw',
  about: 'One expanding headlamp beam with a rounded cutoff and a brighter central fan.',
  params: { charge: 1, throat: 0.18, phase: 0, slant: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 ray = uv * 1.16;
  float x = clamp(0.5 + ray.x*0.5,0.0,1.0);
  float side = (ray.y * (1.0 + abs(p_slant)) - p_slant*ray.x) / mix(p_throat,0.91,x);
  float y = abs(side);
  float tip = length(vec2(max(0.0,ray.x-0.8)/0.19,side));
  float d = max(tip-1.0,-ray.x-0.99);
  float shaft = 0.72+0.28*cos(side*12.0+p_phase);
  float hot = (1.0-smoothstep(0.0,0.76,y))*(1.0-x*0.78);
  float fade = (1.0-0.54*smoothstep(0.1,1.0,x))*(1.0-smoothstep(0.53,1.0,y));
  vec3 hue = mix(c1,c0,smoothstep(0.0,0.62,hot+0.38*shaft));
  hue = mix(hue,c2,hot*0.87);
  float cov = fillw(d,0.35);
  if (EDGE > 0.2) cov *= fade * (0.57+0.36*shaft) * p_charge;
  else hue = mix(c1,hue,(0.35+0.65*p_charge)*step(0.03,fade));
  return vec4(hue,cov);
}`,
});
