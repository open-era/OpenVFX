import { defineShape } from '../core/define.ts';

// In ground coordinates the wind runs across the light. Each crest has a soft
// windward slope and a short, shaded lee. The same folds break up the reflection.
const relief = `
float foldY(vec2 q) {
  return q.y + p_bend * (sin(4.2*q.x + 2.6*q.y + p_phase) + 0.38*sin(8.0*q.x - 4.5*q.y));
}
float bank(vec2 q) {
  vec2 v = vec2(q.x, mix(q.y, foldY(q), 0.56));
  float ridge = vnoise(q*vec2(3.2, 2.8) + p_phase);
  return length(v*vec2(0.95, 1.09)) - 0.81 + 0.28*(ridge-0.5) + 0.075*(vnoise(q*11.0 + p_phase)-0.5);
}`;

export const powderBanks = defineShape({
  name: 'moon-powder-banks',
  about: 'Wind-cut snow with curled lips and grains along the shadow side of each drift.',
  params: { bend: 0.07, phase: 0 },
  glsl: `${relief}
vec4 shape(vec2 uv) {
  float d = bank(uv);
  float drift = vnoise(uv*vec2(3.4, 5.0) + p_phase);
  float slope = fract(2.55*foldY(uv) + 0.05*sin(10.0*uv.x) + 0.38*drift);
  float shoulder = smoothstep(0.06, 0.95, slope)*(0.27+0.65*drift);
  float grain = hash21(floor(uv*85.0));
  float gleam = smoothstep(0.58, 0.98, slope) * (1.0-smoothstep(0.36, 0.92, abs(uv.x)));
  float shade = (0.16 + 0.72*shoulder + 0.12*grain) * (1.0-smoothstep(-0.17, 0.0, d));
  vec3 snow = mix(c0, c1, shade);
  snow = mix(snow, c2, 0.63*gleam + 0.11*grain);
  return vec4(inked(snow, d), fillw(d, 0.18));
}`,
});

export const silverTrack = defineShape({
  name: 'moon-powder-track',
  about: 'A broken ribbon of moonlight across the ridges, widening toward the viewer.',
  params: { bend: 0.07, phase: 0, breadth: 0.42, sway: 0 },
  glsl: `${relief}
vec4 shape(vec2 uv) {
  float y = foldY(uv);
  float grain = vnoise(uv*vec2(14.0, 64.0) + p_phase);
  float w = p_breadth*(0.82 - 0.35*uv.y + 0.44*(grain-0.5));
  float x = abs(uv.x + 0.14*uv.y + p_sway + 0.08*sin(15.0*y));
  float bright = cos(16.02*y - 4.1 + 0.32*sin(10.0*uv.x));
  float d = max(bank(uv)+0.035, max(x-w, -0.075*bright + 0.14*(0.67-grain)));
  vec3 silver = mix(c0, c1, 0.32 + 0.68*smoothstep(0.0, w, x));
  silver = mix(silver, c2, 0.38*grain + 0.22*bright);
  return vec4(silver, fillw(d, 0.09));
}`,
});

export const snowStar = defineShape({
  name: 'moon-powder-star',
  about: 'A crystal facet reflecting a four-point star with a small iridescent corona.',
  params: { point: 0.13 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv)*vec2(1.22, 1.0);
  float r = length(q);
  float edge = min(q.x, q.y) + p_point*sqrt(r) - p_point*0.94;
  float d = min(edge, r-0.135);
  float ray = fillw(d, 0.045);
  float flare = halo(r, 0.44)*EDGE;
  float rim = fillw(d-0.042*(1.0-smoothstep(0.45, 0.87, r)), 0.055);
  vec3 tint = mix(c0, c1, smoothstep(0.46, 0.9, r));
  return vec4(mix(c2, tint, ray), max(rim, 0.6*flare));
}`,
});
