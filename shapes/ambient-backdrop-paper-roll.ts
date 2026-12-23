// Shapes for ambient.backdrop-paper-roll: a wall-mounted seamless studio paper cylinder in brackets,
// and the flat, square-edged paper sheet unwinding smoothly down the studio wall with cyclorama lighting.
import { defineShape } from '../core/define.ts';

/**
 * The horizontal roll of seamless paper sitting in studio wall brackets high above the sheet.
 * c0: paper cylinder body (primary), c1: studio rim-light specular highlight (core),
 * c2: mounting brackets & lower cylinder shadow (secondary).
 */
export const paperRoll = defineShape({
  name: 'paper-roll',
  about: 'A studio seamless paper cylinder seated in side wall brackets, turning as paper unwinds.',
  params: { width: 0.78, radius: 0.44, spin: 0, scale: 1 },
  thin: 'radius',
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.65 * PIXEL : 0.9 * px;
  float sc = clamp(p_scale, 0.0, 1.2);
  float r = p_radius * sc;
  float w = p_width * mix(0.65, 1.0, smoothstep(0.0, 0.4, sc));
  if (r < cut * 1.4 || sc < 0.08) return vec4(c0, 0.0);

  // Main horizontal paper cylinder (rounded rectangle profile)
  float endRound = min(r * 0.45, 0.16);
  float dCyl = sdBox(uv, vec2(max(w - endRound, 0.04), max(r - endRound, 0.02))) - endRound;

  // Left and right studio wall brackets clamping the spindle ends
  vec2 bPos = vec2(abs(uv.x) - (w + 0.08), uv.y - r * 0.14);
  float dBracket = sdBox(bPos, vec2(0.075, r * 1.18));
  // Exposed hollow cardboard core spindle pins
  vec2 cPos = vec2(abs(uv.x) - (w - 0.01), uv.y);
  float dPin = sdBox(cPos, vec2(0.042, r * 0.46));

  float dAll = min(dCyl, min(dBracket, dPin));
  float softOnly = step(0.2, EDGE);

  float cylCov = fillw(dCyl, 0.5) * step(cut, r);
  float brkCov = fillw(min(dBracket, dPin), 0.35) * step(cut, r);
  float solidCov = max(cylCov, brkCov);
  float haloCov = softOnly * EDGE * 0.38 * halo(max(dAll, 0.0), 0.12) * (1.0 - smoothstep(0.88, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(solidCov, haloCov);

  // Cylindrical 3D shading + turning seam ticks showing the roll unspooling
  float yn = clamp(uv.y / max(r, 0.01), -1.0, 1.0);
  float spec = exp(-pow(abs((yn - 0.36) * 2.6), 2.0));
  float shade = (1.0 - smoothstep(-0.88, 0.05, yn));
  float wrapPhase = fract(yn * 1.8 + p_spin);
  float wrapLine = (1.0 - smoothstep(0.0, 0.08, abs(wrapPhase - 0.5))) * 0.24;

  vec3 cylCol = mix(c0, c2, clamp(shade * 0.78 + wrapLine, 0.0, 1.0));
  cylCol = mix(cylCol, c1, spec * (EDGE < 0.2 ? 0.72 : 0.9));
  cylCol = inked(cylCol, dCyl);

  // Brackets shaded in c2 with subtle rim highlight on top edge
  vec3 brkCol = mix(c2, c1, smoothstep(0.2, 0.9, yn) * 0.32);
  brkCol = inked(brkCol, min(dBracket, dPin));

  vec3 solidRgb = mix(cylCol, brkCol, step(dBracket, dCyl) * brkCov);
  vec3 rgb = mix(c1, solidRgb, clamp(solidCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * The flat, square-edged seamless paper sheet unwinding steadily down the studio wall,
 * with a clean studio diagonal softbox sheen, top roll cast shadow, tension ripples, and curled bottom hem.
 * c0: seamless paper body (primary), c1: studio softbox sheen & curled cyclorama hem (accent),
 * c2: top cast shadow & floor shadow beneath the square hem (secondary).
 */
export const paperSheet = defineShape({
  name: 'paper-sheet',
  about: 'A square-edged seamless paper backdrop unwinding down a wall with cyclorama lighting and a curled bottom hem.',
  params: { width: 0.72, drop: 0.7, curl: 0.6, wash: 0.75, ripple: 0.1, fade: 1 },
  thin: 'drop',
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.6 * PIXEL : 0.85 * px;
  float env = clamp(p_fade, 0.0, 1.0);
  float len = clamp(p_drop, 0.0, 1.0) * 1.44 * env;
  if (len < cut * 2.5 || env < 0.06) return vec4(c0, 0.0);

  float topY = 0.78;
  float botY = topY - len;
  float midY = 0.5 * (topY + botY);
  float halfH = 0.5 * len;
  float halfW = p_width * mix(0.76, 1.0, smoothstep(0.0, 0.3, env));

  // Crisp square-cut paper rectangle (flat, square bottom edge)
  float dSheet = sdBox(vec2(uv.x, uv.y - midY), vec2(halfW, halfH));

  // Studio floor cast shadow bar tucked directly beneath the flat bottom hem
  float hemH = (0.05 + 0.06 * p_curl) * smoothstep(0.12, 0.8, p_drop);
  float dShadow = sdBox(vec2(uv.x, uv.y - (botY - hemH * 0.45)), vec2(halfW * 1.03, hemH * 0.55));

  float softOnly = step(0.2, EDGE);
  float sheetCov = fillw(dSheet, 0.36) * step(cut, halfH);
  float shadowCov = EDGE < 0.2
    ? fillw(dShadow, 0.35) * step(cut, hemH * 0.48)
    : smoothstep(hemH * 0.85, -0.01, dShadow) * 0.58 * smoothstep(0.12, 0.8, p_drop);
  float glowCov = softOnly * EDGE * 0.34 * p_wash * halo(max(dSheet, 0.0), 0.14) * (1.0 - smoothstep(0.88, 1.0, max(abs(uv.x), abs(uv.y))));

  float cover = max(sheetCov, max(shadowCov, glowCov));

  // Local normalised coordinates on the unwound sheet (0 at top roll, 1 at flat bottom hem)
  float sy = clamp((topY - uv.y) / max(len, 0.02), 0.0, 1.0);
  float sx = uv.x / max(halfW, 0.05);

  // Clean diagonal studio softbox sheen stripes (high purity c1, avoiding muddy 50/50 mid-blends)
  float diag = sx * 0.58 + sy * 0.82 - (0.58 + 0.16 * p_drop);
  float bandW = 0.14 + 0.12 * clamp(p_wash, 0.1, 1.4);
  float sheen1 = 1.0 - smoothstep(bandW * 0.5, bandW, abs(diag));
  float sheen2 = 1.0 - smoothstep(bandW * 0.22, bandW * 0.46, abs(diag + bandW * 1.15));
  float wave = sin(sy * 12.0 - p_drop * 10.0) * p_ripple * 0.08;

  // Crisp curled cyclorama bottom hem highlight bar in c1 (accent)
  float curlBand = smoothstep(0.82 - 0.06 * p_curl, 0.88 - 0.04 * p_curl, sy);
  // Top shadow cast by the overhead paper roll cylinder in c2 (secondary)
  float topCast = 1.0 - smoothstep(0.08, 0.24, sy);
  // Subtle lower depth shadow crease just above the curled hem lip in c2 (secondary)
  float hemCrease = smoothstep(0.68, 0.8, sy) * (1.0 - smoothstep(0.82, 0.88, sy));

  float accentMask = clamp(max(max(sheen1, sheen2 * 0.85) * clamp(p_wash, 0.25, 1.2) + wave, curlBand * (0.65 + 0.35 * p_curl)), 0.0, 1.0);
  float shadeMask = clamp(max(topCast, hemCrease * (0.55 + 0.35 * p_curl)), 0.0, 1.0);

  // Flat themes step cleanly to pure graphic bands (zero muddy complementary mixing!); soft themes blend smoothly
  float accMix = EDGE < 0.2 ? smoothstep(0.42, 0.52, accentMask) * 0.92 : clamp(accentMask * 0.86, 0.0, 1.0);
  float shMix = EDGE < 0.2 ? smoothstep(0.45, 0.56, shadeMask) * 0.9 : clamp(shadeMask * 0.82, 0.0, 1.0);

  vec3 col = mix(c0, c1, accMix);
  col = mix(col, c2, shMix);
  col = inked(col, dSheet);

  vec3 shCol = inked(c2, dShadow);
  vec3 underRgb = mix(c1, shCol, clamp(shadowCov / max(shadowCov + glowCov, 0.0001), 0.0, 1.0));
  vec3 rgb = mix(underRgb, col, clamp(sheetCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
