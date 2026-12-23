// Seamless looping flame flare shape: a surging central plume with outward-fanning flare wings and licking tips.
// Uses only periodic functions of U (0..1) and PLAY (fixed per play) so loops close with zero seam.
// Coloured strictly from c0 (primary), c1 (core) and c2 (secondary); never writes fixed colours.
import { defineShape } from '../core/define.ts';

export const flameFlare = defineShape({
  name: 'flame-flare',
  about:
    'A surging flame flare with outward-fanning fire wings, breaking tips and a hot glowing core. ' +
    'c0 is the main flame body, c1 the incandescent core, and c2 the deeper outer rim and tips.',
  params: {
    /** Overall height and scale of the flame flare inside the quad, 0..1. Animate to 0 on stop. */
    tall: 1,
    /** Horizontal width of the flare plume and wings in uv space. */
    spread: 0.85,
    /** Sideways wind lean in uv space (positive bends right). */
    wind: 0.15,
    /** Horizontal anchor of the flare base in uv space. */
    anchor: 0,
    /** Surge and flicker liveliness, 0.2..2. */
    pulse: 1,
    /** Soft outer bloom strength on soft themes, 0..1.5. */
    bloom: 1,
    /** Constant per-play phase offset, 0..1. */
    phase: 0,
  },
  glsl: `float sminFlare(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// Seamless periodic rising turbulence wrapped over U in 0..1.
float flareNoise(vec2 q, float u, float ph) {
  float t1 = fract(u);
  float t2 = fract(u + 0.5);
  float w1 = 0.5 - 0.5 * cos(6.2831853 * t1);
  float w2 = 1.0 - w1;
  float seed = fract(ph * 1.91 + PLAY * 0.73) * 19.0;
  float n1 = fbm(vec2(q.x * 2.6, q.y * 2.4 - t1 * 3.6) + vec2(seed, 2.3));
  float n2 = fbm(vec2(q.x * 2.6, q.y * 2.4 - t2 * 3.6) + vec2(seed + 6.7, 11.9));
  return n1 * w1 + n2 * w2;
}

// Continuous signed distance to a flaring teardrop tongue with optional outward wing lean.
float flareTongueSdf(vec2 uv, float ox, float hMax, float halfW, float fanLean, float ph, float wind, float pls) {
  float base = -0.56;
  float h = clamp((uv.y - base) / max(hMax, 0.05), 0.0, 1.35);
  float lean = (wind * 0.44 + fanLean) * h * (0.45 + 0.55 * h);
  float sway = pls * (
    0.058 * sin(6.2831853 * U - h * 5.2 + ph) +
    0.030 * sin(12.5663706 * U - h * 9.6 + ph * 1.6)
  ) * smoothstep(0.0, 0.32, h);
  float xOff = uv.x - ox - lean - sway;
  float rx = max(halfW, 0.022);
  float capR = min(rx * 0.78, hMax * 0.34);
  float yCap = base + capR;
  float qx = abs(xOff) / rx;
  if (uv.y < yCap) {
    float dy = (yCap - uv.y) / max(capR, 0.02);
    return (length(vec2(qx, dy)) - 1.0) * rx;
  }
  float hu = clamp((uv.y - yCap) / max(hMax - capR, 0.04), 0.0, 1.25);
  float profile = pow(clamp(1.0 - hu, 0.0, 1.0), 0.68);
  return max((qx - profile) * rx, uv.y - (base + hMax));
}

vec4 shape(vec2 uv) {
  if (p_tall <= 0.02) return vec4(0.0);
  float pls = p_pulse;
  float hScale = clamp(p_tall, 0.0, 1.12);
  float wSink = sqrt(clamp(hScale, 0.0, 1.0));
  float sp = clamp(p_spread, 0.25, 1.1) * wSink * 0.8;
  float ph = (p_phase + PLAY) * 6.2831853;
  vec2 p = vec2(uv.x - p_anchor, uv.y);

  // Rhythmic flare surge over the loop: swells high and fans wide into a dramatic flare, then breathes lower.
  float uWave = 6.2831853 * fract(U + p_phase);
  float surgeRaw = 0.5 + 0.42 * sin(uWave - 0.5) + 0.16 * sin(uWave * 2.0 + 0.8);
  float surge = clamp(surgeRaw, 0.0, 1.0);
  float flareBoost = 0.82 + 0.34 * clamp(pls, 0.2, 2.0) * (surge - 0.35);
  float wingFan = (0.24 + 0.13 * clamp(pls, 0.2, 2.0) * surge) * sp;

  // Five flaring tongues sized with generous headroom inside [-1, 1] so soft bloom never clips the quad border.
  float hMid = clamp(0.96 * hScale * flareBoost, 0.2, 1.12);
  float hL = clamp(0.74 * hScale * (0.86 + 0.22 * pls * surge + 0.07 * pls * sin(uWave + 1.8)), 0.15, 0.96);
  float hR = clamp(0.76 * hScale * (0.86 + 0.22 * pls * surge + 0.07 * pls * sin(uWave + 3.9)), 0.15, 0.98);
  float hOutL = clamp(0.47 * hScale * (0.85 + 0.2 * pls * surge + 0.08 * pls * sin(uWave + 2.6)), 0.1, 0.7);
  float hOutR = clamp(0.49 * hScale * (0.85 + 0.2 * pls * surge + 0.08 * pls * sin(uWave + 5.1)), 0.1, 0.72);

  float dMid = flareTongueSdf(p, 0.0, hMid, 0.32 * sp * (0.92 + 0.14 * surge), 0.0, ph, p_wind, pls);
  float dL = flareTongueSdf(p, -0.19 * sp, hL, 0.22 * sp, -wingFan, ph + 1.9, p_wind * 0.92, pls * 1.1);
  float dR = flareTongueSdf(p, 0.19 * sp, hR, 0.22 * sp, wingFan, ph + 4.0, p_wind * 1.06, pls * 1.1);
  float dOutL = flareTongueSdf(p, -0.28 * sp, hOutL, 0.16 * sp, -wingFan * 1.4, ph + 3.1, p_wind * 0.85, pls * 1.2);
  float dOutR = flareTongueSdf(p, 0.28 * sp, hOutR, 0.16 * sp, wingFan * 1.4, ph + 5.4, p_wind * 1.12, pls * 1.2);

  float dWings = sminFlare(sminFlare(dL, dR, 0.07 * wSink), sminFlare(dOutL, dOutR, 0.06 * wSink), 0.07 * wSink);
  float d = sminFlare(dMid, dWings, 0.095 * wSink);

  // Rising periodic turbulence carves dynamic flame notches into the upper flare; calmer in flat themes so ink edges stay clean.
  float hNorm = clamp((p.y + 0.56) / max(1.04 * hScale, 0.1), 0.0, 1.25);
  float turb = flareNoise(vec2((p.x - p_wind * hNorm * hNorm * 0.36) / max(sp * 0.85, 0.22), hNorm), U, p_phase);
  float edgeScale = mix(0.72, 1.0, smoothstep(0.05, 0.35, EDGE));
  float lick = (turb - 0.47) * (0.078 + 0.105 * pls) * edgeScale * smoothstep(0.16, 0.86, hNorm) * wSink;
  d -= lick;

  // Three staggered flaring crests breaking upward and outward off the tips.
  for (int i = 0; i < 3; i += 1) {
    float fi = float(i);
    float wu = fract(U + p_phase + fi * 0.3333);
    float wh = (0.68 + 0.38 * wu) * hScale * (0.94 + 0.08 * flareBoost);
    float side = (i == 0 ? 0.0 : (i == 1 ? -1.0 : 1.0));
    float wx = side * (0.12 + 0.15 * wu) * sp + 0.04 * sp * sin(6.2831853 * wu * 1.5 + ph + fi * 2.2) + p_wind * wh * 0.34;
    float wr = (0.076 * sin(3.14159265 * wu)) * sqrt(max(sp, 0.05)) * clamp(pls, 0.35, 1.35) * hScale;
    float dw = length(vec2((p.x - wx) * 1.25, p.y - (-0.56 + wh))) - max(wr, 0.001);
    if (wr > 0.015) d = sminFlare(d, dw, 0.04 * wSink);
  }

  // Hot incandescent flare heart near the base and central spine.
  float dCore = flareTongueSdf(p, 0.0, 0.54 * hScale * flareBoost, 0.18 * sp * (0.92 + 0.12 * surge), 0.0, ph + 0.5, p_wind * 0.5, pls * 0.65);
  dCore -= (turb - 0.5) * 0.048 * smoothstep(0.1, 0.72, hNorm) * wSink;

  // Theme-adaptive colour bands: crisp cel-shaded steps when EDGE < 0.2, smooth luminous blends when soft.
  float bodyMask = fill(d);
  float softBlend = clamp(EDGE * 1.4, 0.0, 1.0);
  float tipMix = smoothstep(0.34, 0.88, hNorm);
  float rimMix = smoothstep(-0.16 * max(sp, 0.1), -0.02, d);
  float coreBand = mix(step(dCore, 0.0), (1.0 - smoothstep(-0.07, 0.05, dCore)), softBlend);
  float outerBand = mix(step(0.4, max(tipMix, rimMix * 0.85)), clamp(max(tipMix * 0.92, rimMix * 0.74), 0.0, 1.0), softBlend);

  vec3 rgb = mix(c0, c2, outerBand);
  rgb = mix(rgb, c1, coreBand);

  // Soft outer glow fades smoothly before the quad border so it never clips at uv = ±1.
  float borderFade = (1.0 - smoothstep(0.78, 1.0, max(abs(uv.x), abs(uv.y))));
  float softHalo = smoothstep(0.18, 0.42, EDGE) * 0.48 * p_bloom * halo(max(d, 0.0), 0.2) * borderFade;
  float a = max(bodyMask, softHalo);
  return vec4(inked(rgb, d), a);
}`,
});
