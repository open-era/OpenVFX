// Custom shapes for water.dowsing-rain-forks: a horizontal Y-shaped sallow willow dowsing fork
// with a glowing silver-water tip and a damp water-sense ripple ring on the ground.
import { defineShape } from '../core/define.ts';

/** Horizontal Y-shaped sallow willow dowsing fork held on the left and pointing right toward damp ground. */
export const dowsingFork = defineShape({
  name: 'dowsing-fork',
  about: 'A horizontal Y-shaped willow dowsing fork: c0 willow wood bark, c1 water-sense vein glow, c2 glowing tip bead and halo.',
  params: {
    /** Elastic deflection of the dowsing tip toward the damp pull (-0.4..0.4). */
    bend: 0,
    /** Radiance and size boost of the water-seeking tip orb (0.3..1.8). */
    glow: 1,
    /** How far the luminous water-sense glow creeps back from the tip along the willow wood (0.05..1). */
    tint: 0.65,
    /** Branch thickness in uv units; 0 draws nothing. */
    width: 0.082,
  },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float r = mix(r0, r1, h);
  return length(pa - ba * h) - r;
}

vec4 shape(vec2 uv) {
  float minW = (EDGE < 0.2) ? 0.022 : 0.004;
  if (p_width < minW) return vec4(0.0);

  // Generous 1.44x quad margin so soft tip & wood halos never clip the quad border.
  vec2 q = uv * 1.44;
  float w = clamp(p_width, 0.03, 0.15);
  float bend = clamp(p_bend, -0.45, 0.45);
  float gl = clamp(p_glow, 0.25, 1.85);
  float tint = clamp(p_tint, 0.05, 1.0);

  // Horizontal Y-fork skeleton: twin willow grip handles on the left joining at crotch (-0.12, 0)
  // into a supple dowsing pointer rod reaching right to the glowing water-seeking tip.
  vec2 crotch = vec2(-0.12, 0.0);
  vec2 uMid = vec2(-0.44, 0.24);
  vec2 uEnd = vec2(-0.80, 0.42);
  vec2 dMid = vec2(-0.44, -0.24);
  vec2 dEnd = vec2(-0.80, -0.42);
  vec2 sMid = vec2(0.36, bend * 0.14);
  vec2 tip  = vec2(0.82, bend * 0.42);
  // Small living willow shoot bud on the upper fork prong for unmistakable botanical character.
  vec2 budA = vec2(-0.34, 0.20);
  vec2 budB = vec2(-0.18, 0.38);

  float dU1 = sdSeg(q, crotch, uMid, w * 0.94, w * 0.82);
  float dU2 = sdSeg(q, uMid, uEnd, w * 0.82, w * 0.66);
  float dD1 = sdSeg(q, crotch, dMid, w * 0.94, w * 0.82);
  float dD2 = sdSeg(q, dMid, dEnd, w * 0.82, w * 0.66);
  float dS1 = sdSeg(q, crotch, sMid, w * 1.02, w * 0.78);
  float dS2 = sdSeg(q, sMid, tip, w * 0.78, w * 0.56);
  float dBud = sdSeg(q, budA, budB, w * 0.46, w * 0.24);

  float dWood = min(min(min(dU1, dU2), min(dD1, dD2)), min(min(dS1, dS2), dBud));

  // Water-seeking glowing droplet bead seated right on the willow tip.
  float tipR = 0.088 + 0.058 * gl;
  float dTip = length(q - tip) - tipR;

  float dWoodUv = dWood / 1.44;
  float dTipUv = dTip / 1.44;
  float dAllUv = min(dWoodUv, dTipUv);

  float bodyA = fill(dAllUv);
  float haloR = clamp(0.11 + 0.12 * gl, 0.08, 0.28);
  float tipHalo = EDGE * (0.52 + 0.36 * clamp(gl * 0.7, 0.25, 1.1)) * halo(max(dTipUv, 0.0), haloR);
  float woodHalo = EDGE * 0.42 * halo(max(dWoodUv, 0.0), 0.09);
  float a = clamp(max(bodyA, max(tipHalo, woodHalo)), 0.0, 1.0);
  if (a <= 0.003) return vec4(0.0);

  // c0 willow wood handles -> c1 luminous water-sense vein creeping back from tip by p_tint -> c2 tip bead.
  float along = clamp((q.x + 0.80) / 1.62, 0.0, 1.0);
  float cut = 1.0 - tint * 0.88;
  float vein = (EDGE < 0.2) ? step(cut, along) : smoothstep(cut - 0.14, cut + 0.14, along);
  vec3 col = mix(c0, c1, vein);

  // Glowing tip droplet bead and soft tip halo tint.
  float tipFill = fillw(dTipUv, 0.08);
  float innerCore = fillw((length(q - tip) - tipR * 0.52) / 1.44, 0.1);
  float isTipHalo = clamp((1.0 - bodyA) * step(woodHalo, tipHalo), 0.0, 1.0);
  col = mix(col, c1, clamp(tipFill * 0.55 + isTipHalo * 0.8, 0.0, 1.0));
  col = mix(col, c2, clamp(innerCore * 0.92 + tipFill * 0.36, 0.0, 1.0));

  float inkD = dAllUv * 1.15;
  return vec4(inked(col, inkD), a);
}`,
});

/** Damp water-table dowsing ring shimmering on the ground beneath the dipping willow fork tip. */
export const dampRipple = defineShape({
  name: 'damp-ripple',
  about: 'A damp ground water-sense ring with compass crests: c0 water ring, c1 spring crests and inner wave, c2 bright glint.',
  params: {
    /** Outer ring radius in uv units. */
    radius: 0.72,
    /** Band thickness in uv units; 0 draws nothing. */
    width: 0.13,
    /** Expanding spring pulse progress, 0..1. */
    pulse: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minW = (EDGE < 0.2) ? 0.038 : 0.005;
  if (p_width < minW || p_radius <= 0.06) return vec4(0.0);

  vec2 q = uv * 1.36;
  float r = length(q);
  float ang = atan(q.y, q.x);
  float w = min(max(p_width, 1.2 * px), 0.20);

  // Outer water-sense ring with four compass lobes aligned with the damp ground seam.
  float lobe = pow(0.5 + 0.5 * cos(ang * 4.0), 2.5);
  float outerR = p_radius + 0.06 * lobe;
  float dOuter = (abs(r - outerR) - w * 0.5) / 1.36;

  // Inner concentric spring pulse expanding smoothly outward each time the fork dips.
  float pul = clamp(p_pulse, 0.0, 1.0);
  float innerR = p_radius * (0.20 + 0.56 * pul);
  float innerW = w * (0.86 * (1.0 - 0.45 * pul));
  float dInner = (abs(r - innerR) - max(innerW, 0.035) * 0.5) / 1.36;
  float innerVis = smoothstep(0.02, 0.12, pul) * (1.0 - smoothstep(0.78, 1.0, pul));

  float haloR = min(w * 0.8 + 0.015, 0.09);
  float outerA = max(fill(dOuter), EDGE * 0.44 * halo(max(dOuter, 0.0), haloR));
  float innerA = max(fill(dInner), EDGE * 0.50 * halo(max(dInner, 0.0), haloR * 0.85)) * innerVis;

  float a = clamp(max(outerA, innerA * 0.94), 0.0, 1.0);
  if (a <= 0.003) return vec4(0.0);

  // c0 primary damp ring, c1 pure accent compass crests & inner spring wave, c2 subtle centre glint.
  float isInner = (1.0 - smoothstep(-0.04, 0.04, dInner - dOuter)) * smoothstep(0.05, 0.25, innerVis);
  float crest = (EDGE < 0.2) ? step(0.42, lobe) : smoothstep(0.35, 0.72, lobe);
  vec3 col = mix(c0, c1, clamp(max(crest, isInner), 0.0, 1.0));
  col = mix(col, c2, clamp(isInner * fill(dInner) * (1.0 - pul * 0.7) * 0.35, 0.0, 1.0));

  float dAll = (innerVis > 0.15) ? min(dOuter, dInner) : dOuter;
  float inkD = dAll * max(1.0, 0.22 / max(w / 1.36, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
