import { defineShape } from '../core/define.ts';

export const calendarStock = defineShape({
  name: 'calendar-stock',
  about: 'Rounded calendar backboard with a stepped block of paper below the top leaf.',
  params: { depth: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  float foot = -0.74 - p_depth;
  vec2 q = abs(uv - vec2(0.0, (0.7 + foot) * 0.5)) - vec2(0.70, (0.7-foot)*0.5-0.12);
  float d = length(max(q, 0.0)) + min(max(q.x,q.y),0.0) - 0.12;
  float lip = fillw(abs(uv.y + 0.74 + p_depth * 0.42) - 0.011, 0.05);
  vec3 board = mix(c0, c1, 0.26 + 0.38*(uv.y+0.9));
  return vec4(inked(mix(board, c2, lip*0.8), d), fillw(d,0.15));
}`,
});

export const calendarLoops = defineShape({
  name: 'calendar-loops',
  about: 'A pair of rounded wire loops with punched holes and a reflected stripe.',
  params: { spacing: 0.52 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x)-p_spacing, uv.y-0.69);
  float hole = length(q + vec2(0.0,0.135)) - 0.095;
  float loopD = length(vec2(q.x,max(abs(q.y)-0.128,0.0)))-0.061;
  float stripe = fillw(abs(q.x+0.018)-0.013,0.03);
  float d = min(hole,loopD);
  vec3 metal = mix(c0,c2,stripe + 0.17*q.y);
  return vec4(inked(mix(c1*0.25,metal,fillw(loopD+0.012,0.055)),2.5*d),fillw(d,0.06));
}`,
});

export const calendarLeaf = defineShape({
  name: 'calendar-leaf',
  about: 'A dated leaf whose print follows the foreshortening of a lifting, curled bottom edge.',
  params: { old: 0, year: 2027, turn: 0, curl: 0.2, typeSize: 1 },
  glsl: `float bar(vec2 p, vec2 a, vec2 b) {
  vec2 dir = b-a;
  return length(p-a-dir*clamp(dot(p-a,dir)/dot(dir,dir),0.0,1.0));
}
float month(vec2 p, float old) {
  vec2 a = vec2(-0.56,0.84), b = vec2(0.56,0.84), c = vec2(0.56,-0.84), e = vec2(-0.56,-0.84);
  vec2 l = p+vec2(1.79,0.0), r = p-vec2(1.79,0.0);
  if (old>0.5) {
    float arc = abs(length(vec2(l.x+0.18,max(abs(l.y)-0.10,0.0)))-0.74);
    float decD = min(bar(l,a,e),max(arc,-l.x-0.23));
    decD = min(decD, bar(vec2(l.x,abs(l.y)),a,vec2(-0.16,0.84)));
    float decE = min(min(bar(p,a,e),bar(vec2(p.x,abs(p.y)),a,b)),bar(p,vec2(-0.56,0.0),vec2(0.36,0.0)));
    float decC = min(bar(r,a,e),bar(vec2(r.x,abs(r.y)),a,b));
    return min(decD,min(decE,decC));
  }
  float janJ = min(min(bar(l,a,b),bar(l,b,c)),min(bar(l,c,e),bar(l,e,vec2(-0.56,-0.43))));
  float janA = min(bar(vec2(abs(p.x),p.y),vec2(0.0,0.84),c),bar(p,vec2(-0.34,-0.23),vec2(0.34,-0.23)));
  float janN = min(bar(vec2(abs(r.x),r.y),b,c),bar(r,a,c));
  return min(janJ,min(janA,janN));
}
float digit(vec2 p, float n) {
  float h = max(abs(p.x)-0.44,0.0);
  float v = max(abs(abs(p.y)-0.44)-0.33,0.0);
  float d = 3.0;
  if (n!=1.0 && n!=4.0) d = min(d,length(vec2(h,p.y-0.83)));
  if (n!=1.0 && n!=4.0 && n!=7.0) d = min(d,length(vec2(h,p.y+0.83)));
  if (n!=0.0 && n!=1.0 && n!=7.0) d = min(d,length(vec2(h,p.y)));
  if (p.y>0.0 ? (n!=1.0 && n!=2.0 && n!=3.0 && n!=7.0) : (n==0.0 || n==2.0 || n==6.0 || n==8.0)) d = min(d,length(vec2(p.x+0.48,v)));
  if (p.y>0.0 ? (n!=5.0 && n!=6.0) : n!=2.0) d = min(d,length(vec2(p.x-0.48,v)));
  return d;
}
float dateNumber(vec2 p, float old) {
  vec2 one = p - vec2(old*0.72,0.0);
  float d = min(bar(one,vec2(0.0,0.78),vec2(0.0,-0.78)),bar(one,vec2(-0.41,0.49),vec2(0.0,0.78)));
  d = min(d,bar(one,vec2(-0.44,-0.78),vec2(0.44,-0.78)));
  if (old>0.5) {
    vec2 t = vec2(p.x+0.76,abs(p.y)-0.39);
    float bowl = max(abs(length(t*vec2(0.8,1.0))-0.39),-t.x);
    d = min(d,min(bowl,bar(vec2(t.x,abs(t.y)),vec2(-0.42,0.39),vec2(0.0,0.39))));
  }
  return d;
}
vec4 shape(vec2 uv) {
  float wave = sin(p_turn*3.14159265);
  float reach = (1.0-p_turn)*1.4;
  float fold = 0.66 - reach + wave*p_curl*(0.67*uv.x+0.26*uv.x*uv.x);
  float rise = 0.66-fold;
  float depth = (0.66-uv.y)/max(0.015,rise);
  vec2 p = vec2(uv.x/(1.0+0.15*wave*clamp(depth,0.0,1.0)),0.66-1.4*depth);
  vec2 q = vec2(abs(p.x)-0.66,max(uv.y-0.66,fold-uv.y)+0.10);
  float d = length(max(q,0.0))+min(max(q.x,q.y),0.0)-0.10;
  float mast = fillw(0.329-p.y,0.06);
  vec3 paper = mix(c0,c2,0.10+0.055*(0.66-p.y));
  vec3 dye = c1*0.20;
  vec3 bright = c2/max(0.035,max(c2.r,max(c2.g,c2.b)));
  float tone = paper.r*0.28 + paper.g*0.57 + paper.b*0.15;
  vec3 printColor = mix(bright,dye,smoothstep(0.26,0.46,tone));
  vec3 page = mix(paper,c2,mast);
  float letters = month(vec2(p.x,p.y-0.489)/0.112,p_old);
  page = mix(page,dye,fillw((letters-0.18)*0.112,0.04));
  float height = 0.295*p_typeSize;
  float day = dateNumber((p+vec2(0.0,0.046))/height,p_old);
  page = mix(page,printColor,fillw((day-0.185)*height,0.07));
  vec2 foot = (p+vec2(0.0,0.551))/0.124;
  float column = clamp(floor(foot.x/1.66+2.0),0.0,3.0);
  float n = mod(floor(p_year/pow(10.0,3.0-column)),10.0);
  foot.x -= (column-1.5)*1.66;
  float stamp = digit(foot,n);
  float rule = bar(vec2(abs(p.x),p.y),vec2(0.46,-0.551),vec2(0.63,-0.551));
  float band = fillw(p.y+0.387,0.05);
  page = mix(page,c1,band);
  float bandTone = c1.r*0.28 + c1.g*0.57 + c1.b*0.15;
  vec3 foil = mix(mix(bright,c0,0.48),dye,smoothstep(0.30,0.52,bandTone));
  page = mix(page,foil,fillw(min((stamp-0.175)*0.124,rule-0.015),0.035));
  float roll = (uv.y-fold)/max(0.001,wave*p_curl*1.18);
  float lip = (1.0-smoothstep(0.94,1.0,roll))*step(0.001,wave);
  float gleam = sin(clamp(roll,0.0,1.0)*3.14159265);
  vec3 back = mix(dye,mix(paper,bright,0.55),0.16+0.84*gleam);
  page = mix(page*(1.0-0.2*wave),back,lip);
  return vec4(inked(page,d*1.7),fillw(d,0.1));
}`,
});
