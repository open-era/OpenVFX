import { defineShape } from '../core/define.ts';

// The body and the lace at its leading edge use the same shoreline in ground coordinates.
export const ebbWater = defineShape({
  name: 'ebb-water',
  about: 'A shallow sheet draining back behind a scalloped breaker.',
  params: { front: 0, phase: 0, chop: 0.1, foam: 0.07, crest: 0, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float t = p_phase + p_drift;
  float swell = sin(8.0*x+t) + 0.47*sin(17.0*x-1.4*t) + 0.24*sin(37.0*x+2.2*t);
  float depth = uv.y - p_front - p_chop*swell - 0.12*x*x;
  float shore = length(vec2(x, (uv.y-0.08)*1.19)) - 0.89 + 0.027*sin(19.0*x+3.0*uv.y+t);
  float d = max(shore, -depth);
  float eddy = sin(32.0*x+9.0*uv.y+t) + 0.5*sin(62.0*x-17.0*uv.y-t);
  float lace = p_foam*(0.82+0.28*eddy);
  float band = depth - lace;
  if (p_crest > 0.5) {
    float lip = max(d,band);
    float bubbles = max(abs(band-p_foam*0.72)-p_foam*0.2, (0.46-eddy)*0.05);
    float edge = max(shore, min(lip,bubbles));
    return vec4(mix(c0,c1,smoothstep(0.0,p_foam*1.3,depth)), fillw(edge,0.1));
  }
  float drift = uv.y - 0.31*p_front + 0.032*sin(x*8.0+t+uv.y*4.0) + 0.011*sin(x*17.0-t);
  float creases = smoothstep(0.65,0.94,sin(34.0*drift-t*1.7)) * smoothstep(-0.38,0.5,sin(15.0*x+uv.y*13.0+t));
  vec3 water = mix(c0,c1,smoothstep(0.0,0.94,depth+0.024*eddy));
  water = mix(water,c2,0.67*creases + 0.22*(1.0-smoothstep(0.0,0.32,depth)));
  return vec4(inked(water,d*2.0), fillw(d,0.34));
}`,
});

export const tidalBasin = defineShape({
  name: 'tidal-basin',
  about: 'An uneven pool with a radiant shallow shelf and spreading surface reflections.',
  params: { phase: 0, drift: 0, shelf: 0.18, reflection: 0, level: 1 },
  glsl: `vec4 shape(vec2 coord) {
  float scale = max(0.001,p_level);
  vec2 uv = coord * (1.0+0.3/scale);
  float t = p_phase;
  vec2 q = uv;
  q.x += 0.09*sin(5.3*uv.y+t) + 0.04*sin(10.0*uv.y-2.0*t);
  q.y += 0.105*sin(5.8*uv.x-t) + 0.046*sin(11.5*uv.x+t);
  float r = length(q);
  float d = r - 0.69 + 0.034*sin(14.0*q.x+t)*sin(9.0*q.y-t);
  float ripple = length(vec2(uv.x+0.14*sin(t),uv.y-0.08*cos(t))) + 0.024*sin(12.0*uv.x+t);
  float wave = 0.33 + 0.21*sin(p_drift+t);
  if (p_reflection > 0.5) {
    float arc = max(abs(ripple-wave) - max(0.045,0.42*PIXEL), 0.09-abs(uv.y));
    float glint = length(vec2((uv.x-0.17)*0.33,uv.y+0.21+0.04*sin(p_drift+t))) - 0.061;
    float spark = length(vec2(uv.x+0.24,uv.y-0.16)) - 0.074;
    float a = max(d+0.07,min(arc,min(glint,spark)));
    float shine = 0.56*EDGE*halo(ripple,0.37);
    return vec4(mix(c0,c1,smoothstep(0.04,0.43,uv.y)),max(fillw(a,0.08),shine));
  }
  float shelf = smoothstep(-p_shelf, -0.02,d);
  float gleam = 1.0-smoothstep(0.0,0.49,length(q+vec2(0.12,0.07)));
  vec3 water = mix(c0,c1,0.26+0.64*smoothstep(-0.62,0.57,q.y));
  water = mix(water,c2,0.84*shelf + 0.62*gleam);
  float light = EDGE*0.65*halo(max(0.0,d),0.16);
  return vec4(inked(water,2.0*d),max(fillw(d,0.25),light));
}`,
});
