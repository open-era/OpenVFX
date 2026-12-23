// Custom shapes for impact.snap-kick-whip-glow: directional snap flash, sonic air-crack waves, and grounded dojo mat.
// All GLSL converts cleanly to WGSL (bounded loops <= 8, finite math, pure role colours).
import { defineShape } from '../core/define.ts';

/**
 * A crisp directional 4-point martial-arts snap star and tight air-pop ring at the top apex of the kick.
 * c0 is snap body (primary), c1 hot core (core), c2 outer sonic rim (accent).
 */
export const snapCrack = defineShape({
  name: 'impact-snap-crack',
  about: 'A razor-sharp asymmetric snap flash with a tight sonic ring popping at the apex of a whip kick.',
  thin: '',
  params: {
    open: 1,
    ringR: 0.55,
    ringW: 0.09,
    glow: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float sc = clamp(p_open, 0.0, 1.2);
  float live = step(mix(0.02, 0.16, hard), sc);

  // Asymmetric 4-point snap star: elongated along the kick tangent (+x) with sharp cross-fins.
  vec2 q = uv / max(0.001, sc);
  float r = length(q);
  float ax = abs(q.x);
  float ay = abs(q.y);
  float dStar = max(min(ax * 1.45 + ay * 5.2, ay * 1.85 + ax * 4.6) - 0.78, r - 0.82) * sc;
  float starA = fill(dStar * 2.0) * live * mix(clamp(sc, 0.0, 1.0), 1.0, hard);
  float starCore = fill((dStar + 0.06 * sc) * 2.2) * live;

  // Tight expanding sonic pop ring centered on the snap point (bold & vivid in flat themes!).
  float rUv = length(uv);
  float wEff = max(PIXEL * 0.95, p_ringW * (1.0 + 0.5 * hard) * mix(1.0, clamp(sc, 0.0, 1.0), hard));
  float dRing = abs(rUv - p_ringR) - wEff * 0.5;
  float ringLive = live * step(0.012, p_ringW);
  float ringA = fill(dRing * 2.4) * ringLive * mix(clamp(sc * 0.9, 0.0, 1.0), 1.0, hard);

  float bodyA = max(starA, ringA);
  vec3 starRgb = mix(c0, c1, clamp(starCore * 0.85 + (1.0 - smoothstep(0.0, 0.45, r)) * 0.5, 0.0, 0.95));
  vec3 ringRgb = mix(c2, c1, 0.48);
  vec3 bodyRgb = starA >= ringA ? starRgb : ringRgb;
  float dMin = min(dStar, dRing);
  float inkScale = starA >= ringA ? 1.5 : max(2.2, 0.16 / max(wEff, 0.02));
  bodyRgb = inked(bodyRgb, dMin * inkScale);

  float softHalo = EDGE * (halo(max(dStar, 0.0), 0.24) * 0.65 + halo(max(dRing, 0.0), 0.14) * 0.5) * clamp(sc * p_glow, 0.0, 1.0) * live;
  vec3 haloRgb = mix(c0, c2, 0.45);

  float a = bodyA + softHalo * (1.0 - bodyA);
  vec3 rgb = (bodyRgb * bodyA + haloRgb * softHalo * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * Twin directional sonic air-crack wave arcs radiating forward from the snap apex along +x.
 * c0 is wave body (accent), c1 bright leading crest (primary), c2 deep trailing wash (secondary).
 */
export const airCrackWave = defineShape({
  name: 'impact-air-crack-wave',
  about: 'Twin curved sonic air-crack wave arcs expanding forward from the top of a snap kick.',
  thin: '',
  params: {
    radius: 0.45,
    width: 0.075,
    strength: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float str = clamp(p_strength, 0.0, 1.4);
  float live = step(mix(0.02, 0.2, hard), str) * step(0.008, p_width);

  // Forward-facing crescent fan centred slightly behind the origin so the waves bow forward along +x.
  vec2 p = uv + vec2(0.28, 0.0);
  float r = length(p);
  float ang = atan(p.y, p.x);
  float cone = (1.0 - smoothstep(0.38, 1.15, abs(ang)));

  float w1 = max(PIXEL * 0.95, p_width * (1.0 + 0.6 * hard) * cone * mix(1.0, clamp(str, 0.0, 1.0), hard));
  float w2 = max(PIXEL * 0.8, p_width * (0.68 + 0.45 * hard) * cone * mix(1.0, clamp(str, 0.0, 1.0), hard));
  float d1 = abs(r - p_radius) - w1 * 0.5;
  float d2 = abs(r - p_radius * 0.72) - w2 * 0.5;

  float onCone = step(0.18, cone) * live;
  float a1 = fill(d1 * 2.5) * onCone * mix(clamp(str, 0.0, 1.0), 1.0, hard);
  float a2 = fill(d2 * 2.5) * onCone * mix(clamp(str * 0.72, 0.0, 0.85), 1.0, hard);
  float bodyA = max(a1, a2);

  float softHalo = EDGE * (halo(max(d1, 0.0), 0.14) * 0.55 + halo(max(d2, 0.0), 0.1) * 0.35) * cone * clamp(str, 0.0, 1.0) * live;
  vec3 col = a1 >= a2 ? mix(c0, c1, 0.45) : mix(c2, c0, 0.25);
  float dMin = min(d1, d2);
  col = inked(col, dMin * max(2.2, 0.16 / max(w1, 0.02)));

  float a = bodyA + softHalo * (1.0 - bodyA);
  vec3 rgb = (col * bodyA + mix(c0, c2, 0.4) * softHalo * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * Grounded training-mat floor strip beneath the kick with tatami seam lines, pivot mark, and reflected arc glow.
 * c0 is mat body (secondary), c1 pivot stance ring & border seams (accent), c2 sweeping reflected light (primary).
 */
export const dojoMat = defineShape({
  name: 'impact-dojo-mat',
  about: 'A grounded martial-arts training mat strip with tatami seams, pivot stance mark and reflected arc glow.',
  thin: '',
  params: {
    hw: 1.7,
    hh: 0.34,
    halfW: 1.45,
    thick: 0.11,
    pivotX: -0.78,
    glowX: 0,
    glowAmt: 0.6,
    open: 1,
  },
  glsl: `float matSdf(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_hw, uv.y * p_hh);
  float sc = clamp(p_open, 0.001, 1.0);
  vec2 b = vec2(p_halfW * (0.4 + 0.6 * sc), max(0.01, p_thick * sc));
  float d = matSdf(p, b, min(b.y * 0.45, 0.05));
  float bodyA = fill(d * 2.2) * step(0.14, p_open);

  float yN = clamp(p.y / max(b.y, 0.01), -1.0, 1.0);
  float topEdge = smoothstep(0.25, 0.85, yN);
  // Subtle tatami mat panel seams along x.
  float seams = (1.0 - smoothstep(0.006, 0.03, abs(fract((p.x + 1.5) * 1.15) - 0.5))) * 0.5;
  // Stance pivot pressure mark where the standing foot anchors the kick.
  float pivotMark = exp(-pow(abs((p.x - p_pivotX) * 4.2), 2.0)) * smoothstep(-0.3, 0.8, yN);

  vec3 matRgb = c0 * mix(0.54, 0.88, topEdge);
  matRgb = mix(matRgb, c1, clamp(seams * 0.42 + pivotMark * 0.65 + smoothstep(0.72, 0.96, yN) * 0.26, 0.0, 0.78));

  // Reflected light pool sweeping across the mat directly beneath the glowing whip arc.
  float pool = exp(-pow(abs((p.x - p_glowX) * 1.45), 2.0)) * clamp(p_glowAmt, 0.0, 1.4);
  matRgb = mix(matRgb, c2, clamp(pool * (0.38 + 0.52 * topEdge), 0.0, 0.82));

  vec3 solidRgb = inked(matRgb, d * 1.6);
  float softHalo = EDGE * halo(max(d, 0.0), 0.14) * clamp(0.18 + 0.48 * pool, 0.08, 0.72) * step(0.14, p_open);
  float a = bodyA + softHalo * (1.0 - bodyA);
  vec3 rgb = (solidRgb * bodyA + mix(c1, c2, 0.5) * softHalo * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
