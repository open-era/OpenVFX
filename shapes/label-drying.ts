import { defineShape } from '../core/define.ts';

/** The paper label itself: a dark rounded card with fibre grain, a bold ruled border and a soft cast shadow. */
export const labelSheet = defineShape({
  name: 'label-sheet',
  about: 'A rounded paper label with fibre grain, a bold ruled border and a cast shadow on the surface.',
  params: {
    cw: 0.9, ch: 0.5, radius: 0.12, border: 0.085, rule: 0.012, inset: 0.13,
    shadowX: 0.05, shadowY: -0.06, grain: 0.6, off: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  vec2 c = vec2(p_cw, p_ch);
  vec2 dq = abs(q) - c + p_radius;
  float dRect = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - p_radius;
  vec2 sq = abs(q - vec2(p_shadowX, p_shadowY)) - c + p_radius;
  float dSh = length(max(sq, 0.0)) + min(max(sq.x, sq.y), 0.0) - p_radius;
  // Paper fibres: long strands across the card, a fine tooth and a few lighter flecks.
  float grain = vnoise(q * vec2(46.0, 36.0) + p_off) - 0.5;
  float fibre = vnoise(q * vec2(11.0, 94.0) + p_off * 1.7) - 0.5;
  float fleck = vnoise(q * vec2(120.0, 104.0) + p_off * 0.6) - 0.5;
  float tooth = clamp(0.5 + 0.42 * grain + 0.22 * fibre + 0.16 * fleck, 0.0, 1.0) * p_grain;
  // A deep paper tone so bright lettering and gloss read on it in every theme.
  vec3 paper = mix(c1 * 0.56, c0, 0.06 + 0.10 * tooth);
  float edge = smoothstep(-0.11, 0.0, dRect);
  float crown = (1.0 - smoothstep(-0.75, 0.25, q.y / max(p_ch, 0.001))) * 0.07;
  paper = mix(paper * (1.0 - 0.26 * edge), c0, crown * 0.35);
  // Bold ruled border in c2, a printed footer bar in c2 and a hairline inset rule in c0.
  float band = max(dRect, -(dRect + p_border));
  float bandCov = fill(band);
  vec3 card = mix(paper, mix(c2, c1, 0.12), bandCov * 0.96);
  float yTop = -p_ch * 0.60;
  float yBot = -p_ch * 0.86;
  vec2 bq = abs(q - vec2(0.0, (yTop + yBot) * 0.5)) - vec2(p_cw - 0.15, (yTop - yBot) * 0.5) + 0.03;
  float dBar = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - 0.03;
  card = mix(card, mix(c2, c1, 0.08), fillw(dBar, 0.45) * 0.95);
  float ruleCov = stroke(dRect + p_inset, p_rule);
  card = mix(card, c0, ruleCov * 0.85);
  float cardCov = fill(dRect);
  vec3 cardCol = inked(card, dRect * 3.0);
  vec3 shadowCol = mix(c1, vec3(0.0), 0.68);
  float flatStyle = EDGE < 0.2 ? 1.0 : 0.0;
  float shadowCov = flatStyle > 0.5 ? step(dSh, 0.0) : fillw(dSh, 0.45) * 0.44;
  vec3 col = mix(shadowCol, cardCol, cardCov);
  float alpha = max(cardCov, shadowCov);
  return vec4(col, alpha);
}`,
});

/** The wet ink film over the label: slanted gloss glints, beading droplets and the rim of the drying front. */
export const wetLettering = defineShape({
  name: 'wet-lettering',
  about: 'A glossy wet film that pulls back behind a ragged drying front, with slanted sheen streaks and beaded droplets.',
  params: {
    cw: 0.9, ch: 0.5, radius: 0.12, dry: 0, slant: 0.42, gloss: 1, streaks: 3,
    edgeNoise: 0.55, edgeGlow: 0.85, off: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  vec2 c = vec2(p_cw, p_ch);
  vec2 dq = abs(q) - c + p_radius;
  float dRect = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - p_radius;
  float flatStyle = EDGE < 0.2 ? 1.0 : 0.0;
  float inside = fillw(dRect + 0.004, 0.6);
  float insideSolid = step(dRect, 0.0);
  vec2 n = vec2(q.x / max(p_cw, 0.001), q.y / max(p_ch, 0.001));
  // A ragged drying front crossing the label left to right; wet behind it, dry ahead.
  float r1 = vnoise(vec2((q.x - p_slant * q.y) * 4.6 + p_off, q.y * 3.1 + p_off * 0.7)) - 0.5;
  float r2 = vnoise(vec2(q.x * 11.0 - p_off * 2.1, q.y * 8.0 + 4.3)) - 0.5;
  float d = n.x + p_slant * n.y * 0.55 + (0.22 * r1 + 0.08 * r2) * p_edgeNoise;
  float front = mix(-1.85, 1.85, clamp(p_dry, 0.0, 1.0));
  float edgeW = 0.06 + 0.07 * p_edgeNoise;
  float wet = smoothstep(front - edgeW, front + edgeW, d);
  float wetSolid = step(front, d);
  float gl = clamp(p_gloss, 0.3, 1.7);
  // Slanted lozenge glints of reflected light across the damp film.
  float sl = p_slant * 0.85;
  float inv = 1.0 / sqrt(1.0 + sl * sl);
  float across = (n.x + sl * n.y) * inv;
  float along = (-sl * n.x + n.y) * inv;
  float taper = sqrt(max(0.0, 1.0 - pow(abs(along / 0.95), 2.0)));
  float shine = 0.0;
  float shineSolid = 0.0;
  float cnt = clamp(p_streaks, 1.0, 5.0);
  for (int i = 0; i < 5; i++) {
    if (float(i) < cnt - 0.5) {
      float f = (float(i) + 0.5) / cnt;
      float centre = (mix(-1.1, 1.1, f) + 0.08 * (hash21(vec2(float(i) + 2.3, p_off)) - 0.5)) * inv;
      float w = (0.04 + 0.04 * hash21(vec2(float(i) + 7.1, p_off * 1.3))) * gl;
      float wl = w * (0.3 + 0.7 * taper);
      float dist = abs(across - centre);
      shine = max(shine, taper * (halo(dist, wl * 2.3) * 0.34 + halo(dist, wl * 0.7) * 0.66));
      shineSolid = max(shineSolid, step(dist, w * 0.8 * taper) * step(0.3, taper));
    }
  }
  // Beaded droplets that glint on the damp ink.
  vec2 gd = q * vec2(4.0, 3.5) + vec2(0.0, p_off * 3.1);
  vec2 cell = floor(gd);
  vec2 fp = fract(gd) - 0.5;
  float h1 = hash21(cell + vec2(3.1, p_off * 11.7));
  float h2 = hash21(cell * 1.9 + vec2(8.3, p_off * 5.3));
  float dropR = (0.15 + 0.16 * h2) * gl;
  vec2 dropAt = fp - vec2(0.16, -0.12) * (h2 - 0.5);
  float dropLen = length(dropAt);
  float drop = (h1 > 0.56 ? 1.0 : 0.0) * (1.0 - smoothstep(dropR * 0.45, dropR, dropLen));
  float beadSpark = drop * (0.6 + 0.4 * h2);
  float beadSolid = (h1 > 0.56 && dropLen < dropR * 0.72) ? 1.0 : 0.0;
  // The bright rim where the wet film pulls back from the dry paper.
  float rimDist = abs(d - front);
  float rimW = 0.018 + 0.032 * p_edgeGlow;
  float rim = (1.0 - smoothstep(rimW * 0.25, rimW * 1.8, rimDist)) * p_edgeGlow;
  float rimSolid = rimDist < rimW * 0.9 ? 1.0 : 0.0;
  vec3 col;
  float a;
  if (flatStyle > 0.5) {
    float bars = insideSolid * wetSolid * shineSolid;
    float beads = insideSolid * wetSolid * beadSolid;
    float rimCov = insideSolid * rimSolid;
    col = mix(c1, c0, 0.5 + 0.35 * beads);
    col = mix(col, c0, max(bars * 0.15, rimCov * 0.15));
    a = max(max(bars, beads), rimCov);
  } else {
    float band = inside * wet * shine * gl;
    float beads = inside * wet * beadSpark;
    float rimCov = inside * rim * 0.9;
    a = max(clamp(band * 0.62 + beads * 0.45, 0.0, 1.0), rimCov);
    col = mix(c1, c0, clamp(band * 0.5 + rimCov * 0.45 + beads * 0.35, 0.0, 1.0));
  }
  return vec4(col, a);
}`,
});
