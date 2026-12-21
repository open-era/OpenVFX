import { defineShape } from '../core/define.ts';

// All three passes share the same tuft roots, so the pile can turn without sliding.
export const vacuumNap = defineShape({
  name: 'vacuum-nap',
  about: 'Bound carpet, two-way brush strokes and twin wheel furrows in the same pile.',
  params: { layer: 0, span: 0.68, reach: 0.83, lanes: 4, rake: 0.06, grain: 44, press: 0.8, sweep: 0.25, rest: 0.32, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  vec2 root = q * p_grain + p_seed;
  float tuft = hash21(floor(root));
  float nap = vnoise(root * vec2(1.8, 1.1));
  float flock = vnoise(root * 0.28);
  float fuzz = (tuft - 0.5) * 0.019 + (nap - 0.5) * 0.014;
  vec2 corner = abs(q) - vec2(p_span, p_reach) + 0.07;
  float edge = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - 0.07;
  float cut = edge + fuzz;
  if (p_layer < 0.5) {
    float rib = abs(fract(dot(q, vec2(39.0, 33.0))) - 0.5);
    float hem = 1.0 - smoothstep(0.009, 0.022, abs(edge + 0.048));
    float fleck = 0.38 * nap + 0.29 * tuft + 0.33 * flock;
    vec3 wool = mix(c1, c0, 0.13 + 0.74 * fleck) * (0.57 + 0.54 * fleck);
    wool = mix(wool, c2, 0.42 * smoothstep(0.59, 0.83, fleck));
    wool = mix(wool, mix(c1 * 0.48, c2, 1.35 * rib), hem);
    float loopX = q.x * 23.0 + 0.12 * sin(43.0 * q.y + tuft);
    float knot = hash21(vec2(floor(loopX), p_seed));
    float thread = max((abs(fract(loopX) - 0.5) - 0.29) / 23.0, abs(q.y) - p_reach - 0.045 - 0.045 * knot);
    thread = max(thread, abs(q.x) - p_span + 0.055);
    float fringe = max(thread, p_reach - 0.014 - abs(q.y));
    vec3 dyed = mix(inked(wool, cut * 2.0), mix(c0, c2, 0.32 + 0.5 * knot), step(fringe, cut));
    return vec4(dyed, fillw(min(cut, fringe), 0.055));
  }
  // The direction of travel reverses on each adjacent run. Local recovery
  // begins where the head first pressed the tufts rather than at both ends.
  float halfRun = p_reach - 0.115;
  float crossRun = p_span - 0.105 - abs(p_rake) * halfRun;
  float col = ((q.x - p_rake * q.y + fuzz) / crossRun + 1.0) * 0.5 * p_lanes;
  float lane = clamp(floor(col), 0.0, p_lanes - 1.0);
  float back = mod(lane, 2.0);
  float x = (col - lane) * 2.0 - 1.0;
  float along = q.y * (1.0 - 2.0 * back) / halfRun;
  float offset = hash21(vec2(lane, p_seed));
  float travel = (lane + 0.5 + 0.5 * along) / p_lanes;
  float clock = U - p_sweep * travel;
  float down = smoothstep(0.01, 0.055, clock);
  float up = smoothstep(p_rest - 0.065, 0.82 - p_sweep, clock + (flock - 0.5) * 0.105);
  float lay = down * (1.0 - up);
  float cap = abs(along + 0.041 * (offset - 0.5)) - 0.96 + 0.055 * offset + 0.045 * pow(abs(x), 6.0);
  float side = (abs(x) - 0.97) * crossRun / p_lanes;
  float outline = max(side, cap * halfRun + fuzz);
  float streak = vnoise(vec2(col * 19.0, along * 2.7) + p_seed);
  float lift = 0.18 * tuft + 0.24 * nap + 0.58 * streak;
  float pressure = lay * p_press;
  float coverage = EDGE > 0.2 ? pressure : step(0.02 + 0.75 * tuft, pressure);
  if (p_layer < 1.5) {
    vec3 face = mix(c0, c2, 0.15 + 0.66 * lift);
    vec3 reverse = mix(c1, c0, 0.08 + 0.26 * lift) * (0.39 + 0.47 * lift);
    vec3 yarn = mix(face, reverse, back);
    return vec4(yarn, fillw(max(outline, cut), 0.09) * coverage);
  }
  float rail = abs(x - 0.83 * fuzz * p_lanes / crossRun) - 0.73;
  float tread = (abs(rail) - 0.105 - 0.055 * lift) * crossRun / p_lanes;
  vec3 ridge = mix(c1 * 0.48, c0, smoothstep(-0.065, 0.08, rail));
  ridge = mix(ridge, c2, 0.29 * nap);
  return vec4(ridge, fillw(max(max(tread, outline), cut), 0.025) * coverage);
}`,
});
