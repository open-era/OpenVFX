// Seamless looping flame tongues for a standing fire (torch, brazier, campfire).
// Uses only periodic functions of U (0..1 per loop) and PLAY (fixed per play), never T or SEED, so every
// loop joins with zero seam. Coloured purely from c0 (primary), c1 (core) and c2 (secondary).
import { defineShape } from '../core/define.ts';

export const fireTongue = defineShape({
  name: 'fire-tongue',
  about:
    'Overlapping tongues of flame rising from a rounded hot base, narrowing and breaking off at the tips. ' +
    'c0 is the main flame colour, c1 the hot core at the bottom, and c2 the deeper shade along the outer rim and tips.',
  params: {
    /** Overall height of the flame inside the quad, 0..1. Animate to 0 on stop so the fire sinks into the base. */
    tall: 1,
    /** Horizontal spread of the base and flanking tongues, in uv space. */
    spread: 0.85,
    /** Sideways lean from wind in uv space (positive bends right). */
    wind: 0.12,
    /** Horizontal anchor of the flame base in uv space, used to keep wind-bent flames inside the quad. */
    anchor: 0,
    /** How lively the tongues lick and sway, 0..2. */
    flicker: 1,
    /** Strength of the soft outer halo on glowing themes, 0..2. */
    bloom: 1,
    /** Constant per-play phase offset, 0..1. */
    phase: 0,
  },
  glsl: `float sminFire(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// Seamless periodic rising turbulence: two crossfaded scrolling fbm taps wrapped over U in 0..1.
float fireNoise(vec2 q, float u, float ph) {
  float t1 = fract(u);
  float t2 = fract(u + 0.5);
  float w1 = 0.5 - 0.5 * cos(6.2831853 * t1);
  float w2 = 1.0 - w1;
  float seed = fract(ph * 1.73 + PLAY * 0.89) * 23.0;
  float n1 = fbm(vec2(q.x * 2.5, q.y * 2.3 - t1 * 3.2) + vec2(seed, 1.7));
  float n2 = fbm(vec2(q.x * 2.5, q.y * 2.3 - t2 * 3.2) + vec2(seed + 7.1, 13.3));
  return n1 * w1 + n2 * w2;
}

// Continuous signed distance to one rising teardrop tongue with a smooth rounded bottom near y = -0.82.
float tongueSdf(vec2 uv, float ox, float hMax, float halfW, float ph, float wind, float flk) {
  float base = -0.82;
  float h = clamp((uv.y - base) / max(hMax, 0.05), 0.0, 1.35);
  float lean = wind * h * h * 0.62;
  float sway = flk * (
    0.095 * sin(6.2831853 * U - h * 5.0 + ph) +
    0.042 * sin(12.5663706 * U - h * 9.0 + ph * 1.7)
  ) * smoothstep(0.0, 0.34, h);
  float xOff = uv.x - ox - lean - sway;
  float rx = max(halfW, 0.03);
  float capR = min(rx * 0.72, hMax * 0.32);
  float yCap = base + capR;
  float qx = abs(xOff) / rx;
  if (uv.y < yCap) {
    float dy = (yCap - uv.y) / max(capR, 0.02);
    // Uses the same rx scale as above yCap so d has zero discontinuity across y = yCap.
    return (length(vec2(qx, dy)) - 1.0) * rx;
  }
  float hu = clamp((uv.y - yCap) / max(hMax - capR, 0.04), 0.0, 1.25);
  float profile = pow(clamp(1.0 - hu, 0.0, 1.0), 0.72);
  return max((qx - profile) * rx, uv.y - (base + hMax));
}

vec4 shape(vec2 uv) {
  if (p_tall <= 0.02) return vec4(0.0);
  float flk = p_flicker;
  float hScale = clamp(p_tall, 0.0, 1.15);
  // Narrow the base smoothly as tall -> 0 so the flame sinks into a shrinking coal rather than a flat bar.
  float wSink = sqrt(clamp(hScale, 0.0, 1.0));
  float sp = clamp(p_spread, 0.25, 1.25) * wSink;
  float ph = (p_phase + PLAY) * 6.2831853;
  vec2 p = vec2(uv.x - p_anchor, uv.y);

  // Three overlapping tongues dancing out of phase: tall centre, distinct left and right licking tongues.
  float hMid = (1.36 + 0.12 * flk * sin(6.2831853 * U + ph)) * hScale;
  float hLeft = (1.02 + 0.14 * flk * sin(6.2831853 * U + ph + 2.1)) * hScale;
  float hRight = (1.08 + 0.14 * flk * sin(6.2831853 * U + ph + 4.2)) * hScale;

  float dMid = tongueSdf(p, 0.0, hMid, 0.36 * sp, ph, p_wind, flk);
  float dLeft = tongueSdf(p, -0.25 * sp, hLeft, 0.25 * sp, ph + 2.1, p_wind * 0.9, flk * 1.15);
  float dRight = tongueSdf(p, 0.26 * sp, hRight, 0.25 * sp, ph + 4.2, p_wind * 1.08, flk * 1.15);

  float d = sminFire(dMid, sminFire(dLeft, dRight, 0.1 * wSink), 0.12 * wSink);

  // Rising periodic turbulence carves licking notches and narrows the upper tips.
  float hNorm = clamp((p.y + 0.82) / max(1.42 * hScale, 0.1), 0.0, 1.25);
  float turb = fireNoise(vec2((p.x - p_wind * hNorm * hNorm * 0.45) / max(sp * 0.8, 0.25), hNorm), U, p_phase);
  float lick = (turb - 0.47) * (0.12 + 0.18 * flk) * smoothstep(0.16, 0.88, hNorm) * wSink;
  d -= lick;

  // Two staggered rising flame tips breaking off cleanly near the top each loop.
  for (int i = 0; i < 2; i += 1) {
    float off = float(i) * 0.5;
    float wu = fract(U + p_phase + off);
    float wh = (0.98 + 0.56 * wu) * hScale;
    float wLean = p_wind * (wh * 0.44);
    float wx = (i == 0 ? 0.1 : -0.09) * sp * sin(6.2831853 * wu * 1.5 + ph + off * 4.0) + wLean;
    float wr = (0.1 * sin(3.14159265 * wu)) * sqrt(max(sp, 0.05)) * clamp(flk, 0.3, 1.4) * hScale;
    float dw = length(vec2((p.x - wx) * 1.35, p.y - (-0.82 + wh))) - max(wr, 0.001);
    if (wr > 0.015) d = sminFire(d, dw, 0.045 * wSink);
  }

  // Inner hot core anchored at the rounded base of the flame.
  float dCore = tongueSdf(p, 0.0, 0.74 * hScale, 0.21 * sp, ph + 0.6, p_wind * 0.55, flk * 0.65);
  dCore -= (turb - 0.5) * 0.07 * smoothstep(0.12, 0.7, hNorm) * wSink;

  // Colour bands: deeper shade (c2) along outer rim and upper tips, main colour (c0) in the body, hot core (c1) low inside.
  float bodyMask = fill(d);
  float tipMix = smoothstep(0.32, 0.88, hNorm);
  float rimMix = smoothstep(-0.18 * max(sp, 0.1), -0.02, d);
  float coreBand = mix(step(dCore, 0.0), (1.0 - smoothstep(-0.08, 0.06, dCore)), clamp(EDGE * 1.4, 0.0, 1.0));
  float outerBand = mix(step(0.42, max(tipMix, rimMix * 0.85)), clamp(max(tipMix * 0.92, rimMix * 0.72), 0.0, 1.0), clamp(EDGE * 1.4, 0.0, 1.0));

  vec3 rgb = mix(c0, c2, outerBand);
  rgb = mix(rgb, c1, coreBand);

  // Soft outer glow halo on glowing themes only; flat/pixel themes stay crisp with zero dithering.
  float glowA = EDGE * 0.55 * p_bloom * halo(max(d, 0.0), 0.22);
  float alpha = max(bodyMask, glowA);
  vec3 haloRgb = mix(c0, c2, tipMix);
  vec3 finalRgb = mix(haloRgb, inked(rgb, d), bodyMask);
  return vec4(finalRgb, alpha);
}`,
});
