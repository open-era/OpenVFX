// Shapes for ui.eye-chart-letter-reveal: a printed Snellen letter card lying on a wooden table with shrinking
// rows of crisp block capitals that settle into place as a soft desk-lamp light glides across the card.
import { defineShape } from '../core/define.ts';

/** Wooden table surface cradling the printed eye-chart card. */
export const eyeChartTable = defineShape({
  name: 'eye-chart-table',
  about:
    'A warm bevelled wooden table surface behind a printed eye-chart card: c0 wood plank surface, ' +
    'c1 lighter woodgrain highlight, c2 warm lamp edge catch.',
  params: {
    /** Half-width of the visible tabletop frame in uv units. */
    halfW: 0.78,
    /** Half-height of the visible tabletop frame in uv units. */
    halfH: 0.84,
    /** Vertical lamp sweep position -1..1 for subtle warm wood illumination. */
    sweepY: 0,
    /** Warm lamp intensity 0..1.5. */
    warmth: 1,
    /** Open/close reveal scale 0..1 for clean flat-theme intro and exit. */
    reveal: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float hw = p_halfW * rev;
  float hh = p_halfH * rev;
  float on = step(mix(0.005, 1.8 * px, S), min(hw, hh));

  float rad = 0.08 * rev;
  vec2 q = abs(uv) - vec2(max(hw - rad, 0.001), max(hh - rad, 0.001));
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;

  float quadFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float bodyA = fill(d) * on;
  float glowA = (1.0 - S) * EDGE * 0.22 * halo(max(d, 0.0), 0.07) * quadFade * on;
  float a = max(bodyA, glowA);

  // Subtle horizontal oak plank joints and warm woodgrain bands across the tabletop.
  float grain = 0.5 + 0.5 * sin(uv.y * 22.0 + sin(uv.x * 4.2) * 0.75);
  float seam = 1.0 - smoothstep(0.0, 0.018, abs(mod(uv.y + 0.26, 0.52) - 0.26));
  float edgeBevel = smoothstep(0.0, 0.12, -d);
  float lampBand = exp(-pow(abs((uv.y - p_sweepY) / 0.48), 2.0)) * clamp(p_warmth, 0.0, 1.5);

  vec3 col = mix(c0, c1, clamp(0.14 + 0.16 * grain * (1.0 - 0.45 * S) - 0.14 * seam, 0.0, 0.55));
  col = mix(col * 0.84, col, edgeBevel);
  col = mix(col, c2, clamp(lampBand * 0.42, 0.0, 0.58));

  return vec4(inked(col, d), clamp(a, 0.0, 1.0));
}`,
});

/** Upright printed eye-chart paper card with classic border frame and calibration rule stripes. */
export const eyeChartCard = defineShape({
  name: 'eye-chart-card',
  about:
    'An upright printed eye-chart card: c0 paper card face, c1 sunlit paper centre, ' +
    'c2 printed inner hairline border and horizontal calibration rule stripes.',
  params: {
    /** Half-width of the card in uv units. */
    halfW: 0.58,
    /** Half-height of the card in uv units. */
    halfH: 0.72,
    /** Vertical lamp sweep position -1..1 illuminating the paper surface. */
    sweepY: 0,
    /** Warm lamp intensity 0..1.5. */
    warmth: 1,
    /** Open/close scale 0..1. */
    reveal: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float hw = p_halfW * rev;
  float hh = p_halfH * rev;
  float on = step(mix(0.005, 1.8 * px, S), min(hw, hh));

  float rad = 0.035 * rev;
  vec2 q = abs(uv) - vec2(max(hw - rad, 0.001), max(hh - rad, 0.001));
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;

  // Soft cast drop edge onto the wooden table in soft themes, crisp inked sheet in flat themes.
  float quadFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float bodyA = fill(d) * on;
  float glowA = (1.0 - S) * EDGE * 0.25 * halo(max(d, 0.0), 0.06) * quadFade * on;
  float a = max(bodyA, glowA);

  // Inner printed eye-chart hairline frame and iconic horizontal Snellen calibration rule stripes.
  float lineW = max(0.020 * rev, mix(0.006, 0.78 * PIXEL, S));
  float inMargin = 0.062 * rev;
  vec2 qIn = abs(uv) - vec2(max(hw - inMargin, 0.01), max(hh - inMargin, 0.01));
  float dFrame = abs(length(max(qIn, 0.0)) + min(max(qIn.x, qIn.y), 0.0)) - lineW * 0.72;

  // Classic Snellen calibration rule stripes framing header, foot, and lower-row threshold.
  float ruleSpan = max(hw - inMargin * 1.35, 0.01);
  vec2 qTopRule = abs(uv - vec2(0.0, hh * 0.80)) - vec2(ruleSpan, lineW * 0.75);
  float dTopRule = length(max(qTopRule, 0.0)) + min(max(qTopRule.x, qTopRule.y), 0.0);
  vec2 qBotRule = abs(uv - vec2(0.0, -hh * 0.78)) - vec2(ruleSpan, lineW * 1.05);
  float dBotRule = length(max(qBotRule, 0.0)) + min(max(qBotRule.x, qBotRule.y), 0.0);
  float dTrim = min(dFrame, min(dTopRule, dBotRule));
  float trimMask = fillw(dTrim, 0.14) * step(mix(1e-4, 0.65 * px, S), lineW) * on;

  // Paper warmth subtly brightens where the sliding lamp light crosses the card.
  float lampBand = exp(-pow(abs((uv.y - p_sweepY) / 0.36), 2.0)) * clamp(p_warmth, 0.0, 1.5);
  float paperTex = 0.5 + 0.5 * sin(uv.x * 46.0) * sin(uv.y * 46.0);
  vec3 cardCol = mix(c0, c1, clamp(0.18 + lampBand * 0.36 + 0.05 * paperTex * (1.0 - S), 0.0, 0.65));
  vec3 col = mix(cardCol, c2, trimMask * 0.92);

  return vec4(inked(col, d), clamp(a, 0.0, 1.0));
}`,
});

/** Shrinking rows of crisp Snellen block capital letters settling into place as the lamp passes. */
export const eyeChartLetters = defineShape({
  name: 'eye-chart-letters',
  about:
    'Shrinking rows of classic Snellen block capitals (E, F P, T O L, H C E F, L P T O H, F E C H L T): ' +
    'c0 printed letter strokes, c1 active lamp-lit focus highlight, c2 subtle row accent.',
  params: {
    /** Card half-width in uv units (matches eyeChartCard). */
    halfW: 0.58,
    /** Card half-height in uv units (matches eyeChartCard). */
    halfH: 0.72,
    /** Number of printed rows (3..6, rounded). */
    rows: 5,
    /** Ratio each row shrinks relative to the one above (0.66..0.90). */
    shrink: 0.78,
    /** Vertical line-gap multiplier (0.72..1.38). */
    gap: 1.0,
    /** Reveal progress 0..1 sweeping smoothly from top row downward as the lamp slides across. */
    progress: 1,
    /** Open/close card scale 0..1. */
    reveal: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  glsl: `
float ecBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

// Crisp 5x5 Snellen optotype block capital in local coordinates p in [-0.5, 0.5]^2.
float ecGlyph(vec2 p, int id) {
  float t = 0.115;
  float leftBar = ecBox(p - vec2(-0.34, 0.0), vec2(t, 0.45));
  float rightBar = ecBox(p - vec2(0.34, 0.0), vec2(t, 0.45));
  float topBar = ecBox(p - vec2(0.0, 0.34), vec2(0.45, t));
  float midBar = ecBox(p - vec2(-0.04, 0.0), vec2(0.38, t * 0.92));
  float botBar = ecBox(p - vec2(0.0, -0.34), vec2(0.45, t));
  float cenBar = ecBox(p, vec2(t, 0.45));

  if (id == 0) {
    // E
    return min(min(leftBar, topBar), min(midBar, botBar));
  }
  if (id == 1) {
    // F
    return min(leftBar, min(topBar, midBar));
  }
  if (id == 2) {
    // T
    return min(topBar, cenBar);
  }
  if (id == 3) {
    // L
    return min(leftBar, botBar);
  }
  if (id == 4) {
    // O
    return min(min(leftBar, rightBar), min(topBar, botBar));
  }
  if (id == 5) {
    // H
    return min(min(leftBar, rightBar), ecBox(p, vec2(0.42, t * 0.92)));
  }
  if (id == 6) {
    // P
    float upRight = ecBox(p - vec2(0.32, 0.17), vec2(t, 0.28));
    float upMid = ecBox(p - vec2(0.0, 0.02), vec2(0.42, t * 0.9));
    return min(min(leftBar, topBar), min(upRight, upMid));
  }
  // C
  return min(leftBar, min(topBar, botBar));
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float rev = clamp(p_reveal, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float hw = p_halfW * rev;
  float hh = p_halfH * rev;
  float on = step(mix(0.005, 1.8 * px, S), min(hw, hh));

  // Keep letters neatly inside the printed card border.
  float inCard = step(abs(uv.x), hw * 0.84) * step(abs(uv.y), hh * 0.72);
  int nRows = int(clamp(floor(p_rows + 0.5), 3.0, 6.0));
  float sh = clamp(p_shrink, 0.66, 0.90);
  float gapScale = clamp(p_gap, 0.72, 1.38);

  // Compute top-to-bottom row stack centred inside the printed card area.
  float topH = hh * 0.34;
  float totalH = 0.0;
  float hCur = topH;
  for (int i = 0; i < 6; i++) {
    if (i < nRows) {
      totalH += hCur;
      if (i + 1 < nRows) totalH += hCur * 0.36 * gapScale;
      hCur *= sh;
    }
  }
  // Fit neatly inside the inner card height if lineGap + rows are large.
  float availH = hh * 1.32;
  float fit = min(1.0, availH / max(totalH, 0.01));

  float cursorY = totalH * fit * 0.5;
  float bestA = 0.0;
  float bestFlash = 0.0;
  float bestRowFrac = 0.0;
  hCur = topH * fit;

  for (int i = 0; i < 6; i++) {
    if (i < nRows) {
      float cy = cursorY - hCur * 0.5;
      float dy = uv.y - cy;
      if (abs(dy) <= hCur * 0.65) {
        // Each row carries 1, 2, 3, 4, 5, or 6 crisp optotype capitals across the card width.
        int nCols = i + 1;
        float rowFrac = float(i) / max(float(nRows - 1), 1.0);
        // Settle smoothly row by row as the soft lamp light sweeps from top to bottom.
        float settle = clamp((p_progress * 1.48 - rowFrac * 0.82) / 0.34, 0.0, 1.0);
        float settleEase = settle * settle * (3.0 - 2.0 * settle);
        // Subtle vertical hush settle downward into its printed baseline.
        float hushOffset = (1.0 - settleEase) * hCur * 0.16;
        float pitch = min(hCur * 1.32, (hw * 1.54) / max(float(nCols), 1.0));
        float rowW = pitch * float(nCols);
        float relX = uv.x + rowW * 0.5;
        if (relX >= 0.0 && relX < rowW && settle > 0.02) {
          float fCol = floor(relX / max(pitch, 0.001));
          int col = int(clamp(fCol, 0.0, 5.0));
          float cellX = (relX - (fCol + 0.5) * pitch) / max(hCur, 0.001);
          float cellY = (dy - hushOffset) / max(hCur, 0.001);
          if (abs(cellX) <= 0.55 && abs(cellY) <= 0.55) {
            // Authentic all-distinct Snellen rows (E; C T; O F P; F O C T; P L E H T; L P F O C T).
            int colStep = (i == 2 || i == 4) ? 5 : 3;
            int rawId = i * 5 + 2 + col * colStep;
            int gId = rawId - 8 * (rawId / 8);
            if (i == 0) gId = 0;
            float dLocal = ecGlyph(vec2(cellX, cellY), gId);
            float dUv = dLocal * hCur;
            // Slightly soften letter edge before it settles into crisp print focus; pixel art uses crisp solid cutoff.
            float blurExtra = (1.0 - settleEase) * hCur * 0.18 * (1.0 - S);
            float strokeOn = step(mix(0.02, 0.18, S), settleEase);
            float aSmooth = 1.0 - smoothstep(-max(0.55 * px, 0.002) - blurExtra, max(0.75 * px, 0.004) + blurExtra, dUv);
            float aPixel = step(dUv, 0.18 * PIXEL);
            float aG = mix(aSmooth, aPixel, step(0.001, PIXEL)) * mix(0.28 + 0.72 * settleEase, 1.0, S) * strokeOn;
            // Subtle warm focus catch right as the lamp sweeps across this row.
            float flash = sin(settle * 3.1415926) * (1.0 - 0.3 * S);
            if (aG > bestA) {
              bestA = aG;
              bestFlash = flash;
              bestRowFrac = rowFrac;
            }
          }
        }
      }
      cursorY -= hCur * (1.0 + 0.36 * gapScale);
      hCur *= sh;
    }
  }

  // Printed capitals in rich c0 with a gentle c1 focus glint as the lamp slides past and c2 lower-row warmth.
  vec3 col = mix(c0, c2, clamp(bestRowFrac * 0.28, 0.0, 0.32));
  col = mix(col, c1, clamp(bestFlash * 0.55, 0.0, 0.65));
  return vec4(col, clamp(bestA * inCard * on, 0.0, 1.0));
}`,
});

/** Soft angled desk-lamp light band sliding cleanly across the printed eye-chart card. */
export const eyeChartLampSweep = defineShape({
  name: 'eye-chart-lamp-sweep',
  about:
    'A soft sliding band of desk-lamp light crossing an eye-chart card: c0 bright lamp highlight, ' +
    'c1 warm sweep tint, c2 soft amber edge. Draws a silky light pool in soft themes and a crisp graphic band in flat themes.',
  params: {
    /** Card half-width in uv units so the sheen clips cleanly to the card face. */
    halfW: 0.58,
    /** Card half-height in uv units. */
    halfH: 0.72,
    /** Sweep coordinate along the diagonal from top (+1.2) down to bottom (-1.2). */
    sweep: 0,
    /** Band thickness in uv units (thinned to 0 cleanly in flat themes). */
    width: 0.22,
    /** Lamp brightness multiplier 0..1.6. */
    warmth: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float cutoff = mix(1.25 * px, 0.45 * PIXEL, step(0.001, PIXEL));
  float on = step(mix(1e-4, cutoff, S), w);

  float hw = max(p_halfW, 0.05);
  float hh = max(p_halfH, 0.05);
  vec2 qCard = abs(uv) - vec2(hw, hh);
  float dCard = length(max(qCard, 0.0)) + min(max(qCard.x, qCard.y), 0.0);
  float quadFade = 1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y)));

  // Tilted desk-lamp beam gliding gently from upper-left down toward lower-right.
  float along = dot(uv, vec2(-0.34, 0.94));
  float dist = abs(along - p_sweep);
  float warm = clamp(p_warmth, 0.0, 1.6);

  // Soft themes: silky Gaussian lamp ribbon across the card with gentle spill onto the wooden table,
  // controlled brightness so the printed capitals beneath remain razor-sharp right through the sweep.
  float softRibbon = exp(-pow(dist / max(p_width * 1.15, 0.05), 2.0));
  float cardBoost = mix(0.32, 1.0, 1.0 - smoothstep(-0.02, 0.14, dCard));
  float rawSoft = softRibbon * cardBoost * warm * 0.56 * quadFade;
  float softA = (rawSoft / (1.0 + rawSoft * 0.85)) * step(0.002, p_width);
  vec3 softCol = mix(c2, c1, clamp(softRibbon * 0.65, 0.0, 0.78));
  softCol = mix(softCol, c0, clamp(pow(softRibbon, 2.4) * 0.42, 0.0, 0.52));

  // Flat themes: crisp cel-shaded diagonal lamp sheen clipped neatly inside the card border, thinning to 0.
  float drawW = max(w * 0.62, 0.82 * PIXEL * S);
  float dBand = dist - drawW;
  float inSheet = step(dCard, -0.02);
  float flatA = fillw(dBand, 0.16) * inSheet * on;
  float coreBand = 1.0 - smoothstep(0.0, max(drawW * 0.55, 0.01), dist);
  vec3 flatCol = mix(c1, c0, clamp(coreBand * 0.75, 0.0, 0.85));

  vec3 col = mix(softCol, flatCol, S);
  float a = mix(softA, flatA, S);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
