import { defineShape } from '../core/define.ts';

// Keep the sand line fixed while the entire chair slides past it, feet last.
export const shellChair = defineShape({
  name: 'seashell-chair',
  about: 'Fluted scallop back, scooped cushion and splayed legs clipped at the beach surface.',
  params: { lift: 1, ribs: 7, breadth: 1, scoop: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y + (1.0-p_lift)*1.83);
  float x = abs(q.x);
  vec2 fan = vec2(q.x / p_breadth, (q.y+0.40)*0.78);
  float a = atan(abs(fan.x), max(0.001,fan.y));
  float r = length(fan);
  float groove = 0.5+0.5*cos(a*p_ribs*2.68);
  float rim = 0.96-0.16*a*a+0.088*sqrt(groove);
  float shell = max(r-rim, x/p_breadth - (q.y+0.45)*1.72);
  float leg = max(abs(q.y+0.534)-0.30, abs(x-0.38+0.26*(q.y+0.4))-0.081);
  float foot = length(vec2(x-0.46, (q.y+0.72)*1.75))-0.133;
  float base = min(leg,foot);
  vec3 col = mix(c1,c0,0.65*smoothstep(-0.4,0.2,q.x));
  col = mix(col,c2,0.72*fillw(abs(q.y+0.72)-0.022,0.04));
  vec3 pearl = mix(c1,c0,0.18+0.82*sqrt(groove));
  pearl = mix(pearl,c2,0.55*smoothstep(0.5,1.0,r)*groove+0.38*fillw(abs(shell+0.06)-0.022,0.05));
  col = mix(col,pearl,fillw(shell,0.25));
  float seatY = q.y+0.174-0.17*q.x*q.x;
  float cushion = length(vec2(q.x,seatY*3.4/p_scoop))-0.709;
  float lip = length(vec2(q.x,(seatY+0.096)*3.1/p_scoop))-0.71;
  float bowl = min(cushion,lip);
  vec3 pad = mix(c1,c0,0.22+0.38*smoothstep(-0.56,0.32,q.x));
  pad = mix(pad,mix(c2,c0,smoothstep(-0.13,0.16,seatY)),fillw(cushion,0.2));
  pad = mix(pad,c2,0.83*fillw(abs(cushion+0.029)-0.021,0.045));
  col = mix(col,pad,fillw(bowl,0.19));
  float curl = length(vec2(x-0.636,q.y+0.012))-0.138;
  col = mix(col,mix(c0,c2,fillw(curl+0.043,0.07)),fillw(curl,0.12));
  float d = max(-0.814-uv.y,min(min(base,shell),min(bowl,curl)));
  return vec4(inked(col,d),fillw(d,0.32));
}`,
});

export const beachMound = defineShape({
  name: 'seashell-sand-bank',
  about: 'A granular oval of rippled sand with a moving ridge of displaced grit.',
  params: { push: 0, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float grit = hash21(floor(p*vec2(47.0,10.0))+p_drift);
  float ridge = 0.17*(vnoise(vec2(9.0*p.x+p_drift,1.1))-0.5);
  p.y -= ridge + p_push*0.21*sin(5.0*abs(p.x));
  float d = length(vec2(p.x,p.y*1.30))-0.91+0.16*(grit-0.5);
  float crest = smoothstep(-0.4,0.3,p.y+grit*0.25);
  vec3 sand = mix(c1,c0,0.25+0.65*crest);
  sand = mix(sand,c2,0.47*step(0.80,grit)+0.34*fillw(abs(p.y+0.23)-0.052,0.09));
  return vec4(inked(sand,d*1.8),fillw(d,0.25));
}`,
});
