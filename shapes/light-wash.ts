// Screen-space shapes for transition.light-wash: a radiant flood of light swelling smoothly outward from a focal point
// to full coverage and receding cleanly back into the centre. Four distinct parts (wash, rays, corona, heart) keep
// every colour role and per-part style active across neon, toon, pixel and mixed themes.
import { defineShape } from '../core/define.ts';

/**
 * Shared focal-point and radial coordinate helpers used across all four light-wash layers so the wash, sunbeams,
 * wave crest and glowing heart stay locked to the exact same origin at every aspect ratio and offset.
 */
const WASH_SHARED = `
vec2 washFocal(float cx, float cy) {
  return clamp(ANCHOR + vec2(cx, cy), vec2(-0.92), vec2(0.92));
}

float washReach(vec2 focal) {
  return length(vec2(ASPECT, 1.0) * (1.0 + abs(focal)));
}

float washUnitScale(float units) {
  float uScale = UNIT > 0.0 ? UNIT * units : 1.0;
  return clamp(uScale, 0.4, 2.2);
}
`;

/**
 * The main swelling light wash: expands from the focal point with an ease that never jumps, reaches full opaque
 * coverage across every corner during the hold, and recedes cleanly back to the focal point.
 * c0 = primary (luminous wave body), c1 = secondary (outer atmospheric halo), c2 = core (bright focal heart).
 */
export const lightWashVeil = defineShape({
  name: 'light-wash-veil',
  about: 'A radial flood of light that swells from a focal point to full screen coverage and recedes smoothly back.',
  params: {
    bloom: 0, cx: 0, cy: 0, feather: 0.55, px: 0, calm: 0, units: 4.32,
  },
  glsl: `${WASH_SHARED}
vec4 shape(vec2 uv) {
  vec2 focal = washFocal(p_cx, p_cy);
  vec2 q = (uv - focal) * vec2(ASPECT, 1.0);
  float reach = washReach(focal);
  float nd = length(q) / max(reach, 0.001);
  if (p_calm > 0.5) {
    // Reduced motion: a calm, non-flashing deep twilight veil that cross-fades smoothly with no radial surge.
    vec3 calmCol = mix(c1, c0, 0.28) * 0.44;
    return vec4(calmCol, clamp(p_bloom, 0.0, 1.0));
  }
  float hard = step(0.5, p_px);
  float cel = step(EDGE, 0.2) * (1.0 - hard);
  // Feather scales with bloom so the core of the light is always solidly brighter than its edge (never a hollow ring).
  float fSpan = max(0.06, p_feather * 0.58) * (0.35 + 0.65 * smoothstep(0.0, 0.55, p_bloom));
  float front = p_bloom * 0.94 + p_bloom * p_bloom * (0.06 + fSpan);
  float innerSolid = max(0.0, front - fSpan);
  float softCov = 1.0 - smoothstep(innerSolid, max(front, 0.02), nd);
  float birthGlow = (1.0 - smoothstep(0.0, max(0.08, front * 0.92), nd)) * smoothstep(0.0, 0.14, p_bloom);
  softCov = max(softCov, birthGlow * 0.92);
  // Flat toon/pixel themes get crisp concentric luminous bands instead of muddy semi-transparent smears.
  float step3 = (step(nd, front) + step(nd, max(0.0, front - fSpan * 0.36)) + step(nd, max(0.0, front - fSpan * 0.72))) / 3.0;
  float cov = mix(softCov, step3, max(cel * 0.6, hard));
  cov *= smoothstep(0.0, 0.035, p_bloom);
  cov = mix(cov, 1.0, smoothstep(0.95, 0.995, p_bloom));
  // Keep the neon light wash evenly luminous from heart to halo so overlapping plays never dip luminance into a strobe,
  // while preserving strong secondary presence across the outer half of the screen in every theme.
  float holdLift = smoothstep(0.72, 1.0, p_bloom);
  float coreBand = 1.0 - smoothstep(0.0, mix(0.38, 0.76, p_bloom), nd);
  float outerBand = smoothstep(mix(0.14, 0.28, p_bloom), mix(0.58, 0.84, p_bloom), nd);
  vec3 outerLight = mix(c1, c2, 0.62);
  float haloShare = outerBand * mix(0.45, 0.84, smoothstep(0.35, 0.88, p_bloom));
  vec3 col = mix(c0, outerLight, haloShare);
  col = mix(col, c2, coreBand * mix(0.26, 0.34, holdLift));
  // Stepped cel/pixel bands keep secondary prominent around the outer ring so multi-colour lists read crisply.
  vec3 celOuter = mix(c1, c0, 0.22);
  vec3 celCol = mix(c0, celOuter, step(0.38, outerBand) * 0.88);
  celCol = mix(celCol, c2, step(0.46, coreBand) * mix(0.58, 0.66, holdLift));
  col = mix(col, celCol, max(cel * 0.65, hard * 0.78));
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});

/**
 * Delicate ethereal sunbeams fanning out from the focal point as the wash swells, softening into a luminous veil
 * during the peak hold and drawing cleanly back inward as the new scene reveals.
 * c0 = accent (radiant prismatic beams), c1 = core (inner sunlit glow), c2 = primary (beam blending).
 */
export const lightWashRays = defineShape({
  name: 'light-wash-rays',
  about: 'Delicate radial sunbeams fanning outward from the light-wash focal point and receding back to centre.',
  params: {
    bloom: 0, cx: 0, cy: 0, rays: 8, px: 0, calm: 0, units: 4.32,
  },
  glsl: `${WASH_SHARED}
vec4 shape(vec2 uv) {
  if (p_rays < 0.5 || p_bloom <= 0.002) return vec4(c0, 0.0);
  vec2 focal = washFocal(p_cx, p_cy);
  vec2 q = (uv - focal) * vec2(ASPECT, 1.0);
  float reach = washReach(focal);
  float nd = length(q) / max(reach, 0.001);
  float ang = atan(q.y, q.x + 1e-5);
  float hard = step(0.5, p_px);
  if (p_calm > 0.5) {
    // Serene tiny soft sunbeam halo at the focal point (well under 25% of a 10-degree field, zero spin, zero flash).
    float rSmall = pow(1.0 - smoothstep(0.0, 0.14, nd), 1.6);
    float spokes = 0.5 + 0.5 * cos(ang * p_rays + PLAY * 6.2831853);
    float aCalm = rSmall * (0.25 + 0.75 * pow(spokes, 2.5)) * p_bloom * 0.36;
    return vec4(mix(c0, c1, 0.3), aCalm);
  }
  // Very slow serene angular drift so rays feel alive without sweeping rapidly across cells.
  float drift = T * 0.06 + PLAY * 6.2831853;
  float b1 = 0.5 + 0.5 * cos(ang * p_rays + drift);
  float b2 = 0.5 + 0.5 * cos(ang * max(2.0, floor(p_rays * 0.5)) - drift * 0.5 + 1.1);
  float beam = pow(b1, 3.2) * 0.76 + pow(b2, 4.0) * 0.34;
  beam = mix(smoothstep(0.12, 0.86, beam), step(0.54, beam), hard * 0.85);
  float span = p_bloom * 1.24;
  float radial = (1.0 - smoothstep(span * 0.22, span + 0.05, nd)) * smoothstep(0.0, 0.10, nd);
  float env = smoothstep(0.0, 0.14, p_bloom);
  float holdSoft = mix(0.46, 0.34, smoothstep(0.82, 1.0, p_bloom));
  float cov = beam * radial * env * holdSoft;
  // Luminous ray tint keeps accent vivid while staying close to the wash's brightness so beams never strobe.
  vec3 col = mix(c0, c1, 0.42 + (1.0 - smoothstep(0.0, 0.45, nd)) * 0.20);
  col = mix(col, c2, smoothstep(0.6, 1.0, nd) * 0.18);
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});

/**
 * Luminous pearlescent wave crest riding along the expanding and receding frontier of the light wash.
 * c0 = accent (leading iridescent crest), c1 = primary (inner trail), c2 = secondary (outer fringe).
 */
export const lightWashCorona = defineShape({
  name: 'light-wash-corona',
  about: 'A glowing pearlescent wave crest riding the expanding and receding edge of the light wash.',
  params: {
    bloom: 0, cx: 0, cy: 0, rim: 0.22, feather: 0.55, px: 0, calm: 0, units: 4.32,
  },
  glsl: `${WASH_SHARED}
vec4 shape(vec2 uv) {
  if (p_rim <= 0.002 || p_bloom <= 0.002) return vec4(c0, 0.0);
  vec2 focal = washFocal(p_cx, p_cy);
  vec2 q = (uv - focal) * vec2(ASPECT, 1.0);
  float reach = washReach(focal);
  float nd = length(q) / max(reach, 0.001);
  float uScale = washUnitScale(p_units);
  float hard = step(0.5, p_px);
  if (p_calm > 0.5) {
    float aCalm = exp(-pow(abs((nd - 0.09) / 0.045), 2.0)) * p_bloom * 0.32;
    return vec4(mix(c0, c1, 0.35), clamp(aCalm, 0.0, 1.0));
  }
  float fSpan = max(0.06, p_feather * 0.58) * (0.35 + 0.65 * smoothstep(0.0, 0.55, p_bloom));
  float front = p_bloom * 0.82 + p_bloom * p_bloom * (0.18 + fSpan * 0.30);
  float bandW = max(max(PIXEL * 1.4, 0.055), p_rim * 0.58 * mix(1.0, uScale, 0.45));
  float distToEdge = abs(nd - front);
  float softRing = pow(1.0 - smoothstep(0.0, bandW, distToEdge), 1.6);
  float pixRing = step(distToEdge, bandW * 0.45);
  float ring = mix(softRing, pixRing, hard);
  float ang = atan(q.y, q.x + 1e-5);
  float wave = 0.90 + 0.10 * sin(ang * 5.0 + T * 0.35 + PLAY * 6.2831853);
  float rimFade = smoothstep(0.0, 0.09, p_rim);
  float env = smoothstep(0.08, 0.36, p_bloom) * (1.0 - 0.55 * smoothstep(0.90, 1.0, p_bloom)) * rimFade;
  float cov = ring * wave * env * 0.30;
  float side = smoothstep(-bandW, bandW, nd - front);
  vec3 col = mix(c1, mix(c0, c1, 0.45), smoothstep(0.10, 0.72, 1.0 - distToEdge / max(bandW, 0.01)));
  col = mix(col, mix(c2, c1, 0.65), side * 0.24);
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});

/**
 * Radiant focal heart at the origin: a luminous orb and delicate four-point star glint that opens the bloom and is the
 * last point of light to draw shut at the end of the transition.
 * c0 = core (bright heart), c1 = primary (halo), c2 = accent (star cross glint).
 */
export const lightWashHeart = defineShape({
  name: 'light-wash-heart',
  about: 'The glowing focal orb and delicate four-point star glint at the centre of the light wash.',
  params: {
    bloom: 0, cx: 0, cy: 0, px: 0, calm: 0, units: 4.32,
  },
  glsl: `${WASH_SHARED}
vec4 shape(vec2 uv) {
  if (p_bloom <= 0.002) return vec4(c0, 0.0);
  vec2 focal = washFocal(p_cx, p_cy);
  vec2 q = (uv - focal) * vec2(ASPECT, 1.0);
  float reach = washReach(focal);
  float nd = length(q) / max(reach, 0.001);
  float uScale = washUnitScale(p_units);
  float hard = step(0.5, p_px);
  if (p_calm > 0.5) {
    float aDot = pow(1.0 - smoothstep(0.0, 0.11, nd), 2.0) * p_bloom * 0.55;
    return vec4(mix(c1, c2, 0.35), clamp(aDot, 0.0, 1.0));
  }
  float orbR = (0.09 + 0.36 * p_bloom) * mix(1.0, uScale, 0.4);
  float softOrb = 1.0 - smoothstep(0.0, orbR, nd);
  float pixOrb = step(nd, orbR * 0.56);
  float orb = mix(softOrb * softOrb, pixOrb, hard);
  vec2 rq = rot2(PLAY * 0.785398) * (q / max(reach, 0.001));
  float starLen = (0.14 + 0.40 * p_bloom) * mix(1.0, uScale, 0.35);
  float starW = max(PIXEL * 0.85, 0.024 * (0.4 + 0.6 * p_bloom));
  float sx = (1.0 - smoothstep(0.0, starW, abs(rq.y))) * (1.0 - smoothstep(0.0, starLen, abs(rq.x)));
  float sy = (1.0 - smoothstep(0.0, starW, abs(rq.x))) * (1.0 - smoothstep(0.0, starLen, abs(rq.y)));
  float star = max(sx, sy) * mix(1.0, 0.45, smoothstep(0.85, 1.0, p_bloom));
  float env = smoothstep(0.0, 0.08, p_bloom);
  float cov = clamp(max(orb * 0.62, star * 0.52) * env, 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(orb * 0.68, 0.0, 1.0));
  col = mix(col, c2, clamp(star * (1.0 - orb * 0.62) * 0.78, 0.0, 1.0));
  return vec4(col, cov);
}`,
});
