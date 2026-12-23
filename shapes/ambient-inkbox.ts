// Shapes for ambient.visual-novels: a dialogue frame that grows from its centre, and a row of ink drops that sink in
// and spread, one after another, under a line of text.
import { defineShape } from '../core/define.ts';

/**
 * A dialogue frame. The quad is the frame plus `pad` units on every side (for its glow), so animate the quad's size to
 * grow and shut it: the border, the inner hairline and the corner marks keep their size in units whatever the quad is.
 * c0 the border and the glow, c1 the body, c2 the inner hairline and the corner marks. `paper` 1 turns the body pale,
 * for a light backdrop where the text is drawn dark.
 */
export const inkFrame = defineShape({
  name: 'ink-frame',
  about: 'A rounded dialogue frame sized by its quad, in units: border c0, body c1 (dark, or pale with paper 1), inner hairline and corner marks c2.',
  params: { pad: 0.3, round: 0.4, border: 0.07, inset: 0.16, corner: 0.17, body: 0.86, paper: 0, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 S = SIZE;
  vec2 q = uv * S;
  vec2 hb = max(S - vec2(p_pad), vec2(0.02));
  float r = min(p_round, min(hb.x, hb.y));
  vec2 k = abs(q) - hb + vec2(r);
  float dU = length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - r;
  float d = dU / S.y;
  float bw = p_border / S.y;
  float whole = fill(d);
  float band = max(whole - fill(d + bw), 0.0);
  float soft = smoothstep(0.1, 0.4, EDGE);
  vec3 bodyCol = mix(mix(c1, INK, 0.55), mix(c1, vec3(1.0), 0.86), p_paper);
  // The lower part of the body is washed with the accent colour, so a third colour has a real share of the frame.
  vec3 washCol = mix(mix(c2, INK, 0.5), mix(c2, vec3(1.0), 0.8), p_paper);
  bodyCol = mix(bodyCol, washCol, 0.6 * (1.0 - smoothstep(-0.9, 0.3, uv.y)));
  float bodyA = mix(1.0, p_body, soft);
  // The inner hairline, one gap inside the border.
  float hl = max(0.6 * bw, 0.004);
  float line = stroke(d + (p_border + p_inset) / S.y, hl) * step(0.001, p_inset);
  // Diamonds in the four corners, inside the hairline.
  vec2 qc = abs(q) - (hb - vec2(p_border + p_inset + p_corner * 0.9));
  float dia = (abs(qc.x) + abs(qc.y) - p_corner) / S.y;
  float mark = fill(dia) * step(0.001, p_corner);
  float bloom = EDGE * p_bloom * 0.5 * halo(max(dU, 0.0), p_pad);
  vec3 col = bodyCol;
  float a = bodyA * whole;
  col = mix(col, c0, band);
  a = max(a, band);
  float ink = max(line, mark);
  col = mix(col, c2, ink);
  a = max(a, ink * whole);
  col = inked(col, d);
  col = mix(c0, col, clamp(a / max(max(a, bloom), 0.0001), 0.0, 1.0));
  return vec4(col, max(a, bloom));
}`,
});

/**
 * A row of ink drops, one per glyph cell across the quad (n cells, the first and last `pad` of them left empty so a blot can spread past the first and last drop), landing one after another, `rate` a second. Each
 * drop falls from `lift` of the quad's half-height above the line (fall seconds), lands, and spreads (life seconds)
 * into a tall, ragged blot with two small satellites, in c0 with a deep c1 heart and a c2 fringe. `ink` scales every
 * blot (1 full size, 0 gone): it is the thickness a flat theme thins when the row fades.
 */
export const inkRow = defineShape({
  name: 'ink-row',
  about: 'A row of n ink drops landing one after another at rate a second, each spreading into a ragged blot: c0 body, c1 heart, c2 fringe. ink scales every blot to nothing.',
  params: { n: 12, rate: 30, spread: 1.1, drop: 1, ink: 1, life: 0.42, wob: 0.28, tall: 1.5, fall: 0.14, lift: 0.5, pad: 0 },
  thin: 'ink',
  glsl: `vec4 shape(vec2 uv) {
  vec2 S = SIZE;
  vec2 q0 = uv * S;
  float n = max(p_n, 1.0);
  float cw = 2.0 * S.x / n;
  float base = floor((uv.x * 0.5 + 0.5) * n);
  float dBest = 1000.0;
  float tIn = 0.0;
  float landed = 0.0;
  for (int k = -2; k <= 2; k++) {
    float i = base + float(k);
    float ok = step(p_pad, i) * step(i, n - 1.0 - p_pad);
    float h1 = hash21(vec2(i, 1.7));
    float h2 = hash21(vec2(i, 5.3));
    float h3 = hash21(vec2(i, 9.1));
    float age = T - (i - p_pad) / p_rate;
    vec2 c = vec2((i + 0.5) * cw - S.x + (h1 - 0.5) * cw * 0.3, (h2 - 0.5) * 0.1);
    float f = clamp(age / max(p_fall, 0.001), 0.0, 1.0);
    float s = clamp((age - p_fall * 0.8) / max(p_life, 0.001), 0.0, 1.0);
    float e = 1.0 - (1.0 - s) * (1.0 - s) * (1.0 - s);
    float r0 = cw * 0.2 * p_drop * (0.8 + 0.4 * h3);
    float R = mix(r0, cw * 0.5 * p_spread * (0.75 + 0.5 * h1), e) * p_ink;
    float fy = (1.0 - f * f) * p_lift * 0.5 * S.y * (1.0 - e);
    vec2 d0 = q0 - c - vec2(0.0, fy);
    float tl = mix(1.0, p_tall, e);
    vec2 sq = vec2(d0.x, d0.y / tl);
    float len = length(sq);
    vec2 dir = sq / max(len, 0.0001);
    float wob = 1.0 + p_wob * e * (vnoise(dir * 1.7 + vec2(h1 * 31.0, h2 * 17.0)) - 0.5) * 2.0;
    float dBlot = (len - R * wob) * min(1.0, tl);
    // Two satellites flung off the blot as it spreads.
    float a1 = 6.2831853 * h2;
    float a2 = a1 + 2.1 + 1.6 * h3;
    float rs = r0 * 0.55 * smoothstep(0.15, 0.6, s) * p_ink;
    float dS1 = length(q0 - c - R * 1.3 * vec2(cos(a1), sin(a1))) - rs;
    float dS2 = length(q0 - c - R * 1.15 * vec2(cos(a2), sin(a2))) - rs * 0.75;
    float dd = min(dBlot, min(dS1, dS2));
    dd = mix(1000.0, dd, ok * step(0.0, age));
    float better = step(dd, dBest);
    tIn = mix(tIn, clamp(-dd / max(R, 0.001), 0.0, 1.0), better);
    landed = mix(landed, e, better);
    dBest = min(dBest, dd);
  }
  float dn = dBest / S.y;
  float cov = fill(dn);
  vec3 body = mix(c0, c1, smoothstep(0.1, 0.9, tIn));
  float rim = 1.0 - smoothstep(0.0, 0.5, tIn);
  vec3 col = mix(body, c2, rim * 0.95);
  col = mix(c2, col, smoothstep(0.0, 0.4, landed));
  col = inked(col, dn);
  float bloom = EDGE * 0.35 * halo(max(dn, 0.0), 0.3);
  // In soft themes the blots melt away toward the quad's edge instead of being cut by it.
  float keep = mix(1.0, (1.0 - smoothstep(0.8, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.75, 1.0, abs(uv.y))), smoothstep(0.1, 0.4, EDGE));
  float a = max(cov * mix(1.0, 0.88, smoothstep(0.1, 0.4, EDGE)), bloom) * keep;
  return vec4(mix(c0, col, clamp(cov / max(a, 0.0001), 0.0, 1.0)), a);
}`,
});
