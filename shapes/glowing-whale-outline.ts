import { defineShape } from '../core/define.ts';

/**
 * A whale in side view (head at +x) drawn as a glowing contour rather than a filled body. `layer` picks what the
 * shader returns: 0 the soft halo around the contour, 1 the bright rim line, 2 the hot inner core line, 3 the eye,
 * mouth and throat pleats. `veil` is the reveal front measured along the body from the fluke (0) to the nose (1):
 * above 1 the whole whale shows, and lowering it unrolls the outline away from the nose back to the tail.
 */
export const whaleGlow = defineShape({
  name: 'glowing-whale-outline',
  about: 'A side-view whale drawn as a glowing outline: halo, rim and hot core lines over a bent body with tail flukes, dorsal ridge and flipper, plus an eye, mouth and throat pleats; a gleam and a reveal front travel along it.',
  params: { girth: 1, fluke: 0.8, curl: 0.45, width: 0.045, bloom: 0.12, sweep: 0.2, veil: 1.2, layer: 0 },
  glsl: `float whaleSeg(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(r0, r1, h);
}
float whaleLine(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float whaleEllipse(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
float whaleSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float whaleBody(vec2 q) {
  float g = p_girth;
  // Rounded body and heavier head blob.
  float d = whaleEllipse(q - vec2(0.02, 0.0), vec2(0.60, 0.235 * g));
  d = whaleSmin(d, whaleEllipse(q - vec2(0.50, -0.015), vec2(0.40, 0.21 * g)), 0.10);
  // Tail stalk rising and narrowing to the flukes.
  d = whaleSmin(d, whaleSeg(q, vec2(-0.42, 0.0), vec2(-0.78, 0.05), 0.13 * g, 0.045), 0.09);
  // Two swept flukes.
  float f = p_fluke;
  vec2 base = vec2(-0.78, 0.05);
  float fu = whaleSeg(q, base, base + vec2(-0.20, 0.07 + 0.27 * f), 0.055, 0.022);
  float fd = whaleSeg(q, base, base + vec2(-0.17, -0.07 - 0.24 * f), 0.055, 0.022);
  d = whaleSmin(d, min(fu, fd), 0.06);
  // Low dorsal ridge on the back.
  d = whaleSmin(d, whaleSeg(q, vec2(-0.14, 0.20 * g), vec2(-0.34, 0.30 * g), 0.058, 0.02), 0.06);
  // Pectoral flipper trailing from the belly.
  vec2 f0 = vec2(0.33, -0.15 * g);
  vec2 f1 = f0 + vec2(-0.27, -0.09 - 0.16);
  d = whaleSmin(d, whaleSeg(q, f0, f1, 0.075, 0.026), 0.055);
  return d;
}
vec4 shape(vec2 uv) {
  // Map the quad onto the whale's own frame so the outline fills it without touching its border.
  vec2 q = vec2(uv.x * 1.28, uv.y * 0.84);
  // Arch the body: the tail lifts and the nose takes on a gentle curve as curl grows.
  q.y -= p_curl * (0.17 * smoothstep(0.18, 0.95, -q.x) + 0.045 * q.x * q.x);
  float along = clamp((q.x + 1.0) * 0.5, 0.0, 1.0);
  float cut = p_veil - along;
  float show = EDGE > 0.2 ? smoothstep(-0.07, 0.07, cut) : step(0.0, cut);
  if (show <= 0.001) return vec4(0.0);
  float w = p_width;
  float shine = 1.0 - smoothstep(0.0, 0.24, abs(along - p_sweep));
  float g = p_girth;
  if (p_layer < 0.5) {
    // Soft halo hugging the contour; flat styles get a solid wide band instead of a soft one.
    float d = whaleBody(q);
    float edge = abs(d);
    float haze = EDGE > 0.2 ? halo(edge, p_bloom + w * 0.9) : fillw(edge - w * 0.85, 0.1);
    vec3 col = mix(c1, c0, smoothstep(0.12, 0.88, along));
    col = mix(col, c2, 0.45 * shine);
    return vec4(col, haze * show);
  }
  if (p_layer < 1.5) {
    // Main rim line, widening and brightening where the gleam passes.
    float d = whaleBody(q);
    float line = stroke(d, w * (1.0 + 0.22 * shine));
    vec3 col = mix(c1, c0, smoothstep(0.12, 0.88, along));
    col = mix(col, c2, 0.08 + 0.82 * shine);
    return vec4(col, line * show);
  }
  if (p_layer < 2.5) {
    // Hot core line running inside the rim. In art-pixel styles, a rim only an art pixel or two wide would be covered
    // whole by it, so there it shows only along the gleam and the rim keeps the primary/secondary colour.
    float d = whaleBody(q);
    float roomy = PIXEL > 0.0 ? step(2.6, 2.38 * w / PIXEL) : 1.0;
    float line = stroke(d, w * 0.42 * (0.8 + 0.5 * shine)) * mix(smoothstep(0.3, 0.75, shine), 1.0, roomy);
    vec3 col = mix(c0, c1, 0.15 + 0.85 * shine);
    col = mix(col, c2, 0.5 * smoothstep(0.8, 0.98, along) + 0.5 * (1.0 - smoothstep(0.0, 0.12, along)));
    return vec4(col, line * show);
  }
  // Markings: ringed eye, mouth line and three throat pleats.
  vec2 eye = vec2(0.62, 0.052 * g);
  float dEye = abs(length(q - eye) - 0.028);
  float dMouth = min(whaleLine(q, vec2(0.88, -0.085 * g), vec2(0.68, -0.115 * g)),
                     whaleLine(q, vec2(0.68, -0.115 * g), vec2(0.42, -0.135 * g)));
  float dPleat = whaleLine(q, vec2(0.70, -0.12 * g), vec2(0.16, -0.165 * g));
  dPleat = min(dPleat, whaleLine(q, vec2(0.665, -0.155 * g), vec2(0.105, -0.195 * g)));
  dPleat = min(dPleat, whaleLine(q, vec2(0.63, -0.19 * g), vec2(0.05, -0.225 * g)));
  float aEye = stroke(dEye, w * 0.85);
  float aMouth = stroke(dMouth, w * 0.7);
  float aPleat = stroke(dPleat, w * 0.5);
  float mark = max(aEye, max(aMouth, aPleat));
  vec3 col = mix(c0, c1, smoothstep(0.15, 0.85, along));
  col = mix(col, c0, 0.6 * shine);
  return vec4(col, mark * show);
}`,
});
