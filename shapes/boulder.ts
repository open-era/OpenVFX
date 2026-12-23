// Shapes for earth.boulder-throw: a craggy faceted boulder that tears upward out of the ground,
// and a jagged radial ground-fissure crater for tear-up and smash impact.
import { defineShape } from '../core/define.ts';

/**
 * A chunky, angular faceted boulder with flat chiseled stone planes, fracture veins and an emerge clip plane.
 * c0 = lit stone face (primary), c1 = shaded rock facets (secondary), c2 = sharp ridges and fracture seams (accent).
 */
export const boulder = defineShape({
  name: 'boulder',
  about: 'A craggy faceted boulder with chiseled stone planes, fracture seams and an upward ground-emerge clip.',
  params: {
    /** Outer radius as a fraction of the quad half-size; kept below 0.84 so edges and glow stay inside the quad. */
    radius: 0.78,
    /** Facet irregularity, 0..0.45. Higher values carve sharper, chunkier stone faces. */
    rough: 0.34,
    /** Rotation of the rock silhouette and facets in radians, keeping lighting and ground clip upright. */
    spin: 0,
    /** 0..1: how far the rock has torn out of the ground plane. 1 draws the full boulder. */
    emerge: 1,
    /** Visibility of mineral fracture veins and edge catchlights (c2), 0..1. */
    cracks: 0.9,
    /** Per-play facet variation seed, 0..1. */
    seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_spin) * uv;
  float s0 = fract(p_seed + PLAY * 0.731);

  // Build a bold, irregular 7-sided stone silhouette as the intersection of chiseled half-planes.
  float dRock = -2.0;
  float dSecond = -2.0;
  vec2 winNormal = vec2(0.0, 1.0);
  float facetId = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float jitter = (hash21(vec2(fi + 1.3, s0 * 37.0)) - 0.5) * 0.44;
    float ang = (fi + 0.5) * 0.8975979 + jitter;
    vec2 n = vec2(cos(ang), sin(ang));
    // Alternate deeper and wider cuts so the rock silhouette is chunky and asymmetric, never a smooth circle.
    float cutRand = hash21(vec2(fi + 9.7, s0 * 53.0));
    float cut = p_radius * (1.0 - p_rough * (0.25 + 0.75 * cutRand));
    float plane = dot(q, n) - cut;
    if (plane > dRock) {
      dSecond = dRock;
      dRock = plane;
      winNormal = n;
      facetId = fi;
    } else if (plane > dSecond) {
      dSecond = plane;
    }
  }

  // Subtle chiseled edge irregularity along the stone perimeter.
  float crag = (vnoise(q * 3.6 + s0 * 11.0) - 0.5) * 0.06 * p_rough;
  float d = dRock + crag;

  // Emerge clip: while tearing out of the ground (p_emerge < 1), slice cleanly along a ragged earth lip.
  float rip = (sin(uv.x * 15.0 + s0 * 19.0) * 0.04 + sin(uv.x * 27.0 + 1.7) * 0.02) * (1.0 - smoothstep(0.92, 1.0, p_emerge));
  float cutY = mix(p_radius * 0.86, -p_radius * 1.38, p_emerge) + rip;
  float dClip = cutY - uv.y;
  float emergeClip = step(p_emerge, 0.995);
  d = mix(d, max(d, dClip), emergeClip);

  // Chiseled 3D-like planar facet shading: top-left planes lit (c0), underside planes deeply shaded (c1),
  // with crisp bevel ridges where adjacent planes meet.
  vec2 worldN = rot2(p_spin) * winNormal;
  vec2 lightDir = normalize(vec2(-0.55, 0.84));
  float bevel = smoothstep(-0.34, -0.02, dRock);
  float topLight = dot(uv / max(p_radius, 0.05), lightDir);
  float planeLight = dot(worldN, lightDir);
  float grain = fbm(q * 3.2 + s0 * 17.0);
  float facetVar = (hash21(vec2(facetId + 2.1, s0 * 23.0)) - 0.5) * 0.28;
  float shade = clamp(0.46 + 0.42 * mix(topLight, planeLight, 0.55 * bevel) + (grain - 0.5) * 0.32 + facetVar, 0.0, 1.0);
  // Three-tone cel rock shading on flat themes, smooth directional stone shading on soft themes.
  float cel = mix(0.0, 0.55, step(0.32, shade)) + 0.45 * step(0.64, shade);
  float lit = mix(smoothstep(0.18, 0.82, shade), cel, 1.0 - EDGE);
  vec3 body = mix(c1, c0, lit);

  // Inner crown facet ridge and bold jagged mineral veins in c2 (accent).
  float ridgeEdge = (1.0 - smoothstep(0.0, 0.09, abs(dRock - dSecond))) * smoothstep(-0.32, -0.04, dRock);
  float v1 = abs(vnoise(q * 3.8 + s0 * 29.0) - 0.5);
  float v2 = abs(vnoise(rot2(1.25) * q * 4.6 + s0 * 41.0) - 0.5);
  float seamD = min(v1, v2) - 0.055;
  float seam = fillw(seamD, 0.28) * (1.0 - smoothstep(-0.04, 0.0, d)) * p_cracks;
  float rimCatch = smoothstep(-0.22, -0.02, d) * smoothstep(0.05, 0.65, topLight) * p_cracks;
  vec3 col = mix(body, c2, clamp(seam * 0.88 + rimCatch * 0.6 + ridgeEdge * 0.45 * p_cracks, 0.0, 1.0));

  // Crisp silhouette in flat themes, subtle outer energy rim in soft themes.
  float bodyA = fill(d);
  float haloA = EDGE * 0.36 * halo(max(d, 0.0), 0.14);
  float a = max(bodyA, haloA);
  vec3 outCol = mix(c2, inked(col, d), clamp(bodyA * 1.4, 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/**
 * Jagged radial ground fissures around a broken-earth crater pit, designed for space: 'ground'.
 * Animate `open` and `width` down to 0 to close cleanly in flat/pixel themes without fading.
 * c0 = torn rock lip (primary), c1 = bright stress fractures (accent), c2 = deep crater pit (secondary).
 */
export const groundCrack = defineShape({
  name: 'ground-crack',
  about: 'Jagged radial ground fissures around a torn crater pit; shrinks cleanly by width and open.',
  params: {
    /** 0..1: radial opening of the fissures and crater pit. */
    open: 1,
    /** Number of main radial crack arms (3..8). */
    arms: 6,
    /** Base half-width of the cracks near the pit, in uv units; 0 draws nothing. */
    width: 0.075,
    /** Radius of the central torn pit, in uv units. */
    pit: 0.28,
    /** Max radial reach of the cracks, kept <= 0.84 inside the quad. */
    reach: 0.82,
    /** Per-play crack pattern seed, 0..1. */
    seed: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float wScale = p_width * smoothstep(0.01, 0.12, p_open);
  float vis = step(0.45 * px, wScale);
  float s0 = fract(p_seed + PLAY * 0.419);
  float armCount = clamp(floor(p_arms + 0.5), 3.0, 8.0);

  // Craggy polygonal crater pit built from irregular flat-sided fracture planes (no smooth flower lobes).
  float dPit = -2.0;
  for (int j = 0; j < 7; j++) {
    float fj = float(j);
    float pj = (hash21(vec2(fj + 5.7, s0 * 47.0)) - 0.5) * 0.42;
    float pa = (fj + 0.3) * 0.8975979 + pj + s0 * 6.2831853;
    vec2 pn = vec2(cos(pa), sin(pa));
    float pr = p_pit * p_open * (0.76 + 0.42 * hash21(vec2(fj + 13.1, s0 * 71.0)));
    dPit = max(dPit, dot(uv, pn) - pr);
  }
  dPit += (vnoise(uv * 7.5 + s0 * 13.0) - 0.5) * 0.03 * p_open;
  float pitR = p_pit * p_open;
  // Raised broken-slab collar around the pit edge.
  float dCollar = abs(dPit - wScale * 0.65) - wScale * 0.85;

  // Sharp, angular tapering fissure cracks (triangular wedge tapering to a razor tip, no rounded bulbs).
  float dCrack = 1.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, armCount);
    float jitter = (hash21(vec2(fi + 3.1, s0 * 61.0)) - 0.5) * 0.48;
    float a = (fi / armCount) * 6.2831853 + jitter + s0 * 6.2831853;
    vec2 dir = vec2(cos(a), sin(a));
    vec2 perp = vec2(-dir.y, dir.x);
    float len = p_reach * p_open * (0.64 + 0.36 * hash21(vec2(fi + 11.4, s0 * 43.0)));
    float along = dot(uv, dir);
    float frac = clamp(along / max(len, 0.001), 0.0, 1.0);
    // Sharp dog-leg kink at mid-crack using piecewise triangle wave.
    float kink = (abs(fract(frac * 2.0 + 0.25 + fi * 0.37) - 0.5) - 0.25) * 0.26 * frac * (1.0 - frac * 0.2);
    float across = abs(dot(uv, perp) - kink);
    float halfW = wScale * (1.0 - frac) * (1.0 - 0.25 * frac);
    float dSide = across - halfW;
    float dEnd = max(-along, along - len);
    float dArm = max(dSide, dEnd);
    dCrack = min(dCrack, mix(1.0, dArm, on));
  }

  float dAll = min(dPit, dCrack);
  float fillA = fill(dAll);
  float collarA = fillw(dCollar, 0.26) * smoothstep(-0.02, 0.03, dPit);
  float rimA = fillw(abs(dCrack) - max(wScale * 0.35, 0.65 * PIXEL), 0.22) * smoothstep(0.0, 0.06, dPit);
  float haloA = EDGE * 0.36 * halo(max(dAll, 0.0), 0.11);
  float a = max(max(fillA, max(collarA, rimA)), haloA) * vis;

  // Deep crater interior in c2 (secondary), torn earth collar in c0 (primary), sharp jagged fissures in c1 (accent).
  float inPit = smoothstep(0.02, -pitR * 0.45, dPit);
  vec3 base = mix(c0, c2, clamp(inPit * 0.9, 0.0, 1.0));
  float crackHit = fill(dCrack) * smoothstep(-0.02, 0.08, dPit);
  vec3 col = mix(base, c1, clamp(rimA * 0.78 + crackHit * 0.55 + (1.0 - fillA) * 0.35, 0.0, 1.0));
  return vec4(inked(col, min(dAll, dCollar)), a);
}`,
});
