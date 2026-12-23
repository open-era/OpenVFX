import { defineShape } from '../core/index.ts';

/**
 * Loosening serpentine coil core of a shiftling's shoulder: concentric spiral strands that unwind outward
 * while keeping a warm glowing inner core until the last strand leaves it.
 * Paints `primary` (c0: glowing spiral coils), `secondary` (c1: outer loosening ring & floor halo),
 * and `accent` (c2: luminous inner core & scale ridge highlights).
 */
export const coilSpool = defineShape({
  name: 'coil-spool',
  about: 'Concentric glowing spiral coil that loosens and unwinds strand by strand as the rope unspools.',
  thin: '',
  params: {
    unwind: 0,
    turns: 3,
    glow: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  if (r > 0.96) return vec4(0.0);

  float softK = smoothstep(0.15, 0.40, EDGE);
  float aa = max(PIXEL * 1.05, 0.015);
  float unw = clamp(p_unwind, 0.0, 1.0);
  float turns = clamp(p_turns, 1.5, 5.0);
  float glowAmt = clamp(p_glow, 0.35, 1.8);

  // Outer radius tightens gently as outer strands unwind away into the floor ribbon.
  float maxR = mix(0.84, 0.34, unw * unw);
  float ang = atan(uv.y, uv.x + 1e-5) - unw * 5.2;

  // Logarithmic/Archimedean spiral groove pattern inside the coil.
  float spiralPhase = (r / max(maxR, 0.15)) * turns * 6.2831853 + ang;
  float strandWave = 0.5 + 0.5 * cos(spiralPhase);
  float ridge = smoothstep(0.56, 0.90, strandWave);
  float groove = smoothstep(0.15, 0.52, strandWave);

  // Scale-facet shimmer running along the spiral coil.
  float scaleFacets = 0.5 + 0.5 * sin(ang * 8.0 + r * 14.0);
  float glint = smoothstep(0.62, 0.92, scaleFacets) * ridge;

  float inCoil = 1.0 - smoothstep(maxR - aa, maxR + aa, r);
  float outerBand = smoothstep(maxR * 0.52, maxR * 0.72, r) * inCoil;
  float warmCore = 1.0 - smoothstep(maxR * 0.24, maxR * 0.46, r);

  // ---- Soft-theme warm glowing shiftling coil ----
  float haloAmt = exp(-max(r - maxR * 0.65, 0.0) * 6.5) * 0.55 * glowAmt
                * (1.0 - smoothstep(0.72, 0.96, r)) * (1.0 - 0.35 * unw);
  vec3 coilCol = mix(c1 * 0.92, c0 * (0.95 + 0.22 * glowAmt), groove);
  coilCol = mix(coilCol, c1 * 1.08, outerBand * (1.0 - ridge) * 0.75);
  coilCol = mix(coilCol, c2 * (1.08 + 0.25 * glowAmt), clamp(glint * 0.85 + warmCore * 0.90, 0.0, 1.0));

  vec3 colSoft = mix(c1 * 0.58 + c0 * 0.48, coilCol, inCoil);
  float aSoft = clamp(max(inCoil * (0.72 + 0.28 * groove), haloAmt), 0.0, 1.0);

  // ---- Flat-theme (toon / pixel) crisp coiled strands: solid alpha = 1 or 0 ----
  float flatIn = step(r, maxR);
  float flatCore = step(r, maxR * 0.34);
  float flatOuter = step(maxR * 0.60, r) * flatIn;
  float flatRidge = step(0.64, strandWave) * flatIn;

  vec3 colFlat = c0;
  if (flatOuter > 0.5 && flatRidge < 0.5) colFlat = c1;
  if (flatRidge > 0.5 && scaleFacets > 0.52) colFlat = c2;
  if (flatCore > 0.5) colFlat = c2;
  if (PIXEL < 0.03 && flatIn > 0.5) {
    colFlat = inked(colFlat, r - maxR);
  }
  float aFlat = flatIn;

  vec3 col = mix(colFlat, colSoft, softK);
  float a = mix(aFlat, aSoft, softK);
  a *= (1.0 - smoothstep(0.84, 0.96, r));
  return vec4(col, clamp(a, 0.0, 1.0));
}
`,
});

/**
 * Faceted serpentine scale-hinge node marking each articulated bend along the unspooled rope of light.
 * Paints `secondary` (c1: outer scale collar ring), `primary` (c0: faceted diamond scale body),
 * and `accent` (c2: crisp inner specular scale ridge).
 */
export const scaleJoint = defineShape({
  name: 'scale-joint',
  about: 'Faceted diamond scale-hinge node glinting at each articulated bend along the unspooling rope.',
  thin: '',
  params: {
    flash: 1,
    spin: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  if (r > 0.96) return vec4(0.0);

  float softK = smoothstep(0.15, 0.40, EDGE);
  float aa = max(PIXEL * 1.05, 0.015);
  float flash = clamp(p_flash, 0.0, 1.4);

  // Gentle hinge twist rotation.
  float cs = cos(p_spin);
  float sn = sin(p_spin);
  vec2 q = vec2(cs * uv.x - sn * uv.y, sn * uv.x + cs * uv.y);

  // Outer serpentine collar ring (r <= 0.74) + inner elongated diamond scale facet aligned with the rope tangent.
  float ringSdf = length(vec2(q.x * 0.88, q.y * 1.15)) - 0.72;
  float dia = abs(q.x) * 0.92 + abs(q.y) * 1.28;
  float diaSdf = dia - 0.68;
  float coreDia = abs(q.x) * 1.05 + abs(q.y) * 1.40;
  float coreSdf = coreDia - 0.38;

  // ---- Soft-theme luminous scale joint ----
  float inRing = 1.0 - smoothstep(-aa, aa, ringSdf);
  float inDia = 1.0 - smoothstep(-aa, aa, diaSdf);
  float inCore = 1.0 - smoothstep(-aa, aa, coreSdf);
  float haloAmt = exp(-r * r * 5.2) * 0.56 * flash * (1.0 - smoothstep(0.72, 0.96, r));

  vec3 bodySoft = c1 * 0.96;
  bodySoft = mix(bodySoft, c0 * (0.98 + 0.25 * flash), inDia);
  bodySoft = mix(bodySoft, c2 * (1.12 + 0.30 * flash), inCore);
  vec3 colSoft = mix(c0 * 0.65 + c2 * 0.42, bodySoft, inRing);
  float aSoft = clamp(max(inRing, haloAmt), 0.0, 1.0);

  // ---- Flat-theme (toon / pixel) solid scale diamond & collar ----
  float fRing = step(ringSdf, 0.0);
  float fDia = step(diaSdf, 0.0);
  float fCore = step(coreSdf, 0.0);
  vec3 colFlat = c1;
  if (fDia > 0.5) colFlat = c0;
  if (fCore > 0.5) colFlat = c2;
  if (PIXEL < 0.03 && fRing > 0.5) {
    colFlat = inked(colFlat, ringSdf);
  }
  float aFlat = fRing;

  vec3 col = mix(colFlat, colSoft, softK);
  float a = mix(aFlat, aSoft, softK);
  a *= (1.0 - smoothstep(0.84, 0.96, r));
  return vec4(col, clamp(a, 0.0, 1.0));
}
`,
});
