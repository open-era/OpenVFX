// A cratered airless plain seen from above, with the line of dawn on it. Used by vehicle.planets.
import { defineShape } from '../core/define.ts';

/**
 * A round patch of cratered plain lit by a sun that sits behind a vertical line of dawn. Left of the line it is day,
 * right of it the plain is black and drawn as nothing. Each crater is a bowl with a raised rim; the sun starts at
 * the horizon on the line and climbs behind it, so only the sunward walls and rims are lit at first, and a crater's
 * floor stays dark in the rim's shadow. The surface drifts under the line by `scroll` whole big craters every period,
 * so a looping layer repeats without a jump. c0 is lit ground, c1 ground in grazing light, c2 the rims the dawn has
 * just reached.
 */
export const dawnPlain = defineShape({
  name: 'dawn-plain',
  about: 'A round patch of cratered plain with a line of dawn crossing it: lit ground and rims on one side, black on the other.',
  params: { radius: 0.9, cells: 6, density: 0.7, relief: 1, shadow: 1, line: 0, wave: 0.1, scroll: 1, phase: 0, rise: 1 },
  glsl: `float crater(vec2 g, float seed, float density) {
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h1 = hash21(id + seed);
  if (h1 > density) return 0.0;
  float h2 = hash21(id + seed + 17.3);
  float h3 = hash21(id + seed + 41.7);
  vec2 off = (vec2(h2, h3) - 0.5) * 0.2;
  float r = 0.15 + 0.16 * h3 * h2 + 0.06 * h2;
  float d = length(f - off) / r;
  float bowl = d < 1.0 ? -(1.0 - d * d) : 0.0;
  float rim = exp(-pow(abs((d - 1.0) / 0.2), 2.0)) * 0.5;
  return (0.45 * bowl + rim * 0.7) * r;
}
float terrain(vec2 p) {
  vec2 g = p;
  return p_relief * (crater(g, 3.0, p_density) + 0.25 * crater(g * 2.0 + 0.31, 9.0, p_density));
}
float lineAt(float y) {
  return p_line + p_wave * (0.6 * sin(y * 5.0 + p_phase * 6.2831853) + 0.4 * sin(y * 11.0 + U * 6.2831853 + p_phase * 3.0));
}
vec4 shape(vec2 uv) {
  float d = length(uv) - p_radius;
  float limb = stroke(d, 0.012 + 0.01 * EDGE);
  float xl = lineAt(uv.y);
  vec2 q = uv * 0.5 * p_cells;
  q.x += U * p_scroll;
  vec2 e = vec2(0.012, 0.0);
  float h0 = terrain(q);
  float gx = (terrain(q + e.xy) - terrain(q - e.xy)) / (2.0 * e.x);
  float gy = (terrain(q + e.yx) - terrain(q - e.yx)) / (2.0 * e.x);
  // How far behind the line this point is: the sun climbs with it.
  float behind = xl - uv.x;
  float el = mix(0.06, 0.62, smoothstep(0.0, 1.3, behind * p_rise));
  float cs = cos(el);
  float sn = sin(el);
  float lit = (gx * cs + sn) / sqrt(1.0 + gx * gx + gy * gy);
  // Shadow: walk toward the sun; anything higher than the sun's ray at that distance throws a shadow here.
  float shade = 1.0;
  float stepLen = 0.03 * p_shadow;
  for (int i = 1; i <= 7; i++) {
    float t = stepLen * pow(1.6, float(i));
    float hq = terrain(q - vec2(t, 0.0));
    float ray = h0 + t * tan(el);
    shade = min(shade, 1.0 - smoothstep(0.0, 0.004, hq - ray));
  }
  lit = clamp(lit, 0.0, 1.0) * shade;
  float dayMask = step(0.0, behind);
  float bright = lit * dayMask;
  vec3 rgb = mix(c1, c0, smoothstep(0.3, 0.85, bright));
  // Rims the dawn has only just reached glow hottest.
  float fresh = (1.0 - smoothstep(0.0, 0.35, behind)) * smoothstep(0.1, 0.5, bright);
  rgb = mix(rgb, c2, clamp(fresh * 1.2 + 0.7 * smoothstep(0.8, 0.98, bright), 0.0, 1.0));
  float cover = EDGE > 0.2 ? smoothstep(0.03, 0.14, bright) : step(0.07, bright);
  float inside = fill(d);
  float a = max(cover * inside, limb * (1.0 - dayMask * cover));
  vec3 outRgb = mix(c1, inked(rgb, d), cover * inside);
  return vec4(outRgb, a);
}`,
});
