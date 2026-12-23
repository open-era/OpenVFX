// Shapes for ambient.rental-car-key-handoff: a diagonal-striped travel service counter with a breathing warm
// under-lip light band, plus a small resting key fob with a blinking indicator LED.
import { defineShape } from '../core/define.ts';

/**
 * A travel service counter front panel (`space: 'view'`): padded inside -1..1 so glow never clips.
 * Features a top counter ledge (`c2`), diagonal stripes across the fascia (`c0` alternating with `c2`),
 * and a thin breathing under-lip warm light band washing down over the stripes (`c1`).
 */
export const stripedCounter = defineShape({
  name: 'striped-counter',
  about:
    'A diagonal-striped service counter with a breathing under-lip glow band: c0 diagonal stripes, ' +
    'c1 under-counter breathing light band and spill, c2 counter body and top ledge. Pass solid: 1 on flat themes.',
  params: {
    /** Width of each diagonal stripe in uv units (0.1..0.45). */
    stripe: 0.22,
    /** Diagonal slant of the stripes (-0.9..0.9). */
    slant: 0.55,
    /** Strength and downward reach of the breathing under-counter warm light band (0.2..1.5). */
    glow: 0.85,
    /** Depth of the 2 s breathing modulation (0.15..1.5). */
    breath: 0.8,
    /** 1 enables periodic breathing over U; 0 holds steady (for opening intro). */
    live: 1,
    /** 1 draws crisp opaque flat-style counter; 0 draws soft glowing ambient light. */
    solid: 0,
  },
  glsl: `
float rcSdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 rcOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float G = clamp(p_glow, 0.15, 1.6);
  float BR = clamp(p_breath, 0.0, 1.6);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));

  // Smooth periodic breath: quiet at u=0 and u=1, rich warm glow peaking at u=0.5 for exact seamless loops.
  float wave = p_live > 0.5 ? (0.5 - 0.5 * cos(U * TURN)) : 0.12;
  float pulseVal = clamp(0.28 + 0.92 * BR * wave, 0.18, 1.55);

  // Main counter body (padded inside +-0.76) + slightly overhanging top countertop lip.
  float dBody = rcSdBox(uv - vec2(0.0, -0.05), vec2(0.68, 0.50), 0.04);
  float dLip = rcSdBox(uv - vec2(0.0, 0.49), vec2(0.74, 0.11), 0.035);
  float dAll = min(dBody, dLip);
  float inBody = fill(dBody);
  float inLip = fill(dLip);

  // 1. Base worn service counter fascia & countertop ledge in c2.
  float baseA = max(fill(dAll), (1.0 - S) * EDGE * 0.45 * halo(max(dAll, 0.0), 0.10 * G) * edgeFade);
  vec4 col = vec4(c2, clamp(baseA * mix(0.88, 1.0, S), 0.0, 1.0));

  // 2. Diagonal stripes along the lower front fascia in c0.
  float stPeriod = max(0.10, p_stripe);
  float coord = uv.x + uv.y * p_slant;
  float phase = fract(coord / stPeriod);
  float stripeDist = abs(phase - 0.5) * stPeriod - stPeriod * 0.23;
  float inFascia = inBody * step(uv.y, 0.34);
  float stripeMask = fillw(stripeDist, stPeriod * 0.35) * inFascia;
  // Subtle overhead tube sheen across the top of the stripes.
  float sheen = 0.78 + 0.22 * smoothstep(-0.55, 0.34, uv.y);
  col = rcOver(vec4(mix(c0, c1, 0.15 * sheen * pulseVal), clamp(stripeMask * mix(0.9, 1.0, S), 0.0, 1.0)), col);

  // 3. Thin breathing band of warm light tucked right beneath the overhanging counter edge in c1.
  float bandY = 0.355;
  float bandH = max(mix(0.036, 0.068, S) + mix(0.026, 0.052, S) * G * pulseVal, mix(0.02, 1.0 * PIXEL, S));
  float dBand = rcSdBox(uv - vec2(0.0, bandY), vec2(0.67, bandH * 0.5), 0.014);
  float bandCore = max(fillw(dBand, bandH * 2.0), (1.0 - S) * EDGE * 0.9 * halo(max(dBand, 0.0), 0.10 + 0.08 * G * pulseVal) * edgeFade);
  col = rcOver(vec4(c1, clamp(bandCore, 0.0, 1.0)), col);

  // 4. Soft downward wash of under-counter light brightening the upper stripes on soft themes (flat themes stay crisp solid bands).
  float downDist = max(0.0, bandY - uv.y);
  float washReach = (0.24 + 0.30 * G * pulseVal);
  float washSoft = exp(-downDist / max(washReach, 0.08)) * step(uv.y, bandY) * inBody * (0.35 + 0.32 * G * pulseVal);
  col = rcOver(vec4(c1, clamp(washSoft * 0.78 * (1.0 - S), 0.0, 1.0)), col);

  // 5. Top countertop lip highlight stripe in c0 so the overhanging ledge reads crisply.
  float dTopEdge = rcSdBox(uv - vec2(0.0, 0.53), vec2(0.70, max(0.025, 0.85 * PIXEL)), 0.01);
  col = rcOver(vec4(mix(c0, c1, 0.35), clamp(fillw(dTopEdge, 0.06) * inLip, 0.0, 1.0)), col);

  float inkD = dAll * max(1.8, 0.065 / max(px, 0.035));
  return vec4(inked(col.rgb, inkD), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * A small travel-desk key fob resting on the counter ledge (`space: 'view'`): dark fob shell (`c2`),
 * metallic key ring loop & button trim (`c0`), and a crisp blinking indicator light (`c1`) that double-blinks per loop.
 */
export const deskKeyfob = defineShape({
  name: 'desk-keyfob',
  about:
    'A small key fob with a metal ring loop and blinking indicator light: c0 key ring and button trim, ' +
    'c1 blinking indicator LED, c2 fob shell. Pass solid: 1 on flat themes.',
  params: {
    /** Glow strength of the indicator LED blink (0.2..1.5). */
    glow: 0.85,
    /** 1 blinks twice smoothly per loop period; 0 holds quiet (for opening intro). */
    live: 1,
    /** 1 draws opaque flat-style fob; 0 draws soft glowing fob. */
    solid: 0,
  },
  glsl: `
float kfSdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 kfOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float G = clamp(p_glow, 0.15, 1.6);
  float edgeFade = 1.0 - smoothstep(0.80, 0.98, length(uv));

  // Two clean indicator blinks mid-period (seamless at u=0 and u=1).
  float b1 = exp(-pow(abs((U - 0.36) / 0.075), 2.0));
  float b2 = exp(-pow(abs((U - 0.58) / 0.075), 2.0));
  float blink = p_live > 0.5 ? clamp(b1 + b2, 0.0, 1.0) : 0.25;

  // 1. Metallic key ring loop extending to the right in c0.
  float dRing = abs(length(uv - vec2(0.40, 0.0)) - 0.20) - max(0.048, 0.9 * PIXEL);
  float ringA = max(fillw(dRing, 0.12), (1.0 - S) * EDGE * 0.55 * halo(max(dRing, 0.0), 0.07) * edgeFade);
  vec4 col = vec4(c0, clamp(ringA, 0.0, 1.0));

  // 2. Rounded key fob body on the left/centre in c2.
  float dFob = kfSdBox(uv - vec2(-0.14, 0.0), vec2(0.32, 0.22), 0.10);
  float fobA = max(fill(dFob), (1.0 - S) * EDGE * 0.45 * halo(max(dFob, 0.0), 0.10) * edgeFade);
  col = kfOver(vec4(c2, clamp(fobA, 0.0, 1.0)), col);

  // 3. Round lock button trim in c0.
  float dBtn = length(uv - vec2(-0.16, 0.0)) - 0.13;
  col = kfOver(vec4(c0, clamp(fillw(dBtn, 0.16), 0.0, 1.0)), col);

  // 4. Blinking indicator LED dot in c1 (expands & glows cleanly on each blink).
  float ledR = 0.075 + 0.055 * blink * clamp(G, 0.4, 1.3);
  float dLed = length(uv - vec2(-0.16, 0.0)) - ledR;
  float ledA = max(fillw(dLed, 0.14), (1.0 - S) * EDGE * 0.95 * halo(max(dLed, 0.0), 0.14 + 0.12 * blink * G) * edgeFade);
  ledA *= (0.45 + 0.55 * blink);
  col = kfOver(vec4(c1, clamp(ledA, 0.0, 1.0)), col);

  float dAll = min(dFob, dRing);
  return vec4(inked(col.rgb, dAll * 1.8), clamp(col.a, 0.0, 1.0));
}`,
});
