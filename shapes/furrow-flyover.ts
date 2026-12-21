import { defineShape } from '../core/define.ts';

// Ground relief and projection share coordinates so the shade kinks on each ridge.
const reveal = `
float revealAt(vec2 q) {
  return EDGE > 0.2 ? smoothstep(-0.09,1.45,p_reveal) : fillw(length(q) - p_reveal, 0.12);
}`;
const ground = `${reveal}
float plough(vec2 q) {
  return (q.x - 0.31*q.y + 0.028*sin(4.0*q.y+p_seed)) * p_rows / (2.0 - 0.46*q.y);
}
float margin(vec2 q) {
  vec2 a = abs(q * vec2(1.06, 1.32));
  return pow(dot(a*a, a*a), 0.25) - 0.93 + 0.085*(vnoise(q*12.0 + p_seed)-0.5);
}`;

export const tillage = defineShape({
  name: 'flyover-tillage',
  about: 'Ploughed earth with broken lit crests above sloping banks and deep parallel cuts.',
  params: { calm: 0, reveal: 1.5, rows: 8, seed: 1, ridge: 0.6 },
  glsl: `${ground}
vec4 shape(vec2 uv) {
  float grit = vnoise(uv*vec2(64.0,40.0)+p_seed);
  float r = plough(uv) + 0.075*(grit-0.5);
  float crest = abs(fract(r+0.5)-0.5);
  float slope = 1.0-smoothstep(0.04,0.46,crest);
  float sun = 1.0-smoothstep(0.025,0.15,abs(fract(r+0.59)-0.5));
  float broken = vnoise(vec2(floor(r+0.5)*4.0,uv.y*15.0+p_seed));
  float relief = mix(slope,step(0.52,slope),0.6*(1.0-EDGE));
  float cut = smoothstep(0.3,0.47,crest);
  vec3 soil = mix(c1,c0,smoothstep(0.18,0.68,relief));
  soil = mix(soil,c2,0.87*sun*smoothstep(0.15,0.59,broken));
  soil *= (0.74 + 0.26*grit) * (1.0-(0.31+0.52*p_ridge)*cut);
  soil = mix(soil, 0.36*soil + 0.16*c0 + 0.1*c1, p_calm);
  float d = margin(uv) + 0.085*(1.0-slope) + 0.025*(0.5-grit);
  return vec4(inked(soil, d*2.8),revealAt(uv)*fillw(d,0.23));
}`,
});

export const wingShade = defineShape({
  name: 'flyover-wing-shade',
  about: 'A twin engine plane projected onto uneven ground, with a soft penumbra.',
  params: { reveal: 1.5, rows: 8, seed: 1, ridge: 0.6, x: 0, slope: 0.2, span: 0.5, softness: 0.04, tone: 0.1 },
  glsl: `${ground}
vec4 shape(vec2 uv) {
  float rise = cos(6.2831853*plough(uv));
  vec2 q = uv - vec2(p_x, p_x*p_slope);
  q.x += 0.018*rise*p_ridge;
  q.y -= 0.008*rise*p_ridge;
  vec2 axis = normalize(vec2(1.0,p_slope));
  vec2 t = vec2(dot(q,axis),abs(dot(q,vec2(-axis.y,axis.x))))/p_span;
  float hull = length(vec2(t.x-clamp(t.x,-0.68,0.68),t.y)) - (0.105 + 0.065*min(t.x,0.0));
  float wing = max(abs(t.x-0.18+0.42*t.y)-(0.174-0.113*t.y),t.y-0.96);
  float tail = max(abs(t.x+0.585+0.39*t.y)-(0.09-0.115*t.y),t.y-0.36);
  float pod = length(vec2(t.x-clamp(t.x,0.08,0.29),t.y-0.36))-0.066;
  float d = min(min(hull,wing),min(tail,pod));
  float grit = vnoise(uv*vec2(64.0,40.0)+p_seed);
  float crest = abs(fract(plough(uv)+0.075*(grit-0.5)+0.5)-0.5);
  float end = margin(uv) + 0.085*smoothstep(0.04,0.46,crest) + 0.025*(0.5-grit);
  float edge = d*p_span;
  float a = fillw(edge,0.09);
  float width = p_softness*p_span*1.7;
  float blur = 1.0-smoothstep(-width,width,edge);
  float groundMask = revealAt(uv)*fillw(end,0.23);
  vec3 shade = mix(c1,c0,0.36+0.16*rise);
  shade = mix(shade,c2,0.27*smoothstep(-0.14,0.0,d));
  return vec4(shade*p_tone, groundMask*mix(a,blur,0.93*EDGE)*(1.0-0.14*EDGE));
}`,
});

export const fieldVeil = defineShape({
  name: 'flyover-field-veil',
  about: 'Long shallow banks of mist folding into fine wind-combed streamers.',
  params: { calm: 0, reveal: 1.5, seed: 1, shift: 0, depth: 0.5, bank: 0.3 },
  glsl: `${reveal}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x-p_shift,uv.y+0.12*uv.x-p_bank);
  float roll = vnoise(q*vec2(3.6,5.0)+p_seed);
  q.y += (roll-0.5)*0.31 + 0.04*sin(6.0*q.x+p_seed);
  float wisps = fbm(q*vec2(3.5,17.0)+vec2(p_seed+p_shift*1.3,0.0));
  float limit = abs(uv.x)+0.22*abs(uv.y);
  float h = abs(q.y) / p_depth + 0.26*limit*limit + 0.54*smoothstep(0.54,0.92,limit);
  float d = max(h + 0.13-wisps,limit-0.92);
  float cloud = (1.0-smoothstep(-0.26,0.29,d))*smoothstep(0.0,0.31,0.96-limit);
  float band = fillw(d+0.09,0.09);
  vec3 vapour = mix(c1,c0,smoothstep(0.26,0.62,wisps));
  vapour = mix(vapour,c2,0.34+0.63*smoothstep(0.32,0.7,wisps+0.48*q.y));
  return vec4(vapour*(1.0-0.4*p_calm), revealAt(uv)*(EDGE > 0.2 ? 0.68*cloud : band));
}`,
});
