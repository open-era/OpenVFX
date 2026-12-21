import { defineShape } from '../core/define.ts';

// Each layer uses the same pool coordinates, including the points where a tail beat leaves a wave.
const spine = `
float swimY(float x, float t) {
  float flex = 1.0 - smoothstep(-0.58, 0.49, x);
  return 0.058 * sin(t) + p_bend * (0.23 + 0.77 * flex) * sin(6.7 * x + t + 0.85);
}
float flank(vec2 v, float t) {
  float slope = (swimY(v.x + 0.01, t) - swimY(v.x - 0.01, t)) * 50.0;
  return (v.y - swimY(v.x, t)) * inversesqrt(1.0 + slope * slope);
}`;

const shore = `
float wet(vec2 uv, float depth) {
  float r = length(uv / vec2(0.91,depth));
  return 1.0 - smoothstep(0.74,0.87,r);
}`;

export const caveBasin = defineShape({
  name: 'eel-cave-basin',
  about: 'A cut stone bank with wet ledges around a deep, uneven oval pool.',
  params: { phase: 0, seed: 0, depth: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / vec2(0.91, p_depth);
  float a = atan(q.y, q.x + 0.0001);
  float wall = abs(sin(5.0*a + p_seed)) + 0.48 * abs(sin(11.0*a - p_seed));
  float d = length(q) - 0.905 - 0.049 * wall;
  float shelf = d + 0.04 + 0.115 * smoothstep(0.25, 0.86, abs(q.y)) + 0.027 * sin(a*9.0);
  float glint = sin(38.0*uv.y + 3.2*sin(7.0*uv.x+p_phase) + p_seed);
  float shallows = smoothstep(0.28, 0.82, length(q));
  vec3 water = mix(c1 * 0.41, c0 * 0.58, 0.16 + 0.84 * shallows);
  water += 0.09 * c1 * smoothstep(0.75,1.0,glint) * (1.0-smoothstep(-0.36,0.0,shelf));
  float facet = floor(3.0 * abs(sin(a*7.0 + p_seed))) / 3.0;
  vec3 bank = mix(c0 * 0.17, c0 * 0.59, facet);
  bank = mix(bank, c2 * 0.66, (1.0 - smoothstep(0.0,0.024,abs(shelf))) * step(0.26, facet));
  vec3 paint = mix(water, bank, smoothstep(-0.012,0.0,shelf));
  return vec4(inked(paint,d*2.5), fillw(d,0.13));
}`,
});

export const eelWake = defineShape({
  name: 'eel-cave-wake',
  about: 'Broken silver arcs left at successive positions of the snout and tail.',
  params: { phase: 0, bend: 0.26, spread: 0.36, waves: 3, seed: 0, calm: 0, depth: 0.66 },
  glsl: `${spine}${shore}
vec4 shape(vec2 uv) {
  float light = 0.0;
  float rim = 0.0;
  for (int i=0; i<8; i++) {
    float j = float(i / 2);
    if (j < p_waves) {
      float side = (i % 2 == 0) ? 1.0 : -1.0;
      float age = fract(p_phase / 6.2831853 + j / p_waves + side * 0.14);
      float then = p_phase - age * 6.2831853 * (1.0 - p_calm);
      float x = side * (0.47 - age * 0.08);
      vec2 q = uv - vec2(x, swimY(side*0.47, then));
      q.y *= 1.72;
      float radius = 0.073 + p_spread * age * (2.0-age);
      float d = length(q) - radius + 0.007 * sin(q.x*32.0 + p_seed + then);
      float sweep = sin(atan(q.y,q.x+0.0001)*3.0 + 1.6*age + side + p_seed);
      float crest = smoothstep(0.0,0.20,age) * (1.0 - smoothstep(0.56,1.0,age));
      crest *= smoothstep(-0.92, -0.14, sweep);
      float line = fillw(abs(d) - max(0.017 * crest,0.54 * PIXEL),0.035) * smoothstep(0.1,0.41,crest);
      light = max(light, line);
      rim = max(rim, line * smoothstep(-0.18,0.85,sweep));
    }
  }
  return vec4(mix(c0,c1,0.52*rim), light * wet(uv,p_depth));
}`,
});

export const eelLight = defineShape({
  name: 'eel-cave-light',
  about: 'A pool of light following the eel, cut into glancing reflections by the surface.',
  params: { phase: 0, bend: 0.26, reach: 0.2, depth: 0.66 },
  glsl: `${spine}${shore}
vec4 shape(vec2 uv) {
  float x = clamp(uv.x, -0.62, 0.54);
  float d = length(vec2(uv.x - x, flank(vec2(x,uv.y),p_phase)));
  float shimmer = sin(uv.y*86.0 + 1.8*sin(uv.x*12.0-p_phase) + p_phase);
  float shine = halo(d, p_reach * (0.88+0.28*x));
  float strip = smoothstep(0.72,0.96,shimmer);
  float a = EDGE > 0.2 ? shine * (0.60+0.28*strip) : strip * smoothstep(0.34,0.61,shine);
  return vec4(mix(c0,c1,strip*0.55),a * wet(uv,p_depth));
}`,
});

export const grottoEel = defineShape({
  name: 'eel-cave-swimmer',
  about: 'A tapering ribbon fin, a blunt jaw, and a luminous dotted line that bends with the spine.',
  params: { phase: 0, bend: 0.26, girth: 0.085, spots: 11 },
  glsl: `${spine}
vec4 shape(vec2 uv) {
  float t = p_phase;
  float h = p_girth;
  float s = clamp((uv.x + 0.70) / 1.18,0.0,1.0);
  float r = h * (0.08 + 0.92 * smoothstep(-0.03,0.89,s));
  float y = flank(uv,t);
  float body = max(abs(y)-r, max(-0.70-uv.x,uv.x-0.51));
  vec2 q = (uv - vec2(0.485,swimY(0.485,t))) / h;
  float head = (length(q*vec2(0.63,0.86))-1.0) * h;
  float fin = 0.42 * h * sin(3.14159*s) * smoothstep(0.04,0.26,s);
  float sail = max(abs(y-fin*0.5)-r-fin*0.5, max(-0.69-uv.x,uv.x-0.46));
  float d = min(min(body,head),sail);
  float v = y / max(r,0.001);
  vec3 skin = mix(c0*0.48,c1,smoothstep(-0.75,0.65,v));
  skin = mix(skin,c1*0.72, smoothstep(0.95,1.07,v));
  float line = 1.0-smoothstep(0.055,0.20,abs(v-0.31));
  float bead = length(vec2((fract(s*p_spots)-0.5)*1.4, v+0.28));
  float pulse = 0.68 + 0.32*sin(10.0*s + t);
  skin = mix(skin,c2,max(line*pulse,1.0-smoothstep(0.12,0.23,bead))*(1.0-smoothstep(0.85,0.98,s)));
  float jaw = abs(q.y+0.33-0.14*q.x*q.x) + max(0.35-q.x,0.0);
  vec2 eye = q-vec2(0.54,0.34);
  skin = mix(skin,c0*0.16,1.0-smoothstep(0.034,0.095,jaw));
  skin = mix(skin,c2,1.0-smoothstep(0.30,0.38,length(eye)));
  skin = mix(skin,c0*0.09,1.0-smoothstep(0.15,0.22,length(eye-vec2(0.05,0.0))));
  return vec4(inked(skin, d*4.0),fillw(d,0.045));
}`,
});
