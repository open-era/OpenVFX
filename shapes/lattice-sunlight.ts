import { defineShape } from '../core/define.ts';

// The upright openings and their oblique footprints use the same clipped-corner joinery.
export const latticePane = defineShape({
  name: 'lattice-pane',
  about: 'Rebated timber bars, the sky between them, or the corresponding patch of light on the floor.',
  params: { columns: 5, bar: 0.19, sweep: 0, mode: 0, shear: 0.3, beam: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.74;
  if (p_mode > 1.5) {
    q.x = (1.18 * uv.x + p_shear * q.y) / (0.63 - 0.055 * q.y);
  }
  vec2 n = vec2(p_columns, max(2.0, p_columns - 1.0));
  vec2 cell = 0.5 * (q + 1.0) * n;
  vec2 local = (fract(cell) - 0.5) * 2.0;
  vec2 a = abs(local);
  float edge = max(abs(q.x), abs(q.y));
  float cut = max(max(a.x, a.y), (a.x + a.y + 0.18) * 0.5) - (1.0 - p_bar);
  float d = max(cut / n.x, edge - 1.0);
  float sun = exp(-2.8 * pow(abs(q.x - p_sweep - 0.35 * q.y), 2.0));
  if (p_mode < 0.5) {
    float rail = max(1.0 - edge, -cut / n.x);
    float wood = max(edge - 1.095, min(rail, -cut / n.x));
    if (edge > 1.0) wood = edge - 1.095;
    float across = step(a.y, a.x);
    if (edge > 1.0) across = step(abs(q.y), abs(q.x));
    vec2 board = mix(q.yx, q, across);
    float grain = sin(board.x * 186.0 + 2.5 * sin(6.5 * board.y + 8.0 * board.x) + PLAY * 8.0);
    float bevel = (1.0 - smoothstep(0.0, 0.09, cut)) * step(edge, 1.0);
    float rim = 1.0 - smoothstep(0.008, 0.019, abs(edge - 1.045));
    float side = 0.5 + 0.5 * mix(local.y, -local.x, across);
    vec3 timber = mix(c1, c0, 0.66 + 0.12 * grain) * (0.23 + 0.18 * side + 0.11 * sun);
    vec3 tint = mix(timber, c2, 0.55 * bevel * side + 0.31 * rim);
    return vec4(inked(tint, wood * 5.0), fillw(wood, 0.08));
  }
  float sky = clamp(0.43 + 0.34 * q.y + 0.2 * sun, 0.0, 1.0);
  float focus = exp(-9.0 * dot(q - vec2(p_sweep, 0.2), q - vec2(p_sweep, 0.2)));
  float bright = clamp(sun * p_beam + focus, 0.0, 1.0);
  vec3 light = mix(mix(c1, c0, sky), c2, bright * 0.86);
  float body = fillw(d, 0.1);
  if (p_mode > 1.5) {
    light = mix(c1, mix(c0, c2, 0.58 * bright), 0.48 + 0.46 * sun);
    body *= 1.0 - EDGE * (0.28 + 0.3 * (1.0 - sun) - q.y * 0.13);
  }
  float penumbra = halo(max(0.0, d), 0.06) * EDGE * (0.14 + 0.22 * sun);
  return vec4(light, max(body, penumbra));
}`,
});

export const latticeRays = defineShape({
  name: 'lattice-rays',
  about: 'Raked shafts split by the vertical stiles and lit in succession by passing sunlight.',
  params: { columns: 5, bar: 0.19, sweep: 0, slant: 0.7, beam: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float t = 0.5 - uv.y * 0.5;
  float x = (1.27 * uv.x - p_slant * (t - 0.5)) / 0.64;
  float col = (x + 1.0) * 0.5 * p_columns;
  float across = abs(fract(col) - 0.5) * 2.0;
  float weight = exp(-3.2 * pow(abs(x - p_sweep), 2.0));
  float reach = 0.61 + 0.28 * weight + 0.09 * sin(4.0 * floor(col) + PLAY * 5.0);
  float d = max(abs(x) - 1.0, (across - (1.0 - p_bar) * (1.0 - 0.38 * t)) / p_columns);
  float scatter = smoothstep(0.0, 0.32, t) * (1.0 - smoothstep(0.45, 1.0, t));
  float strength = p_beam * (0.22 + 0.78 * weight);
  vec3 ray = mix(c0, c1, t);
  if (EDGE < 0.2) {
    float stripe = abs(fract(col) - 0.47) - (0.08 + strength * 0.34) * (1.0 - 0.64 * t);
    d = max(max(d, stripe), max(0.055 - t, t - reach));
    return vec4(ray, fillw(d, 0.04));
  }
  float shaft = fillw(d, 0.16) * (0.58 + 0.42 * (1.0 - across));
  return vec4(mix(ray, c2, weight * 0.4), scatter * strength * (shaft + 0.18 * halo(max(d, 0.0), 0.12)));
}`,
});
