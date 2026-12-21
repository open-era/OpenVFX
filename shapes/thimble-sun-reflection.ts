import { defineShape } from '../core/define.ts';

export const thimble = defineShape({
  name: 'sun-thimble',
  about: 'A tapered sewing cap with a rolled rim and staggered pits around the curved face.',
  params: { turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float y = uv.y;
    float r = 0.59 - 0.105*y;
    float x = clamp(uv.x/r,-0.999,0.999);
    float z = sqrt(1.0-x*x);
    float h = y + 0.115*z;
    float crown = length(vec2(uv.x, max(y-0.49,0.0)*1.48))-0.54;
    float side = max(max(abs(uv.x)-r,-h-0.67),crown-0.22*max(0.49-y,0.0));
    float hem = abs(y+0.65+0.12*sqrt(max(0.0,1.0-uv.x*uv.x/0.55)))-0.094;
    float rim = max(hem,abs(uv.x)-0.73);
    float d = min(side,rim);
    float angle = asin(x)-p_turn;
    float mirror = 0.26 + 0.37*z + 0.26*sin(6.0*angle+1.3);
    float shine = exp(-42.0*(angle-0.48)*(angle-0.48)) + 0.55*exp(-65.0*(angle+0.96)*(angle+0.96));
    vec3 metal = mix(c1,c0,mirror);
    metal = mix(metal,c2,shine*0.92);
    vec2 cells = vec2(angle*2.85,(h+0.36)*5.6);
    cells.x += 0.5*mod(floor(cells.y),2.0);
    vec2 dotUV = fract(cells)-0.5;
    float pits = fillw((length(dotUV)-0.335)*0.17,0.08)*step(-0.36,h)*step(h,0.712);
    metal = mix(metal,mix(c1*0.42,c2,smoothstep(-0.05,0.32,-dotUV.y)),pits*0.9);
    metal = mix(metal,c2,0.72*fillw(abs(h+0.46)-0.021,0.08));
    metal = mix(metal,mix(c1,c2,0.35+0.34*z+0.3*sin(27.0*h)),fillw(rim,0.16));
    metal = mix(metal,c2,0.68*fillw(abs(crown+0.045)-0.022,0.08)*step(0.52,y));
    return vec4(inked(metal,d),fill(d));
  }`,
});

export const sunMasonry = defineShape({
  name: 'sun-masonry',
  about: 'Offset courses of bevelled brick catching grazing light on their upper lips.',
  params: { rise: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x,uv.y-uv.x*p_rise);
    float row = floor(q.y/0.32+0.5);
    float shift = mod(row,2.0)*0.5;
    vec2 brick = vec2(q.x/0.81+shift,q.y/0.32);
    vec2 id = floor(brick+0.5);
    vec2 f = fract(brick+0.5)-0.5;
    vec2 b = abs(f)*vec2(0.81,0.32)-vec2(0.353,0.112);
    float bevel = length(max(b,vec2(0.0)))+min(max(b.x,b.y),0.0)-0.035;
    float edge = max(abs(q.y)-0.798,abs(q.x+0.07*row)-0.72+0.085*abs(row));
    float d = max(edge,bevel);
    float light = clamp(1.02-length(q)*0.96,0.0,1.0);
    float grain = hash21(id+vec2(4.0,5.0));
    vec3 stone = mix(c0,c1,0.13+0.17*grain+0.21*light)*(0.28+0.54*light);
    stone = mix(stone,c2,0.36*smoothstep(0.30,0.46,f.y));
    return vec4(inked(stone,d),fillw(d,0.24));
  }`,
});

export const sunPrint = defineShape({
  name: 'thimble-sun-print',
  about: 'Curved bands of focused sunlight with a split crescent along the bright edge.',
  params: { skew: 0.18 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = vec2(uv.x+uv.y*p_skew,uv.y);
    q.x += 0.18*q.y*q.y;
    float r = length(q*vec2(1.36,1.0));
    float d = r-0.73+0.027*sin(17.0*q.y+4.0*q.x);
    float arc = abs(length((q+vec2(0.15,0.04))*vec2(1.38,1.0))-0.79)-0.041;
    float focus = 1.0-smoothstep(0.09,0.41,abs(q.x-0.06+0.23*q.y*q.y)+0.38*abs(q.y));
    vec3 sun = mix(c1,c0,1.0-smoothstep(0.39,0.75,r));
    sun = mix(sun,c2,max(focus,fillw(arc,0.12)));
    float edge = min(d,arc);
    float a = fillw(edge,0.4);
    if (EDGE > 0.2) a = max(a,0.49*halo(max(0.0,d),0.17));
    return vec4(sun,a);
  }`,
});

export const needleGlint = defineShape({
  name: 'thimble-needle-glint',
  about: 'A narrow four-pointed catchlight on a polished metal edge.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = abs(uv) * 1.28;
    float d = min(p.x,p.y) - 0.142*pow(max(0.0,1.0-max(p.x,p.y)),3.2) - 0.012;
    d = max(d,length(p)-0.93);
    float a = fillw(d-0.027,0.13);
    if (EDGE > 0.2) a = max(a,halo(length(p),0.41));
    return vec4(mix(c1,c0,fillw(d,0.1)),a);
  }`,
});
