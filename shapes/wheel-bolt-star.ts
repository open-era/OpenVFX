import { defineShape } from '../core/define.ts';

export const lugWheel = defineShape({
  name: 'lug-wheel', about: 'Machined wheel lip, five fluted spokes and an open axle bore.',
  params: { turn: 0, rim: 0.09, spoke: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001) - p_turn;
  float b = mod(a + 0.628319, 1.256637) - 0.628319;
  vec2 q = r * vec2(cos(b), sin(b));
  float lip = abs(r - (0.94 - p_rim * 0.5)) - p_rim * 0.5;
  float web = max(abs(q.y) - p_spoke * (1.48 - 0.78*q.x), max(0.17-q.x, q.x-0.92));
  float axle = abs(r - 0.162) - 0.067;
  float d = min(axle, min(web, lip));
  float shine = 0.5 + 0.5 * cos(2.0*a + 0.9);
  float bevel = 1.0-smoothstep(0.003,0.026,abs(d+0.015));
  float groove = 1.0-smoothstep(0.003,0.014,abs(r-0.94+p_rim*0.62));
  vec3 metal = mix(c0,c1,0.08 + 0.25*shine + 0.48*bevel);
  metal *= 0.46 + 0.25*shine + 0.25*bevel;
  metal = mix(metal,c2,0.57*groove*shine + 0.4*bevel*step(r,0.23));
  return vec4(inked(metal, d*3.0), fillw(d,0.12));
}`,
});

export const wheelLug = defineShape({
  name: 'wheel-lug', about: 'Hex bolt head with a round washer, a bevel and a recessed drive.',
  params: { charge: 0, twist: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y,uv.x+0.00001) + p_twist;
  float h = r*cos(mod(a+0.523599,1.047198)-0.523599);
  float f = 0.5+0.5*cos(a-mod(a+0.523599,1.047198)+0.9);
  float edge = r-0.94;
  vec3 washer = mix(c1*0.46,c0,0.8*smoothstep(0.75,0.9,r));
  vec3 side = mix(c1*0.55, c2, f*0.8);
  vec3 face = mix(c0,c2,0.08+0.29*p_charge);
  vec3 nut = mix(side,face,fillw(h-0.52,0.35));
  nut = mix(nut,mix(c1*0.24,c2,p_charge),fillw(h-0.23,0.2));
  return vec4(inked(mix(washer,nut,fillw(h-0.66,0.4)),edge),fill(edge));
}`,
});

export const lugTrace = defineShape({
  name: 'lug-trace', about: 'A hot filament draws the five cross-wheel chords in tightening order.',
  params: { turn: 0, progress: 0, width: 0.02, bloom: 0.08, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float d = 3.0;
  float tip = 3.0;
  vec2 first = 0.64*vec2(cos(p_turn),sin(p_turn));
  for (int i=0; i<5; ++i) {
    float angle = p_turn - 2.51327412*float(i+1);
    vec2 last = 0.64*vec2(cos(angle),sin(angle));
    vec2 v = last - first;
    float t = clamp(p_progress - float(i),0.0,1.0);
    if (t > 0.0) {
      float s = clamp(dot(uv-first,v)/dot(v,v),0.0,t);
      d = min(d,length(uv-first-s*v));
      tip = length(uv-first-t*v);
    }
    first = last;
  }
  float w = max(p_width,0.55*PIXEL);
  float hot = (1.0-p_calm)*(1.0-smoothstep(4.92,5.0,p_progress))*halo(tip,0.09);
  float line = fillw(d-w*1.14,0.035);
  float aura = EDGE*halo(max(0.0,d-w),p_bloom);
  vec3 beam = mix(c1,c0,fillw(d-w*0.8,0.025));
  beam = mix(beam,c2,max(fillw(d-w*0.38,0.018),hot));
  return vec4(beam,max(max(line,0.76*aura),hot));
}`,
});
