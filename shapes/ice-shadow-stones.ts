import { defineShape } from '../core/define.ts';

/** The stone bed: rounded pebbles on the floor with a drifting net of caustic light over them. */
export const stoneBed = defineShape({
  name: 'ice-shadow-stones-bed',
  about: 'A pebbled bed under water, with a net of caustic light drifting over the stones.',
  params: { phase: 0, caustics: 0.8, ripple: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_phase;
  float r = length(uv * vec2(1.0, 1.12));
  float d = r - 0.9 + p_ripple * (0.045 * sin(6.3 * uv.x + t) + 0.032 * sin(9.1 * uv.y - 1.4 * t + 0.9));
  // Rounded river stones on a staggered grid.
  vec2 cells = uv * vec2(3.6, 3.3) + vec2(PLAY * 13.0, PLAY * 7.0);
  cells += 0.38 * vec2(sin(cells.y * 2.1 + PLAY * 9.0 + 0.5 * t), cos(cells.x * 1.7 + PLAY * 5.0 - 0.4 * t));
  vec2 id = floor(cells);
  vec2 f = fract(cells) - 0.5;
  float h = hash21(id + PLAY * 23.0);
  float h2 = hash21(id * 1.9 + 4.7);
  vec2 rel = f - vec2(h - 0.5, h2 - 0.5) * 0.32;
  float grain = length(rel * vec2(1.0, 1.15)) / (0.3 + 0.12 * h2);
  float body = 1.0 - smoothstep(0.8, 1.0, grain);
  float shade = clamp(0.5 + 0.5 * (1.0 - grain) - 0.4 * rel.x - 0.34 * rel.y + 0.2 * (h2 - 0.5), 0.0, 1.0);
  vec3 gap = c1 * 0.42;
  vec3 pebble = mix(c1 * 0.72, c0, 0.12 + 0.62 * shade);
  vec3 rgb = mix(gap, pebble, body) * 0.9;
  // Caustic net: bright crossing ripples focused by the water surface.
  vec2 w = uv * vec2(4.4, 5.0);
  float a = w.x + 0.75 * sin(w.y * 1.6 + t * 1.1);
  float b = w.y + 0.75 * sin(w.x * 1.4 - t * 0.9 + 1.3);
  float f1 = sin(a * 1.7 + 0.8 * sin(b * 1.3)) + sin(b * 2.1 - t * 0.8) + 0.45 * cos(a * 0.9 + b * 0.9 + t);
  float web = 1.0 - smoothstep(0.04, 0.46, abs(f1));
  float fine = 1.0 - smoothstep(0.02, 0.22, abs(f1 - 1.25));
  web = clamp(web + 0.5 * fine, 0.0, 1.0) * p_caustics;
  if (PIXEL > 0.0) web = smoothstep(0.3, 0.75, web);
  float lit = web * (0.5 + 0.5 * body) * (1.0 - smoothstep(0.5, 1.04, r));
  rgb = mix(rgb, c2, 0.85 * lit);
  rgb *= 0.78 + 0.22 * (1.0 - smoothstep(0.42, 1.0, r));
  return vec4(rgb, fillw(d, 0.5));
}`,
});

/** The angular shadow of an ice floe, bent by the water and veined with refracted light. */
export const iceShadow = defineShape({
  name: 'ice-shadow-stones-shadow',
  about: 'The angular shadow of an ice floe bending over the ground, with bright light refracted through it.',
  params: { phase: 0, ripple: 0.7, streaks: 0.8 },
  glsl: `float hexEdge(vec2 p) {
  p = abs(p);
  return max(p.x * 0.866 + p.y * 0.5, p.y) - 0.8;
}
float floeEdge(vec2 p) {
  vec2 p1 = rot2(0.26) * p;
  float a = hexEdge(p1);
  vec2 p2 = rot2(-0.55) * (p - vec2(-0.36, -0.24));
  float b = hexEdge(p2 * 1.5);
  vec2 p3 = rot2(0.82) * (p - vec2(0.42, 0.24));
  float c = hexEdge(p3 * 1.62);
  return min(min(a, b), c);
}
vec4 shape(vec2 uv) {
  float t = p_phase;
  vec2 q = uv + p_ripple * 0.08 * vec2(
    sin(uv.y * 5.0 + t + 0.7 * sin(uv.x * 3.2 - t)),
    cos(uv.x * 4.4 - 1.2 * t + 0.6 * sin(uv.y * 4.1 + t)));
  float wob = p_ripple * 0.055 * (sin(q.x * 6.0 - t) + 0.6 * sin(q.y * 7.6 + 1.6 * t));
  float d = floeEdge(q) + wob;
  float inside = fillw(d, 0.5);
  float flatness = step(EDGE, 0.2);
  float core = smoothstep(0.0, 0.34, -d + 0.02);
  vec3 body = mix(c1, c0, 0.35 + 0.65 * core);
  vec2 s = q * vec2(3.4, 4.2);
  float a = s.x + 0.55 * sin(s.y * 1.7 + t * 0.9 + 0.9 * sin(s.x * 1.1));
  float b = s.y + 0.5 * sin(s.x * 1.5 - t * 0.7 + 1.7);
  float f = sin(a * 1.9 + 0.7 * sin(b * 1.4)) + sin(b * 2.3 - t * 0.8);
  float gleam = smoothstep(0.4, 0.72, vnoise(q * 1.7 + vec2(PLAY * 9.0, t * 0.25)));
  float vein = 1.0 - smoothstep(0.02, 0.26, abs(f));
  float thin = 1.0 - smoothstep(0.0, 0.12, abs(f - 1.15));
  vein = clamp(vein + 0.5 * thin, 0.0, 1.0) * p_streaks * (0.25 + 0.75 * gleam) * smoothstep(0.0, 0.12, -d);
  if (PIXEL > 0.0) vein = smoothstep(0.24, 0.7, vein);
  vec3 rgb = mix(body, c2, 0.8 * vein);
  float fringe = smoothstep(0.0, 0.04, -d) * (1.0 - smoothstep(0.04, 0.13, -d));
  rgb = mix(rgb, c1, 0.38 * fringe);
  float alpha = inside * mix(0.82 + 0.16 * core, 1.0, flatness);
  return vec4(rgb, alpha);
}`,
});
