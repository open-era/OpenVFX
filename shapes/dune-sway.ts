import { defineShape } from '../core/define.ts';

/** Ground footprint shared by the slip face, its wind marks and the cast shade. */
export const duneSway = defineShape({
  name: 'dune-sway',
  about: 'A curling dune crest with a fan of swaying pinnate leaf shadows projected over the slope.',
  params: { layer: 0, rise: 1, ridges: 8, phase: 0, swing: 0.24, breadth: 1, reach: 1, shade: 0.8, gust: 0.25 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float dome = max(0.0, 1.0 - x*x*1.1);
  float peak = exp(-8.5*(x-0.24)*(x-0.24));
  float rim = -0.26 + dome * (0.35 + p_rise*(0.32*peak + 0.22 + 0.15*x));
  float base = -0.26 - dome*(0.35 + 0.09*sin(5.0*x+p_phase));
  float d = max(abs(x)-0.954, max(y-rim,base-y));
  float height = clamp((y-base)/max(0.015,rim-base),0.0,1.0);
  float toe = x-0.23 + 0.42*(rim-y) + 0.09*sin(5.0*(rim-y));
  float lee = smoothstep(-0.018,0.018,toe);
  float rip = p_ridges * (y - 0.23*x - 0.12*sin(3.1*x+2.3*y+p_phase*0.22) + 0.024*sin(11.0*x-3.0*y));
  float sand = 0.5+0.5*sin(6.2831853*rip);
  float grit = hash21(floor(uv*130.0));
  if (p_layer < 0.5) {
    vec3 sun = mix(c0,c2,0.12+0.52*height*height);
    vec3 dusk = mix(c1,c0,0.22+0.23*height);
    dusk = mix(dusk,c2,0.22*(1.0-height)*(1.0-height));
    vec3 slope = mix(sun,dusk,lee)*(0.78+0.2*height+0.07*grit);
    return vec4(inked(slope,d*2.0),fillw(d,0.28));
  }
  if (p_layer < 1.5) {
    float lip = max(y-rim+0.015,rim-y-0.058*dome);
    float trace = abs(toe)-0.019*height;
    float stripe = (0.84+0.16*sin(9.0*x+4.0*y+p_phase)-sand)/max(1.0,4.0*p_ridges);
    float lines = max(stripe,max(-toe+0.04,d+0.045));
    float streak = max(stripe+0.003,max(toe+0.04,d+0.055));
    float mark = min(min(lip,trace),min(lines,streak));
    vec3 paint = mix(c0,c1,lee);
    if (min(lip,trace) < 0.0) paint = c2;
    return vec4(paint,fillw(max(d+0.012,mark),0.046));
  }
  // The slope shortens the projection on the windward side and folds it at the crest.
  vec2 q = uv - vec2(-0.85,-0.32);
  q.y += 0.13*min(toe,0.0)*dome + 0.008*sand;
  float time = 6.2831853*U + p_phase;
  float shadeDist = 2.0;
  for (int i=0; i<3; ++i) {
    float n = float(i)-1.0;
    float wave = sin(time-0.35*n) + p_gust*sin(2.0*time+0.6*n);
    float a = 0.28+0.4*n+p_swing*wave;
    vec2 dir = vec2(cos(a),sin(a));
    float len = (1.39-0.19*n*n-0.15*n)*p_reach;
    float t = dot(q,dir)/len;
    float s = clamp(t,0.0,1.0);
    float arch = sin(3.141593*s);
    float v = dot(q,vec2(-dir.y,dir.x)) - arch*(0.115+0.065*n+p_swing*0.28*sin(time-2.3*s+n));
    float span = (0.023+0.126*arch)*p_breadth*smoothstep(-0.08,0.37,s) + 0.009;
    float cut = max(-t,t-1.0)*len;
    float stem = max(cut,abs(v)-(0.026-0.021*s)*p_breadth);
    float across = abs(v)/span;
    float leaf = t*10.0 - across*(0.63+0.31*s) + 0.2*sign(v);
    float slot = abs(fract(leaf)-0.5) - (0.41-0.32*across);
    float fringe = max(max(cut,abs(v)-span),slot*0.091);
    shadeDist = min(shadeDist,min(stem,fringe));
  }
  float edge = max(shadeDist,d+0.014);
  float umbra = fillw(edge,0.065);
  float soft = halo(max(edge,0.0),0.027)*EDGE;
  vec3 shadow = mix(c0,c1,0.22-0.09*lee+0.08*sand)*(0.8-0.18*lee);
  return vec4(shadow, max(umbra,0.55*soft)*p_shade);
}`,
});
