import { defineShape } from '../core/define.ts';

export const casePatina = defineShape({
  name: 'case-patina',
  about: 'Rounded travel case with stitched belts and a creeping leather stain.',
  params: { layer: 0, height: 0.52, strap: 0.083, spacing: 0.55, stitches: 14, spread: 0.24, front: 0, grain: 0, natural: 1 },
  glsl: `float caseBox(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}
vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(0.0, 0.1);
  float h = p_height;
  float d = caseBox(p, vec2(0.9, h), 0.135);
  vec2 belt = vec2(abs(p.x) - p_spacing, p.y);
  float seam = p.y - h * 0.48;
  float lip = fillw(abs(seam) - 0.014, 0.08);
  float bevel = smoothstep(-0.09, -0.01, d);
  float grain = vnoise(p * vec2(69.0, 95.0) + p_grain) - 0.5;
  vec3 cream = c0;
  vec3 hide = c1;
  vec3 brass = c2;
  if (p_natural > 0.5) {
    vec3 pale = vec3(max(c0.r, max(c0.g, c0.b)));
    cream = mix(pale, c0, 0.24);
    vec3 toasted = c0 * c0;
    hide = mix(toasted * toasted, c0, 0.23) * 0.48;
    brass = mix(c0, pale, 0.14);
  }
  float light = 0.94 + 0.09 * p.y / h - 0.05 * p.x + 0.075 * grain;
  light *= 1.0 - bevel * (0.25 - 0.17 * p.y / h) - 0.42 * lip;
  light += 0.14 * fillw(abs(seam - 0.029) - 0.009, 0.06);
  if (p_layer < 1.5) {
    if (p_layer < 0.5) return vec4(inked(cream * light, d), fillw(d, 0.12));
    // Dye wicks ahead at the binding and pools in the leather pores.
    float mottle = vnoise(p * 4.3 + p_grain) - 0.5;
    float wave = 0.72 * p.x + 0.72 * p.y - 0.15 * bevel + 0.31 * mottle + 0.055 * grain;
    float wet = p_front - wave;
    float stain = smoothstep(-p_spread, p_spread, wet);
    vec3 dye = mix(cream, hide * (1.0 + 0.19 * mottle), stain);
    dye += 0.13 * brass * (1.0 - smoothstep(0.0, 0.055, abs(wet)));
    return vec4(inked(dye * light, d), fillw(max(d, -wet - p_spread), 0.12));
  }
  if (p_layer < 2.5) {
    float side = abs(belt.x) - p_strap;
    float thread = abs(fract((p.y / h + 1.0) * 0.5 * p_stitches) - 0.5) - 0.29;
    float stitch = fillw(max(abs(side + 0.025) - max(0.009, PIXEL * 0.36), thread * 2.0 * h / p_stitches), 0.025);
    vec3 leather = mix(hide * (0.34 + 0.23 * smoothstep(0.0, 0.055, -side)), brass, 0.84 * stitch);
    float edge = max(d, side);
    return vec4(inked(leather * light, edge * 3.5), fillw(edge, 0.18));
  }
  float handle = abs(caseBox(p - vec2(0.0, h + 0.065), vec2(0.24, 0.137), 0.084)) - 0.042;
  handle = max(handle, h - p.y - 0.012);
  float foot = caseBox(vec2(abs(p.x) - 0.24, p.y - h), vec2(0.073, 0.035), 0.018);
  vec2 clasp = vec2(belt.x, seam);
  float lock = caseBox(clasp, vec2(p_strap + 0.029, 0.114), 0.026);
  float tab = caseBox(clasp - vec2(0.0, 0.012), vec2(p_strap * 0.62, 0.066), 0.017);
  float cap = max(d, length(abs(p) - vec2(0.9, h)) - 0.192);
  float metal = min(min(lock, cap), foot);
  vec3 alloy = brass * (0.76 + 0.39 * smoothstep(-0.08, 0.06, seam) - 0.25 * bevel);
  alloy = mix(alloy, hide * 0.48, fillw(tab, 0.09));
  alloy = mix(alloy, brass * 1.16, fillw(tab + 0.016, 0.055));
  alloy *= 1.0 - 0.8 * fillw(length(clasp + vec2(0.0, 0.013)) - 0.017, 0.045);
  float outline = p_layer > 3.5 ? handle : metal;
  if (p_layer > 3.5) {
    vec3 grip = hide * (0.76 + 0.36 * smoothstep(h + 0.15, h + 0.24, p.y));
    return vec4(inked(grip, handle * 2.5), fillw(handle, 0.15));
  }
  vec3 trim = alloy;
  return vec4(inked(trim, outline * 2.5), fillw(outline, 0.15));
}`,
});
