import { defineShape } from '../core/define.ts';

// A shallow meniscus with a dark rolled lip. Bent horizontal reflections slide
// across the film, but the rim only moves by a small fraction of its radius.
export const giltFilm = defineShape({
  name: 'gilt-film',
  about: 'A puddle of polished liquid with a rounded rim and drifting reflected bands.',
  params: { flow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float phase = PLAY * 6.28 + p_flow * U;
  float a = atan(uv.y, uv.x + 0.00001);
  float r = length(uv) + 0.031*sin(5.0*a+phase) + 0.021*cos(8.0*a-phase) + 0.014*sin(3.0*a-1.5*phase);
  float d = r - 0.89;
  float h = uv.y + 0.12*sin(4.1*uv.x+phase) + 0.052*sin(8.0*uv.x-6.0*uv.y-phase) + 0.29*r*r;
  float wave = 0.5 + 0.5*sin(11.0*h+phase);
  float shade = 0.61 + 0.31*wave + 0.16*uv.y;
  vec3 col = mix(c1*0.53,c0*shade,smoothstep(0.12,0.53,wave));
  col = mix(col,c2*0.91,0.68*smoothstep(0.59,0.96,wave));
  float lip = smoothstep(0.73,0.88,r);
  col *= 1.0 - lip*0.62;
  float gloss = smoothstep(0.85,0.99,wave) * (0.48+0.46*sin(6.0*uv.x+phase));
  float rim = stroke(d+0.052,0.027) * (0.54+0.43*cos(3.0*a+phase));
  col = mix(col, mix(c0,c2,0.51), max(gloss,rim));
  return vec4(inked(col,d), fillw(d,0.24));
}`,
});

// In each angular sector, measure across one broken seam and a shorter side fork.
// The bright cut edge trails the advancing tip, leaving a darker trough behind.
export const filmSplit = defineShape({
  name: 'film-split',
  about: 'Forking cuts in a thin reflective surface, with a bevel catching the light on one side.',
  params: { spokes: 6, phase: 0, width: 0.05, reach: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float angle = atan(uv.y,uv.x+0.00001) + 3.141593;
  float arc = 6.2831853/p_spokes;
  float sector = floor(angle/arc);
  float seed = hash21(vec2(sector+1.0,p_phase));
  float theta = angle - (sector+0.5)*arc;
  float r = length(uv);
  float x = r*cos(theta);
  float y = r*sin(theta);
  float t = x*(5.5+seed*3.0);
  float h1 = hash21(vec2(floor(t),seed));
  float h2 = hash21(vec2(floor(t)+1.0,seed));
  float cut = y - (mix(h1,h2,fract(t))-0.5)*min(0.23,0.52*x) - (seed-0.5)*x*0.27;
  float split = x - (0.22+0.23*seed);
  float forkD = max(abs(cut - sign(seed-0.5)*split*0.62), max(-split,split-0.23));
  float w = p_width*(1.13-0.86*r);
  float end = p_reach*(0.72+0.28*seed);
  float gap = min(abs(cut)-w, forkD-w*0.52);
  float d = max(gap, r-end);
  float edge = smoothstep(-0.35*w,0.38*w,cut) * smoothstep(-0.72*w,-0.1*w,gap);
  vec3 col = mix(c0*0.29,c1,edge);
  col = mix(col,c2,smoothstep(end-0.18,end,r));
  return vec4(col,fillw(d,0.07));
}`,
});

export const filmWake = defineShape({
  name: 'film-wake',
  about: 'A narrow reflected crest rising above a darker circular trough.',
  params: { radius: 0.5, width: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float dr = length(uv)-p_radius;
  float w = max(p_width,0.001);
  float edge = smoothstep(-0.2*w,0.18*w,dr+0.12*w*uv.x);
  vec3 col = mix(c1*0.46,c0,edge);
  return vec4(col,fillw(abs(dr)-0.5*w,0.06));
}`,
});

export const fallingPearl = defineShape({
  name: 'falling-pearl',
  about: 'A falling bead with a needle tail, a curved bright edge and a reflected point of light.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x,(uv.y+0.39)*2.2);
  float body = length(q)-0.83;
  float tail = max(abs(q.x)-0.72*pow(max(0.0,1.0-q.y/2.92),2.6), max(-q.y,q.y-2.92));
  float d = min(body,tail);
  float shine = fillw(length(q-vec2(-0.31,0.23))-0.22,0.15);
  vec3 col = mix(c0,c1,smoothstep(-0.6,0.6,q.x));
  col = mix(col,c2,max(shine,smoothstep(-0.23,-0.05,d)*0.75));
  return vec4(inked(col,d),fillw(d,0.32));
}`,
});
