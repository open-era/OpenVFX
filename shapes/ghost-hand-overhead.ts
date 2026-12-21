// A spectral hand contour that hovers: palm, wrist and five fanned fingers drawn as a flickering outline.
import { defineShape } from '../core/define.ts';

/**
 * A hovering spectral hand: a palm with four fanned fingers and a thumb, drawn as a line around its silhouette.
 * c1 colours the wrist and lower glow, c0 the palm and knuckles, c2 the fingertips and upper glow. The contour
 * breaks into bands that blink out in time steps (`flicker`, `steps`); `solid` turns the soft glow off for flat
 * themes. `thin: 'width'` follows the contour line so flat themes thin it as the layer fades.
 */
export const ghostHand = defineShape({
  name: 'arcane-ghost-hand-overhead',
  about: 'A spectral hand outline with palm, wrist, four fingers and a thumb; the contour flickers in bands and glows in three colours.',
  params: {
    width: 0.1,
    glow: 0.55,
    flicker: 0.7,
    steps: 16,
    phase: 0,
    spread: 0.055,
    wave: 0.02,
    solid: 0,
  },
  thin: 'width',
  glsl: `float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float finger(vec2 p, vec2 base, vec2 mid, vec2 tip, float rBase, float rTip) {
  float d = sdCapsule(p, base, mid, rBase);
  return smin(d, sdCapsule(p, mid, tip, rTip), 0.035);
}
vec4 shape(vec2 uv0) {
  // The hand is drawn a little inside the quad so its halo fades out before the quad edge.
  vec2 uv = uv0 / 0.78;
  float ph = p_phase * 6.2831853;
  float t = U * 12.5663706 + ph;
  float fan = p_spread * 2.4;
  float wag = p_wave;
  // Palm and wrist stump.
  float d = sdRoundBox(uv - vec2(0.10, -0.17), vec2(0.31, 0.27), 0.11);
  d = smin(d, sdCapsule(uv, vec2(0.10, -0.38), vec2(0.10, -0.66), 0.17), 0.07);
  // Index finger.
  vec2 b1 = vec2(-0.10, 0.05);
  vec2 m1 = vec2(-0.145, 0.38) + vec2((b1.x - 0.10) * fan * 0.55 + wag * 0.4 * sin(t), 0.0);
  vec2 t1 = vec2(-0.165, 0.66) + vec2((b1.x - 0.10) * fan + wag * sin(t + 0.4), 0.0);
  d = smin(d, finger(uv, b1, m1, t1, 0.083, 0.066), 0.035);
  // Middle finger.
  vec2 b2 = vec2(0.053, 0.07);
  vec2 m2 = vec2(0.06, 0.44) + vec2((b2.x - 0.10) * fan * 0.55 + wag * 0.4 * sin(t + 0.8), 0.0);
  vec2 t2 = vec2(0.065, 0.76) + vec2((b2.x - 0.10) * fan + wag * sin(t + 1.2), 0.0);
  d = smin(d, finger(uv, b2, m2, t2, 0.09, 0.071), 0.035);
  // Ring finger.
  vec2 b3 = vec2(0.203, 0.06);
  vec2 m3 = vec2(0.23, 0.40) + vec2((b3.x - 0.10) * fan * 0.55 + wag * 0.4 * sin(t + 1.6), 0.0);
  vec2 t3 = vec2(0.25, 0.68) + vec2((b3.x - 0.10) * fan + wag * sin(t + 2.0), 0.0);
  d = smin(d, finger(uv, b3, m3, t3, 0.086, 0.068), 0.035);
  // Little finger.
  vec2 b4 = vec2(0.335, 0.02);
  vec2 m4 = vec2(0.385, 0.27) + vec2((b4.x - 0.10) * fan * 0.55 + wag * 0.4 * sin(t + 2.4), 0.0);
  vec2 t4 = vec2(0.415, 0.49) + vec2((b4.x - 0.10) * fan + wag * sin(t + 2.8), 0.0);
  d = smin(d, finger(uv, b4, m4, t4, 0.074, 0.058), 0.035);
  // Thumb.
  vec2 b5 = vec2(-0.17, -0.22);
  vec2 m5 = vec2(-0.35, -0.13) + vec2((b5.x - 0.10) * fan * 0.5 + wag * 0.3 * sin(t + 3.2), 0.0);
  vec2 t5 = vec2(-0.47, 0.06) + vec2((b5.x - 0.10) * fan * 1.1 + wag * 0.7 * sin(t + 3.6), 0.0);
  d = smin(d, finger(uv, b5, m5, t5, 0.095, 0.072), 0.04);
  // Flicker bands: strips of the contour blink out in time steps that wrap with the loop.
  float cells = max(p_steps - 1.0, 1.0);
  float cell = mod(floor(U * max(p_steps, 2.0)), cells);
  float strip = floor(uv.x * 6.5 + uv.y * 5.0 + 14.0);
  float f = hash21(vec2(strip + p_phase * 37.0, cell + p_phase * 19.0));
  float thr = 1.02 - 0.56 * p_flicker;
  float cut = smoothstep(thr, thr + 0.14, f);
  float wmul = 1.0 - cut;
  float w = max(p_width, 0.001) * wmul;
  float edge = stroke(d, w * 0.5) * step(0.015, wmul);
  float soft = 1.0 - clamp(p_solid, 0.0, 1.0);
  float outer = max(abs(d) - w * 0.5, 0.0);
  float glowA = soft * p_glow * (halo(outer, 0.24) + 0.55 * halo(max(-d, 0.0), 0.22)) * wmul;
  float a = clamp(edge + glowA * 0.6, 0.0, 1.0);
  vec3 lineCol = mix(c1, c0, smoothstep(-0.70, -0.25, uv.y));
  lineCol = mix(lineCol, c2, smoothstep(0.25, 0.68, uv.y));
  vec3 glowCol = mix(c1, c0, smoothstep(-0.35, 0.45, uv.y));
  float edgeShare = clamp(edge / max(a, 1e-4), 0.0, 1.0);
  float margin = 1.0 - smoothstep(0.86, 0.99, max(abs(uv0.x), abs(uv0.y)));
  return vec4(mix(glowCol, lineCol, edgeShare), a * margin);
}`,
});
