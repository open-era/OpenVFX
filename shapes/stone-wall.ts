// Stone wall shapes: an opaque, rugged slab of interlocking angular rock faces that pushes up out of a cracked
// ground line and crumbles unevenly from its top crest, plus a jagged ground fissure along x for the wall's base.
import { defineShape } from '../core/define.ts';

export const stoneSlab = defineShape({
  name: 'stone-slab',
  about:
    'A solid, opaque rock wall of craggy interlocking stone slabs that rises out of a ground line and crumbles ' +
    'down from the top. c0 is sunlit stone, c1 shaded rock and crevices, c2 crisp bevelled ridge highlights.',
  params: {
    /** Half-width of the wall at the base in uv units. */
    halfW: 0.78,
    /** Full standing height of the wall above the ground line, in uv units. */
    fullH: 1.32,
    /** Y coordinate of the ground line in uv units. */
    floorY: -0.78,
    /** Number of interlocking rock pillars making up the wall (2..9). Rounded to a whole number. */
    segments: 5,
    /** Cragginess of peak heights and angled rock facets (0.1..1.2). */
    jagged: 0.6,
    /** Strength of stone fracture seams across the face (0..2). */
    cracks: 1,
    /** Rise progress out of the ground, 0..1. */
    rise: 1,
    /** Remaining height from top-down crumble, 1 standing .. 0 crumbled away. */
    remain: 1,
    /** 1 for flat/stepped themes (crisp cel planes, hard cut-off); 0 for smooth themes. */
    solid: 0,
    /** Per-play random seed offset, 0..1. */
    phase: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float rise = clamp(p_rise, 0.0, 1.0);
  float rem = clamp(p_remain, 0.0, 1.0);
  if (rise <= 0.01 || rem <= 0.015) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float W = max(p_halfW, 0.1);
  float H = max(p_fullH, 0.1);
  float fy = p_floorY;
  float N = clamp(floor(p_segments + 0.5), 2.0, 9.0);
  float ph = floor(fract(p_phase) * 79.0) + 1.0;

  // Map x to column index and evaluate the nearest 3 interlocking rock masses so the SDF is continuous everywhere.
  float fxAll = (uv.x / W * 0.5 + 0.5) * N;
  float baseCol = clamp(floor(fxAll), 0.0, N - 1.0);

  float d = 9.0;
  float winCol = baseCol;
  float winTop = fy;
  float winSlope = 0.0;
  float winDx = 0.0;
  float winHalf = W / N;
  float secondD = 9.0;

  for (int j = -1; j <= 1; j++) {
    float c = clamp(baseCol + float(j), 0.0, N - 1.0);
    float h1 = hash21(vec2(c + 1.0, ph));
    float h2 = hash21(vec2(c + 19.0, ph + 5.0));
    float h3 = hash21(vec2(c + 37.0, ph + 11.0));
    float h4 = hash21(vec2(c + 53.0, ph + 19.0));

    float colNorm = (c + 0.5) / N * 2.0 - 1.0; // -1..1 across wall
    float xC = colNorm * W * 0.94 + (h4 - 0.5) * (W / N) * 0.22;
    // Wide overlapping bases merge pillars into one heavy monolithic rock wall instead of separated posts.
    float halfCol = (W / N) * (1.24 + 0.16 * h1);

    // Broad earthen mound silhouette: taller craggy central mass, sturdy buttressed flanks.
    float arch = 1.08 - 0.26 * colNorm * colNorm;
    float heightVar = 1.0 + (h1 - 0.45) * 0.55 * p_jagged;
    // Uneven top-down crumble: pillars shear off at staggered rates as the wall collapses.
    float stag = 0.36 * h3;
    float colRem = clamp((rem - stag * (1.0 - rem)) / max(1.0 - stag * 0.5, 0.2), 0.0, 1.0);

    // Heavy trapezoidal buttress taper: wide grounded root, craggy narrowed top.
    float riseY = max(0.0, uv.y - fy);
    float yFrac = clamp(riseY / H, 0.0, 1.0);
    float sideChip = (vnoise(vec2(c * 3.1 + ph, (uv.y + (1.0 - rise) * H) * 5.0)) - 0.5) * 0.14 * p_jagged;
    float taper = 1.08 - 0.24 * yFrac + sideChip;

    // Asymmetric chiseled polygonal crest: angled roof + off-centre ridge peak so tops read as fractured rock.
    float lx = uv.x - xC;
    float peakOff = (h2 - 0.5) * halfCol * 0.7;
    float slope = (h2 - 0.5) * 0.75 * p_jagged;
    float ridge = abs(lx - peakOff) / max(halfCol, 0.02);
    float peakH = H * arch * heightVar * rise * colRem;
    float colTop = fy + peakH + slope * lx - ridge * 0.26 * H * p_jagged * rise * colRem;

    float dx = abs(lx) - halfCol * taper;
    float dyTop = uv.y - colTop;
    float dyBot = fy - uv.y;
    float dy = max(dyTop, dyBot);
    float dCol = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);
    if (colRem <= 0.02) dCol = 9.0;

    if (dCol < d) {
      secondD = d;
      d = dCol;
      winCol = c;
      winTop = colTop;
      winSlope = (lx < peakOff ? 1.0 : -1.0) * (0.35 + 0.5 * p_jagged) + slope;
      winDx = lx;
      winHalf = halfCol;
    } else {
      secondD = min(secondD, dCol);
    }
  }

  // Keep rock edges sharp and opaque in every theme (never blurry glowing fog in neon).
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float body = PIXEL > 0.0 ? fill(d) : fillw(d, 0.14);

  // Rock-attached Y coordinate pushes upward with the slab so strata and fracture planes physically rise out of the floor.
  float rockY = uv.y + (1.0 - rise) * H;
  float hNorm = clamp((uv.y - fy) / max(H * rise * rem, 0.05), 0.0, 1.0);
  float colRand = hash21(vec2(winCol + 7.0, ph + 17.0));

  // Directional chiseled facet lighting (light from upper-left): distinct sunlit left bevels and shadowed right planes.
  float leftFacet = smoothstep(-winHalf * 0.65, winHalf * 0.55, -winDx);
  float strata = vnoise(vec2(uv.x * 3.0 + ph * 0.37, rockY * 7.5 + colRand * 2.5));
  float chipPlane = vnoise(vec2(uv.x * 7.5 - rockY * 4.5 + ph * 0.71, rockY * 6.5 + uv.x * 4.0));
  float lightVal = clamp(0.35 * leftFacet + 0.35 * strata + 0.30 * chipPlane + 0.18 * winSlope + (colRand - 0.5) * 0.16, 0.0, 1.0);
  // Crisp stepped rock planes in flat/pixel themes, faceted stone chiselling in smooth themes.
  float shade = mix(smoothstep(0.18, 0.84, lightVal), floor(lightVal * 3.0 + 0.35) / 3.0, S);

  // Rich grounded shadow near the floor crack, sunlit chiseled stone across the upper face.
  vec3 stone = mix(c1, c0, clamp(0.14 + 0.68 * shade + 0.22 * hNorm, 0.0, 1.0));
  // Broad sun-facing planes catch the same light as the chiselled crest.
  float sun = smoothstep(0.36, 0.84, shade) * (0.42 + 0.43 * hNorm);
  stone = mix(stone, c2, sun);
  stone *= 0.66 + 0.34 * smoothstep(0.0, 0.36, hNorm);

  // Crisp bright bevelled ledge highlight along the jagged upper rock crest.
  float topDist = max(0.0, winTop - uv.y);
  float bevelW = max(0.075 * H * 0.5, 1.15 * px);
  float bevel = 1.0 - smoothstep(bevelW * 0.3, bevelW, topDist);
  stone = mix(stone, mix(c0, c2, 0.68), bevel * (0.58 + 0.3 * leftFacet));

  // Angular geological fractures & horizontal cleavage ledges (controlled by p_cracks), NOT ruler-straight posts.
  float crackAmt = clamp(p_cracks, 0.0, 2.0);
  float diagCrack = fbm(vec2(uv.x * 4.2 + rockY * 2.4 + ph * 0.53, rockY * 5.8 - uv.x * 1.6 + colRand * 1.7));
  float ledgeCrack = vnoise(vec2(uv.x * 2.6 + ph * 0.19, rockY * 8.2));
  float fLine = 1.0 - smoothstep(0.014, 0.044 + 0.016 * crackAmt, abs(diagCrack - 0.5));
  float hLedge = 1.0 - smoothstep(0.01, 0.032 + 0.01 * crackAmt, abs(ledgeCrack - 0.5));
  // Subtle rock valley seam only where two overlapping pillars meet in the upper half.
  float valley = 1.0 - smoothstep(0.0, max(0.032, 1.0 * px), abs(secondD - d));
  float upperValley = valley * smoothstep(0.18, 0.65, hNorm) * 0.55;
  // Extra fracture stress across the crumbling top edge while rem < 0.98.
  float crumbleCrack = (1.0 - smoothstep(0.0, 0.32 * H, topDist)) * (1.0 - smoothstep(0.84, 0.99, rem));
  float crevice = clamp((fLine * 0.8 + hLedge * 0.45 + upperValley) * clamp(crackAmt, 0.0, 1.5) + crumbleCrack * 0.72, 0.0, 1.0);
  stone = mix(stone, c1 * 0.32, crevice * 0.82);

  // Subtle rim edge on smooth themes so the rock silhouette pops cleanly on both dark and light backgrounds.
  float rimHighlight = (1.0 - S) * (1.0 - smoothstep(0.0, 0.045, abs(d))) * 0.32;
  stone = mix(stone, c2, rimHighlight * (0.35 + 0.65 * hNorm));

  return vec4(inked(stone, d), body);
}
`,
});

export const stoneFissure = defineShape({
  name: 'stone-fissure',
  about:
    'A jagged earthen ground crack along x where a stone wall breaks through the floor. c0 is the upturned rock rim, ' +
    'c1 the deep shadow chasm, c2 subtle fractured grit.',
  params: {
    /** Half-length of the crack along x in uv units. */
    halfW: 0.88,
    /** Half-thickness of the trench in uv units. */
    thick: 0.32,
    /** Crack detail strength (0..2). */
    cracks: 1,
    /** Openness 0..1; shrinks cleanly to 0 when closing. */
    open: 1,
    /** 1 for flat/pixel themes, 0 for smooth themes. */
    solid: 0,
    /** Per-play random seed offset, 0..1. */
    phase: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.02) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float W = max(p_halfW * open, 0.05);
  float th = max(p_thick * open, 0.02);
  float ph = floor(fract(p_phase) * 73.0) + 1.0;

  // Tapered jagged fissure trench along x with upturned rock teeth along its rim.
  float xNorm = clamp(abs(uv.x) / W, 0.0, 1.0);
  float zig = (vnoise(vec2(uv.x * 7.5 + ph * 0.41, 2.3)) - 0.5) * 0.48 * th * (0.5 + 0.5 * p_cracks);
  float widthAtX = th * (1.0 - xNorm * xNorm * 0.78) * (0.78 + 0.44 * vnoise(vec2(uv.x * 5.5 + ph, 7.1)));

  float dx = abs(uv.x) - W;
  float dy = abs(uv.y - zig) - widthAtX;
  float d = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);

  float cover = PIXEL > 0.0 ? fill(d) : fillw(d, 0.18);

  // Dark cracked chasm in the centre, upturned stone rim along the edges.
  float inner = smoothstep(-widthAtX * 0.6, -widthAtX * 0.04, dy);
  vec3 col = mix(c1 * 0.32, mix(c1, c0, 0.62), inner);
  float grit = step(0.66, vnoise(vec2(uv.x * 11.0 + ph, uv.y * 11.0)));
  col = mix(col, c2, grit * inner * 0.32 * (1.0 - 0.4 * S));

  return vec4(inked(col, d), cover);
}
`,
});
