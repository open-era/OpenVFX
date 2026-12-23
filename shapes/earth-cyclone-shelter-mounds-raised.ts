// Custom shapes for earth.cyclone-shelter-mounds-raised: a terraced rammed-clay refuge knoll
// and a heavy hand tamper that drops onto each damp clay course.
// All animated terms read U (0..1) and repeat a whole number of times per period so loops stay seamless.
import { defineShape } from '../core/define.ts';

/**
 * A raised shelter knoll built from horizontal compacted clay courses.
 * c0 is the main sunlit clay body, c1 the deeper damp-clay strata and terrace shadows,
 * and c2 the bright crown rim and fresh compaction sheen rippled by each tamper blow.
 */
export const rammedClayKnoll = defineShape({
  name: 'rammed-clay-knoll',
  about:
    'A tiered rammed-clay refuge knoll: c0 sunlit clay courses, c1 deeper damp strata and terrace shadows, ' +
    'c2 crown rim and compaction wave sheen. Set solid=1 on flat themes for crisp opaque courses.',
  params: {
    /** Total standing height of the knoll in quad uv units (bottom sits at y = -0.82). */
    height: 1.35,
    /** Half-width of the knoll base in quad uv units. */
    baseW: 0.84,
    /** Half-width of the flat refuge crown in quad uv units. */
    crownW: 0.48,
    /** Number of horizontal compacted clay courses (rounded to an integer, 2..6). */
    courses: 4,
    /** Tamper blows per period (rounded to an integer, 1..4). 0 holds steady. */
    tamps: 2,
    /** Compaction squash and sheen pulse strength on each blow (0..2). */
    settle: 1,
    /** Opening build progress (0..1): raises courses upward from the plain. */
    progress: 1,
    /** Constant per-play grain phase (0..1), fixed across loop periods. */
    phase: 0,
    /** 1 draws opaque flat-theme courses with no soft glow halo; 0 draws soft-lit courses. */
    solid: 0,
  },
  glsl: `
vec4 knollOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float N = clamp(floor(p_courses + 0.5), 2.0, 6.0);
  float prog = clamp(p_progress, 0.05, 1.0);
  float yBot = -0.82;

  // Impact impulse synced with the tamper drop: blow lands at cyc = 0.45 and settles smoothly by 0.90.
  float tamps = floor(p_tamps + 0.5);
  float cyc = tamps > 0.5 ? fract(U * tamps) : 0.0;
  float since = cyc - 0.45;
  float impact = tamps > 0.5 && since >= 0.0
    ? exp(-since * 8.5) * smoothstep(0.0, 0.035, since) * (1.0 - smoothstep(0.38, 0.52, since))
    : 0.0;
  float wavePos = tamps > 0.5 && since >= 0.0 ? clamp(since * 2.8, 0.0, 1.0) : 1.0;

  // Squash the active upper courses down and bulge their shoulders subtly on each blow.
  float squash = p_settle * 0.055 * impact;
  float bulge = p_settle * 0.042 * impact;
  float H = max(0.24, p_height * prog * (1.0 - squash));
  float yTop = yBot + H;

  // Normalised height along the mound (0 at plain footing, 1 at flat refuge crown).
  float h = clamp((uv.y - yBot) / max(H, 0.001), 0.0, 1.0);
  // Subtle hand-tamped clay undulation along the horizontal seams.
  float grain = sin(uv.x * 9.0 + p_phase * TAU) * 0.014 + sin(uv.x * 19.0 - p_phase * 11.3) * 0.006;
  float hCourse = clamp(h + grain * (1.0 - h * 0.5), 0.0, 0.9999);

  // Analytical terraced course profile: smooth shoulder steps so the SDF has zero jumps.
  // Subtle flared earthen skirt along the very bottom anchors the knoll onto the coastal plain.
  float cf = hCourse * N;
  float cIdx = floor(cf);
  float inC = fract(cf);
  float stepFrac = (cIdx + smoothstep(0.64, 1.0, inC) * 0.90) / N;
  float skirt = 0.055 * pow(1.0 - smoothstep(0.0, 0.16, h), 2.0);
  float topBulge = bulge * smoothstep(0.32, 1.0, h);
  float halfW = mix(p_baseW, p_crownW, pow(stepFrac, 0.88)) + skirt + topBulge;

  // Smooth rounded trapezoidal terraced SDF in uv units.
  float dSide = (abs(uv.x) - halfW) * 0.92;
  float dBot = yBot - uv.y;
  float dTop = uv.y - yTop;
  float dV = max(dBot, dTop);
  float corner = 0.036;
  vec2 q = vec2(max(dSide, 0.0), max(dV, 0.0));
  float d = length(q) + min(max(dSide, dV), 0.0) - corner;

  float bodyA = fill(d);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Course strata shading: strong alternating primary/secondary clay bands, sunlit left slope vs shaded
  // right flank, damp compacted lower edge inside each lift, and bold incised course seams.
  float alt = mod(cIdx, 2.0);
  float sideShade = smoothstep(-halfW * 0.55, halfW * 0.80, uv.x);
  float liftGrad = smoothstep(0.10, 0.86, inC);
  float secMix = clamp(0.12 + 0.34 * sideShade + 0.38 * alt + 0.24 * (1.0 - liftGrad) + 0.12 * (1.0 - h), 0.0, 0.94);
  // On flat themes, step the clay strata slightly crisper so each course reads unmistakably in toon and pixel.
  float secFlat = clamp(0.08 + 0.42 * alt + 0.26 * step(0.18, uv.x / max(halfW, 0.05)) + 0.20 * (1.0 - step(0.32, inC)), 0.0, 0.92);
  vec3 baseCol = mix(c0, c1, mix(secMix, secFlat, S * 0.78));

  // Subtle horizontal tamp-grain striations and compacted clay dimples inside each course.
  float stria = 0.5 + 0.5 * sin((hCourse * N * 3.0 + grain * 8.0) * TAU);
  float dimple = 0.5 + 0.5 * sin(uv.x * 16.0 + cIdx * 2.1 + p_phase * TAU);
  baseCol = mix(baseCol, c1, (0.10 * stria + 0.07 * dimple) * (1.0 - 0.45 * S));

  // Incised horizontal course seam lines between lifts (scaled to at least 1.25 art pixels on pixel themes).
  float seamDist = min(inC, 1.0 - inC) * (H / N);
  float seamW = max(0.026, 1.25 * px);
  float isInteriorSeam = step(0.5, cIdx + step(0.5, inC)) * step(cIdx + step(0.5, inC), N - 0.5);
  float seamMask = (1.0 - smoothstep(seamW * 0.4, seamW, seamDist)) * isInteriorSeam;
  baseCol = mix(baseCol, c1, seamMask * mix(0.82, 0.96, S));

  // Crisp sunlit terrace lip highlight right above each seam + bright compacted crown shelf in c2 (core).
  float lipMask = (1.0 - smoothstep(0.0, max(0.036, 1.35 * px), abs(inC - 0.16) * (H / N))) * (1.0 - sideShade * 0.60);
  float crownBand = 1.0 - smoothstep(0.0, max(0.078, 1.8 * px), abs(uv.y - (yTop - 0.032)));
  float crownMask = crownBand * step(uv.y, yTop + 0.025);

  // Compaction ripple sweeping down from the crown through the courses on each tamper blow.
  float waveBand = exp(-pow(abs((1.0 - h - wavePos) * 4.2), 2.0)) * impact * p_settle;
  float hiMix = clamp(crownMask * 0.78 + lipMask * 0.36 + waveBand * 0.88, 0.0, 0.96);
  baseCol = mix(baseCol, c2, hiMix);

  // Ground footing plinth shadow strip along the plain at yBot so the mound feels anchored.
  float footBand = 1.0 - smoothstep(0.0, max(0.065, 1.5 * px), uv.y - yBot);
  baseCol = mix(baseCol, c1, footBand * 0.62);

  vec4 col = vec4(inked(baseCol, d), bodyA);

  // Soft themes get a subtle warm rim glow around the compacted crown and active shock rim.
  if (S < 0.5) {
    float crownGlow = EDGE * (0.28 + 0.45 * impact * p_settle) * halo(max(d, 0.0), 0.12) * smoothstep(0.25, 0.95, h);
    vec4 gCol = vec4(mix(c0, c2, 0.6 + 0.4 * impact), crownGlow);
    col = knollOver(col, gCol);
  }

  return col;
}`,
});

/**
 * A stout hand tamper (ramming shoe, iron collar, vertical shaft and crossbar handle)
 * that drops onto the damp clay crown at each blow.
 * c0 is the main tamper head/handle (accent), c1 the bright collar/bevel highlight (core),
 * and c2 the dark compacted underside sole and shading (secondary).
 */
export const clayTamper = defineShape({
  name: 'clay-tamper',
  about:
    'A heavy hand tamper with a broad chamfered ramming shoe, braced collar and T-handle: ' +
    'c0 main tool body, c1 bevel and collar highlight, c2 heavy sole and shadow.',
  params: {
    /** Impact flash on the ramming shoe underside when striking clay (0..1). */
    strike: 0,
    /** 1 for opaque flat-theme rendering, 0 for soft-lit rendering. */
    solid: 0,
  },
  glsl: `
float sdBox2(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 tamperOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // 1. Heavy chamfered ramming shoe at the bottom (y: -0.78 to -0.24).
  float shoeH = clamp((uv.y - (-0.78)) / 0.54, 0.0, 1.0);
  float shoeW = mix(0.76, 0.58, shoeH);
  float dShoeX = (abs(uv.x) - shoeW) * 0.94;
  float dShoeY = abs(uv.y - (-0.51)) - 0.27;
  vec2 qShoe = vec2(max(dShoeX, 0.0), max(dShoeY, 0.0));
  float dShoe = length(qShoe) + min(max(dShoeX, dShoeY), 0.0) - 0.04;

  // 2. Braced socket collar connecting shoe to timber shaft (y: -0.26 to -0.02).
  float dCollar = sdBox2(uv - vec2(0.0, -0.14), vec2(0.28, 0.13), 0.035);

  // 3. Stout vertical timber shaft (y: -0.06 to +0.66).
  float dShaft = sdBox2(uv - vec2(0.0, 0.30), vec2(0.13, 0.38), 0.03);

  // 4. Crossbar T-handle at the top (y: +0.60 to +0.80).
  float dHandle = sdBox2(uv - vec2(0.0, 0.70), vec2(0.50, 0.11), 0.04);

  float d = min(min(dShoe, dCollar), min(dShaft, dHandle));
  float a = fill(d);

  // Directional shading across the tool: keep c0 (accent) crisp and vibrant on the sunlit body,
  // with c2 (secondary) grounding the right shadow edge and heavy compacted sole.
  float side = smoothstep(-0.55, 0.55, uv.x);
  vec3 colRgb = mix(c0, c2, 0.08 + 0.24 * side);

  // Heavy iron sole plate along the bottom of the shoe in c2 (secondary) + impact glint in c1 (core).
  float soleMask = (1.0 - smoothstep(0.0, max(0.09, 1.5 * px), uv.y - (-0.78))) * step(uv.y, -0.58);
  colRgb = mix(colRgb, c2, soleMask * 0.75);

  // Bright bevel ridge on top of shoe, socket collar, and top edge of T-handle in c1 (core).
  float collarMask = 1.0 - smoothstep(-0.01, max(0.025, 1.2 * px), dCollar);
  float shoeTopBevel = (1.0 - smoothstep(0.0, max(0.055, 1.4 * px), abs(uv.y - (-0.28)))) * step(abs(uv.x), 0.62);
  float handleTop = (1.0 - smoothstep(0.0, max(0.045, 1.3 * px), abs(uv.y - 0.76))) * step(abs(uv.x), 0.48);
  float hi = clamp(collarMask * 0.68 + shoeTopBevel * 0.72 + handleTop * 0.62 + soleMask * p_strike * 0.85, 0.0, 0.95);
  colRgb = mix(colRgb, c1, hi);

  vec4 outCol = vec4(inked(colRgb, d), a);

  // Soft-theme strike glow beneath the ramming shoe on impact.
  if (S < 0.5) {
    float g = EDGE * (0.22 + 0.55 * p_strike) * halo(max(dShoe, 0.0), 0.14);
    outCol = tamperOver(outCol, vec4(mix(c0, c1, 0.55 + 0.45 * p_strike), g));
  }

  return outCol;
}`,
});
