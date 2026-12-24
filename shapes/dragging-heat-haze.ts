// Shapes for shadow.dragging-heat-haze: a heat-warped cast shadow on hot ground and the rising heat wake it drags.
import { defineShape } from '../core/define.ts';

/**
 * A long cast shadow lying on sun-baked ground, its trailing edge stretched into wavering fingers and drag streaks.
 * c0 is the dark umbra (secondary), c1 the softer penumbra (primary), c2 the warm air glinting past the tail (accent).
 */
export const draggingShadow = defineShape({
  name: 'dragging-shadow',
  about: 'A long heat-warped cast shadow on hot ground, its trailing edge dragged out into wavering fingers and streaks.',
  params: { soft: 0.55, shade: 0.62, wob: 0.6, phase: 0, drag: 0.72, spread: 0.65 },
  thin: '',
  glsl: `float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float limbD(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(r0, r1, h);
}
vec4 shape(vec2 uv) {
  float ph = p_phase;
  // Hot air bends the cast edge: a slow sideways wobble across the outline.
  vec2 q = uv;
  q.x += p_wob * 0.025 * sin(uv.y * 6.0 + ph * 2.1);
  q.y += p_wob * 0.04 * sin(uv.x * 5.2 - ph * 1.7 + 0.8);

  // Leading mass: a long, uneven cast shadow body stretched along the path.
  vec2 c = vec2(0.24, 0.0);
  vec2 r = vec2(0.46, 0.42);
  float d = (length((q - c) / r) - 1.0) * min(r.x, r.y);
  float n = fbm(q * 2.6 + vec2(ph * 0.21, 1.7)) - 0.5;
  d += n * 0.16 * (0.5 + 0.5 * abs(q.x));
  d += 0.03 * sin(q.x * 8.0 + q.y * 5.0 + ph * 0.8 + n * 3.0);

  // Trailing edge dragged out behind the body into four long wavering fingers.
  float L = clamp(p_drag, 0.0, 1.0);
  float sp = clamp(p_spread, 0.0, 1.0);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float u = (fi + 0.5) / 4.0;
    float y0 = mix(-0.32, 0.32, u) * (0.62 + 0.38 * sp);
    float y1 = y0 * (0.7 + 0.55 * sp) + 0.06 * sin(fi * 2.3 + 0.4);
    float lenF = (0.32 + 0.42 * L) * (0.8 + 0.2 * sin(fi * 1.7 + 0.9 + ph * 0.2));
    float r0 = 0.14 * (0.72 + 0.28 * sin(fi * 1.1 + 0.5));
    vec2 a = vec2(0.06, y0);
    vec2 b = vec2(0.06 - lenF, y1);
    vec2 fq = vec2(q.x, q.y - 0.07 * sin(q.x * 5.2 + fi * 1.4 + ph * 0.55));
    d = smin(d, limbD(fq, a, b, r0, 0.022), 0.055);
  }
  // Two thin streaks peel off behind, like a shadow smeared by the drag.
  vec2 sq = vec2(q.x, q.y - 0.09 * sin(q.x * 4.6 + ph * 0.4 + 1.1));
  d = smin(d, limbD(sq, vec2(-0.02, 0.2), vec2(-0.62 - 0.1 * L, 0.34 * sp + 0.05 * sin(ph)), 0.05, 0.009), 0.045);
  d = smin(d, limbD(sq, vec2(-0.02, -0.21), vec2(-0.58 - 0.12 * L, -0.38 * sp + 0.05 * sin(ph + 1.7)), 0.045, 0.009), 0.045);

  // Umbra and penumbra: crisp two-tone bands in flat styles, feathered air in soft ones.
  float softMix = smoothstep(0.18, 0.45, EDGE);
  float pen = mix(0.03, 0.2, clamp(p_soft, 0.0, 1.0));
  float outer = mix(fill(d - pen * 0.55), 1.0 - smoothstep(-pen * 0.9, pen * 1.25, d), softMix);
  float inner = mix(fill(d), 1.0 - smoothstep(-pen * 0.55, pen * 0.35, d), softMix);
  if (outer <= 0.002) return vec4(0.0);

  float shade = clamp(p_shade, 0.0, 1.0);
  vec3 umb = c0 * mix(0.54, 0.22, shade);
  vec3 penC = mix(mix(c0, c1, 0.55), c2, 0.3) * mix(0.76, 0.48, shade);
  vec3 rgb = mix(penC, umb, clamp(inner / max(outer, 1e-4), 0.0, 1.0));
  float band = clamp(outer - inner, 0.0, 1.0);
  float tail = 1.0 - smoothstep(-0.82, 0.3, uv.x);
  rgb = mix(rgb, c2, band * (0.28 + 0.46 * tail) * (0.6 + 0.4 * softMix));
  rgb = inked(rgb, d - pen * 0.55);
  float alpha = outer * mix(1.0, 0.94, softMix);
  alpha *= 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  return vec4(rgb, alpha);
}`,
});

/**
 * Rising wavy heat currents and shimmering ripples dragged through hot air behind a moving shadow.
 * c0 dense warm base (secondary), c1 bright shimmer (primary), c2 hot crest (accent).
 */
export const heatWake = defineShape({
  name: 'heat-wake',
  about: 'Rising wavy heat currents and shimmering ripples dragged through hot air behind a moving shadow.',
  params: { phase: 0, ripple: 0.55, thick: 0.5, lean: 0.4 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase;
  float softMix = smoothstep(0.18, 0.45, EDGE);
  float h = clamp((uv.y + 1.0) * 0.5, 0.0, 1.0);
  float amp = p_ripple;
  float thick = p_thick;
  float envSoft = smoothstep(0.0, 0.1, h) * (1.0 - smoothstep(0.58, 0.98, h));
  float envFlat = step(0.05, h) * step(h, 0.92);
  float env = mix(envFlat, envSoft, softMix);
  // Dragged backwards: the strands bend and lean away from the shadow as they lift.
  float lean = p_lean * h * h;
  float body = 0.0;
  float crest = 0.0;
  float softA = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float base = mix(-0.42, 0.42, (fi + 0.5) / 5.0);
    float wav = (0.07 + 0.13 * amp) * sin(h * (5.0 + fi * 0.8) + ph * (1.4 + 0.35 * fi) + fi * 1.9) * (0.35 + 0.65 * h);
    float xc = base * (0.55 + 0.45 * h) + wav - lean + 0.07;
    float w = (0.045 + 0.05 * thick) * (0.4 + 0.6 * (1.0 - h)) * (0.72 + 0.28 * sin(fi * 1.9 + 0.6));
    float dx = abs(uv.x - xc) - w;
    body = max(body, fillw(dx, 0.35));
    crest = max(crest, fillw(dx + w * 0.55, 0.12));
    softA = max(softA, halo(max(dx, 0.0), 0.12 + w * 2.4));
  }
  body *= env;
  crest *= env;
  // Soft horizontal shimmer rippling through the dragged air (soft styles only).
  float rip = 0.5 + 0.5 * sin(uv.y * (11.0 + 5.0 * amp) + ph * 2.2 + sin(uv.x * 3.5 - ph) * 1.5);
  float ripBand = softMix * smoothstep(0.66, 0.95, rip) * env * 0.6;
  float cov = max(body, ripBand);
  float glowA = softMix * softA * env * (0.3 + 0.28 * thick);
  float alpha = max(cov, glowA);
  if (alpha <= 0.002) return vec4(0.0);
  // c0 dense warm base, c1 brightest shimmer, c2 hot crest.
  vec3 rgb = mix(c0, c1, clamp(0.25 + 0.6 * crest + 0.5 * ripBand, 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(crest * 0.85 + ripBand * 0.3, 0.0, 1.0));
  alpha *= 1.0 - smoothstep(0.8, 0.99, max(abs(uv.x), abs(uv.y)));
  return vec4(rgb, alpha);
}`,
});
