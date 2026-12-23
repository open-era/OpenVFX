// Shapes for shadow.circling-bird-shadows: a banked soaring vulture/raptor shadow and wind-swept dusty ground ripples.
import { defineShape } from '../core/define.ts';

/**
 * A soaring vulture / hawk silhouette cast onto dusty ground, gliding toward +x and banking into its circle.
 * Wide broad thermal wings (wingspan much larger than body length), short hunched head, broad fanned tail,
 * five splayed primary wingtip feathers per wing, and an adjustable penumbra rim.
 * c0 is the bird umbra (secondary), c1 the feathered penumbra rim (accent), c2 sunlit edge contrast (primary).
 */
export const soaringBirdShadow = defineShape({
  name: 'soaring-bird-shadow',
  about: 'A wide-winged banked soaring bird shadow with splayed primary wingtips and an adjustable penumbra.',
  params: { open: 1, flex: 0, bank: 0.22, depth: 1, soft: 0.48 },
  thin: '',
  glsl: `float bSegD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float bSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  if (p_open <= 0.02) return vec4(0.0);
  float sc = max(p_open, 0.02) * 0.88;
  vec2 q = uv / sc;

  // Banking foreshortens the inner wing (-y) slightly and extends the outer wing (+y) into the turn.
  float sideSign = q.y >= 0.0 ? 1.0 : -1.0;
  float bankScale = 1.0 + sideSign * clamp(p_bank, -0.35, 0.35) * 0.18;
  vec2 p = vec2(q.x, abs(q.y) / max(bankScale, 0.78));
  float px = max(PIXEL / max(sc, 0.25), 0.004);

  // Subtle slow thermal glide flex at the outer wrists.
  float spanScale = 1.0 + 0.06 * p_flex;
  float tipSweep = -0.05 * p_flex;

  // Short compact raptor torso and hunched head barely protruding ahead of the wing shoulders.
  float torsoT = clamp((p.x + 0.16) / 0.44, 0.0, 1.0);
  float dTorso = bSegD(p, vec2(-0.16, 0.0), vec2(0.28, 0.0)) - mix(0.095, 0.03, torsoT * torsoT);
  float dHead = length(p - vec2(0.26, 0.0)) - 0.044;
  float dBody = bSmin(dTorso, dHead, 0.026);

  // Short, wide fanned soaring tail along -x.
  float tailT = clamp((-p.x - 0.11) / 0.31, 0.0, 1.0);
  float tailW = mix(0.065, 0.20, tailT * 0.82 + 0.18 * tailT * tailT);
  float dTail = max(max(-0.42 - p.x, p.x + 0.11), p.y - tailW);
  dTail += 0.014 * smoothstep(0.66, 1.0, tailT) * (0.5 + 0.5 * cos(p.y * 28.0));

  // Graceful arched inner wing sweeping forward to the carpal wrist, then curving back along the outer hand.
  vec2 w0 = vec2(0.02, 0.04);
  vec2 w1 = vec2(0.15 + 0.02 * p_flex, 0.35 * spanScale);
  float tIn = clamp((p.y - w0.y) / max(w1.y - w0.y, 0.001), 0.0, 1.0);
  float dInner = bSegD(p, w0, w1) - mix(0.145, 0.135, tIn);

  vec2 w2 = vec2(-0.08 + tipSweep, 0.65 * spanScale);
  float tOut = clamp((p.y - w1.y) / max(w2.y - w1.y, 0.001), 0.0, 1.0);
  float dOuter = bSegD(p, w1, w2) - mix(0.135, 0.075, tOut);

  float dWing = bSmin(dInner, dOuter, 0.07);
  dWing = bSmin(dWing, dBody, 0.05);
  dWing = bSmin(dWing, dTail, 0.042);

  // Five distinct splayed primary pinion feathers fanning gracefully from the swept wingtip.
  float dPinions = 10.0;
  for (int i = 0; i < 5; i++) {
    float frac = float(i) / 4.0;
    vec2 root = mix(vec2(0.05, 0.54 * spanScale), vec2(-0.15 + tipSweep, 0.61 * spanScale), frac);
    float ang = mix(1.02, 2.28, frac) + 0.05 * p_flex;
    float len = mix(0.30, 0.21, frac) * (0.94 + 0.09 * sin(frac * 3.14159));
    vec2 tip = root + vec2(cos(ang), sin(ang)) * len;
    vec2 pa = p - root;
    vec2 ba = tip - root;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
    float fW = mix(0.032, 0.013, h * h);
    float df = length(pa - ba * h) - max(fW, 0.88 * px);
    dPinions = min(dPinions, df);
  }

  float d = bSmin(dWing, dPinions, 0.02) * min(bankScale, 1.0);

  // Adjustable penumbra: solid two-tone shadow in flat themes, feathered umbra + penumbra in soft themes.
  float penW = mix(0.018, 0.11, clamp(p_soft, 0.0, 1.0));
  float depthK = clamp(p_depth, 0.35, 1.75);
  float softMix = smoothstep(0.18, 0.45, EDGE);
  float edgeFade = 1.0 - smoothstep(0.91, 1.0, max(abs(uv.x), abs(uv.y)));

  float umbraCov = fill(d);
  float penCov = fill(d - penW * 0.52);
  float rimOnly = clamp(penCov - umbraCov, 0.0, 1.0);
  float softHalo = softMix * halo(max(d, 0.0), penW * 1.45 + 0.03) * clamp(0.32 + 0.26 * depthK, 0.25, 0.72);

  float umbraA = umbraCov * mix(1.0, clamp(0.84 + 0.14 * depthK, 0.8, 1.0), softMix);
  float rimA = rimOnly * mix(1.0, 0.56, softMix);
  float alpha = max(umbraA, max(rimA, softHalo * edgeFade)) * edgeFade;
  if (alpha <= 0.001) return vec4(0.0);

  // Subtle wing-vane striping inside the umbra; crisp rim accent along the penumbra.
  float vanes = 0.5 + 0.5 * sin(p.y * 22.0 + p.x * 8.0);
  float leadEdge = smoothstep(-0.18, 0.22, q.x);
  vec3 umbraRgb = mix(c0, c2, clamp(vanes * 0.16 * (1.9 - depthK) + leadEdge * 0.12, 0.0, 0.32));
  vec3 penRgb = mix(c1, c2, leadEdge * 0.25);
  vec3 haloRgb = mix(c0, c1, 0.45);

  vec3 bodyRgb = mix(penRgb, umbraRgb, clamp(umbraCov, 0.0, 1.0));
  vec3 inkedRgb = inked(bodyRgb, d - penW * 0.42);
  float solidShare = clamp(max(umbraCov, rimOnly) / max(alpha, 0.0001), 0.0, 1.0);
  vec3 outRgb = mix(haloRgb, inkedRgb, solidShare);
  return vec4(outRgb, alpha);
}`,
});

/**
 * Subtle wind-combed dusty ground ripples and dry sand tracks on the floor beneath the circling shadows:
 * broken, organic curved dust ridges rather than a heavy magic ring, keeping the bird shadows as the star.
 * c0 is sunlit dusty sand (primary), c1 dry grit crests (accent), c2 wind-scoured troughs (secondary).
 */
export const dustGroundRing = defineShape({
  name: 'dust-ground-ring',
  about: 'Broken wind-combed dusty ground ripples and sand tracks beneath circling bird shadows.',
  params: { radius: 0.68, width: 0.075, phase: 0, depth: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  if (p_width <= 0.004) return vec4(0.0);
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float px = max(PIXEL, 0.004);
  float softMix = smoothstep(0.18, 0.45, EDGE);

  // Gentle wind-drift phase (integer multiples of TAU per loop for seamless closure).
  float a1 = a - p_phase;
  float a2 = a - p_phase * 2.0;

  // Scattered wind-combed sand-ripple ridges at 3 staggered radii with wide natural dry-earth gaps.
  float gap1 = 0.5 + 0.5 * sin(a1 * 3.0 + 0.5 * cos(a1 * 2.0));
  float w1 = max(p_width * 0.58 * smoothstep(0.46, 0.88, gap1), 0.0);
  float d1 = abs(r - (p_radius + 0.03 * sin(a1 * 4.0))) - w1;
  if (w1 < 0.75 * px) d1 = 1.0;

  float gap2 = 0.5 + 0.5 * cos(a1 * 2.0 + 1.4);
  float w2 = max(p_width * 0.48 * smoothstep(0.42, 0.86, gap2), 0.0);
  float d2 = abs(r - (p_radius * 0.54 + 0.025 * cos(a1 * 3.0))) - w2;
  if (w2 < 0.75 * px) d2 = 1.0;

  float gap3 = 0.5 + 0.5 * sin(a1 * 4.0 - 0.9);
  float w3 = max(p_width * 0.36 * smoothstep(0.52, 0.9, gap3), 0.0);
  float d3 = abs(r - (p_radius * 0.84 + 0.02 * sin(a2 * 2.0))) - w3;
  if (w3 < 0.75 * px) d3 = 1.0;

  // Fine inner dry-ground ripple near center.
  float gap4 = 0.5 + 0.5 * cos(a1 * 3.0 - 2.2);
  float w4 = max(p_width * 0.34 * smoothstep(0.55, 0.92, gap4), 0.0);
  float d4 = abs(r - (p_radius * 0.28 + 0.015 * sin(a1 * 2.0))) - w4;
  if (w4 < 0.75 * px) d4 = 1.0;

  float d = min(min(d1, d2), min(d3, d4));
  float edgeFade = 1.0 - smoothstep(0.86, 0.98, r);

  // Soft dusty ground wash in soft themes so the dusty patch reads gently without glowing like a portal.
  float body = fillw(d, max(p_width * 1.35, 0.08)) * edgeFade;
  float sandWash = softMix * (1.0 - smoothstep(0.18, 0.92, r)) * (0.14 + 0.08 * sin(r * 16.0 - a1 * 2.0)) * edgeFade;
  float dustHaze = softMix * halo(max(d, 0.0), p_width * 1.15 + 0.03) * 0.34 * edgeFade;

  float bodyA = body * mix(1.0, 0.62, softMix);
  float alpha = max(bodyA, max(dustHaze, sandWash));
  if (alpha <= 0.001) return vec4(0.0);

  // Dusty sand texture: warm sunlit sand (c0), grit ridges (c1), shaded wind troughs (c2).
  float ripples = 0.5 + 0.5 * sin(r * 30.0 + a1 * 3.0);
  float trough = smoothstep(0.52, 0.92, sin(a1 * 3.0 - r * 14.0)) * clamp(p_depth * 0.38, 0.12, 0.52);
  vec3 rgb = mix(c0, c1, ripples * 0.48);
  rgb = mix(rgb, c2, trough);

  float inkD = d * max(1.0, 0.055 / max(p_width * 0.45, 0.01));
  vec3 inkedRgb = inked(rgb, inkD);
  float solidShare = clamp(body / max(alpha, 0.0001), 0.0, 1.0);
  vec3 outRgb = mix(mix(c0, c1, 0.35), inkedRgb, solidShare);
  return vec4(outRgb, alpha);
}`,
});
