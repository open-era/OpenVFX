// Shapes for ui.new-high-score-flare: a horizontal row of luminous arcade score digits washed left-to-right by a
// sliding spectrum colour band, framed by a glowing new-record plaque with celebratory crown crest.
import { defineShape } from '../core/define.ts';

/**
 * A row of crisp digital score glyphs that each light up and subtly lift as a sliding band of colour washes
 * left-to-right across them, then settle back to their plain tone.
 * c0 is primary, c1 secondary (resting tone & cool wake), c2 accent (passing spectrum flare).
 */
export const scoreDigits = defineShape({
  name: 'ui-new-high-score-flare-digits',
  about: 'A row of luminous score digits swept left-to-right by a sliding band of spectrum colour.',
  thin: '',
  params: {
    /** Number of score digits in the row (4..8). */
    digits: 6,
    /** Gap between adjacent digits as a share of cell width (0.1..0.55). */
    gap: 0.28,
    /** Whole sweeps left-to-right per loop period (1..4); rounded to a whole number for seamless wrapping. */
    speed: 2,
    /** Width and colour spread of the sliding spectrum band (0.35..2). */
    span: 1,
    /** Vertical lift amplitude when the band passes a digit (0 in reduced motion). */
    hop: 1,
  },
  glsl: `float segD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

// Crisp 7-segment score numeral SDF for slot patterns 0..5 (digits 9, 8, 5, 6, 3, 0).
float digitSdf(vec2 p, int pat, float w) {
  float x0 = -0.58;
  float x1 = 0.58;
  float yT = 0.78;
  float yM = 0.0;
  float yB = -0.78;

  // Top and bottom bars appear on all six high-score digits (9, 8, 5, 6, 3, 0).
  float d = min(segD(p, vec2(x0, yT), vec2(x1, yT)), segD(p, vec2(x0, yB), vec2(x1, yB)));
  // Middle bar on 9(0), 8(1), 5(2), 6(3), 3(4) — omitted on 0(5).
  if (pat != 5) d = min(d, segD(p, vec2(x0, yM), vec2(x1, yM)));
  // Top-left bar on 9(0), 8(1), 5(2), 6(3), 0(5) — omitted on 3(4).
  if (pat != 4) d = min(d, segD(p, vec2(x0, yT), vec2(x0, yM)));
  // Top-right bar on 9(0), 8(1), 3(4), 0(5) — omitted on 5(2), 6(3).
  if (pat != 2 && pat != 3) d = min(d, segD(p, vec2(x1, yT), vec2(x1, yM)));
  // Bottom-left bar on 8(1), 6(3), 0(5).
  if (pat == 1 || pat == 3 || pat == 5) d = min(d, segD(p, vec2(x0, yM), vec2(x0, yB)));
  // Bottom-right bar appears on all six digits.
  d = min(d, segD(p, vec2(x1, yM), vec2(x1, yB)));
  return d - w;
}

vec4 shape(vec2 uv) {
  float n = max(4.0, floor(p_digits + 0.5));
  float rowHalfW = 0.74;
  float cellW = (2.0 * rowHalfW) / n;

  // Map uv.x into digit cell index 0..n-1.
  float fx = (uv.x + rowHalfW) / cellW;
  float idx = floor(fx);
  if (idx < 0.0 || idx >= n) return vec4(0.0);

  float cellCx = -rowHalfW + (idx + 0.5) * cellW;
  float sweeps = max(1.0, floor(p_speed + 0.5));
  float phase = fract(U * sweeps);

  // Smooth sliding colour-band centre moving continuously left-to-right across the entire row.
  float bandX = mix(-0.96, 0.96, phase);
  float bandW = max(0.25 * p_span, 0.10);
  float rel = (cellCx - bandX) / bandW;
  float wave = exp(-rel * rel * 1.25);

  // Subtle celebratory hop as the spectrum band passes each digit.
  float lift = 0.095 * p_hop * wave;

  // Local glyph coordinates inside each digit cell, respecting letterGap, with clean quad margin.
  float innerHalfW = max(cellW * 0.5 * (1.0 - clamp(p_gap, 0.08, 0.62)), 0.022);
  float glyphHalfH = 0.40;
  vec2 g = vec2((uv.x - cellCx) / innerHalfW, (uv.y - lift) / glyphHalfH);

  // Deterministic high-score numeral per slot (shifted by PLAY, constant across loop wraps).
  int pat = int(mod(idx + floor(PLAY * 6.0), 6.0));
  float flatBoost = mix(0.05, 0.0, smoothstep(0.05, 0.35, EDGE));
  float strokeW = mix(0.21, 0.17, smoothstep(4.0, 8.0, n)) + flatBoost;
  float dRaw = digitSdf(g, pat, strokeW);
  // Convert normalized glyph distance back into approximate uv space.
  float scaleUv = min(innerHalfW, glyphHalfH);
  float dGlyph = dRaw * scaleUv;

  // Crisp under-bar indicator beneath each digit that swells as the colour band passes.
  vec2 barP = vec2(uv.x - cellCx, uv.y + 0.52);
  float barW = innerHalfW * (0.52 + 0.45 * wave);
  float barH = 0.034 + 0.028 * wave;
  vec2 bq = abs(barP) - vec2(barW, barH);
  float dBar = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0);

  float d = min(dGlyph, dBar);
  float solidA = fillw(d, max(scaleUv * 1.35, 0.08));
  float edgeFade = 1.0 - smoothstep(0.80, 0.96, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * (0.38 + 0.55 * wave) * halo(max(d, 0.0), 0.065 + 0.07 * wave) * edgeFade;
  float a = max(solidA, glowA);
  if (a <= 0.001) return vec4(0.0);

  // Sliding 3-tone spectrum colour wash built strictly from c0 (primary), c1 (secondary), c2 (accent):
  // resting glyphs sit in a clean c1/c0 plain tone; leading edge flashes c2, peak glows hot c2/c0, wake cools c0 -> c1.
  vec3 plain = mix(c1, c0, 0.34);
  float lead = smoothstep(-0.35, 0.65, rel) * wave;
  float wake = (1.0 - smoothstep(-0.65, 0.35, rel)) * wave;
  vec3 bandCol = mix(c0, c2, clamp(0.54 + 0.46 * lead - 0.34 * wake, 0.0, 1.0));
  float grad = 0.5 + 0.5 * sin((uv.x - bandX) * (2.6 / max(p_span, 0.3)) * 3.14159265);
  bandCol = mix(bandCol, mix(c1, c2, grad), 0.30 * wave);
  vec3 col = mix(plain, bandCol, clamp(wave * 1.2, 0.0, 1.0));

  // Keep ink outlines crisp and slender on toon so the coloured digit interiors read bold and vivid.
  float inkD = d * max(1.0, 0.09 / max(scaleUv * strokeW, 0.01));
  vec3 finalRgb = mix(bandCol, inked(col, inkD), clamp(solidA / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});

/**
 * Glowing high-score record frame with corner brackets, top star crest, and a sweeping highlight glint
 * synchronised with the sliding colour band.
 * c0 is primary (frame border), c1 secondary (corner brackets), c2 core (travelling glint & crown crest).
 */
export const scoreFrame = defineShape({
  name: 'ui-new-high-score-flare-frame',
  about: 'A rounded record-banner border with celebratory top crest and sweeping highlight glint.',
  thin: 'border',
  params: {
    /** Border line thickness in uv units. */
    border: 0.055,
    /** Whole sweeps per loop period (1..4), matching scoreDigits. */
    speed: 2,
    /** Width of the travelling highlight glint along the border (0.35..2). */
    span: 1,
    /** Strength of soft rear glow on glowing themes (0 on flat themes). */
    bloom: 1,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_border <= 0.006) return vec4(0.0);

  // Outer sleek rounded record plaque frame with generous margin inside the quad so the outer halo never clips.
  float dBox = sdRoundBox(uv, vec2(0.74, 0.56), 0.14);
  float cornerMask = smoothstep(0.40, 0.52, abs(uv.x)) * smoothstep(0.18, 0.30, abs(uv.y));
  float dBorder = abs(dBox) - p_border * (0.5 + 0.42 * cornerMask);

  // Small 4-point diamond crown crest perched at the top-centre of the frame.
  vec2 cp = uv - vec2(0.0, 0.59);
  float dCrown = (abs(cp.x) * 0.9 + abs(cp.y) * 1.15) - (0.072 + p_border * 0.65);

  float d = min(dBorder, dCrown);
  float cut = mix(step(0.7 * px, p_border), 1.0, smoothstep(0.05, 0.25, EDGE));
  float lineA = fillw(d, max(p_border * 2.2, 0.08)) * cut;

  // Travelling flare highlight gliding left-to-right across the border in exact lockstep with the digit wave.
  float sweeps = max(1.0, floor(p_speed + 0.5));
  float bandX = mix(-0.92, 0.92, fract(U * sweeps));
  float bandW = max(0.24 * p_span, 0.10);
  float rel = (uv.x - bandX) / bandW;
  float glint = exp(-rel * rel * 1.5);

  float edgeFade = 1.0 - smoothstep(0.80, 0.96, max(abs(uv.x), abs(uv.y)));
  float haloA = EDGE * p_bloom * (0.28 + 0.42 * glint) * halo(max(d, 0.0), 0.12) * edgeFade;
  float a = max(lineA, haloA);
  if (a <= 0.001) return vec4(0.0);

  vec3 baseCol = mix(c0, c1, cornerMask * 0.85);
  float isCrown = 1.0 - smoothstep(-0.01, 0.02, dCrown - dBorder);
  vec3 col = mix(baseCol, c2, clamp(glint * 0.88 + isCrown * 0.72, 0.0, 1.0));

  float inkD = d * max(1.0, 0.06 / max(p_border, 0.008));
  vec3 finalRgb = mix(c0, inked(col, inkD), clamp(lineA / max(a, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, a);
}`,
});
