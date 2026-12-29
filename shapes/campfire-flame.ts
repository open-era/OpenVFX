// Campfire shapes: broad multi-tongue campfire crown and a pulsing ground bed of glowing coals.
// Strictly periodic over U (0..1) and fixed per PLAY so loops join with zero seam.
// Colour slots: c0 = hot core, c1 = main flame/coal body, c2 = outer rim & cooling tips.
import { defineShape } from '../core/define.ts';

export const campfireCrown = defineShape({
  name: 'campfire-crown',
  about:
    'Broad, lively multi-tongue campfire flames rising from a wide burning base into staggered dancing peaks. ' +
    'c0 is the hot inner core, c1 the luminous flame body, and c2 the deeper outer rim and tips.',
  params: {
    /** Overall flame height inside the quad, 0..1.2; animate to 0 on stop to die down into the coals. */
    tall: 1,
    /** Horizontal breadth of the multi-tongue campfire base in uv space. */
    spread: 0.92,
    /** Sideways lean from breeze in uv space (positive leans right). */
    wind: 0.12,
    /** Horizontal anchor of the flame base in uv space so wind-bent tongues stay inside the quad. */
    anchor: 0,
    /** Liveliness of the dancing tongues and rising turbulence, 0..2. */
    flicker: 1,
    /** Soft outer glow strength on glowing themes, 0..2. */
    bloom: 0.8,
    /** Per-play or per-vane phase offset, 0..1. */
    phase: 0,
    /** Whole-number harmonic multiplier so crossed 3D vanes dance out of phase. */
    tempo: 1,
    /** 1 draws the theme ink border around the outer silhouette; 0 keeps inner crossed vanes borderless in flat themes. */
    ink: 1,
  },
  glsl: `float sminCamp(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float campNoise(vec2 q, float u, float ph) {
  float t1 = fract(u);
  float t2 = fract(u + 0.5);
  float w1 = 0.5 - 0.5 * cos(6.2831853 * t1);
  float seed = fract(ph * 1.91 + PLAY * 0.77) * 21.0;
  float n1 = fbm(vec2(q.x * 2.5, q.y * 2.2 - t1 * 3.1) + vec2(seed, 2.3));
  float n2 = fbm(vec2(q.x * 2.5, q.y * 2.2 - t2 * 3.1) + vec2(seed + 8.3, 14.1));
  return mix(n1, n2, 1.0 - w1);
}

float campTongue(vec2 p, float ox, float baseY, float hMax, float halfW, float ph, float wind, float flk, float cyc) {
  float h = clamp((p.y - baseY) / max(hMax, 0.05), 0.0, 1.35);
  float lean = wind * h * h * 0.52;
  float sway = flk * (
    0.072 * sin(6.2831853 * cyc - h * 4.5 + ph) +
    0.032 * sin(12.5663706 * cyc - h * 8.2 + ph * 1.6)
  ) * smoothstep(0.0, 0.3, h);
  float xOff = p.x - ox - lean - sway;
  float rx = max(halfW, 0.03);
  float capR = min(rx * 0.72, hMax * 0.3);
  float yCap = baseY + capR;
  float qx = abs(xOff) / rx;
  if (p.y < yCap) {
    float dy = (yCap - p.y) / max(capR, 0.02);
    return (length(vec2(qx, dy)) - 1.0) * rx;
  }
  float hu = clamp((p.y - yCap) / max(hMax - capR, 0.04), 0.0, 1.25);
  float profile = pow(clamp(1.0 - hu, 0.0, 1.0), 0.74);
  return max((qx - profile) * rx, p.y - (baseY + hMax));
}

vec4 shape(vec2 uv) {
  if (p_tall <= 0.02) return vec4(0.0);
  float flk = clamp(p_flicker, 0.0, 2.0);
  float hScale = clamp(p_tall, 0.0, 1.2);
  float wSink = sqrt(clamp(hScale, 0.0, 1.0));
  float sp = clamp(p_spread, 0.3, 1.15) * wSink;
  float tempo = max(1.0, floor(p_tempo + 0.5));
  float cyc = U * tempo;
  float ph = (p_phase + PLAY) * 6.2831853;
  vec2 p = vec2(uv.x - p_anchor, uv.y);

  // Broad five-tongue campfire crown: distinct jagged outer shoulders flanking a tall central blaze.
  float hCenter = (1.26 + 0.11 * flk * sin(6.2831853 * cyc + ph)) * hScale;
  float hMidL = (0.98 + 0.12 * flk * sin(6.2831853 * cyc + ph + 1.8)) * hScale;
  float hMidR = (0.94 + 0.12 * flk * sin(6.2831853 * cyc + ph + 3.6)) * hScale;
  float hOutL = (0.68 + 0.1 * flk * sin(6.2831853 * cyc + ph + 5.0)) * hScale;
  float hOutR = (0.64 + 0.1 * flk * sin(6.2831853 * cyc + ph + 0.9)) * hScale;

  float d0 = campTongue(p, 0.01 * sp, -0.78, hCenter, 0.32 * sp, ph, p_wind, flk, cyc);
  float d1 = campTongue(p, -0.33 * sp, -0.70, hMidL, 0.25 * sp, ph + 1.8, p_wind * 0.92, flk * 1.12, cyc);
  float d2 = campTongue(p, 0.34 * sp, -0.70, hMidR, 0.24 * sp, ph + 3.6, p_wind * 1.08, flk * 1.12, cyc);
  float d3 = campTongue(p, -0.56 * sp, -0.58, hOutL, 0.18 * sp, ph + 5.0, p_wind * 0.82, flk * 1.22, cyc);
  float d4 = campTongue(p, 0.54 * sp, -0.58, hOutR, 0.18 * sp, ph + 0.9, p_wind * 1.14, flk * 1.22, cyc);

  float d = sminCamp(d0, sminCamp(d1, d2, 0.10 * wSink), 0.11 * wSink);
  d = sminCamp(d, min(d3, d4), 0.09 * wSink);

  float hNorm = clamp((p.y + 0.78) / max(1.34 * hScale, 0.1), 0.0, 1.25);
  float turb = campNoise(vec2((p.x - p_wind * hNorm * hNorm * 0.42) / max(sp * 0.85, 0.25), hNorm), cyc, p_phase);
  d -= (turb - 0.47) * (0.095 + 0.13 * flk) * smoothstep(0.14, 0.86, hNorm) * wSink;

  // Detached licking tips rising off the campfire shoulders, safely inside quad bounds.
  for (int i = 0; i < 2; i += 1) {
    float off = float(i) * 0.5;
    float wu = fract(cyc + p_phase + off);
    float wh = (0.86 + 0.46 * wu) * hScale;
    float wx = (i == 0 ? 0.24 : -0.22) * sp * sin(6.2831853 * wu * 1.5 + ph + off * 3.7) + p_wind * (wh * 0.38);
    float wr = (0.078 * sin(3.14159265 * wu)) * sqrt(max(sp, 0.05)) * clamp(flk, 0.3, 1.35) * hScale;
    float dw = length(vec2((p.x - wx) * 1.35, p.y - (-0.78 + wh))) - max(wr, 0.001);
    if (wr > 0.015) d = sminCamp(d, dw, 0.032 * wSink);
  }

  // Broad hot inner heart nestled low across the campfire bed.
  float dCore0 = campTongue(p, 0.0, -0.74, 0.68 * hScale, 0.25 * sp, ph + 0.4, p_wind * 0.45, flk * 0.55, cyc);
  float dCore1 = campTongue(p, -0.23 * sp, -0.66, 0.46 * hScale, 0.16 * sp, ph + 2.1, p_wind * 0.4, flk * 0.6, cyc);
  float dCore2 = campTongue(p, 0.23 * sp, -0.66, 0.44 * hScale, 0.16 * sp, ph + 4.0, p_wind * 0.5, flk * 0.6, cyc);
  float dCore = sminCamp(dCore0, min(dCore1, dCore2), 0.065 * wSink);
  dCore -= (turb - 0.5) * 0.05 * smoothstep(0.1, 0.65, hNorm) * wSink;

  float bodyMask = fillw(d, 0.52);
  float tipMix = smoothstep(0.28, 0.84, hNorm);
  float rimMix = smoothstep(-0.18 * max(sp, 0.1), -0.02, d);
  float edgeBlend = clamp(EDGE * 1.4, 0.0, 1.0);
  float coreBand = mix(step(dCore, 0.0), 1.0 - smoothstep(-0.08, 0.06, dCore), edgeBlend);
  float outerBand = mix(step(0.38, max(tipMix, rimMix * 0.88)), clamp(max(tipMix * 0.94, rimMix * 0.78), 0.0, 1.0), edgeBlend);

  vec3 rgb = mix(c1, c2, outerBand);
  rgb = mix(rgb, c0, coreBand);

  float borderFade = smoothstep(1.0, 0.8, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * 0.44 * p_bloom * halo(max(d, 0.0), 0.18) * borderFade;
  float alpha = max(bodyMask, glowA);
  vec3 bodyRgb = mix(rgb, inked(rgb, d), clamp(p_ink, 0.0, 1.0));
  vec3 haloRgb = mix(c1, c2, tipMix);
  vec3 finalRgb = mix(haloRgb, bodyRgb, bodyMask);
  return vec4(finalRgb, alpha);
}`,
});

export const campfireCoals = defineShape({
  name: 'campfire-coals',
  about:
    'A broad circular ground bed of pulsing glowing coals and hot fissures beneath a campfire. ' +
    'c0 is the incandescent core seams, c1 the glowing ember bed, and c2 the deeper charred outer rim.',
  params: {
    /** Radius of the coal bed in uv units; kept well inside 1.0 so the soft rim never touches the quad edge. */
    radius: 0.72,
    /** Glow intensity of the ember seams, 0..1.5. */
    heat: 1,
    /** Breathing pulse amplitude, 0..1. */
    pulse: 0.25,
    /** Per-play phase offset, 0..1. */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / max(0.05, p_radius);
  float r = length(q);
  float seed = fract(p_phase * 1.7 + PLAY * 0.93) * 19.0;
  float n1 = fbm(q * 3.8 + vec2(seed, 3.1));
  float n2 = fbm(q * 7.8 + vec2(seed + 5.7, 9.4));
  float d = r - 0.84 + (n1 - 0.48) * 0.22;

  // Periodic breathing glow across the ember fissures.
  float breath = 0.84 + p_pulse * (0.65 * sin(6.2831853 * U + p_phase * 6.2831853) + 0.35 * sin(12.5663706 * U + n1 * 6.2831853));
  float centerHot = smoothstep(0.95, 0.08, r);
  float cracks = smoothstep(0.34, 0.66, abs(n2 - 0.5) * 2.15 + (n1 - 0.42) * 0.55);
  float ember = clamp(centerHot * (0.44 + 0.76 * (1.0 - cracks)) * p_heat * breath, 0.0, 1.35);

  float s = 0.04 + 0.18 * EDGE;
  vec3 rgb = mix(c2, c1, smoothstep(0.24 - s, 0.44 + s, ember));
  rgb = mix(rgb, c0, smoothstep(0.64 - s, 0.84 + s, ember));

  float body = fillw(d, 0.55);
  float borderFade = smoothstep(1.0, 0.78, max(abs(uv.x), abs(uv.y)));
  float softRim = EDGE * 0.38 * halo(max(d, 0.0), 0.18) * borderFade;
  float alpha = max(body, softRim);
  vec3 outRgb = mix(c2, inked(rgb, d * 1.4), body);
  return vec4(outRgb, alpha);
}`,
});
