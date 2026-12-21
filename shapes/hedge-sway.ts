import { defineShape } from '../core/define.ts';

export const hedgeSway = defineShape({
  name: 'hedge-sway',
  about: 'A wind-deformed hedgerow projection over a rooted patch of lawn and separate tapered blade clusters.',
  params: { layer: 0, seed: 1, phase: 0, reach: 0.68, sway: 0.14, crowns: 4.6, openings: 0.49, tufts: 8, shade: 0.82, gust: 0.42, turfTint: 0.38 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y - 0.16 * uv.x);
  vec2 bed = abs(q) / vec2(0.91, 0.65);
  float turf = vnoise(q * 8.0 + p_seed);
  float rough = vnoise(q * 34.0 + p_seed);
  float rim = pow(dot(bed * bed, bed * bed), 0.25) - 0.95 + 0.12 * (turf - 0.5) + 0.085 * (rough - 0.5);
  float patchMask = fillw(rim, 0.11);
  if (p_layer < 0.5) {
    float hollows = 1.0 - smoothstep(0.32, 0.62, turf * 0.78 + rough * 0.22);
    vec3 lawn = mix(c0, c2, 0.15 + 0.25 * turf + 0.09 * rough);
    lawn = mix(lawn, c1, hollows * (0.78 - 1.52 * p_turfTint));
    return vec4(inked(lawn * (0.64 + 0.32 * turf + 0.12 * rough), rim * 3.0), patchMask);
  }

  // Back edge is fixed. The wave reaches taller leaves first and the
  // smaller ripples ride with it, so the holes move along with the shade.
  float tip = clamp((0.64 - q.y) / p_reach, 0.0, 1.15);
  float wind = sin(p_phase - 2.1 * q.x) + p_gust * sin(2.0 * p_phase - 3.4 * q.x + 1.2);
  float drift = 0.56 * sin(p_phase - 1.4 * q.x) + 0.18 * p_gust * sin(2.0 * p_phase - 2.6 * q.x);
  vec2 leaf = q - p_sway * tip * vec2(drift, 0.64 * wind + 0.14 * cos(p_phase + 4.0 * q.x));
  float row = leaf.x * p_crowns + p_seed;
  float crown = 0.115 * sqrt(max(0.0, 1.0 - pow(abs(fract(row) * 2.0 - 1.0), 2.0)));
  float twig = vnoise(leaf * vec2(15.0, 10.0) + p_seed);
  float spray = vnoise(leaf * vec2(35.0, 24.0) + p_seed);
  float line = 0.69 - p_reach - crown + 0.15 * (vnoise(vec2(row, p_seed)) - 0.5);
  float edge = line - leaf.y + 0.28 * (twig - 0.5) + 0.15 * (spray - 0.5);
  float gap = 0.17 * (spray + 0.38 * twig - 1.24 + p_openings * 0.56) + 0.11 * min(0.0, edge);
  float d = max(edge, gap);
  float cover = fillw(d, 0.08);
  if (p_layer < 1.5) {
    float lip = smoothstep(-0.06, 0.0, d);
    vec3 shadow = mix(c0, c1, p_turfTint * (1.0 + 0.55 * twig + 0.23 * lip));
    shadow = mix(shadow, c2, 0.09 * spray) * (1.06 - 0.89 * p_shade + 0.14 * lip);
    return vec4(inked(shadow, d * 6.0), cover * patchMask * (EDGE > 0.2 ? p_shade : 1.0));
  }

  vec2 g = q * p_tufts;
  g.x += hash21(vec2(floor(g.y), p_seed));
  float r = hash21(floor(g) + p_seed);
  vec2 b = fract(g) - vec2(0.32 + 0.32 * r, 0.12 + 0.27 * r);
  float lean = 0.3 * (r - 0.5) + p_sway * wind;
  b.x -= lean * b.y;
  float blade = max(abs(b.x) - 0.092 + 0.14 * b.y, max(-b.y, b.y - 0.61));
  float pair = max(abs(abs(b.x) - 0.61 * b.y) - 0.086 + 0.18 * b.y, max(-b.y, b.y - 0.41));
  float grass = min(blade, pair) / p_tufts;
  vec3 lit = mix(c2, c0, 0.72 + 0.26 * r) * (0.35 + 0.85 * smoothstep(0.04, 0.37, b.y));
  vec3 dim = mix(c1, c2, 0.74) * (1.0 - 0.50 * p_shade);
  return vec4(mix(lit, dim, cover), fillw(grass, 0.035) * patchMask);
}`,
});
