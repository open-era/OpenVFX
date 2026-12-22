// Shapes for tech.wavelength-peak: the pulsing crest beacon and the contact ripple pool on the floor.
import { defineShape } from '../core/define.ts';

/** A pulsing crest beacon: a hot diamond core with a tall vertical ray, two side rays and an outer ring. */
export const crestPeak = defineShape({
  name: 'crest-peak',
  about: 'A bright crest beacon: a diamond core, a tall vertical flare, short side rays and a thin ring.',
  params: { core: 0.28, rayV: 0.82, rayH: 0.56, rayW: 0.15, ring: 0.58, ringW: 0.08, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  // Vertical flare: a tall thin rhombus; horizontal flare: a shorter, flatter one. Euclidean distance in uv.
  float aV = max(p_rayW, 0.01);
  float bV = max(p_rayV, 0.01);
  float dV = (abs(uv.x) / aV + abs(uv.y) / bV - 1.0) / sqrt(1.0 / (aV * aV) + 1.0 / (bV * bV));
  float aH = max(p_rayH, 0.01);
  float bH = max(p_rayW * 0.8, 0.01);
  float dH = (abs(uv.x) / aH + abs(uv.y) / bH - 1.0) / sqrt(1.0 / (aH * aH) + 1.0 / (bH * bH));
  // Rounded diamond core.
  float dC = max((abs(uv.x) + abs(uv.y)) * 0.72 - p_core, r - p_core * 1.12);
  float dRing = r - p_ring;
  float aCore = fill(dC);
  float aRay = max(fill(dV), fill(dH));
  float aRing = stroke(dRing, p_ringW * 0.5);
  vec3 rgb = mix(c1, c0, aCore);
  rgb = mix(rgb, c1, aRay * (1.0 - 0.6 * aCore));
  rgb = mix(rgb, c2, aRing * (1.0 - max(aCore, aRay)));
  float a = max(max(aCore, aRay), aRing);
  rgb = mix(c2, rgb, a);
  // Radial glow around the crest, reaching zero inside the quad edge.
  float soft = step(0.2, EDGE) * p_bloom * halo(max(r - p_core * 0.55, 0.0), 0.62) * 0.55;
  return vec4(rgb, max(a, soft));
}`,
});

/** A pulsing contact pool on the floor with two ripple rings leaving on each pulse. */
export const pulsePool = defineShape({
  name: 'pulse-pool',
  about: 'A contact pool under the crest with two ripple rings that expand and thin over each pulse.',
  params: { pool: 0.27, inner: 0.16, outer: 0.92, width: 0.085, power: 1.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float beat = 0.5 + 0.5 * cos(6.2831853 * U);
  float poolR = p_pool * (0.82 + 0.26 * beat);
  float dP = r - poolR;
  float aP = fill(dP);
  float heart = clamp(1.0 - r / max(poolR, 0.01), 0.0, 1.0);
  // Two rings leave on each pulse: one at the beat, one half a cycle later.
  float ph1 = U;
  float ph2 = fract(U + 0.5);
  float ra = mix(p_inner, p_outer, ph1);
  float rb = mix(p_inner, p_outer, ph2);
  float wa = p_width * (0.45 + 0.55 * sin(3.14159265 * ph1)) * smoothstep(0.0, 0.07, ph1) * (1.0 - smoothstep(0.84, 1.0, ph1));
  float wb = p_width * (0.45 + 0.55 * sin(3.14159265 * ph2)) * smoothstep(0.0, 0.07, ph2) * (1.0 - smoothstep(0.84, 1.0, ph2));
  float aA = stroke(r - ra, wa * 0.5);
  float aB = stroke(r - rb, wb * 0.5);
  float a = max(aP, max(aA, aB));
  vec3 rgb = mix(c0, c1, pow(heart, p_power) * (0.4 + 0.6 * beat));
  rgb = mix(rgb, c2, aA * (1.0 - 0.7 * aP));
  rgb = mix(rgb, c1, aB * (1.0 - 0.7 * max(aP, aA)));
  float soft = step(0.2, EDGE) * halo(max(dP, 0.0), 0.26) * 0.5 * (0.55 + 0.45 * beat);
  rgb = mix(rgb, c1, soft * (1.0 - a));
  return vec4(rgb, max(a, soft));
}`,
});
