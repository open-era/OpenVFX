import { defineShape } from '../core/define.ts';

// The hanging cord and the pool on the desk share a pivot, in units of the lamp's height.
export const readingLight = defineShape({
  name: 'reading-light',
  about: 'Cord, ribbed pendant shade and glass bulb, or the fan of light below the bulb.',
  params: { angle: 0, reach: 0.6, shade: 1, beam: 0, strength: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float sn = sin(p_angle), cs = cos(p_angle);
  vec2 q = vec2(uv.x, 0.97-uv.y);
  vec2 v = vec2(dot(q,vec2(cs,-sn)),dot(q,vec2(sn,cs)));
  vec2 lamp = (v-vec2(0.0,0.81))/p_shade;
  float x = abs(lamp.x), y = lamp.y;
  if (p_beam > 0.5) {
    float h = clamp((v.y-0.81)/1.16,0.0,1.0);
    float w = mix(0.19*p_shade,p_reach,h);
    float along = abs(v.x)/w;
    float d = max(abs(v.x)-w,max(0.81-v.y,-0.995-uv.y));
    float rays = 0.08*cos(17.0*v.x/w)+0.1*cos(8.0*v.x/w+0.7);
    float a = (0.68-0.5*h)*(1.0-smoothstep(0.24,1.0,along))*(0.8+rays);
    a *= 1.0-smoothstep(0.66,1.0,h);
    if (EDGE < 0.2) {
      float fan = max(along-0.81,h-0.67+0.11*along*along);
      a = fillw(fan,0.045);
    }
    vec3 beam = mix(c1,c0,0.38+0.62*h);
    if (EDGE < 0.2) beam *= 0.31+0.34*fillw(along-0.38,0.02)+0.28*(1.0-h);
    return vec4(beam, max(a*fillw(d,0.12)*p_strength,halo(length(lamp),0.35)*EDGE*0.55));
  }
  float cord = max(abs(v.x)-max(0.021,PIXEL*0.59),max(-v.y,y+0.2));
  float cap = max(x-0.081,abs(y+0.246)-0.076);
  float bell = max(x-(0.12+0.176*pow(clamp((y+0.213)/0.217,0.0,1.0),1.7)),abs(y+0.107)-0.11);
  float lip = max(x-0.312,abs(y)-0.025);
  float glass = length(lamp-vec2(0.0,0.012))-0.113;
  float d = min(min(cord,cap),min(min(bell,lip),glass));
  float flute = lamp.x/(0.32+0.75*min(y,0.0));
  vec3 metal = mix(c0*0.32,c0,0.46+0.43*cos(flute*6.0+1.2));
  metal = mix(metal,c1,0.57*fillw(abs(flute+0.41)-0.085,0.06));
  if (cap < 0.0 || cord < 0.0) metal = mix(c0,c1,0.32);
  if (glass < 0.0 && y>0.0) metal = mix(c2,c1,smoothstep(-0.08,0.0,glass));
  if (lip < 0.0) metal = mix(c1,c2,0.38);
  return vec4(inked(metal,4.0*d),fillw(d,0.09));
}`,
});

export const deskLight = defineShape({
  name: 'lamplit-desk',
  about: 'A pool of light on the desk with a feathered outer penumbra.',
  params: { spot: 0, reach: 1, strength: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(vec2(uv.x*2.5-p_spot,uv.y*1.25))/p_reach;
  float a = EDGE < 0.2 ? fillw(r-0.93,0.15) : 1.0-smoothstep(0.16,1.0,r);
  vec3 penumbra = mix(c0,c2,smoothstep(0.54,0.92,r));
  return vec4(mix(c1,penumbra,smoothstep(0.0,0.6,r))*p_strength,a);
}`,
});

export const lamplitFolio = defineShape({
  name: 'lamplit-folio',
  about: 'An open book projected on the desk, with a curved spine, lifting leaves and rows of print.',
  params: { spot: 0, reach: 1, left: 0, right: 0, breadth: 1, depth: 1, rows: 5, cover: 0, strength: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 page = uv*vec2(2.0,1.35)/vec2(p_breadth,p_depth);
  float lift = page.x < 0.0 ? p_left : p_right;
  float side = sign(page.x);
  float span = abs(page.x)/1.49;
  float u = span/(1.0-0.16*page.y);
  float bow = 0.17*sin(3.14*min(u,1.0));
  float base = page.y-bow-0.11*u;
  float distanceToLamp = length(vec2(uv.x*2.0-p_spot,uv.y*1.35));
  float pool = (1.0-smoothstep(0.13,p_reach,distanceToLamp))*p_strength;
  if (p_cover>0.5) {
    float cover = max(u-1.052,abs(base+0.126)-0.777);
    float spine = length(vec2(page.x, page.y+0.848)*vec2(0.68,1.0))-0.123;
    float d = min(cover,spine);
    vec3 cloth = mix(c0*0.46,c0,0.22+0.58*pool);
    cloth = mix(cloth,c1,0.79*stroke(cover+0.04,0.023));
    float edge = max(u-1.0,abs(base+0.074)-0.739);
    float stripes = 0.5+0.5*cos(124.0*base);
    vec3 paper = mix(c2,c1,0.31+stripes*0.32)*(0.55+0.38*pool);
    cloth = mix(cloth,paper,fillw(edge,0.08));
    return vec4(inked(cloth,2.4*d),fillw(d,0.12));
  }
  // Rising corners foreshorten across the desk and pull the print up with them.
  float rise = lift*u*u*(0.82+0.26*page.y);
  float s = u+0.38*rise;
  float t = base-rise+0.032*sin(7.0*s+side)*lift;
  float d = max(s-1.0,abs(t)-0.704);
  float crease = smoothstep(0.0,0.13,s);
  float shade = (0.42+0.20*crease+0.08*sin(4.3*s)+0.23*rise);
  vec3 paper = mix(c0,c1,0.70*crease)*shade;
  paper = mix(paper,c2,clamp(pool*(0.56+0.25*crease),0.0,0.93));
  float row = (0.39-t)*p_rows/0.86;
  float line = floor(row);
  float len = 0.74+0.14*hash21(vec2(line,side));
  float ends = max(0.16-s,s-len);
  float gap = abs(fract(s*4.9+line*0.39)-0.5)-0.438;
  float marks = max(max(ends,gap*0.10),abs(fract(row)-0.5)*0.86/p_rows-0.016);
  if (row>=0.0 && row<p_rows) paper *= 1.0-0.57*fillw(marks,0.022);
  float rule = max(abs(t-0.483)-0.027,abs(s-0.48)-0.315);
  paper = mix(paper,c0*0.45,fillw(rule,0.045));
  float curl = smoothstep(0.03,0.39,rise)*smoothstep(0.81,1.0,s);
  paper = mix(paper,c2,0.58*curl);
  paper *= 0.68+0.32*smoothstep(0.0,0.052,s);
  return vec4(inked(paper,3.0*d),fillw(d,0.12));
}`,
});
