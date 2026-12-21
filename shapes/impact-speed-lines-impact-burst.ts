// Speed Lines Impact Burst shapes: a curved padded sparring shield pad, a tapered hardwood bo staff
// tip stopping dead on contact, a stepped progressive fan of radial comic speed lines that thin away,
// and a crisp contact starburst flash.
import { defineShape } from '../core/define.ts';

/**
 * Curved padded sparring shield absorbing a horizontal bo-staff strike from the left: thick stitched
 * leather cushion in c0 (secondary), target strike zone panel in c1 (accent), and bright contact
 * impact crease on the front face in c2 (core).
 */
export const boShieldPad = defineShape({
  name: 'bo-shield-pad',
  about:
    'A curved padded martial-arts shield absorbing a strike: c0 padded cushion body, c1 target strike panel, ' +
    'c2 bright contact impact crease.',
  params: {
    /** Impact compression/bowing 0..1 on the left face where the bo staff hits. */
    dent: 1,
    /** Open/close visibility 0..1. */
    open: 1,
    /** 1 for flat/opaque themes, 0 for soft shaded themes. */
    solid: 0,
  },
  thin: 'open',
  glsl: `
vec4 bspOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.002) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = mix(0.24, 1.0, open);
  float dent = clamp(p_dent, 0.0, 1.0);

  // Curved sparring shield bowing slightly right as the staff tip drives into its centre.
  float bow = (0.12 + 0.14 * dent) * (1.0 - clamp(uv.y * uv.y / max(0.60 * sc * sc, 0.04), 0.0, 1.0));
  vec2 q = vec2(uv.x - bow * sc, uv.y);

  // Thick rounded-capsule sparring pad silhouette, well inside [-0.82, 0.82].
  vec2 b = abs(q) - vec2(0.32 * sc, 0.62 * sc);
  float dPad = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.16 * sc;

  float body = fill(dPad) * step(0.10, open);
  float insideMask = mix(1.0 - smoothstep(-0.01, 0.005, dPad), body, S);
  float quadFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));

  // Cushion shading: slightly brighter left strike face, deeper stitched back grip side.
  float sideShade = smoothstep(-0.40 * sc, 0.44 * sc, q.x);
  vec3 softPad = mix(c0, c0 * 0.68, sideShade * 0.60);
  vec3 flatPad = mix(c0, c0 * 0.76, step(0.45, sideShade));
  vec4 col = vec4(mix(softPad, flatPad, S), body * quadFade);

  // Target strike-zone panel inset on the front-left face of the padded shield in c1 (accent).
  vec2 bTgt = abs(q - vec2(-0.14 * sc, 0.0)) - vec2(0.14 * sc, 0.38 * sc);
  float dTarget = length(max(bTgt, vec2(0.0))) + min(max(bTgt.x, bTgt.y), 0.0) - 0.08 * sc;
  float tgtA = fillw(dTarget, 0.10) * insideMask;
  col = bspOver(vec4(c1, tgtA * mix(0.88, 1.0, S) * quadFade), col);

  // Bright impact compression crease right at the contact point on the front leather face in c2 (core).
  float dCrease = length(vec2((q.x + 0.36 * sc) / max(0.14 * sc, 0.03), q.y / max(0.28 * sc, 0.04))) - 1.0;
  float creaseA = max(fillw(dCrease * 0.12 * sc, 0.10), (1.0 - S) * EDGE * 0.72 * halo(max(dCrease * 0.12 * sc, 0.0), 0.12)) * dent * insideMask;
  col = bspOver(vec4(c2, clamp(creaseA, 0.0, 1.0) * quadFade), col);

  // Clean outer rim highlight on soft themes.
  float rimGlow = (1.0 - S) * EDGE * 0.35 * halo(max(dPad, 0.0), 0.10) * open * quadFade;
  col = bspOver(col, vec4(c1, rimGlow));

  float inkD = dPad * max(1.0, 0.06 / max(0.08 * sc, 1e-4));
  return vec4(inked(col.rgb, inkD), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * Tapered hardwood bo staff tip thrusting horizontally from the left and stopping dead at the right
 * end of its quad, with a crisp accent grip/ferrule band and white-hot contact tip.
 */
export const boStaffTip = defineShape({
  name: 'bo-staff-tip',
  about:
    'A tapered bo staff tip stopping dead on impact: c0 polished wooden shaft, c1 wrapped ferrule band, ' +
    'c2 bright impact tip highlight.',
  params: {
    /** Contact flash glow on the tip 0..1. */
    flash: 1,
    /** Open/close thickness/visibility 0..1. */
    open: 1,
    /** 1 for flat/opaque themes, 0 for soft shaded themes. */
    solid: 0,
  },
  thin: 'open',
  glsl: `
vec4 bstOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.002) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = mix(0.22, 1.0, open);
  float flash = clamp(p_flash, 0.0, 1.0);

  // Horizontal tapered bo staff running from x = -0.82 to right contact tip x = +0.76.
  float tx = clamp((uv.x + 0.82) / 1.58, 0.0, 1.0);
  float halfH = max(mix(0.22, 0.145, tx) * sc, max(1.1 * px, 1.3 * PIXEL * S));
  float xEnd = max(-0.82 * sc - uv.x, uv.x - 0.76 * sc);
  float dStaff = max(abs(uv.y) - halfH, xEnd) - 0.03 * sc;

  float body = fill(dStaff) * step(0.10, open);
  float insideMask = mix(1.0 - smoothstep(-0.01, 0.005, dStaff), body, S);
  float quadFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));

  // Cylindrical staff shading (bright upper specular highlight, deeper lower underside).
  float cyl = smoothstep(-halfH, halfH, uv.y);
  vec3 softWood = mix(c0 * 0.68, mix(c0, c2, 0.35), cyl);
  vec3 flatWood = mix(c0 * 0.78, c0, step(0.35, cyl));
  vec4 col = vec4(mix(softWood, flatWood, S), body * quadFade);

  // Crisp wrapped ferrule / grip band near the staff tip in c1 (accent).
  float dBand = max(abs(uv.x - 0.24 * sc) - 0.14 * sc, abs(uv.y) - halfH * 1.05);
  float bandA = fillw(dBand, 0.09) * insideMask;
  col = bstOver(vec4(c1, bandA * quadFade), col);

  // White-hot impact tip highlight where the bo staff stops dead against the shield in c2 (core).
  float dTip = length(vec2((uv.x - 0.74 * sc) / max(0.16 * sc, 0.03), uv.y / max(halfH * 1.1, 0.04))) - 1.0;
  float tipA = max(fillw(dTip * 0.10 * sc, 0.08), (1.0 - S) * EDGE * 0.75 * halo(max(dTip * 0.10 * sc, 0.0), 0.12)) * (0.45 + 0.55 * flash) * open;
  col = bstOver(vec4(c2, clamp(tipA, 0.0, 1.0) * quadFade), col);

  float inkD = dStaff * max(1.0, 0.06 / max(halfH, 1e-4));
  return vec4(inked(col.rgb, inkD), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * Stepped radial speed-line fan snapping out from the contact point: N razor-sharp rays fanning
 * across ~200 deg, where each ray stretches progressively further than its neighbour, then the
 * entire fan thins cleanly down to hairlines and vanishes with zero grey ghosting.
 */
export const boRadialSpeedFan = defineShape({
  name: 'bo-radial-speed-fan',
  about:
    'A stepped fan of radial impact speed lines snapping out from the contact point: c0 razor-white inner rays, ' +
    'c1 luminous primary ray edges, c2 chromatic accent step-rays.',
  params: {
    /** Number of radial rays in the fan (6..18, rounded to integer). */
    rays: 11,
    /** Angular half-spread of the fan in radians (1.1..2.4; centred toward -x away from shield). */
    spread: 1.85,
    /** Outward snap extension progress 0..1. */
    reach: 1,
    /** Thinning width factor 0..1: full bold rays on snap, thinning cleanly to 0 over a few frames. */
    thin: 1,
    /** Base ray angular thickness multiplier (0.45..1.85). */
    thick: 1,
    /** Constant per-play seed offset 0..1 for subtle comic ray stepping variety. */
    phase: 0,
    /** Interleaved ray group, or -1 for the complete fan. */
    group: -1,
    /** 1 for flat/opaque comic/pixel rays, 0 for soft glowing rays. */
    solid: 0,
  },
  thin: 'thin',
  glsl: `
vec4 shape(vec2 uv) {
  const float PI = 3.14159265;
  float S = clamp(p_solid, 0.0, 1.0);
  float thin = clamp(p_thin, 0.0, 1.0);
  float reach = clamp(p_reach, 0.0, 1.0);
  if (thin <= 0.004 || reach <= 0.004) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  // Fan opens symmetrically around the contact point facing back/outward from the shield face (-x = angle PI).
  // Remap angle so 0 is straight back (-x), +/-PI is straight forward (+x).
  float ang = atan(uv.y, -uv.x);
  float halfSpread = clamp(p_spread, 0.85, 2.75);
  float n = max(4.0, floor(p_rays + 0.5));

  float stepA = (2.0 * halfSpread) / n;
  float idx = floor((ang + halfSpread) / stepA);
  float inFan = step(0.0, idx) * step(idx, n - 1.0);
  if (p_group >= 0.0 && abs(mod(idx, 3.0) - p_group) > 0.5) return vec4(0.0);
  float centerA = -halfSpread + (idx + 0.5) * stepA;
  float dAng = abs(ang - centerA);

  // Each ray stretches a little further than its neighbour in a crisp stepped progression!
  // Combines a monotonic staircase wrap (0..3) with gentle crown emphasis, kept strictly inside r <= 0.80.
  float stair = fract((idx + floor(p_phase * 4.0)) * 0.29 + 0.18);
  float crown = 0.78 + 0.22 * cos((centerA / max(halfSpread, 0.2)) * 1.4);
  float maxLen = (0.44 + 0.36 * stair) * crown * reach;
  float minStart = 0.10 + 0.05 * (1.0 - stair);

  // Distance perpendicular to the ray centreline in uv units, tapering sharply to a needle tip at maxLen.
  float perp = r * sin(min(dAng, 1.5));
  float alongT = clamp((r - minStart) / max(maxLen - minStart, 0.04), 0.0, 1.0);
  float taper = (1.0 - alongT * 0.92) * smoothstep(0.0, 0.12, alongT);

  // Flat/pixel themes get bold, unbroken graphic manga speed wedges that still thin cleanly down to hairlines!
  float baseW = mix(0.025 + 0.015 * stair, 0.044 + 0.022 * stair, S) * p_thick * thin;
  float minFlatW = max(0.85 * px, 0.95 * PIXEL) * S * step(0.16, thin) * (1.0 - step(0.92, alongT));
  float rayW = max(baseW * taper, minFlatW);

  float dEnd = max(minStart - r, r - maxLen);
  float dRay = max(perp - rayW, dEnd);

  float quadFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float cut = step(mix(0.004, 0.12, S), thin) * inFan;

  float coreA = fillw(dRay, max(rayW * 1.6, 0.05)) * cut;
  float softHalo = (1.0 - S) * EDGE * 0.72 * halo(max(dRay, 0.0), max(baseW * 2.4, 0.06)) * cut;
  float a = max(coreA, softHalo) * quadFade;

  // Inner needle is blazing white c0 (core), outer ray sheath blends to c1 (primary) and c2 (accent) on longer rays!
  float isAccentRay = step(0.55, fract(idx * 0.5 + 0.1));
  vec3 edgeCol = mix(c1, c2, isAccentRay * 0.85);
  float hotCore = 1.0 - smoothstep(0.0, max(rayW * 0.65, 0.01), perp);
  vec3 rgb = mix(edgeCol, c0, clamp(hotCore * mix(0.85, 0.72, S) + (1.0 - alongT) * 0.25, 0.0, 1.0));

  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Crisp martial-arts contact starburst flash right at the staff-tip impact point.
 */
export const boContactStar = defineShape({
  name: 'bo-contact-star',
  about:
    'A sharp comic impact starburst at the staff contact point: c0 bright core star, c1 primary outer spikes, ' +
    'c2 chromatic accent halo ring.',
  params: {
    /** Star expansion radius 0..0.78. */
    radius: 0.62,
    /** Open/close visibility 0..1. */
    open: 1,
    /** 1 for flat/opaque comic pop, 0 for soft luminous burst. */
    solid: 0,
  },
  thin: 'open',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.004) return vec4(0.0);

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Crisp asymmetric 8-point martial-arts impact star (kept comfortably inside r <= 0.78).
  float spike = abs(cos(ang * 4.0));
  float starR = p_radius * open * mix(0.32, 1.0, pow(spike, 1.8));
  float dStar = r - starR;

  float quadFade = 1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y)));
  float body = fill(dStar) * step(0.10, open);
  float haloA = (1.0 - S) * EDGE * 0.75 * halo(max(dStar, 0.0), 0.16) * open;
  float a = max(body, haloA) * quadFade;

  float center = 1.0 - smoothstep(0.0, max(p_radius * 0.48 * open, 0.04), r);
  vec3 rgb = mix(mix(c1, c2, 0.55), c0, clamp(center * 0.85 + 0.15, 0.0, 1.0));

  float inkD = dStar * max(1.0, 0.08 / max(p_radius * 0.25 * open, 1e-4));
  return vec4(inked(rgb, inkD), clamp(a, 0.0, 1.0));
}`,
});
