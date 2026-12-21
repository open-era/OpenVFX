import { defineShape } from '../core/define.ts';

// Evaluate the outer roll around a slightly eccentric pour, but keep the pressed die circular.
export const pouredSeal = defineShape({
  name: 'poured-seal',
  about: 'A low puddle of sealing wax with a rolled lip and a countersunk die impression.',
  params: { pour: 1, die: 0.59, heat: 0, phase: 0, beads: 24 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  vec2 n = uv / max(0.001, r);
  float key = dot(n, vec2(-0.6,0.8));
  float edge = 0.81 + p_pour * (0.043*sin(3.0*a+p_phase) + 0.037*cos(5.0*a-p_phase)
    + 0.024*sin(8.0*a+1.7) + 0.012*cos(13.0*a+p_phase));
  float d = r - edge;
  float lip = r - p_die;
  float roll = clamp(lip / max(0.07,edge-p_die),0.0,1.0);
  float shine = (2.0*roll-1.0)*key;
  float foot = smoothstep(-0.10,-0.022,d);
  float glaze = smoothstep(0.28,0.72,shine)*(1.0-foot)*smoothstep(0.0,0.035,lip);
  float ridge = smoothstep(0.0,0.045,lip)*(1.0-foot);
  float face = 0.20 * dot(uv,vec2(-0.6,0.8));
  vec3 wax = mix(c1*0.68,c0,0.06+0.72*ridge+mix(face,0.25*shine,ridge)-0.12*foot);
  wax += c0 * p_heat * (0.32+0.27*ridge);
  wax = mix(wax,c2,glaze*(0.47+0.36*p_heat));
  float dent = stroke(lip,0.036);
  wax = mix(wax,c1*0.28,dent);
  wax = mix(wax,c2,stroke(lip+0.036,0.018)*(0.26+0.32*max(0.0,-key)+0.25*p_heat));
  float arc = (fract(a*p_beads/6.2831853+0.5)-0.5)*6.2831853/p_beads;
  float stud = length(vec2(arc*r,lip+0.095));
  float bead = min(0.037,2.1*(p_die-0.095)/p_beads);
  float pit = 1.0-smoothstep(0.7*bead,1.2*bead,stud);
  wax = mix(wax,c1*0.18,pit);
  wax = mix(wax,c2,(1.0-smoothstep(0.34*bead,0.8*bead,stud))*(0.58+0.38*p_heat));
  return vec4(inked(wax,d),fillw(d,0.25));
}`,
});

export const heartDie = defineShape({
  name: 'heart-die',
  about: 'Twin rounded lobes meeting in a carved point, with a bevel cut into the wax.',
  params: { heat: 0 },
  glsl: `float sealHeart(vec2 q) {
  q.x = abs(q.x);
  vec2 t = q - vec2(0.32,0.23);
  float side = length(t) - 0.428;
  float point = dot(t,vec2(0.766,-0.643)) - 0.428;
  return t.y*0.766+t.x*0.643 > 0.0 ? side : point;
}
vec4 shape(vec2 uv) {
  float d = sealHeart(uv);
  float h = sealHeart(uv+vec2(0.036,-0.05));
  float shade = smoothstep(-0.14,0.01,d);
  float rim = clamp((d-h)*14.0,0.0,1.0)*shade;
  vec3 relief = mix(c0*(0.72+0.4*p_heat),c1*0.24,shade);
  relief = mix(relief,c2,rim*0.87);
  relief += c2*p_heat*0.43*(1.0-shade);
  relief = mix(relief,c1*0.22,stroke(d-0.022,0.055));
  return vec4(relief,fillw(d-0.048,0.24));
}`,
});

export const sealAura = defineShape({
  name: 'seal-aura',
  about: 'Light refracted outwards through the wax at the crest of a heartbeat.',
  params: { heat: 0, reach: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_reach;
  float ray = (1.0-smoothstep(0.34,0.66+0.32*p_heat,r))*(0.3+0.64*p_heat);
  float bright = stroke(d,0.013+0.025*p_heat);
  float hard = fillw(r-0.46-0.13*p_heat,0.2);
  float wash = EDGE < 0.2 ? hard : ray;
  vec3 tint = mix(c1*0.52,c0,0.37+0.63*p_heat);
  float echo = EDGE < 0.2 ? bright : bright*(0.18+0.42*p_heat);
  return vec4(mix(tint,c2,0.22*bright),max(wash,echo));
}`,
});
