// Shapes for reward.scratch-foil-reveal: a scratch card (panel and three printed symbols) and the
// metallic foil sheet scraped off it in wavy, alternating passes.
import { defineShape } from '../core/define.ts';

/** Scratch card panel: rounded ticket with an inner frame, three symbol wells and a shine sweep. */
export const foilScratchCard = defineShape({
  name: 'foil-scratch-card',
  about: 'Rounded card face with a framed border, three symbol wells and a traveling sheen band.',
  params: { scale: 1, gleam: 0 },
  glsl: `float cardRound(vec2 p, vec2 h, float r) {
  vec2 d = abs(p) - (h - vec2(r));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float hw = ASPECT * 0.95;
  float hh = 0.93;
  float dCard = cardRound(q, vec2(hw, hh), 0.13);
  float shade = clamp(0.48 + 0.30 * (q.y / hh) + 0.10 * sin((q.x * 1.3 + q.y * 1.9) * 7.0 + PLAY * 6.0), 0.0, 1.0);
  vec3 col = mix(c1, c0, shade);
  float pat = smoothstep(0.32, 0.66, 0.5 + 0.5 * sin((q.x * 0.9 + q.y * 1.8) * 4.2 + PLAY * 4.0));
  col = mix(col, c2, 0.82 * pat);
  float fine = 0.5 + 0.5 * sin((q.x - q.y * 1.3) * 24.0 + PLAY * 9.0);
  col = mix(col, c0, 0.08 * fine);
  float frame = stroke(dCard + 0.075, 0.024);
  col = mix(col, c2, 0.85 * frame);
  float fw = ASPECT * 0.905;
  float spacing = min(0.56 * ASPECT, fw * 0.63);
  float R = max(min(0.315 * p_scale, spacing * 0.44), 0.06);
  float Rw = R * 1.22;
  float dWell = 1e3;
  for (int i = 0; i < 3; i++) {
    vec2 c = vec2(spacing * float(i - 1), 0.0);
    dWell = min(dWell, length(q - c) - Rw);
  }
  col = mix(col, mix(c1, c2, 0.22) * 0.74, 0.55 * fillw(dWell, 0.4));
  col = mix(col, c2, 0.70 * stroke(dWell, 0.024));
  float gpos = mix(-2.4, 2.4, p_gleam);
  float gs = (q.x * 0.8 + q.y * 0.5) - gpos;
  float band = 1.0 - smoothstep(0.0, 0.20, abs(gs));
  col = mix(col, c2, 0.55 * band);
  return vec4(inked(col, dCard), fill(dCard));
}`,
});

/** Three prize symbols printed on the card: a four-point star, a faceted gem and a coin. */
export const foilScratchSymbols = defineShape({
  name: 'foil-scratch-symbols',
  about: 'A four-point star, a faceted gem and a coin in a row, with a sheen sweep and soft reveal halo.',
  params: { scale: 1, gleam: 0, halo: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float fw = ASPECT * 0.905;
  float spacing = min(0.56 * ASPECT, fw * 0.63);
  float R = max(min(0.315 * p_scale, spacing * 0.44), 0.06);

  vec2 v0 = q - vec2(-spacing, 0.0);
  float s0 = pow(abs(v0.x) / R, 0.56) + pow(abs(v0.y) / R, 0.56) - 1.0;
  float dStar = s0 * R * 0.52;
  float rr = length(v0) / R;
  vec3 colStar = mix(c1, c0, clamp(rr * 0.95, 0.0, 1.0));

  float rx = R * 0.80;
  float ry = R * 0.94;
  float fGem = abs(q.x) / rx + abs(q.y) / ry - 1.0;
  float dGem = fGem * (rx * ry) / sqrt(rx * rx + ry * ry);
  float gt = clamp(0.5 + 0.55 * q.y / ry, 0.0, 1.0);
  vec3 colGem = mix(c0, c1, gt * 0.9);
  float frx = rx * 0.52;
  float fry = ry * 0.52;
  float fIn = abs(q.x) / frx + abs(q.y) / fry - 1.0;
  float dIn = fIn * (frx * fry) / sqrt(frx * frx + fry * fry);
  colGem = mix(colGem, c2, 0.82 * stroke(dIn, 0.02));
  colGem = mix(colGem, c2, 0.75 * stroke(q.x, 0.016));

  vec2 v2 = q - vec2(spacing, 0.0);
  float r2 = length(v2);
  float dCoin = r2 - R * 0.94;
  vec3 colCoin = mix(c1, c0, smoothstep(0.0, R * 0.95, r2));
  colCoin = mix(colCoin, c2, 0.82 * stroke(r2 - R * 0.60, R * 0.095));
  float fE = abs(v2.x) / (R * 0.25) + abs(v2.y) / (R * 0.25) - 1.0;
  float dE = fE * (R * 0.25) * 0.7071;
  colCoin = mix(colCoin, c2, 0.82 * fillw(dE, 0.2));

  float aS = fillw(dStar, 0.28);
  float aG = fillw(dGem, 0.28);
  float aC = fillw(dCoin, 0.28);
  float sum = aS + aG + aC;
  vec3 col = (colStar * aS + colGem * aG + colCoin * aC) / max(sum, 0.0001);
  col = mix(c1, col, clamp(sum, 0.0, 1.0));
  float dAll = min(dStar, min(dGem, dCoin));

  float gpos = mix(-2.4, 2.4, p_gleam);
  float gs = (q.x * 0.8 + q.y * 0.5) - gpos;
  float band = 1.0 - smoothstep(0.0, 0.20, abs(gs));
  col = mix(col, c1, 0.75 * band);

  float soft = smoothstep(0.2, 0.5, EDGE);
  float edgeFade = (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y))));
  float hl = soft * 0.42 * p_halo * halo(max(dAll, 0.0), R * 1.1) * edgeFade;
  float a = max(max(aS, max(aG, aC)), hl);
  return vec4(inked(col, dAll), a);
}`,
});

/** Foil sheet over the card; alternating wavy passes scrape it away to reveal what is beneath. */
export const foilScratchSheet = defineShape({
  name: 'foil-scratch-sheet',
  about: 'Brushed metallic foil with moving sheen bands and a bright lifted lip along scraped strokes.',
  params: { progress: 0, strokes: 4, width: 1.2, wobble: 0.35, sheen: 0, lip: 0.05 },
  glsl: `float sheetRound(vec2 p, vec2 h, float r) {
  vec2 d = abs(p) - (h - vec2(r));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  vec2 halfP = vec2(ASPECT * 0.905, 0.90);
  float dPanel = sheetRound(q, halfP, 0.10);
  float n = clamp(floor(p_strokes + 0.5), 2.0, 6.0);
  float rowH = 2.0 * halfP.y / n;
  float head = halfP.x + 0.12;
  float dScrape = 1e3;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float rowY = halfP.y - (fi + 0.5) * rowH;
    float yc = rowY + p_wobble * (0.12 * sin(q.x * 2.7 + fi * 1.9 + PLAY * 6.0) + 0.05 * sin(q.x * 5.9 - fi * 2.3 + PLAY * 4.0));
    float edgeN = p_wobble * 0.04 * (vnoise(vec2(q.x * 8.0 + fi * 3.1, 1.7 + PLAY * 7.0)) * 2.0 - 1.0);
    float halfBand = rowH * 0.5 * p_width + p_wobble * 0.24 + edgeN;
    float dy = abs(q.y - yc) - halfBand;
    float raw = clamp(p_progress * n - fi, 0.0, 1.0);
    float dir = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
    float tip = dir > 0.0 ? mix(-head, head, raw) : mix(head, -head, raw);
    float along = dir > 0.0 ? q.x - tip : tip - q.x;
    dScrape = min(dScrape, max(dy, along));
  }
  float dFoil = max(dPanel, -dScrape);
  float a = fillw(dFoil, 0.16);

  float diag = q.x * 0.65 + q.y * 0.95;
  float crinkle = vnoise(q * vec2(2.4, 2.0) + PLAY * 5.0);
  float facet = smoothstep(0.42, 0.58, vnoise(q * vec2(3.8, 3.2) + vec2(PLAY * 8.0, 2.3)));
  float wave = 0.5 + 0.5 * sin(diag * 4.6 + p_sheen * 5.2 + crinkle * 1.3 + PLAY * 3.0);
  float band = smoothstep(0.25, 0.85, wave);
  float glare = smoothstep(0.55, 1.0, 0.5 + 0.5 * sin(diag * 1.15 - p_sheen * 3.2 + 0.4));
  float brushed = vnoise(vec2(q.x * 3.4 + PLAY * 6.0, q.y * 62.0));
  float lines = smoothstep(0.66, 0.86, brushed);
  float dust = smoothstep(0.86, 0.97, vnoise(q * vec2(22.0, 22.0) + PLAY * 11.0));
  float lum = 0.20 + 0.34 * band + 0.20 * facet + 0.12 * crinkle + 0.08 * lines;
  vec3 col = mix(c1 * 0.75, c0, clamp(lum, 0.0, 1.0));
  col = mix(col, c2, 0.55 * lines + 0.45 * glare);
  col = mix(col, c2, 0.75 * dust);
  float lip = fillw(dScrape - p_lip, 0.12);
  float shadow = fillw(dScrape - p_lip * 2.4, 0.12) * (1.0 - lip);
  col = mix(col, c1 * 0.55, 0.35 * shadow);
  col = mix(col, c2, 0.88 * lip);
  return vec4(inked(col, dPanel), a);
}`,
});
