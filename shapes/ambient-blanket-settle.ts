import { defineShape } from '../core/define.ts';

export const hangingThrow = defineShape({
  name: 'hanging-throw',
  about: 'A draped blanket with weighted folds, a woven diamond band and trailing knotted fringe.',
  params: { span: 0.52, arc: 0, follow: 0, reach: 0.48, rise: 0.15, phase: 0, folds: 4.5, border: 0.128, fringe: 0.074, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float depth = (0.86 - uv.y) / 1.55;
  float h = depth / sqrt(max(1.0 - p_follow * p_follow * p_rise, 1e-4));
  float v = clamp(h, 0.0, 1.0);
  float sway = mix(p_arc, p_follow, v) * v;
  sway += max(0.0, h - 1.0) * (2.0 * p_follow - p_arc);
  float span = p_span * (1.0 - 0.052 * sin(v * 3.14159));
  float x = (uv.x - sway * p_reach) / span;
  float wave = (x * 0.5 + 0.5) * p_folds * 6.283185 + p_phase;
  wave += 1.12 * sin(3.7 * x + 2.8 * v + p_phase) * v + 0.94 * v * (p_arc - p_follow);
  wave += 0.44 * sin(7.5 * x + p_phase - 1.6 * v) * (1.0 - v);
  float fold = cos(wave);
  float end = 0.978 + 0.017 * fold + 0.012 * sin(4.3 * x + p_phase) + 0.017 * x * p_follow;
  float edge = (abs(x) - 1.0) * span;
  float hem = end - h;
  float d = max(edge, max(-h, -hem) * 1.55);
  float shade = 0.5 + 0.5 * sin(wave - 0.65);
  float light = smoothstep(0.63, 1.0, shade);
  float valley = smoothstep(0.23, 0.98, 1.0 - shade);
  if (p_layer < 0.5) {
    vec3 yarn = mix(c0, c1, 0.12 + 0.73 * valley);
    yarn = mix(yarn, c2, 0.22 * light);
    float lip = 0.078 + 0.014 * fold + 0.023 * (1.0 - x * x);
    float piping = min(abs(h - lip), abs(hem - p_border - 0.036));
    yarn = mix(yarn, c1, 0.74 * fillw(piping - 0.011, 0.04));
    float roll = fillw(h - lip + 0.01, 0.06);
    yarn = mix(yarn, mix(c0, c2, 0.38), 0.64 * roll);
    yarn *= (0.96 - 0.32 * valley + 0.04 * light) * (1.0 - 0.32 * fillw(abs(h - lip - 0.012) - 0.018, 0.055));
    return vec4(inked(yarn, d * 1.9), fillw(d, 0.14));
  }
  if (p_layer < 1.5) {
    float band = hem / p_border;
    float inset = min(1.0 - abs(x), min(h, hem));
    float trim = min(hem - p_border, min((1.0 - abs(x)) * 0.7 - 0.036, h - 0.034));
    float border = max(trim, 0.009 - inset);
    float diamond = abs(fract((x + 1.0) * 3.5) - 0.5) + 1.25 * abs(band - 0.5);
    float motif = fillw(diamond - 0.37, 0.12);
    vec3 yarn = mix(c0, c1, motif);
    yarn = mix(yarn, c2, fillw(diamond - 0.15, 0.08));
    yarn *= 0.96 - 0.36 * valley;
    return vec4(yarn, fillw(border, 0.075));
  }
  float knot = (x + 1.0) * 6.0;
  float thread = abs(fract(knot) - 0.5);
  float lengthen = 0.9 + 0.1 * sin(floor(knot) * 4.7 + p_phase);
  float along = -hem / p_fringe;
  float tuft = (thread - 0.22 - 0.135 * smoothstep(0.12, 0.78, along)) * span / 6.0;
  float tip = (along - lengthen + 0.38 * thread) * p_fringe;
  float tassel = max(max(tuft, edge), max(tip, hem - 0.012));
  vec3 yarn = mix(c0, c1, step(1.0, mod(floor(knot), 2.0)));
  return vec4(mix(yarn, c2, 0.5 * valley), fillw(tassel, 0.035));
}`,
});
