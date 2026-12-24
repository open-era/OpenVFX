// Shapes for shadow.shrinking-bird-shadow: a wheeling bird's cast shadow, its rippled sand patch and the gust ring.
import { defineShape } from '../core/define.ts';

/** A bird silhouette seen from above: swept wings with splayed primaries, slim body, small head and fanned tail. */
export const glidingBirdShadow = defineShape({
  name: 'shrinking-bird-shadow',
  about: 'A soaring bird shadow with swept wings, splayed primary feathers, slim body and fanned tail, with adjustable wing flex, bank and penumbra.',
  params: { flex: 0, bank: 0.2, soft: 0.4, shade: 1 },
  thin: '',
  glsl: `float bsSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

float bsMin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float sc = 0.92;
  vec2 q = uv / sc;
  float side = q.y >= 0.0 ? 1.0 : -1.0;
  float bankK = clamp(p_bank, -0.5, 0.5);
  float spanK = max(0.55, 1.0 + side * bankK * 0.34);
  vec2 p = vec2(q.x, q.y / spanK);
  vec2 a = vec2(p.x, abs(p.y));

  // Slim body, small head and a short beak along +x.
  float dBody = bsSeg(a, vec2(-0.18, 0.0), vec2(0.27, 0.0), 0.085, 0.042);
  dBody = bsMin(dBody, length(a - vec2(0.345, 0.0)) - 0.05, 0.03);
  dBody = bsMin(dBody, bsSeg(a, vec2(0.385, 0.0), vec2(0.5, 0.0), 0.022, 0.006), 0.02);

  // Fanned tail behind the body.
  float tailT = clamp((-p.x - 0.13) / 0.45, 0.0, 1.0);
  float tailW = mix(0.062, 0.225, tailT) * (0.92 + 0.08 * sin(tailT * 3.14159));
  float dTail = max(max(-0.585 - p.x, p.x + 0.13), a.y - tailW) - 0.012;

  // Two-segment wing: broad arm, swept hand, flexing and banking in flight.
  float flex = clamp(p_flex, -1.0, 1.0);
  float spanF = 1.0 - 0.07 * abs(flex);
  vec2 sh = vec2(0.09, 0.03);
  vec2 wr = vec2(0.18 - 0.03 * flex, 0.4 * spanF);
  vec2 tp = vec2(-0.03 - 0.085 * flex, 0.85 * spanF);
  float dArm = bsSeg(a, sh, wr, 0.175, 0.13);
  float dHand = bsSeg(a, wr, tp, 0.128, 0.038);
  float dWing = bsMin(dArm, dHand, 0.055);

  // Four splayed primary feathers fanning from the wingtip.
  float dPrim = 10.0;
  for (int i = 0; i < 4; i++) {
    float f = float(i) / 3.0;
    vec2 root = mix(vec2(0.07, 0.69), vec2(-0.05 - 0.085 * flex, 0.81 * spanF), f);
    float ang = mix(0.96, 1.86, f) + 0.06 * flex;
    vec2 tip = root + vec2(cos(ang), sin(ang)) * mix(0.24, 0.16, f) * spanF;
    float w = mix(0.034, 0.016, f);
    dPrim = min(dPrim, bsSeg(a, root, tip, w, max(0.006, w * 0.22)));
  }
  dWing = bsMin(dWing, dPrim, 0.028);

  float d = bsMin(dWing, dBody, 0.05);
  d = bsMin(d, dTail, 0.04);
  float dUv = d * sc * min(1.0, spanK);

  float softMix = smoothstep(0.18, 0.45, EDGE);
  float softK = clamp(p_soft, 0.0, 1.0);
  float penW = mix(0.012, 0.17, softK);
  float cov = fillw(dUv, mix(0.05, 0.16, softK));
  float pen = softMix * halo(max(dUv, 0.0), penW * 1.9 + 0.05) * (0.34 + 0.3 * softK);
  float alpha = max(cov, pen);
  if (alpha <= 0.001) return vec4(0.0);
  float edgeFade = 1.0 - smoothstep(0.9, 1.0, max(abs(uv.x), abs(uv.y)));
  alpha = min(1.0, alpha * edgeFade * clamp(p_shade, 0.35, 1.4));
  if (alpha <= 0.001) return vec4(0.0);

  // Dark umbra (c0) with faint feather accents (c2), softer penumbra in c1 darkened.
  float vanes = 0.5 + 0.5 * sin(a.y * 34.0 - p.x * 9.0);
  float shadeK = clamp(p_shade, 0.35, 1.4);
  vec3 umbra = mix(c0, c2, 0.16 + 0.24 * vanes) * mix(0.42, 0.22, clamp(shadeK - 0.35, 0.0, 1.0));
  vec3 rim = mix(c1, c0, 0.4 + 0.3 * vanes) * 0.62;
  vec3 rgb = mix(rim, umbra, smoothstep(0.0, 0.85, cov));
  rgb = inked(rgb, dUv);
  return vec4(rgb, alpha);
}`,
});

/** A sunlit patch of wind-rippled sand: shaded troughs, bright crests and scattered grit flecks. */
export const rippledSand = defineShape({
  name: 'shrinking-bird-sand',
  about: 'A sunlit patch of wind-rippled sand with scalloped edges, shaded troughs and bright crests.',
  params: { ridges: 8, phase: 0, drift: 0, depth: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float bank = vnoise(uv * 3.1 + vec2(p_phase * 3.7, p_phase * 1.9));
  float ang = atan(uv.y, uv.x);
  float edge = 0.88 + 0.075 * (bank - 0.5) + 0.028 * sin(ang * 3.0 + p_phase * 4.0);
  float border = (length(uv * vec2(1.0, 1.04)) - edge) * 1.05;
  float cov = fillw(border, 0.55);
  if (cov <= 0.001) return vec4(0.0);

  float w = uv.y + 0.075 * sin(3.4 * uv.x + 1.2 * uv.y + p_phase * 5.0)
    + 0.032 * sin(7.3 * uv.x - 3.1 * uv.y - p_phase * 3.0);
  float ridge = 3.141593 * p_ridges * w + p_drift;
  float slope = 0.5 + 0.5 * sin(ridge + 0.6 * sin(ridge));
  float crest = smoothstep(0.55, 1.0, slope);
  float trough = smoothstep(0.42, 0.0, slope);

  float grain = hash21(floor(uv * 150.0) + p_phase * 9.0);
  float fleck = hash21(floor(uv * 43.0) + p_phase * 5.0);

  vec3 sand = c0;
  float dk = clamp(p_depth, 0.0, 1.2);
  sand = mix(sand, c1, trough * (0.22 + 0.36 * dk));
  sand = mix(sand, c2, crest * (0.30 + 0.32 * dk));
  sand = mix(sand, c2, step(0.96, fleck) * 0.65);
  sand = mix(sand, c1, step(grain, 0.05) * 0.3);
  sand *= (0.82 + 0.12 * bank + 0.1 * grain * (0.4 + 0.3 * bank));

  return vec4(inked(sand, border * 3.2), cov);
}`,
});

/** A broken ring of wind-pressed sand ripples spreading across the ground under a wingbeat. */
export const gustRing = defineShape({
  name: 'shrinking-bird-gust',
  about: 'A broken ring of wind-pressed sand ripples spreading across the ground beneath a passing bird.',
  params: { radius: 0.7, width: 0.085, phase: 0, depth: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float w1 = 0.5 + 0.5 * sin(ang * 5.0 + 0.8 * sin(ang * 2.0 + p_phase * 3.0) + p_phase * 4.0);
  float w2 = 0.5 + 0.5 * cos(ang * 3.0 - p_phase * 2.0 + 0.6 * sin(ang * 4.0));
  float r0 = p_radius + 0.028 * sin(ang * 3.0 + p_phase * 3.0) + 0.016 * sin(ang * 6.0 - p_phase * 2.0);
  float r1 = p_radius * 0.66 + 0.02 * sin(ang * 4.0 + p_phase * 2.0);
  float d0 = abs(r - r0) - p_width * (0.25 + 0.75 * smoothstep(0.32, 0.78, w1));
  float d1 = abs(r - r1) - p_width * 0.5 * (0.15 + 0.85 * smoothstep(0.38, 0.8, w2));
  float d = min(d0, d1);
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, r);
  float cov = fillw(d, 0.18) * edgeFade;
  if (cov <= 0.001) return vec4(0.0);
  float crest = smoothstep(-max(p_width, 0.01), 0.0, d);
  vec3 rgb = mix(c1, c0, crest * 0.5) * 0.72;
  rgb = mix(rgb, c2, smoothstep(0.62, 1.0, crest) * 0.55);
  return vec4(rgb, cov * clamp(p_depth + 0.3, 0.0, 1.0));
}`,
});
