import { defineShape } from '../core/define.ts';

export const mathWaterline = defineShape({
  name: 'math-waterline',
  about: 'A broken line of narrow specular glints beneath the hovering signs.',
  params: { count: 8, phase: 0, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = (uv.x * 0.55 + 0.5) * p_count;
  float cell = clamp(floor(x), 0.0, p_count - 1.0);
  float seed = hash21(vec2(cell, PLAY * 11.0));
  float crest = sin(p_phase + cell * 2.3) * p_motion;
  vec2 q = vec2(x - cell - 0.5, uv.y - (seed - 0.5) * 0.85);
  q.x -= 0.04 * crest;
  float span = 0.32 + 0.07 * crest + 0.03 * seed;
  float d = length(q / vec2(span, 0.17 + 0.15 * seed)) - 1.0;
  float a = fillw(d, 0.25);
  vec3 col = mix(c0, c1, seed);
  return vec4(mix(col, c2, 0.85 * smoothstep(0.0, 0.9, -d)), a);
}`,
});

/** Distances to the centre lines keep the elbows and the free ends equally round. */
export const mathMirror = defineShape({
  name: 'math-mirror',
  about: 'A radical, summation sign or pi, with a rippled underside for its reflection.',
  params: { symbol: 1, width: 0.16, mirror: 0, ripple: 0.055, phase: 0, shine: 1 },
  glsl: `float mathLine(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float depth = 0.5 - 0.5 * uv.y;
  float wave = uv.y * 19.0 + p_phase + uv.x * 0.9;
  float fringe = sin(wave) + 0.28 * sin(1.8 * uv.y * 19.0 - p_phase + uv.x);
  if (p_mirror > 0.5) {
    q.y = -uv.y;
    q.x += p_ripple * (0.3 + depth) * fringe;
  }
  float d = 1.0;
  if (p_symbol < 0.5) {
    d = mathLine(q, vec2(-0.66,-0.04), vec2(-0.46,0.05));
    d = min(d, mathLine(q, vec2(-0.46,0.05), vec2(-0.22,-0.54)));
    d = min(d, mathLine(q, vec2(-0.22,-0.54), vec2(0.12,0.54)));
    d = min(d, mathLine(q, vec2(0.12,0.54), vec2(0.65,0.54)));
  } else if (p_symbol < 1.5) {
    vec2 f = vec2(q.x, abs(q.y));
    d = mathLine(f, vec2(-0.47,0.60), vec2(0.48,0.60));
    d = min(d, mathLine(f, vec2(-0.47,0.60), vec2(0.05,0.0)));
    d = min(d, mathLine(f, vec2(0.48,0.60), vec2(0.51,0.43)));
  } else {
    d = mathLine(q, vec2(-0.48,0.43), vec2(0.61,0.43));
    d = min(d, mathLine(q, vec2(-0.48,0.43), vec2(-0.63,0.27)));
    d = min(d, mathLine(q, vec2(-0.23,0.43), vec2(-0.37,-0.52)));
    d = min(d, mathLine(q, vec2(0.26,0.43), vec2(0.23,-0.38)));
    d = min(d, mathLine(q, vec2(0.23,-0.38), vec2(0.38,-0.52)));
    d = min(d, mathLine(q, vec2(0.38,-0.52), vec2(0.54,-0.46)));
  }
  float radius = max(0.5 * p_width, 0.68 * PIXEL);
  float edge = d - radius;
  float hot = 1.0 - smoothstep(0.0, radius, d);
  vec3 body = mix(c0, c1, 0.4 + 0.38 * q.y);
  vec3 col = mix(body, c2, hot * p_shine);
  float a = fillw(edge, p_width);
  if (EDGE > 0.2) {
    a = max(a, 0.56 * p_shine * halo(max(edge, 0.0), 0.20));
    if (p_mirror > 0.5) a *= (1.0 - 0.72 * depth) * (0.74 + 0.26 * cos(wave));
  }
  return vec4(inked(col, 1.8 * edge), a);
}`,
});
