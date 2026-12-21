// Shapes for ui.wavy-progress-stroke: a recessed gauge track, the rising wavy fill stroke,
// the bright crest bead that rides the leading tip, and the completion glint.
import { defineShape } from '../core/define.ts';

/**
 * Recessed rounded gauge track with an inner rim and tick marks, lying along x.
 * Works in effect units (uv * SIZE) so the capsule ends and rim stay exact at any aspect ratio.
 */
export const wavyTrack = defineShape({
  name: 'wavy-track',
  about: 'A rounded gauge track channel with a raised rim and evenly spaced tick marks.',
  params: { len: 1.9, thick: 0.23, ticks: 5, rim: 0.26 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float sy = max(SIZE.y, 1e-4);
  float len = max(p_len, 0.01);
  float bx = clamp(p.x, -len, len);
  float dBar = length(p - vec2(bx, 0.0)) - p_thick;
  float tBar = clamp((p.x + len) / (2.0 * len), 0.0, 1.0);
  float d = dBar / sy;
  float thickUv = max(p_thick / sy, 1e-3);
  float rimW = max(thickUv * p_rim, PIXEL * 1.1);
  float bodyCov = fillw(d, 0.26);
  float innerCov = fillw(d + rimW, 0.24);
  float rimMask = clamp(bodyCov - innerCov, 0.0, 1.0);
  float tickPhase = abs(fract(tBar * max(p_ticks, 1.0) + 0.5) - 0.5);
  float showTicks = step(1.5, p_ticks) * step(0.03, tBar) * step(tBar, 0.97);
  float tickMask = showTicks * (1.0 - smoothstep(0.015, 0.045, tickPhase)) * innerCov;
  vec3 groove = mix(c0, INK, EDGE > 0.2 ? 0.46 : 0.58);
  vec3 rimRgb = mix(c1, c0, 0.35);
  vec3 tickRgb = mix(c2, c1, 0.45);
  vec3 baseRgb = mix(groove, tickRgb, tickMask);
  baseRgb = mix(baseRgb, rimRgb, rimMask);
  float inkScale = max(1.0, 0.08 / thickUv);
  vec3 outRgb = inked(baseRgb, d * inkScale);
  float edgeMask = (1.0 - smoothstep(0.86, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.995, abs(uv.y)));
  float glowA = EDGE > 0.2 ? EDGE * 0.16 * halo(max(d, 0.0), 0.22) * edgeMask : 0.0;
  float solidA = EDGE > 0.2 ? bodyCov * mix(0.5, 0.85, rimMask) : bodyCov;
  float cov = max(solidA, glowA);
  vec3 rgb = mix(c1, outRgb, clamp(solidA / max(cov, 1e-4), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});

/**
 * The filling stroke: a thick wavy band running from the left end of the bar to the fill tip,
 * with a three-role gradient along its length, a crest highlight and a rounded leading cap.
 */
export const wavyStroke = defineShape({
  name: 'wavy-stroke',
  about: 'A thick wavy progress stroke filling to p_fill with a role gradient and rounded caps.',
  params: { len: 1.9, thick: 0.13, fill: 0.6, amp: 0.16, waves: 2.5, phase: 0, rise: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float sy = max(SIZE.y, 1e-4);
  float len = max(p_len, 0.01);
  float f = clamp(p_fill, 0.0, 1.0);
  float k = p_waves * 3.14159265 / len;
  float x0 = -len;
  float x1 = -len + 2.0 * len * f;
  float xc = clamp(p.x, x0, x1);
  float arg = k * (xc + len) + p_phase;
  float yc = p_rise + p_amp * sin(arg);
  float slope = p_amp * k * cos(arg);
  float y0 = p_rise + p_amp * sin(p_phase);
  float y1 = p_rise + p_amp * sin(k * (x1 + len) + p_phase);
  float dIn = abs(p.y - yc) / sqrt(1.0 + slope * slope);
  float dOut = min(length(p - vec2(x0, y0)), length(p - vec2(x1, y1)));
  float inside = step(x0, p.x) * step(p.x, x1) * step(0.0001, x1 - x0);
  float dUnits = (inside > 0.5 ? dIn : dOut) - p_thick;
  float d = dUnits / sy;
  float thickUv = max(p_thick / sy, 1e-3);
  float hasFill = step(0.002, f);
  float bodyCov = fillw(d, 0.2) * hasFill;
  float t = clamp((p.x + len) / (2.0 * len), 0.0, 1.0);
  vec3 grad = mix(c1, c0, smoothstep(0.0, 0.45, t));
  grad = mix(grad, c2, smoothstep(0.62, 1.0, t));
  float crestBand = 1.0 - smoothstep(0.0, p_thick * 0.6, abs(p.y - yc - p_thick * 0.34));
  grad = mix(grad, c2, 0.2 * crestBand * bodyCov);
  float inkScale = max(1.0, 0.08 / thickUv);
  vec3 outRgb = inked(grad, d * inkScale);
  float edgeMask = (1.0 - smoothstep(0.88, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.995, abs(uv.y)));
  float glowA = EDGE > 0.2 ? EDGE * 0.5 * halo(max(d, 0.0), 0.24) * edgeMask * hasFill : 0.0;
  float cov = max(bodyCov, glowA);
  vec3 rgb = mix(c0, outRgb, clamp(bodyCov / max(cov, 1e-4), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});

/**
 * Leading crest bead: a hot round bead with a four-point star glint and a soft halo.
 * Drawn in uv units; layer size sets its reach.
 */
export const wavyCrest = defineShape({
  name: 'wavy-crest',
  about: 'A hot leading bead with a four-point star glint and a soft halo.',
  params: { core: 0.4, reach: 0.95, arm: 0.18, haloR: 0.6, spin: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float r = length(p);
  float ca = cos(p_spin);
  float sa = sin(p_spin);
  vec2 q = vec2(ca * p.x - sa * p.y, sa * p.x + ca * p.y);
  float ax = abs(q.x);
  float ay = abs(q.y);
  float reach = max(p_reach, 0.05);
  float armX = ay - p_arm * (1.0 - clamp(ax / reach, 0.0, 1.0));
  float armY = ax - p_arm * (1.0 - clamp(ay / reach, 0.0, 1.0));
  float dStar = min(armX, armY) * 1.25;
  float star = fill(dStar);
  float body = fill(r - p_core);
  float solid = max(star, body);
  float dSolid = min(r - p_core, dStar);
  vec3 bodyRgb = mix(c0, c1, 0.25 * smoothstep(p_core * 0.35, p_core, r));
  vec3 starRgb = mix(c1, c0, 0.45);
  vec3 solidRgb = mix(starRgb, bodyRgb, clamp(body / max(solid, 1e-4), 0.0, 1.0));
  solidRgb = inked(solidRgb, dSolid);
  float glowA = EDGE > 0.2 ? EDGE * 0.62 * halo(max(r - p_core * 0.55, 0.0), p_haloR) : 0.0;
  float cov = max(solid, glowA);
  vec3 rgb = mix(c1, solidRgb, clamp(solid / max(cov, 1e-4), 0.0, 1.0));
  float edgeMask = (1.0 - smoothstep(0.88, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.995, abs(uv.y)));
  glowA *= edgeMask;
  cov = max(solid, glowA);
  rgb = mix(c1, solidRgb, clamp(solid / max(cov, 1e-4), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});

/**
 * Completion glint: a four-point star flare inside an expanding thin ring, with a hot core.
 * Drawn in uv units; layer size grows then shrinks it away.
 */
export const wavyGlint = defineShape({
  name: 'wavy-glint',
  about: 'A four-point star flare inside an expanding thin ring with a hot core.',
  params: { reach: 0.9, arm: 0.19, ringR: 0.5, ringW: 0.08, core: 0.22, spin: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float r = length(p);
  float ca = cos(p_spin);
  float sa = sin(p_spin);
  vec2 q = vec2(ca * p.x - sa * p.y, sa * p.x + ca * p.y);
  float ax = abs(q.x);
  float ay = abs(q.y);
  float reach = max(p_reach, 0.05);
  float armX = ay - p_arm * (1.0 - clamp(ax / reach, 0.0, 1.0));
  float armY = ax - p_arm * (1.0 - clamp(ay / reach, 0.0, 1.0));
  float dStar = min(armX, armY) * 1.2;
  float star = fill(dStar);
  float ring = stroke(r - p_ringR, p_ringW);
  float dotCore = fill(r - p_core);
  float solid = max(max(star, ring), dotCore);
  float ringMix = clamp(ring / max(solid, 1e-4), 0.0, 1.0);
  float coreMix = clamp(dotCore / max(solid, 1e-4), 0.0, 1.0);
  vec3 starRgb = mix(c1, c0, clamp(1.0 - r / reach, 0.0, 1.0));
  vec3 solidRgb = mix(starRgb, c2, ringMix * (1.0 - clamp(star + dotCore, 0.0, 1.0)));
  solidRgb = mix(solidRgb, c0, coreMix * 0.75);
  float dSolid = min(dStar, min(abs(r - p_ringR) - p_ringW, r - p_core));
  vec3 outRgb = inked(solidRgb, dSolid);
  float glowA = EDGE > 0.2 ? EDGE * 0.66 * halo(max(r - 0.08, 0.0), 0.8) : 0.0;
  float cov = max(solid, glowA);
  vec3 rgb = mix(c1, outRgb, clamp(solid / max(cov, 1e-4), 0.0, 1.0));
  float edgeMask = (1.0 - smoothstep(0.88, 0.995, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.995, abs(uv.y)));
  glowA *= edgeMask;
  cov = max(solid, glowA);
  rgb = mix(c1, outRgb, clamp(solid / max(cov, 1e-4), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});
