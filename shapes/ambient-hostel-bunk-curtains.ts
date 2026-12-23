// Shapes for ambient.hostel-bunk-curtains: an overhead metal bunk rail with brass sliding rings,
// pleated striped cotton curtain panels that slide shut and settle, and a warm lamplight sliver at the hem.
import { defineShape } from '../core/define.ts';

/**
 * Overhead hostel bunk curtain rail with spaced brass rings sliding along its length.
 * c0: metal rail bar (secondary), c1: brass curtain rings & specular line (core), c2: warm rail gleam (accent).
 */
export const bunkRail = defineShape({
  name: 'bunk-rail',
  about: 'A horizontal bunk curtain rail with brass mounting brackets and spaced sliding curtain rings.',
  params: { span: 0.78, rings: 9, slide: 0.6, scale: 1 },
  thin: 'scale',
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.65 * PIXEL : 0.9 * px;
  float sc = clamp(p_scale, 0.0, 1.2);
  if (sc < 0.14) return vec4(c0, 0.0);

  float halfW = p_span * mix(0.7, 1.0, smoothstep(0.0, 0.35, sc));
  float barH = 0.16 * sc;
  if (barH < cut * 1.4) return vec4(c0, 0.0);

  float dBar = sdBox(uv, vec2(halfW, barH)) - barH * 0.35;

  // End wall mount caps
  float dEnds = sdBox(vec2(abs(uv.x) - (halfW + 0.048), uv.y), vec2(0.055, barH * 1.7)) - 0.02;

  // Spaced brass curtain rings along the rail that glide out as p_slide increases
  float count = clamp(floor(p_rings + 0.5), 4.0, 14.0);
  float spread = mix(0.32, 0.94, clamp(p_slide, 0.0, 1.0));
  float xMin = -halfW * 0.92;
  float xSpan = max(halfW * 1.84 * spread, 0.1);
  float t = clamp((uv.x - xMin) / xSpan, 0.0, 1.0);
  float idx = clamp(floor(t * (count - 1.0) + 0.5), 0.0, count - 1.0);
  float rx = xMin + (idx / max(count - 1.0, 1.0)) * xSpan;
  float dRing = sdBox(uv - vec2(rx, -barH * 0.42), vec2(0.036, barH * 1.65)) - 0.016;

  float dAll = min(min(dBar, dEnds), dRing);
  float softOnly = step(0.2, EDGE);
  float barCov = fillw(min(dBar, dEnds), 0.35) * step(cut, barH);
  float ringCov = fillw(dRing, 0.28) * step(cut, barH);
  float solidCov = max(barCov, ringCov);
  float glowCov = softOnly * EDGE * 0.34 * halo(max(dAll, 0.0), 0.14)
    * (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(solidCov, glowCov);

  float yn = clamp(uv.y / max(barH, 0.01), -1.0, 1.0);
  float spec = exp(-pow(abs((yn - 0.35) * 2.5), 2.0));
  vec3 barCol = mix(c0, c2, spec * 0.55);
  barCol = mix(barCol, c1, spec * 0.48);
  barCol = inked(barCol, min(dBar, dEnds));

  vec3 ringCol = mix(c2, c1, 0.68 + 0.25 * spec);
  ringCol = inked(ringCol, dRing);

  vec3 solidRgb = mix(barCol, ringCol, step(dRing, min(dBar, dEnds)) * ringCov);
  vec3 rgb = mix(c2, solidRgb, clamp(solidCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * A pleated striped cotton bunk curtain panel sliding from left (-x) toward right (+x),
 * with soft hanging pleats, graceful trailing hem sway, and warm backlit fabric sheen.
 * c0: primary cotton stripe (primary), c1: contrasting deep stripe (secondary),
 * c2: warm reading-lamp sheen & bottom hem glow (accent).
 */
export const curtainPanel = defineShape({
  name: 'curtain-panel',
  about: 'A pleated striped cotton curtain panel sliding shut with fabric folds, hem sway and warm sheen.',
  params: { open: 0.85, stripe: 0.22, sheen: 0.85, sway: 0, fade: 1 },
  thin: 'fade',
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.65 * PIXEL : 0.9 * px;
  float env = clamp(p_fade, 0.0, 1.0);
  if (env < 0.14) return vec4(c0, 0.0);

  // Panel hangs from topY = +0.72 down to botY = -0.66, anchored at left edge x0 = -0.74
  float topY = 0.72;
  float botY = -0.66;
  float fullH = topY - botY;
  float halfH = 0.5 * fullH * mix(0.35, 1.0, smoothstep(0.0, 0.45, env));
  float midY = topY - halfH;

  // Normalized vertical drop (0 at top rail, 1 at bottom hem)
  float yn = clamp((topY - uv.y) / max(2.0 * halfH, 0.05), 0.0, 1.0);
  // Draped trailing-hem sway as the panel accelerates, overshoots, and settles
  float hemShift = p_sway * yn * yn * 0.24;

  float leftX = -0.74;
  float span = clamp(p_open, 0.06, 1.08) * 1.44 * mix(0.45, 1.0, smoothstep(0.0, 0.45, env));
  float rightX = leftX + span + hemShift;
  float halfW = max(0.5 * (rightX - leftX), 0.04);
  if (min(halfW, halfH) < cut * 1.5) return vec4(c0, 0.0);
  float midX = 0.5 * (leftX + rightX);

  // Local fabric coordinate along the curtain width (0 at anchored edge, 1 at leading edge)
  float fx = clamp((uv.x - leftX) / max(rightX - leftX, 0.05), 0.0, 1.0);

  // Gently scalloped pleated bottom hem
  float pleats = 5.0;
  float pleatWave = sin(fx * pleats * 6.2831853 + yn * 1.35 * p_sway);
  float hemRipple = pleatWave * 0.042 * yn;
  float dPanel = sdBox(vec2(uv.x - midX, uv.y - (midY + hemRipple)), vec2(halfW, halfH)) - 0.025;

  float softOnly = step(0.2, EDGE);
  float panelCov = fillw(dPanel, 0.4) * step(cut, min(halfW, halfH));
  float glowCov = softOnly * EDGE * 0.34 * clamp(p_sheen, 0.2, 1.5)
    * halo(max(dPanel, 0.0), 0.14)
    * (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(panelCov, glowCov);

  // Woven vertical cotton stripes (scaled by p_stripe in panel-local coordinates)
  float freq = 1.0 / max(p_stripe, 0.08);
  float stripeT = fract(fx * freq * 0.85);
  float stripeMask = smoothstep(0.45, 0.55, stripeT);
  if (EDGE < 0.2) stripeMask = step(0.5, stripeT);

  // Soft vertical pleat fold shading + cozy backlit reading-lamp warmth near the lower hem
  float foldShade = 0.5 + 0.5 * pleatWave;
  float lampGlow = exp(-dot(vec2((fx - 0.5) * 1.35, (yn - 0.74) * 1.45), vec2((fx - 0.5) * 1.35, (yn - 0.74) * 1.45)));
  float hemWarm = smoothstep(0.76, 0.98, yn) * 0.78;
  float sheenAmt = clamp((lampGlow * 0.65 + hemWarm + foldShade * 0.24) * clamp(p_sheen, 0.2, 1.6) * 0.68, 0.0, 1.0);

  vec3 baseCol = mix(c0, c1, stripeMask);
  baseCol = mix(baseCol, c1, (1.0 - foldShade) * (EDGE < 0.2 ? 0.24 : 0.38));
  float sheenStep = EDGE < 0.2 ? smoothstep(0.46, 0.58, sheenAmt) * 0.88 : sheenAmt;
  vec3 col = mix(baseCol, c2, sheenStep);
  col = inked(col, dPanel);

  vec3 rgb = mix(c2, col, clamp(panelCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * Warm reading-lamp sliver glowing from behind the bunk and peeking cleanly beneath the settled curtain hem.
 * c0: hot reading-lamp core sliver (core), c1: warm cozy lamp pool (accent), c2: soft outer glow (primary).
 */
export const hemSliver = defineShape({
  name: 'hem-sliver',
  about: 'A warm reading-lamp light bar glowing beneath a row of settled bunk curtains.',
  params: { span: 0.76, thick: 0.16, warmth: 1, fade: 1 },
  thin: 'thick',
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.65 * PIXEL : 0.9 * px;
  float env = clamp(p_fade, 0.0, 1.0);
  float h = p_thick * env;
  if (h < cut * 1.4 || env < 0.14) return vec4(c0, 0.0);

  float halfW = p_span * mix(0.7, 1.0, smoothstep(0.0, 0.3, env));
  float dBar = sdBox(uv, vec2(halfW, h)) - h * 0.45;
  float softOnly = step(0.2, EDGE);

  float coreCov = fillw(dBar, 0.35) * step(cut, h);
  float spillCov = softOnly * EDGE * 0.72 * clamp(p_warmth, 0.2, 1.5)
    * halo(max(dBar, 0.0), 0.32 + 0.18 * clamp(p_warmth, 0.2, 1.4))
    * (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(coreCov, spillCov);

  float yn = clamp(abs(uv.y) / max(h, 0.01), 0.0, 1.0);
  vec3 barCol = mix(c0, c1, smoothstep(0.25, 0.95, yn));
  barCol = inked(barCol, dBar * max(1.0, 0.1 / max(h, 0.001)));
  vec3 spillCol = mix(c1, c2, smoothstep(0.0, 0.45, max(dBar, 0.0)));
  vec3 rgb = mix(spillCol, barCol, clamp(coreCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
