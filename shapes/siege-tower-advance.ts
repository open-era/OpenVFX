import { defineShape } from '../core/define.ts';

// Inverse shear keeps the holes in the frame, rotating spokes and flying cloth in the same projection.
export const towerCast = defineShape({
  name: 'siege-tower-cast',
  about: 'A slanted timber lattice with crenellations, pierced wheels and a forked standard.',
  params: { section: 0, skew: 0.4, teeth: 4, timber: 0.046, roll: 0, wave: 0, cloth: 0.55,
    wheel: 0.146, tone: 0.25, left: -1, right: 1, softness: 0.04 },
  glsl: `float timberBox(vec2 q, vec2 h) {
  vec2 a = abs(q) - h;
  return max(a.x, a.y);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x - p_skew * uv.y, uv.y);
  float x = abs(q.x);
  float d;
  if (p_section < 0.5) {
    // Two braced bays underneath the projecting fighting deck.
    float rail = 0.35 - 0.104 * q.y;
    float side = max(abs(x-rail) - p_timber, abs(q.y+0.16)-0.46);
    float bay = abs(q.y+0.16) - 0.218;
    float brace = max(abs(abs(bay) - 0.214*x/rail)*0.86 - 0.78*p_timber, x-rail);
    float beams = max(abs(q.y+0.16)-0.45, min(abs(q.y+0.16)-p_timber, brace));
    d = min(side, max(beams, x-rail));
    d = min(d, timberBox(q-vec2(0.0,-0.612),vec2(0.52,0.067)));
    d = min(d, timberBox(q-vec2(0.0,0.282),vec2(0.51,0.046)));
    float deck = timberBox(q-vec2(0.0,0.404),vec2(0.46,0.126));
    float slot = timberBox(vec2(abs(x-0.215)-0.106,q.y-0.404),vec2(0.032,0.063));
    d = min(d,max(deck,-slot));
    float pitch = 0.92/(p_teeth-0.48);
    float notch = abs(fract((q.x+0.46)/pitch-0.26+0.5)-0.5)-0.26;
    d = min(d,max(notch*pitch,timberBox(q-vec2(0.0,0.57),vec2(0.46,0.083))));
  } else if (p_section < 1.5) {
    vec2 w = vec2(q.x-sign(q.x)*0.325,q.y+0.724);
    float r = length(w);
    float rim = abs(r-0.81*p_wheel)-0.19*p_wheel;
    vec2 a = rot2(p_roll)*w;
    float spokes = min(min(abs(a.x),abs(a.y)),0.707*abs(abs(a.x)-abs(a.y)));
    d = min(rim,min(r-0.26*p_wheel,max(r-0.84*p_wheel,spokes-0.085*p_wheel)));
  } else {
    d = timberBox(q-vec2(0.064,0.709),vec2(0.024,0.23));
    float t = (0.064-q.x)/p_cloth;
    float ripple = sin(p_wave-6.8*t) * 0.041*t;
    float v = abs(q.y-0.821-ripple+0.04*t);
    float flag = max(max(-t,t-1.0)*p_cloth,v-0.09+0.02*t);
    d = min(d,max(flag,(t-0.7)*0.21-v));
  }
  float cut = max(p_left-uv.x,uv.x-p_right);
  d = max(d,cut);
  float fringe = smoothstep(-p_softness,0.008,d);
  float height = smoothstep(-0.81,0.79,q.y);
  vec3 tint = mix(mix(c0,c1,height),c2,0.46*fringe);
  float a = fillw(d,0.085);
  if (EDGE > 0.2) {
    float blur = p_softness*(0.3+height);
    a = mix(a,halo(max(0.0,d),blur),0.38) * (0.94-0.16*height);
  }
  return vec4(inked(tint*p_tone,3.8*d),a);
}`,
});

export const siegeRoad = defineShape({
  name: 'siege-road',
  about: 'Broken staggered paving in a stationary strip of light, visible through the moving shadow.',
  params: { seed: 1, courses: 10, sunlight: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x-0.22*uv.y,uv.y)*p_courses;
  float row = floor(q.y);
  q.x += hash21(vec2(row,p_seed));
  vec2 cell = floor(q);
  float stone = hash21(cell+vec2(p_seed,2.3));
  vec2 f = fract(q)-0.5;
  vec2 h = abs(f)-vec2(0.488,0.469);
  float joint = max(max(h.x,h.y),0.68*(h.x+h.y+0.054));
  float edge = max(abs(uv.x),abs(uv.y)) - 0.89 + 0.12*(stone-0.5);
  edge = max(edge,0.7*(abs(uv.x)+abs(uv.y)-1.62)+0.09*(stone-0.5));
  float d = max(edge, min(joint/p_courses, edge+0.13));
  vec3 rock = mix(c0,c1,0.26+0.35*stone);
  vec3 lit = mix(rock,c2,0.31+0.19*smoothstep(0.35,0.44,f.y));
  float grout = smoothstep(-0.028,0.012,joint);
  float border = smoothstep(-0.17,-0.04,edge);
  return vec4(lit*p_sunlight*(1.0-0.24*grout-0.19*border),fillw(mix(edge,d,border),0.036));
}`,
});
