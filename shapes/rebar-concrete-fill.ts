import { defineShape } from '../core/define.ts';

// A shallow oblique projection: one unit of depth shifts right .18 and up .14.
// Sample the same travelling crest on the form face, the top and each row of steel.
const form = { span: 0.56, seed: 1, phase: 0, wave: 0, level: 0, mineral: 0, oblique: 1 };
const casting = `
float crest(float x) {
  return p_level - 0.075 + p_wave * (sin(x * 8.0 + p_phase)
    + 0.46 * sin(16.0*x - p_phase * 1.3) + 0.34 * (vnoise(vec2(x*17.0,p_seed+p_phase)) - 0.5));
}
vec3 stone(vec3 col) {
  float lightness = 0.5 * (min(col.r,min(col.g,col.b)) + max(col.r,max(col.g,col.b)));
  return mix(col,vec3(lightness),p_mineral);
}
`;

export const castFace = defineShape({
  name: 'rebar-cast-face', about: 'Front and return of the cast with embedded aggregate and a wet lip.',
  params: { ...form, grain: 19 },
  glsl: casting + `vec4 shape(vec2 uv) {
  float x = uv.x + 0.09 * p_oblique;
  float depth = p_oblique > 0.5 ? clamp((x - p_span) / 0.18, 0.0, 1.0) : 0.0;
  float y = uv.y - depth * 0.14;
  float rim = crest(min(x,p_span)) - y;
  float edge = p_oblique > 0.5 ? max(-p_span - x, x - p_span - 0.18) : abs(x) - p_span;
  float d = max(edge,max(-0.845-y,-rim));
  vec2 cell = vec2(x + y*0.29,y) * p_grain + p_seed;
  float rock = hash21(floor(cell));
  vec2 pebble = fract(cell) - 0.5 + 0.42 * (vec2(hash21(floor(cell)-4.0),hash21(floor(cell)+9.0)) - 0.5);
  float pit = length(pebble * vec2(0.87,1.32)) - 0.26 * rock*rock;
  float grit = vnoise(cell * 0.7);
  float shade = 0.24 + 0.14 * grit + 0.18 * (y + 0.84);
  shade += 0.13 * smoothstep(0.01,0.04,rim) - 0.19 * smoothstep(0.0,0.016,x-p_span) * p_oblique;
  shade += 0.18 * (1.0-smoothstep(0.0,0.024,abs(x-p_span))) * p_oblique;
  vec3 body = mix(c1,c0,clamp(shade,0.0,1.0));
  body = mix(body,c2,0.21 + 0.09 * grit);
  body *= 1.0 - (0.38 + 0.16*grit) * (1.0 - smoothstep(-0.04,0.025,pit));
  body *= 0.91 + 0.14*vnoise(vec2(x*4.0, y*7.0+p_seed));
  body *= 1.0 - (0.19 * smoothstep(0.0,0.014,x-p_span) + 0.18 * depth) * p_oblique - 0.21 * (1.0-smoothstep(0.0,0.06,rim));
  body *= 1.0 - 0.12 * smoothstep(p_span - 0.045, p_span, abs(x)) * (1.0 - p_oblique);
  return vec4(inked(stone(body), d*3.1),fillw(d,0.08)*smoothstep(-0.77,-0.73,p_level));
}`,
});

export const castSurface = defineShape({
  name: 'rebar-slurry', about: 'The wet top of the pour with short wandering reflection streaks.',
  params: form,
  glsl: casting + `vec4 shape(vec2 uv) {
  if (p_oblique < 0.5) {
    float c = crest(uv.x);
    float d = max(abs(uv.x) - p_span, max(c - uv.y - 0.008, uv.y - (c + 0.036)));
    float z = clamp((uv.y - c) / 0.036, 0.0, 1.0);
    vec2 flow = vec2(6.0*uv.x+p_seed + 0.4*p_phase, z*3.5 + 0.35*sin(uv.x*12.0+p_phase));
    float streak = vnoise(flow);
    float gleam = smoothstep(0.58,0.74,streak) + 0.7*(1.0-smoothstep(0.0,0.016,abs(uv.y-c)));
    vec3 wet = mix(mix(c1,c0,0.38),c2,clamp(0.19+0.31*streak+gleam,0.0,1.0));
    return vec4(inked(stone(wet),d*4.0),fillw(d,0.06)*smoothstep(-0.77,-0.73,p_level));
  }
  float x = uv.x + 0.09;
  float nearZ = clamp((x-p_span)/0.18,0.0,1.0);
  float farZ = clamp((x+p_span)/0.18,0.0,1.0);
  float front = crest(x-nearZ*0.18) + 0.14 * nearZ;
  float back = crest(x-farZ*0.18) + 0.14 * farZ;
  float d = max(max(-p_span-x,x-p_span-0.18),max(front-uv.y-0.008,uv.y-back));
  float z = (uv.y-front) / max(0.025,back-front);
  vec2 flow = vec2(6.0*x+p_seed + 0.4*p_phase, z*4.5 + 0.35*sin(x*12.0+p_phase));
  float streak = vnoise(flow);
  float gleam = smoothstep(0.62,0.74,streak) + 0.7*(1.0-smoothstep(0.0,0.018,abs(uv.y-front)));
  vec3 wet = mix(mix(c1,c0,0.38),c2,clamp(0.19+0.31*streak+gleam,0.0,1.0));
  return vec4(inked(stone(wet),d*4.0),fillw(d,0.06)*smoothstep(-0.77,-0.73,p_level));
}`,
});

export const reinforcement = defineShape({
  name: 'rebar-steel', about: 'Ribbed steel uprights and bent ties clipped where the concrete meets them.',
  params: { ...form, rear: 0, bars: 5, ties: 6, gauge: 0.025 },
  glsl: casting + `vec4 shape(vec2 uv) {
  float z = 0.16 + 0.68*p_rear;
  vec2 pos = uv + vec2(0.09,0.0) - z*vec2(0.18,0.14);
  float halfSpan = p_span - 0.084;
  float pitch = 2.0*halfSpan / (p_bars-1.0);
  float bar = clamp(floor((pos.x+halfSpan)/pitch+0.5),0.0,p_bars-1.0);
  float dx = pos.x + halfSpan - bar*pitch;
  float end = 0.59 + 0.038*hash21(vec2(bar+p_seed,z));
  float rib = smoothstep(0.32,0.6,sin(99.0 * pos.y + 32.0*dx + bar));
  float r = max(PIXEL*0.52,p_gauge * (1.0 + 0.16*rib) * (1.1 - 0.32*p_rear));
  float rod = max(abs(dx)-r,max(pos.y-end,-0.82-pos.y));
  float stepY = 1.19/(p_ties-1.0);
  float tieY = -0.7 + stepY*clamp(floor((pos.y+0.7)/stepY+0.5),0.0,p_ties-1.0);
  float dy = pos.y-tieY;
  float wire = max(PIXEL*0.51,p_gauge*0.78);
  float hoop = max(abs(dy)-wire,abs(pos.x)-halfSpan-r);
  float side = clamp((uv.x-sign(uv.x)*halfSpan)/0.18 + 0.5,0.16,0.84);
  float sy = uv.y - side*0.14;
  float bend = sy+0.7-stepY*clamp(floor((sy+0.7)/stepY+0.5),0.0,p_ties-1.0);
  float link = max(abs(bend)-wire,abs(uv.x+0.09-side*0.18-sign(uv.x)*halfSpan)-r);
  float contact = crest(pos.x)-pos.y;
  float d = max(min(rod,hoop),contact);
  if (p_rear > 0.5) d = min(d,max(link,crest(uv.x+0.09-side*0.18)-sy));
  float cross = 1.0-smoothstep(-0.003,0.003,hoop);
  float section = mix(dx/r,-dy/wire,cross);
  float glint = 1.0 - smoothstep(0.01,0.48,abs(section+0.32));
  vec3 steel = mix(c0,c1,0.29 + 0.16*cross);
  steel = mix(steel,c2,0.66*glint+0.12*rib);
  steel *= (1.0-0.58*p_rear)*(1.0-0.28*clamp(section,0.0,1.0))*(1.0-0.24*rib);
  return vec4(inked(stone(steel),d*6.0),fillw(d,0.045));
}`,
});
