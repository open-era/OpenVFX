// Shapes for charge.levels: a discrete multi-level charge orb, its hot centre pip and a three-segment tier ring.
import { defineShape } from '../core/define.ts';

/**
 * The central charge orb. Grows through four discrete sizes (levels 0..3) and shifts from c0 (levels 0-1) to c1
 * (level 2) to c2 (level 3), with a shimmering star corona at full level. When p_level < 0, steps automatically
 * every p_step seconds using T.
 */
export const chargeCore = defineShape({
  name: 'charge-core',
  about: 'A multi-level charge orb that grows in discrete steps from c0 to c1 to c2 and shimmers at full level.',
  params: { level: -1, step: 0.52, shimmer: 1, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float lvl = p_level >= 0.0 ? clamp(floor(p_level + 0.001), 0.0, 3.0) : min(3.0, floor(T / max(p_step, 0.05) + 0.00001));
  float full = step(2.5, lvl);
  float baseR = lvl < 0.5 ? 0.17 : (lvl < 1.5 ? 0.25 : (lvl < 2.5 ? 0.33 : 0.41));
  float ang = atan(uv.y, uv.x);
  float motion = 1.0 - p_calm;
  float beat = sin(T * 8.0 + PLAY * 6.28318) * 0.024 * p_shimmer * motion * full;
  float r1 = 0.5 + 0.5 * cos(ang * 6.0 - T * 2.8 + PLAY * 6.28318);
  float r2 = 0.5 + 0.5 * cos(ang * 4.0 + T * 2.1 - PLAY * 3.14159);
  float liveRays = (pow(r1, 3.0) * 0.16 + pow(r2, 2.0) * 0.08) * p_shimmer * full * motion;
  float calmRays = pow(0.5 + 0.5 * cos(ang * 6.0), 3.0) * 0.09 * p_shimmer * full * p_calm;
  float rays = liveRays + calmRays;
  float rad = baseR + beat;
  float d = r - (rad + rays * 0.5);
  float body = fill(d);
  float bound = (1.0 - smoothstep(0.7, 0.95, r));
  float glowR = rad * 0.8 + rays * 0.9;
  float h = EDGE * halo(max(r - rad * 0.65, 0.0), glowR) * (0.65 + 0.35 * full) * bound;
  float dim0 = lvl < 0.5 ? mix(1.0, 0.82, EDGE) : 1.0;
  float a = max(body, h) * dim0;
  vec3 baseCol = lvl < 1.5 ? c0 : (lvl < 2.5 ? c1 : c2);
  float rim = full * mix(step(rad * 0.78, r), smoothstep(rad * 0.72, rad + 0.04, r), EDGE);
  vec3 col = mix(baseCol, c1, rim * 0.88);
  return vec4(inked(col, d), a);
}`,
});

/**
 * The hot inner pip inside the charge orb. Steps up in size alongside chargeCore using the same level clock.
 */
export const chargePip = defineShape({
  name: 'charge-pip',
  about: 'A bright inner core disc that steps up with the charge level.',
  params: { level: -1, step: 0.52, shimmer: 1, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float lvl = p_level >= 0.0 ? clamp(floor(p_level + 0.001), 0.0, 3.0) : min(3.0, floor(T / max(p_step, 0.05) + 0.00001));
  float full = step(2.5, lvl);
  float baseR = lvl < 0.5 ? 0.08 : (lvl < 1.5 ? 0.12 : (lvl < 2.5 ? 0.17 : 0.22));
  float beat = sin(T * 10.5 + PLAY * 6.28318) * 0.014 * p_shimmer * (1.0 - p_calm) * full;
  float rad = baseR + beat;
  float d = r - rad;
  float bound = (1.0 - smoothstep(0.62, 0.92, r));
  float a = max(fill(d), EDGE * 0.55 * halo(max(d, 0.0), rad * 0.95) * bound);
  return vec4(c0, a);
}`,
});

/**
 * Three countable arc segments orbiting outside the orb showing levels 1, 2 and 3. Unlit slots appear as crisp dots
 * so the player sees three steps to fill; lit arcs colour with c0 (L1), c1 (L2) and c2 (L3).
 */
export const chargeTiers = defineShape({
  name: 'charge-tiers',
  about: 'Three segmented charge arcs around the origin that light up one by one for levels 1 to 3.',
  params: { level: -1, step: 0.52, radius: 0.76, width: 0.09, spin: 0.4, gap: 0.42, shimmer: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float lvl = p_level >= 0.0 ? clamp(floor(p_level + 0.001), 0.0, 3.0) : min(3.0, floor(T / max(p_step, 0.05) + 0.00001));
  float full = step(2.5, lvl);
  vec2 q = rot2(-T * p_spin) * uv;
  float r = length(q);
  float sector = 2.0943951;
  float ang = mod(1.5707963 - atan(q.y, q.x) + 6.2831853, 6.2831853);
  float idx = floor(ang / sector);
  float localA = (ang - (idx + 0.5) * sector);
  float aAbs = abs(localA);
  float halfArc = max(0.05, sector * 0.5 - p_gap * 0.5);
  vec2 sc = vec2(cos(halfArc), sin(halfArc));
  vec2 pArc = vec2(cos(aAbs), sin(aAbs)) * r;
  float dCenter = aAbs < halfArc ? abs(r - p_radius) : length(pArc - sc * p_radius);
  float w = p_width * (1.0 + 0.14 * full);
  float dArc = dCenter - w * 0.5;
  // Unlit slot marker: a crisp dot at the middle of each empty sector.
  vec2 dotPos = vec2(p_radius, 0.0);
  float dDot = length(pArc - dotPos) - max(w * 0.42, PIXEL * 1.15);
  float lit = step(idx + 0.5, lvl);
  float d = mix(dDot, dArc, lit);
  float body = fillw(d, max(w, 0.08));
  float bound = (1.0 - smoothstep(0.87, 0.98, r));
  float h = EDGE * lit * (0.48 + 0.3 * full * p_shimmer) * halo(max(d, 0.0), w * 1.2 + 0.025) * bound;
  float a = max(body, h);
  vec3 col = idx < 0.5 ? c0 : (idx < 1.5 ? c1 : c2);
  float inkD = d * max(1.0, 0.11 / max(w * 0.5, 0.001));
  return vec4(inked(col, inkD), a);
}`,
});
