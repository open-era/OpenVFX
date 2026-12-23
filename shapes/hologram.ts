// Shapes for tech.hologram: a floor projector emitter pad, an upward-fanning pale light cone, and a hovering
// scan-lined holographic projection with glowing edges, subtle flicker and brief horizontal slice slips.
// All colours come from theme roles (c0, c1, c2); flat themes (EDGE <= 0.2) draw solid crisp marks with zero ghosts.
import { defineShape } from '../core/define.ts';

/**
 * Floor holographic projector emitter pad (space: 'ground').
 * Draws a glowing projector lens (c1) inside an inner ring (c0) and a slowly turning outer segmented ring (c2).
 */
export const holoEmitter = defineShape({
  name: 'holo-emitter',
  about: 'A holographic floor emitter pad with a glowing centre lens and slowly turning segmented rings.',
  params: {
    radius: 0.78,
    tint: 0.25,
    flicker: 0.45,
    motion: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float rot = 6.2831853 * U * p_motion + PLAY * 6.2831853;
  float isSoft = step(0.2, EDGE);
  float box = max(abs(uv.x), abs(uv.y));
  float border = mix(step(box, 0.94), (1.0 - smoothstep(0.84, 0.98, box)), isSoft);

  // Outer segmented emitter ring turning 1 whole turn per 2 s period (exact seamless loop).
  float dOuter = abs(r - p_radius) - max(0.046, PIXEL * 0.6);
  float seg = smoothstep(-0.15, 0.15, cos((ang - rot) * 6.0));
  float segMask = mix(step(0.35, seg), 0.45 + 0.55 * seg, isSoft);
  float outerA = fillw(dOuter, 0.35) * segMask * border;

  // Inner solid projector ring + bright centre lens.
  float dInner = abs(r - p_radius * 0.55) - max(0.034, PIXEL * 0.55);
  float innerA = fillw(dInner, 0.35) * border;
  float dLens = r - p_radius * 0.3;
  float lensA = fillw(dLens, 0.45) * border;

  float glowA = isSoft * EDGE * border * (0.58 * halo(max(dLens, 0.0), 0.34) + 0.42 * halo(max(dOuter, 0.0), 0.16));

  float flk = 1.0 - p_flicker * 0.12 * (0.5 + 0.5 * sin(6.2831853 * U * 5.0 + PLAY * 12.0));
  // Outer segmented ring carries secondary (c2), inner ring carries primary (c0), centre lens glows core (c1).
  vec3 innerCol = mix(c0, c2, clamp(p_tint * 0.35, 0.0, 1.0));
  vec3 ringCol = mix(innerCol, c2, clamp(outerA * (1.0 - innerA), 0.0, 1.0));
  vec3 col = mix(ringCol, c1, clamp(lensA * 0.85 + innerA * 0.28, 0.0, 1.0));
  col = mix(col * mix(1.0, flk, 0.45), col, isSoft);

  float softA = clamp(max(max(outerA * 0.92, innerA * 0.88), max(lensA, glowA)) * flk, 0.0, 1.0);
  float flatA = step(0.5, max(max(outerA, innerA), lensA));
  return vec4(col, mix(flatA, softA, isSoft));
}`,
});

/**
 * Upward-fanning volumetric cone of holographic light from the floor emitter to the hovering projection.
 * Uses `open` (0 -> 1 on power-on, 1 -> 0 on close.p) to extend/retract cleanly into the emitter.
 */
export const holoCone = defineShape({
  name: 'holo-cone',
  about: 'A pale upward-fanning cone of projection light with faint upward-crawling scan bands and glowing beam edges.',
  params: {
    /** Bottom half-width of the cone at the emitter pad, as a share of the quad half-width. */
    baseW: 0.36,
    /** Top half-width of the cone at the hovering hologram, as a share of the quad half-width. */
    topW: 0.84,
    tint: 0.25,
    flicker: 0.45,
    lines: 12,
    /** Aperture multiplier (0 -> 1 on open, 1 while running, 1 -> 0 on close.p, retracting into emitter). */
    open: 1,
    motion: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.02) return vec4(0.0);

  float isSoft = step(0.2, EDGE);
  // Retract cone height cleanly down toward the emitter as op approaches 0 (no tall thin stick left standing).
  float topY = mix(-0.82, 0.88, pow(op, 0.65));
  float yn = clamp((uv.y + 0.88) / max(topY + 0.88, 0.05), 0.0, 1.0);
  float halfW = mix(p_baseW, p_topW, pow(yn, 0.88)) * (0.25 + 0.75 * op);
  float ax = abs(uv.x);
  float d = ax - halfW;

  float yEnvSoft = smoothstep(-0.92, -0.78, uv.y) * smoothstep(topY + 0.06, topY - 0.28 * op, uv.y);
  float borderSoft = (1.0 - smoothstep(0.84, 0.98, max(ax, abs(uv.y)))) * yEnvSoft * smoothstep(0.0, 0.25, op);
  float borderFlat = step(-0.86, uv.y) * step(uv.y, topY - 0.04) * step(ax, 0.94) * step(0.05, op);
  float border = mix(borderFlat, borderSoft, isSoft);

  float inside = fillw(d, 0.55) * border;
  float edgeLine = stroke(d, max(0.036, PIXEL * 0.58)) * border;
  float edgeGlow = isSoft * EDGE * 0.58 * halo(abs(d), 0.15) * border;

  // Horizontal scan bands crawling upward seamlessly (4 whole bands per 2 s period).
  float scanPhase = (yn * p_lines * 0.5 - U * 4.0 * p_motion) * 6.2831853;
  float scan = 0.72 + 0.28 * sin(scanPhase);
  float flk = 1.0 - p_flicker * 0.14 * (0.5 + 0.5 * sin(6.2831853 * U * 7.0 + PLAY * 19.0));

  float verticalFall = mix(0.72, 0.28, yn);
  float softBody = inside * verticalFall * scan * 0.58;
  // Flat themes (toon + pixel): crisp solid horizontal light bars + solid beam rails (zero alpha ghosts).
  float flatBars = step(0.5, inside) * step(0.68, sin(scanPhase)) * step(yn, 0.86);
  float flatWall = step(0.5, edgeLine);

  // Cone interior carries secondary (c0) shifted toward accent (c2) by tint; laser beam rails glow accent (c2).
  vec3 baseCol = mix(c0, c2, clamp(p_tint * 0.5, 0.0, 1.0));
  vec3 wallCol = mix(c2, c1, 0.22);
  vec3 col = mix(baseCol, wallCol, clamp(edgeLine * 0.92 + edgeGlow * 0.55, 0.0, 1.0));
  col = mix(col * mix(1.0, flk, 0.45), col, isSoft);

  float softA = clamp(max(softBody, max(edgeLine * 0.78, edgeGlow)) * flk, 0.0, 0.86);
  float flatA = max(flatBars, flatWall);
  return vec4(col, mix(flatA, softA, isSoft));
}`,
});

/**
 * Hovering translucent holographic projection built of upward-crawling horizontal scan lines, glowing edges,
 * holographic wireframe/orbital rings, gentle flicker, and occasional brief horizontal scan-line slips.
 * Scaling `open` (0 -> 1 on open, 1 -> 0 on close.p) unfolds/collapses it vertically into a crisp scan line.
 */
export const holoImage = defineShape({
  name: 'holo-image',
  about: 'A hovering scan-lined holographic projection with glowing edges, subtle flicker and brief horizontal slips.',
  params: {
    radius: 0.72,
    tint: 0.25,
    flicker: 0.45,
    lines: 14,
    /** Vertical power-on/shut-off aperture (0 -> 1 on open, 1 while active, 1 -> 0 on stop). */
    open: 1,
    motion: 1,
  },
  glsl: `float sdOct(vec2 p, float r) {
  const vec3 k = vec3(-0.92387953, 0.38268343, 0.41421356);
  p = abs(p);
  p -= 2.0 * min(dot(vec2(k.x, k.y), p), 0.0) * vec2(k.x, k.y);
  p -= 2.0 * min(dot(vec2(-k.x, k.y), p), 0.0) * vec2(-k.x, k.y);
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.015) return vec4(0.0);

  float isSoft = step(0.2, EDGE);
  // Subtle vertical hover bob over the 2 s period (exact seamless match at U=0 and U=1).
  float bob = 0.04 * sin(6.2831853 * U * p_motion);
  // Vertical CRT/holo unfold on power-on and collapse on stop().
  vec2 q = vec2(uv.x, (uv.y - bob) / max(op, 0.08));

  // Occasional brief horizontal scan-line slice slip (around U=0.42 and U=0.80, cleanly away from loop seam U=0/1).
  float s1 = exp(-pow(abs((U - 0.42) / 0.032), 2.0));
  float s2 = exp(-pow(abs((U - 0.80) / 0.025), 2.0));
  float band1 = (1.0 - smoothstep(0.12, 0.26, abs(q.y - 0.14)));
  float band2 = (1.0 - smoothstep(0.1, 0.24, abs(q.y + 0.24)));
  float slipDir = (PLAY > 0.5 ? 1.0 : -1.0);
  float slip = p_flicker * p_motion * slipDir * (0.17 * s1 * band1 - 0.14 * s2 * band2);
  q.x -= slip;

  float R = p_radius;
  // Holographic sci-fi map/globe silhouette: octagonal frame + tilted orbital ellipse + inner diamond + latitude lines.
  float dOuter = sdOct(q, R);
  float dInner = sdOct(rot2(0.3927) * q, R * 0.56);
  vec2 eq = rot2(0.38) * q;
  float dOrbit = abs(length(vec2(eq.x * 0.86, eq.y * 2.05)) - R * 0.68) - max(0.034, PIXEL * 0.55);
  float dLat = abs(abs(q.y) - R * 0.34) - max(0.018, PIXEL * 0.45);
  float inBody = fillw(dOuter, 0.45);
  float box = max(abs(uv.x), abs(uv.y));
  float border = mix(step(box, 0.94), (1.0 - smoothstep(0.84, 0.98, box)), isSoft);

  // Horizontal scan lines crawling steadily upward (exact integer 6 lines per 2 s period -> 0% seam jump).
  float lineFreq = clamp(floor(p_lines + 0.5), 6.0, 24.0);
  float scanWave = 0.5 + 0.5 * sin((q.y * lineFreq - U * 6.0 * p_motion) * 6.2831853);
  float scanSoft = 0.35 + 0.65 * smoothstep(0.26, 0.64, scanWave);
  float scanFlat = step(0.46, scanWave);

  // Glowing Fresnel edges + internal holographic wireframe structure.
  float rimOuter = stroke(dOuter, max(0.04, PIXEL * 0.6));
  float rimInner = stroke(dInner, max(0.026, PIXEL * 0.5)) * inBody;
  float orbitCov = fillw(dOrbit, 0.35) * fillw(dOuter + 0.04, 0.35);
  float latCov = fillw(dLat, 0.3) * fillw(dOuter + 0.08, 0.35);
  float detailWire = max(max(rimInner, orbitCov), latCov);
  float wireSoft = max(max(rimOuter, rimInner * 0.78), max(orbitCov * 0.95, latCov * 0.48));
  float wireFlat = step(0.5, max(rimOuter, detailWire));
  float edgeGlow = isSoft * EDGE * border * (0.78 * halo(abs(dOuter), 0.15) + 0.42 * halo(max(dOuter, 0.0), 0.25));

  // Gentle periodic flicker + brief brightness kick during a sideways slip.
  float flkWave = 0.5 + 0.5 * sin(6.2831853 * U * 9.0 + PLAY * 23.0) * cos(6.2831853 * U * 4.0);
  float flk = 1.0 - p_flicker * 0.22 * flkWave + 0.22 * p_flicker * (s1 + s2);

  // Colour: body blends primary (c0) toward accent (c2) via p_tint; orbital wireframe, inner ring & Fresnel edge glow
  // pop in accent (c2), while the sharp outer rim crest & slip flashes shine hot core (c1).
  vec3 baseCol = mix(c0, c2, clamp(p_tint, 0.0, 1.0));
  float accentMask = clamp(detailWire * 0.92 + (1.0 - inBody) * clamp(edgeGlow * 1.4, 0.0, 1.0) + rimOuter * 0.45, 0.0, 1.0);
  vec3 accented = mix(baseCol, c2, accentMask);
  float slipHit = clamp((s1 * band1 + s2 * band2) * p_flicker, 0.0, 1.0);
  float hot = clamp(rimOuter * 0.42 + slipHit * 0.65 + (1.0 - op) * 0.55, 0.0, 1.0);
  vec3 col = mix(accented, c1, hot);
  col = mix(col * clamp(mix(1.0, flk, 0.45), 0.72, 1.15), col, isSoft);

  float softA = clamp(max(max(inBody * scanSoft * 0.54, wireSoft * 0.96), edgeGlow) * border * flk, 0.0, 1.0);
  float flatA = max(step(0.5, inBody) * scanFlat, wireFlat) * border;
  return vec4(col, mix(flatA, softA, isSoft));
}`,
});
