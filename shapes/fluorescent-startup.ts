import { defineShape } from '../core/define.ts';

/** Folded reflector with a recessed bed, louvres and a pair of slotted mounting screws. */
export const ballastTray = defineShape({
  name: 'ballast-tray',
  about: 'A fluorescent reflector with folded metal lips and ventilation slots.',
  params: { screw: 0, bevel: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float d = max(max(q.x - 0.97, q.y - 0.95), q.x + 0.34*q.y - 1.245);
  float rim = smoothstep(-0.065,-0.055,d);
  float bevel = smoothstep(-p_bevel-0.04, -p_bevel, d);
  vec3 bed = mix(c0,c1,0.045+0.12*q.y);
  vec3 metal = mix(c1,c2,0.34+0.25*uv.y);
  vec3 col = mix(bed*(0.76+0.15*q.y),metal,bevel);
  col = mix(col,c0,rim);
  vec2 slot = vec2(fract(q.x*27.0)-0.5,q.y-0.80);
  float vents = max(max(abs(slot.x)-0.21,abs(slot.y)*5.0-0.19),abs(q.x-0.64)-0.13);
  col = mix(col,c0*0.23,fillw(vents,0.03));
  vec2 v = (q-vec2(0.924,0.0))*vec2(2.8,1.0);
  float screw = length(v)-0.063;
  float cut = abs(dot(v,vec2(cos(p_screw),sin(p_screw))))-0.013;
  col = mix(col,mix(c2,c0,fillw(cut,0.02)),fillw(screw,0.04));
  return vec4(inked(col,d),fillw(d,0.13));
}`,
});

export const fluorescentSocket = defineShape({
  name: 'fluorescent-socket',
  about: 'Unlit glass seated between ribbed ceramic holders with crimped ferrules.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) * 1.17;
  float mount = max(abs(q.x-0.90)-0.072, q.y-0.87);
  float tube = max(q.x-0.86,q.y-0.64);
  float d = min(mount,tube);
  vec3 glass = mix(c0,c1,0.1+0.24*(1.0-q.y))*0.59;
  glass += c2*0.22*fillw(abs(uv.y-0.33)-0.047,0.06);
  float ribs = step(0.55,fract(q.x*56.0))*step(0.89,q.x);
  vec3 holder = mix(c1,c2,0.44+0.28*uv.y-0.22*ribs);
  holder = mix(holder,c0*0.48,fillw(abs(q.x-0.865)-0.009,0.02));
  vec3 col = mix(glass,holder,fillw(mount,0.05));
  return vec4(inked(col,d*2.5),fillw(d,0.08));
}`,
});

export const phosphor = defineShape({
  name: 'fluorescent-phosphor',
  about: 'Unequal hot cathodes grow into a continuous stripe of excited phosphor.',
  params: { heat: 0, strike: 0, bias: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float end = smoothstep(0.54,0.81,q.x);
  float bridge = p_strike*1.12 + abs(uv.x+p_bias*(1.0-p_strike));
  float ion = smoothstep(0.82,1.07,bridge);
  float power = max(ion, end*p_heat*(0.83+p_bias*sign(uv.x)));
  float band = 0.57*(0.40+0.60*power);
  float d = max(q.x-0.832,q.y-band);
  vec3 edge = mix(c0,c1,end*(1.0-p_strike*0.76));
  // A palette made for a bright scene can put its darkest colour at the core.
  // The reflector is already dark, so carry the brighter glass into that stripe.
  float reversed = smoothstep(0.0,0.48,length(c0)-length(c2));
  vec3 centre = mix(c2,1.65*mix(c0,c1,0.45),reversed);
  vec3 col = mix(edge,centre,(1.0-smoothstep(0.14,0.56,q.y))*power);
  float a = fillw(d,0.045);
  if (EDGE < 0.2) return vec4(col,a*step(0.085,power));
  return vec4(col,a*power);
}`,
});

export const stripSpill = defineShape({
  name: 'fluorescent-spill',
  about: 'Light feathered outward along a strip with short reflected bars in flat art.',
  params: { energy: 1, span: 0.60 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float dist = length(vec2(max(0.0,q.x-p_span)*2.5,q.y));
  vec3 col = mix(c0,c1,smoothstep(0.06,0.82,dist));
  if (EDGE < 0.2) {
    float dash = max(abs(q.y-0.66)-0.037,abs(q.x-0.34)-0.28*p_energy);
    float echo = max(abs(q.y-0.79)-0.022,abs(q.x-0.23)-0.15*p_energy);
    return vec4(col,fillw(min(dash,echo),0.04)*step(0.16,p_energy));
  }
  float a = (1.0-smoothstep(0.0,0.98,dist))*p_energy;
  return vec4(col,a*a*0.64);
}`,
});
