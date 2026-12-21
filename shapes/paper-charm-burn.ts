import { defineShape } from '../core/define.ts';

// Both passes use the same fibre field, so the luminous edge eats exactly into the stamp.
export const burningSlip = defineShape({
  name: 'paper-charm-burn',
  about: 'A folded paper ward with a sun seal, a forked inscription and a burning hem.',
  params: { span: 0.32, tilt: 0.14, bend: 0.03, front: -1.2, grain: 1, heat: 0.12, fire: 0 },
  glsl: `float nib(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 local = uv * 1.32;
  float y = local.y;
  float x = local.x + p_tilt * y - p_bend * sin(4.0 * y + 0.3);
  float w = p_span * (1.0 + 0.05 * y);
  float edge = abs(x) - w;
  float end = abs(y + 0.055 * x) - 0.83;
  float paper = max(max(edge, end), edge + end + 0.085 * step(0.0, y));
  float ash = vnoise(vec2(x * 6.0 + p_grain, y * 4.0));
  float fibre = vnoise(vec2(x * 23.0, y * 17.0 + p_grain));
  float cut = y - p_front + (ash - 0.5) * 0.31 + (fibre - 0.5) * 0.12 + 0.13 * x;
  if (p_fire > 0.5) {
    float curl = vnoise(vec2(11.0 * x + p_grain, y * 3.0 - U * 8.0));
    float tongue = p_heat * (0.36 + 2.3 * curl * curl);
    float flame = max(max(-cut - p_heat * 0.55, cut - tongue), paper - p_heat * 0.24);
    float hot = abs(cut) / p_heat;
    vec3 light = mix(c2, mix(c1, c0, smoothstep(0.3, 1.45, hot)), smoothstep(0.08, 0.48, hot));
    float a = max(fillw(flame, 0.18), EDGE * 0.75 * halo(max(flame, 0.0), p_heat * 1.6));
    return vec4(light, a);
  }
  vec2 q = vec2(abs(x) * 0.32 / w, y);
  float frame = abs(paper + 0.061) - 0.022;
  float sun = length(q - vec2(0.0, 0.52));
  float seal = min(abs(sun - 0.152) - 0.026, sun - 0.063);
  float rune = nib(q, vec2(0.0, 0.35), vec2(0.0, -0.52)) - 0.028;
  rune = min(rune, nib(q, vec2(0.0, 0.19), vec2(0.155, 0.25)) - 0.029);
  rune = min(rune, abs(q.x + abs(q.y + 0.06) * 0.76 - 0.158) - 0.034);
  rune = min(rune, nib(q, vec2(0.0, -0.32), vec2(0.15, -0.48)) - 0.03);
  rune = min(rune, nib(q, vec2(0.0, -0.62), vec2(0.12, -0.62)) - 0.029);
  vec3 sheet = mix(c2, c0, 0.13 + 0.23 * step(0.0, x) + 0.12 * fibre);
  sheet = mix(sheet, mix(c0, c1, 0.74), fillw(frame, 0.065));
  sheet = mix(sheet, c1, fillw(min(rune, seal), 0.06));
  sheet = mix(c1, sheet, smoothstep(0.0, 0.18, cut));
  float d = max(paper, -cut);
  return vec4(inked(sheet, d * 2.6), fillw(d, 0.22));
}`,
});

export const sealGleam = defineShape({
  name: 'paper-charm-gleam',
  about: 'Four long points of light breaking through the last scrap of paper.',
  params: { waist: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float r = length(q);
  float d = min(q.x, q.y) - p_waist * pow(max(0.0, 1.0 - r), 2.25);
  d = max(d, r - 0.94);
  float a = max(fillw(d, 0.08), EDGE * 0.86 * halo(r, 0.58));
  return vec4(mix(c2, mix(c1, c0, smoothstep(0.12, 0.6, r)), smoothstep(0.04, 0.17, r)), a);
}`,
});
