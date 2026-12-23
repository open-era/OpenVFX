// Ground-space vortex shapes for water.whirlpool: the swirling liquid basin, two-speed broken
// foam streaks (turning faster near the dark funnel eye), and a choppy scalloped outer wave rim.
// Every looping motion reads U (0..1) with integer turn counts and never reads T or SEED, so the
// 2 s loop joins with zero seam.
import { defineShape } from '../core/define.ts';

const WHIRL_SHARED = `
struct WhirlCoord {
  float len;
  float r;
  float ang;
  float arms;
  float rotOuter;
  float rotInner;
  float edgeWave;
};

WhirlCoord whirlCoord(vec2 uv, float rad, float armsIn, float spinIn, float turnIn, float phaseIn, float chopIn) {
  WhirlCoord w;
  w.len = length(uv);
  w.r = w.len / max(rad, 0.01);
  w.ang = atan(uv.y, uv.x + 1e-6);
  w.arms = max(1.0, floor(armsIn + 0.5));
  // Outer flow turns spin whole turns per period; inner throat turns twice as fast (2 * spin).
  w.rotOuter = 6.2831853 * (spinIn * U + turnIn + phaseIn);
  w.rotInner = 6.2831853 * (2.0 * spinIn * U + 2.0 * turnIn + phaseIn);
  // Subtle organic choppy shoreline ripple in integer harmonics of the angle and turn.
  float w1 = sin(w.ang * 7.0 - w.rotOuter);
  float w2 = cos(w.ang * 11.0 + w.rotInner);
  w.edgeWave = (0.022 * w1 + 0.012 * w2) * clamp(chopIn, 0.0, 1.5);
  return w;
}
`;

/**
 * Swirling water basin on the floor: terraced liquid depth rings that dip darker into the central
 * funnel eye, with submerged swirling current bands.
 * c0: primary water body, c1: secondary deep funnel shade (darkened inside eye), c2: accent submerged highlights.
 */
export const whirlpoolBasin = defineShape({
  name: 'whirlpool-basin',
  about: 'Swirling liquid water vortex disc on the floor, stepping darker into a central sinking funnel eye.',
  params: {
    radius: 0.84, eye: 0.26, arms: 4, twist: 5.5, spin: 1, turn: 1, phase: 0, chop: 1, solid: 0, px: 0,
  },
  glsl: `${WHIRL_SHARED}
vec4 shape(vec2 uv) {
  WhirlCoord w = whirlCoord(uv, p_radius, p_arms, p_spin, p_turn, p_phase, p_chop);
  float rBound = p_radius * (1.0 + w.edgeWave);
  float d = w.len - rBound;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float hard = step(0.5, p_px);
  float isSolid = step(0.01, p_solid);
  float aa = max(px * 0.9, 0.004);
  float body = mix(1.0 - smoothstep(-aa, aa, d), step(d, 0.0), hard);
  if (body <= 0.002) return vec4(c0, 0.0);

  // Concentric terraced funnel ripples swirling inward (inner ripples turn faster).
  float logR = log(max(w.r, 0.04));
  float outerSpiral = 0.5 + 0.5 * cos(w.arms * (w.ang - w.rotOuter) + p_twist * logR);
  float innerSpiral = 0.5 + 0.5 * cos((w.arms + 1.0) * (w.ang - w.rotInner) + p_twist * 1.25 * logR);
  float swirlMix = mix(innerSpiral, outerSpiral, smoothstep(p_eye * 0.9, 0.72, w.r));
  float terrace = 0.5 + 0.5 * sin(logR * 11.0 - w.rotOuter + swirlMix * 1.3);

  // Base water gradient: deep darkened secondary in the sinking eye -> rich secondary -> vibrant primary body.
  vec3 abyss = c1 * 0.14;
  vec3 waterCol = mix(c1, c0, smoothstep(p_eye * 0.85, 0.88, w.r));
  // Subtle submerged accent current sheen along the outer-mid terraces.
  float currentBand = smoothstep(0.58, 0.88, swirlMix) * smoothstep(p_eye * 1.05, 0.55, w.r) * (1.0 - smoothstep(0.84, 1.0, w.r));
  waterCol = mix(waterCol, c2, currentBand * (0.26 + 0.16 * clamp(p_chop, 0.0, 1.5)));
  // Concentric liquid depth ripples modulate shading gently (stepped slightly crisper on flat themes).
  float shade = mix(0.84 + 0.20 * terrace, 0.82 + 0.22 * smoothstep(0.35, 0.65, terrace), isSolid);
  waterCol *= shade;
  // Funnel centre dips distinctly darker into the sinking throat.
  float eyeMask = smoothstep(p_eye * 0.42, p_eye * 1.15, w.r);
  vec3 col = mix(abyss, waterCol, eyeMask);
  // Subtle water meniscus glint right around the sinking eye lip.
  float lip = exp(-pow(abs((w.r - p_eye * 1.08) / max(0.05, p_eye * 0.18)), 2.0)) * clamp(p_chop, 0.0, 1.2);
  col = mix(col, c2, lip * 0.30);

  vec3 finalCol = mix(col, inked(col, d), isSolid * (1.0 - hard));
  float alpha = mix(body, step(0.5, body), hard);
  return vec4(finalCol, alpha);
}`,
});

/**
 * Broken curved frothy foam streaks spiralling inward toward the dark funnel eye, turning faster
 * near the middle. Breaks cleanly into tapered curved wake arcs (not continuous glowing portal arms)
 * that smooth out and thin away cleanly as `chop` ramps to 0 on stop.
 * c0: core bright whitecap froth, c1: accent seafoam highlight, c2: primary water streak edge.
 */
export const whirlpoolFoam = defineShape({
  name: 'whirlpool-foam',
  about: 'Broken curved streaks of frothy foam spiralling inward around a whirlpool, turning faster near the centre.',
  params: {
    radius: 0.84, eye: 0.26, arms: 4, twist: 5.5, spin: 1, turn: 1, phase: 0, chop: 1, solid: 0, px: 0, glowAmt: 1,
  },
  glsl: `${WHIRL_SHARED}
vec4 shape(vec2 uv) {
  if (p_chop <= 0.01) return vec4(c0, 0.0);
  WhirlCoord w = whirlCoord(uv, p_radius, p_arms, p_spin, p_turn, p_phase, p_chop);
  if (w.r > 0.99 || w.r < p_eye * 0.62) return vec4(c0, 0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float hard = step(0.5, p_px);
  float isSolid = step(0.01, p_solid);

  float logR = log(max(w.r, 0.04));
  // Outer band: long sweeping curved foam streaks turning at 1x spin.
  float outerPhase = w.arms * (w.ang - w.rotOuter) + p_twist * logR;
  float outerRidge = 0.5 + 0.5 * cos(outerPhase);
  float outerDash = 0.5 + 0.5 * sin(w.arms * (w.ang - w.rotOuter) - logR * 2.6 + 0.9);
  float outerGate = smoothstep(0.18, 0.72, outerDash);
  float outerZone = smoothstep(p_eye * 1.32, p_eye * 1.95, w.r) * (1.0 - smoothstep(0.80, 0.96, w.r));
  float outerWidth = clamp(0.145 * p_chop, 0.015, 0.29) * outerGate * outerZone;
  float dOuter = (1.0 - outerRidge) - outerWidth;

  // Mid-inner band: faster-turning sleek frothy streaks hugging the steeper funnel slope (turning at 2x spin).
  float innerArms = w.arms + 1.0;
  float innerPhase = innerArms * (w.ang - w.rotInner) + p_twist * 1.32 * logR + 1.57;
  float innerRidge = 0.5 + 0.5 * cos(innerPhase);
  float innerDash = 0.5 + 0.5 * cos(innerArms * (w.ang - w.rotInner) + logR * 3.1 - 0.5);
  float innerGate = smoothstep(0.16, 0.70, innerDash);
  float innerZone = smoothstep(p_eye * 0.76, p_eye * 1.20, w.r) * (1.0 - smoothstep(0.56, 0.76, w.r));
  float innerWidth = clamp(0.170 * p_chop, 0.015, 0.31) * innerGate * innerZone;
  float dInner = (1.0 - innerRidge) - innerWidth;

  // Fine trailing secondary froth arcs offset half a phase in the outer water.
  float midPhase = w.arms * (w.ang - w.rotOuter) + p_twist * logR + 3.14159;
  float midRidge = 0.5 + 0.5 * cos(midPhase);
  float midDash = 0.5 + 0.5 * cos(w.arms * (w.ang - w.rotOuter) - logR * 2.4 + 2.1);
  float midGate = smoothstep(0.32, 0.82, midDash);
  float midZone = smoothstep(0.45, 0.65, w.r) * (1.0 - smoothstep(0.84, 0.96, w.r));
  float midWidth = clamp(0.105 * p_chop, 0.01, 0.21) * midGate * midZone;
  float dMid = (1.0 - midRidge) - midWidth;

  float d = min(min(dOuter, dInner), dMid);
  float gradScale = max(0.08, w.r * 0.34);
  float dUv = d * gradScale;
  float aa = max(px * 0.85, 0.004);
  float body = mix(1.0 - smoothstep(-aa, aa, dUv), step(dUv, 0.0), hard);
  // In flat themes, drop cleanly once foam streaks thin below ~0.7 px so no ghost hairlines appear on close.
  float maxW = max(max(outerWidth, innerWidth), midWidth) * gradScale;
  float thinDrop = mix(1.0, step(px * 0.68, maxW), isSolid);
  body *= thinDrop;

  float softHalo = (1.0 - isSolid) * EDGE * 0.34 * p_glowAmt * halo(max(dUv, 0.0), 0.036) * clamp(p_chop, 0.0, 1.2);
  float cov = max(body, softHalo);
  if (cov <= 0.002) return vec4(c0, 0.0);

  // Crisp frothy shading: bright whitecap core spine bordered by vivid accent seafoam and primary water edges.
  float spineT = smoothstep(0.0, -max(0.010, 0.022 * p_chop), dUv);
  float coreSpine = mix(spineT, step(0.42, spineT), isSolid);
  float isInner = step(dInner, min(dOuter, dMid));
  vec3 edgeTint = mix(c1, c2, 0.30 * (1.0 - isInner) * smoothstep(0.55, 0.95, w.r));
  vec3 col = mix(edgeTint, c0, coreSpine * (0.68 + 0.22 * isInner));

  float alpha = mix(cov, step(0.5, body), hard);
  alpha = mix(alpha, body, isSolid * (1.0 - hard));
  return vec4(col, alpha);
}`,
});

/**
 * Choppy broken ring of lapping whitecap waves around the outer rim of the whirlpool.
 * c0: accent seafoam wave body, c1: primary outer water swell, c2: core whitecap crest glint.
 */
export const whirlpoolRim = defineShape({
  name: 'whirlpool-rim',
  about: 'A broken ring of choppy lapping water waves and whitecap crests around the rim of a whirlpool.',
  params: {
    radius: 0.78, waves: 9, spin: 1, turn: 1, phase: 0, chop: 1, solid: 0, px: 0, glowAmt: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_chop <= 0.01) return vec4(c0, 0.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-6);
  float n = max(4.0, floor(p_waves + 0.5));
  float rot = 6.2831853 * (p_spin * U + p_turn + p_phase);
  // Broken wave segments bobbing gently in radial offset and width along the perimeter.
  float waveA = n * (ang - rot);
  float crest = 0.5 + 0.5 * cos(waveA);
  float chop2 = 0.5 + 0.5 * sin((n + 3.0) * ang - rot * 2.0);
  float radOff = (0.022 * sin(waveA + 0.8) + 0.014 * (chop2 - 0.5)) * clamp(p_chop, 0.0, 1.4);
  float rRing = p_radius + radOff;
  // Taper each choppy wave arc cleanly to pointed tips at its troughs.
  float arcGate = smoothstep(0.24, 0.72, crest * (0.72 + 0.28 * chop2));
  float hw = (0.032 + 0.020 * clamp(p_chop, 0.0, 1.8)) * arcGate * min(1.0, p_chop * 1.15);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float hard = step(0.5, p_px);
  float isSolid = step(0.01, p_solid);
  if (isSolid > 0.5 && hw < px * 0.65) return vec4(c0, 0.0);

  float d = abs(r - rRing) - hw;
  float aa = max(px * 0.9, 0.004);
  float body = mix(1.0 - smoothstep(-aa, aa, d), step(d, 0.0), hard);
  float softHalo = (1.0 - isSolid) * EDGE * 0.34 * p_glowAmt * halo(max(d, 0.0), 0.036);
  float cov = max(body, softHalo);
  if (cov <= 0.002) return vec4(c0, 0.0);

  // Outer swell in primary (c1), frothy body in accent (c0), razor inner crest in core (c2).
  float across = clamp((r - rRing) / max(hw * 2.0, 0.004) + 0.5, 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.48, 0.95, across) * 0.72);
  col = mix(col, c2, (1.0 - smoothstep(0.0, 0.35, across)) * smoothstep(0.55, 0.95, crest) * 0.62);
  vec3 inkedCol = mix(col, inked(col, d * (0.035 / max(hw * 0.32, 0.004))), smoothstep(0.016, 0.032, hw));
  vec3 finalCol = mix(col, inkedCol, isSolid * (1.0 - hard));

  float alpha = mix(cov, step(0.5, body), hard);
  alpha = mix(alpha, body, isSolid * (1.0 - hard));
  return vec4(finalCol, alpha);
}`,
});
