// Fog wall raising shapes: a mortised tamarack timber building frame (`tamarackFrame`), a pressed swirling river-mist
// brick (`mistBrick`), a billowing river cloud bed (`riverMistBed`), and a luminous sealing mist wall (`mistWallSeal`).
import { defineShape } from '../core/define.ts';

/**
 * Mortised tamarack timber frame: two vertical posts, bottom sill, top overhanging header lintel, four diagonal
 * corner knee-braces, and four bright wooden mortise pegs. Raises cleanly from the bottom sill via `reveal`.
 */
export const tamarackFrame = defineShape({
  name: 'tamarack-frame',
  about:
    'A mortised tamarack timber wall frame with posts, sill, overhanging header beam, corner braces and pegs. c0 timber wood body, c1 pegs and edge trim, c2 lit bevel highlight.',
  thin: '',
  params: {
    /** Frame beam half-thickness in UV space, 0.03..0.09. */
    thick: 0.054,
    /** Bottom-up frame raising progress, 0..1. */
    reveal: 1,
    /** Soft outer glow on soft-edged themes. */
    bloom: 0.55,
  },
  glsl: `float sdRect(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}

float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  float cut = step(0.02, rev);
  float tw = clamp(p_thick, 0.028, 0.088);

  // Inner frame centerline sits at +/-0.68 so inner cavity is +/-0.625 and outer cap stays <= 0.77.
  float fx = 0.68;
  float fy = 0.68;
  float topY = mix(-fy, fy, rev);
  float postMidY = 0.5 * (-fy + topY);
  float postHalfH = max(0.5 * (topY + fy) + tw * 0.8, 0.01);

  float dPostL = sdRect(uv - vec2(-fx, postMidY), vec2(tw, postHalfH)) - 0.012;
  float dPostR = sdRect(uv - vec2(fx, postMidY), vec2(tw, postHalfH)) - 0.012;
  float dSill = sdRect(uv - vec2(0.0, -fy), vec2(fx + tw * 1.45, tw * 0.92)) - 0.014;
  float dHeader = sdRect(uv - vec2(0.0, topY), vec2(fx + tw * 1.55, tw * 0.96)) - 0.014;

  // Four carpenter knee-braces tucked neatly inside the four corners once raised.
  float br = tw * 0.62;
  float braceSpan = 0.24 * smoothstep(0.35, 0.95, rev);
  float dBrBL = sdSeg(uv, vec2(-fx + tw * 0.4, -fy + braceSpan), vec2(-fx + braceSpan, -fy + tw * 0.4)) - br;
  float dBrBR = sdSeg(uv, vec2(fx - tw * 0.4, -fy + braceSpan), vec2(fx - braceSpan, -fy + tw * 0.4)) - br;
  float dBrTL = sdSeg(uv, vec2(-fx + tw * 0.4, topY - braceSpan), vec2(-fx + braceSpan, topY - tw * 0.4)) - br;
  float dBrTR = sdSeg(uv, vec2(fx - tw * 0.4, topY - braceSpan), vec2(fx - braceSpan, topY - tw * 0.4)) - br;

  float dTimber = min(min(dPostL, dPostR), min(dSill, dHeader));
  float dBraces = min(min(dBrBL, dBrBR), min(dBrTL, dBrTR));
  float d = mix(dTimber, min(dTimber, dBraces), step(0.06, braceSpan));

  // Four wooden mortise pegs at the timber joints.
  float pegR = tw * 0.48;
  float dPegBL = sdRect(uv - vec2(-fx, -fy), vec2(pegR, pegR));
  float dPegBR = sdRect(uv - vec2(fx, -fy), vec2(pegR, pegR));
  float dPegTL = sdRect(uv - vec2(-fx, topY), vec2(pegR, pegR));
  float dPegTR = sdRect(uv - vec2(fx, topY), vec2(pegR, pegR));
  float dPegs = min(min(dPegBL, dPegBR), min(dPegTL, dPegTR));

  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float solid = fillw(d, 0.14) * edgeFade * cut;
  float glowA = EDGE * p_bloom * 0.36 * halo(max(d, 0.0), 0.14) * edgeFade * cut;
  float a = max(solid, glowA);

  // Subtle woodgrain banding along posts & beams, plus crisp accent mortise pegs and top bevel highlight.
  float isPost = step(min(dPostL, dPostR), min(dSill, dHeader));
  float grainCoord = mix(uv.y * 26.0 + uv.x * 2.5, uv.x * 26.0 + uv.y * 2.5, isPost);
  float grain = 0.5 + 0.5 * sin(grainCoord + fbm(uv * 6.0) * 2.4);
  float pegMask = 1.0 - smoothstep(-0.008, 0.012, dPegs);
  float braceMask = (1.0 - smoothstep(-0.008, 0.012, dBraces)) * step(0.06, braceSpan);
  float rimLight = smoothstep(-0.025, 0.005, d) * smoothstep(-0.3, 0.7, uv.y);

  vec3 col = mix(c0, c1, clamp(grain * 0.22 + braceMask * 0.32 + pegMask * 0.92, 0.0, 1.0));
  col = mix(col, c2, clamp(rimLight * 0.42 + pegMask * 0.25, 0.0, 1.0));

  vec3 outCol = mix(c1, inked(col, d), clamp(solid / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/**
 * Pressed river-mist brick: a chamfered rectangular block of dense swirling fog with billowing vapour edges,
 * internal cloud curls, a luminous mortar-seam accent rim, and a bright top highlight bevel.
 */
export const mistBrick = defineShape({
  name: 'mist-brick',
  about:
    'A pressed rectangular block of swirling river mist with soft vapour edges and a luminous mortar seam. c0 mist body, c1 mortar rim and vapour curls, c2 top mist highlight.',
  thin: '',
  params: {
    /** Swirling vapour texture and edge softness, 0.2..1.8. */
    swirl: 1.0,
    /** Sealing mortar flash pulse when the brick locks into its course, 0..1. */
    seal: 0,
    /** Per-brick noise seed offset so neighbouring bricks have unique vapour grain. */
    seed: 0,
    /** Soft outer glow on soft-edged themes. */
    bloom: 0.72,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float sw = clamp(p_swirl, 0.15, 1.85);
  float seamFlash = clamp(p_seal, 0.0, 1.0);

  // Subtle organic mist billow warping the chamfered brick silhouette while staying cleanly inside +/-0.74.
  vec2 nPos = uv * 2.8 + vec2(p_seed * 3.7 + U * 0.7, p_seed * 2.1 - U * 0.5);
  float n1 = fbm(nPos);
  float n2 = fbm(nPos * 1.9 + vec2(n1 * 1.2, -n1 * 0.8));
  float billow = (n1 - 0.5) * 0.075 * sw * (0.65 + 0.35 * EDGE);

  float d = sdRoundBox(uv, vec2(0.66, 0.62), 0.13) + billow;

  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float solid = fillw(d, 0.16) * edgeFade;
  float glowA = EDGE * p_bloom * (0.44 + 0.32 * seamFlash) * halo(max(d, 0.0), 0.18) * edgeFade;
  float a = max(solid, glowA);

  // Internal swirling vapour bands, glowing mortar-seam accent border, and sunlit top mist bevel (crisp banding on flat themes).
  float rimBand = smoothstep(-0.20, -0.03, d) * (1.0 - smoothstep(-0.01, 0.03, d));
  float swirlBand = smoothstep(0.46, 0.72, n2) * clamp(sw * 0.72, 0.25, 1.0);
  float topBevel = smoothstep(0.05, 0.58, uv.y) * (1.0 - smoothstep(-0.18, 0.02, d)) * 0.58;
  float accentMask = clamp(rimBand * 0.85 + swirlBand * (0.28 + 0.22 * EDGE), 0.0, 1.0);
  accentMask = mix(smoothstep(0.32, 0.62, accentMask), accentMask, EDGE);

  vec3 col = mix(c0, c1, accentMask);
  col = mix(col, c2, clamp(topBevel + rimBand * (0.28 + 0.45 * seamFlash) + seamFlash * 0.28, 0.0, 1.0));

  vec3 outCol = mix(c1, inked(col, d), clamp(solid / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/**
 * Low billowing river mist cloud bed hugging the foot of the tamarack sill from which mist bricks are cut.
 */
export const riverMistBed = defineShape({
  name: 'river-mist-bed',
  about:
    'A low billowing river cloud bank at the foot of the frame from which mist bricks are lifted. c0 pale cloud body, c1 cool river-mist rim bands, c2 sunlit cloud crest.',
  thin: '',
  params: {
    /** Swirling vapour motion intensity, 0.2..1.8. */
    swirl: 1.0,
    /** Soft outer glow on soft-edged themes. */
    bloom: 0.65,
  },
  glsl: `float sdEllipse(vec2 p, vec2 r) {
  vec2 q = p / max(r, vec2(1e-4));
  return (length(q) - 1.0) * min(r.x, r.y);
}

vec4 shape(vec2 uv) {
  float sw = clamp(p_swirl, 0.2, 1.8);
  float drift = U * 0.85;
  float w = (fbm(uv * vec2(2.6, 3.2) + vec2(drift, -drift * 0.35)) - 0.5) * 0.11 * sw;

  // Four overlapping low cloud billows along the ground sill, kept well inside +/-0.76.
  float d0 = sdEllipse(uv - vec2(-0.36, -0.06), vec2(0.32, 0.44));
  float d1 = sdEllipse(uv - vec2(-0.08, 0.05), vec2(0.36, 0.50));
  float d2 = sdEllipse(uv - vec2(0.24, 0.02), vec2(0.34, 0.46));
  float d3 = sdEllipse(uv - vec2(0.46, -0.10), vec2(0.24, 0.36));
  float dBase = max(min(min(d0, d1), min(d2, d3)) + w, -0.46 - uv.y);

  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float solid = fillw(dBase, 0.18) * edgeFade;
  float glowA = EDGE * p_bloom * 0.48 * halo(max(dBase, 0.0), 0.18) * edgeFade;
  float a = max(solid, glowA);

  float curl = smoothstep(0.44, 0.70, fbm(uv * 4.2 + vec2(-drift * 1.1, 0.4)));
  float crest = smoothstep(0.02, 0.42, uv.y) * (1.0 - smoothstep(-0.20, 0.02, dBase));
  float lowerBand = (1.0 - smoothstep(-0.26, 0.06, uv.y));
  float accentAmt = clamp(lowerBand * 0.85 + curl * 0.32, 0.0, 1.0);
  accentAmt = mix(smoothstep(0.38, 0.64, accentAmt), accentAmt, EDGE);

  vec3 col = mix(c0, c1, accentAmt);
  col = mix(col, c2, clamp(crest * 0.72, 0.0, 1.0));

  vec3 outCol = mix(c1, inked(col, dBase), clamp(solid / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/**
 * Sealing mist-wall veil: a sweeping vertical pulse that knits the stacked brick courses into one solid pale wall.
 */
export const mistWallSeal = defineShape({
  name: 'mist-wall-seal',
  about:
    'A sealing mist-wall shimmer wave sweeping upward across the completed courses to close them into a solid wall. c0 sealed mist sheet, c1 glowing mortar wave band, c2 bright crest glint.',
  thin: '',
  params: {
    /** Upward sweep position of the mortar seal wave, 0..1. */
    sweep: 0.5,
    /** Number of horizontal brick courses to accent subtly, 2..3. */
    courses: 3,
    /** Soft outer glow on soft-edged themes. */
    bloom: 0.85,
  },
  glsl: `float sdWall(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float sw = clamp(p_sweep, 0.0, 1.0);
  float dBox = sdWall(uv, vec2(0.64, 0.64), 0.06);

  // Sweeping wavy vapour-seal crest rising smoothly from bottom (-0.64) to top (+0.64).
  float ripple = 0.042 * sin(uv.x * 7.5 + U * 8.0);
  float waveY = mix(-0.74, 0.76, sw) + ripple;
  float waveBand = exp(-pow(abs((uv.y - waveY) / 0.075), 2.0));
  float belowWave = smoothstep(waveY + 0.08, waveY - 0.14, uv.y);
  float sealPresence = 1.0 - smoothstep(0.84, 1.04, sw);

  // Subtle glowing horizontal mortar lines near the passing sealing wave (never lingering after the bricks dissolve).
  float rows = max(p_courses, 2.0);
  float courseT = clamp((uv.y + 0.64) / 1.28, 0.0, 1.0) * rows;
  float seamDist = abs(fract(courseT) - 0.5) * 2.0;
  float nearWave = exp(-pow(abs((uv.y - waveY + 0.14) / 0.34), 2.0));
  float seamLine = smoothstep(0.86, 0.99, seamDist) * step(0.15, courseT) * step(courseT, rows - 0.15) * nearWave;

  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float inside = fillw(dBox, 0.14) * edgeFade * sealPresence;

  // Crisp wavy mist crest & sealed mortar lines in flat themes; soft translucent wall veil in soft themes.
  float bandMask = clamp(waveBand * 0.95 + seamLine * belowWave * 0.75, 0.0, 1.0);
  float flatMask = step(0.42, bandMask) * inside;
  float softMask = inside * clamp(belowWave * 0.26 + bandMask * 0.76, 0.0, 1.0);
  float solid = mix(flatMask, softMask, smoothstep(0.1, 0.4, EDGE));
  float glowA = EDGE * p_bloom * 0.44 * waveBand * halo(max(dBox, 0.0), 0.14) * edgeFade * sealPresence;
  float a = max(solid, glowA);

  float coreBand = mix(step(0.62, waveBand), pow(waveBand, 1.8), EDGE);
  vec3 col = mix(c1, c2, clamp(coreBand * 0.92, 0.0, 1.0));
  col = mix(c0, col, clamp(bandMask * 0.85 + 0.15, 0.0, 1.0));

  vec3 outCol = mix(c1, inked(col, dBox), clamp(solid / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});
