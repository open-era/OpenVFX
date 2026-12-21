import { defineShape } from '../core/define.ts';

export const steamRug = defineShape({
  name: 'steam-rug',
  about: 'A fringed rug with stepped lozenges, a double selvage and a travelling dye reveal.',
  params: { front: 0, wear: 0.8, motifs: 3, salt: 1 },
  glsl: `vec4 shape(vec2 uv) {
  uv *= 1.12;
  vec2 a = abs(uv);
  float tuft = hash21(floor(uv*vec2(83.0,56.0)) + p_salt);
  float knot = hash21(vec2(floor(uv.y*18.0),p_salt));
  float tassel = abs(fract(uv.y*18.0)-0.5);
  float edge = max(a.x-0.875,a.y-0.9);
  float fringe = max(max(a.y-0.892,a.x-0.93-0.052*knot), (tassel-0.32)/18.0);
  float d = min(edge,fringe);
  vec2 q = uv*vec2(1.0/0.875,1.0/0.9);
  float band = max(abs(q.x),abs(q.y));
  vec2 cell = vec2(fract((q.x+0.78)*p_motifs/1.56)-0.5, q.y*0.68);
  vec2 steps = floor(abs(cell)*16.0+0.5)/16.0;
  float loom = steps.x + steps.y;
  vec3 dye = c1*0.68;
  dye = mix(dye,c0,fillw(loom-0.46,0.12));
  dye = mix(dye,c2,fillw(loom-0.34,0.12));
  dye = mix(dye,c1*0.57,fillw(loom-0.22,0.12));
  dye = mix(dye,c0,fillw(loom-0.095,0.1));
  float bud = abs(abs(cell.x)-0.39)+abs(abs(cell.y)-0.37);
  dye = mix(dye,c2,fillw(bud-0.095,0.08));
  float bead = abs(fract((q.x+q.y)*9.0)-0.5);
  vec3 trim = mix(c0,c2,fillw(bead-0.23,0.08));
  dye = mix(dye,c2,fillw(0.765-band,0.07));
  dye = mix(dye,c1*0.56,fillw(0.81-band,0.06));
  dye = mix(dye,trim,fillw(abs(band-0.882)-0.034,0.05));
  dye = mix(dye,c0,fillw(0.95-band,0.05));
  dye = mix(dye,mix(c2,c0,knot),fillw(1.0-abs(q.x),0.04));
  float grey = (dye.r+dye.g+dye.b)/3.0;
  float wear = p_wear*smoothstep(p_front-0.05,p_front+0.05,uv.x+0.023*(tuft-0.5));
  float dust = (length(c0)+length(c2))*0.14;
  vec3 old = vec3(dust+grey*0.38+0.11*vnoise(uv*6.0+p_salt));
  vec3 pile = mix(dye,old,wear)*(0.83+0.23*tuft);
  return vec4(inked(pile,d*2.5),fillw(d,0.09));
}`,
});

export const suctionFoot = defineShape({
  name: 'suction-foot',
  about: 'A wide slotted extraction shoe tapering to a ribbed hose coupling.',
  params: { ports: 9 },
  glsl: `vec4 shape(vec2 uv) {
  float y = abs(uv.y);
  float shoe = max(abs(uv.x+0.53)-0.34,y-0.92+0.12*abs(uv.x+0.53));
  float funnel = max(abs(uv.x+0.04)-0.45,y-0.43+uv.x*0.71);
  float joint = max(abs(uv.x-0.58)-0.34,y-0.147);
  float d = min(min(funnel,shoe),joint);
  vec3 body = mix(c1*0.38,c1,smoothstep(-0.75,0.6,uv.y));
  body = mix(body,c0,fillw(abs(uv.x+0.67)-0.085,0.09));
  float vent = max(abs(uv.x+0.37)-0.08,abs(fract(uv.y*p_ports)-0.5)-0.24);
  body = mix(body,c2,fillw(max(vent,y-0.77),0.06));
  body = mix(body,c0,fillw(length(vec2(uv.x*0.52,uv.y))-0.114,0.1));
  body = mix(body,c2,fillw(length(vec2(uv.x*0.52,uv.y))-0.062,0.05));
  float rib = max(0.31-uv.x,abs(fract(uv.x*6.0)-0.5)-0.22);
  body = mix(body,c0,fillw(rib,0.08));
  return vec4(inked(body,d*1.5),fillw(d,0.13));
}`,
});
