// Shapes for a closed flower bud whose petals are crossed by hairline cracks.
// `closedFlowerBud` draws the prop the effect happens to (its object part `bud`);
// `budHairlineSplits` draws the fine cracks spreading over the same closed silhouette.
import { defineShape } from '../core/define.ts';

/** Half-width of the closed bud's body at height y in the quad's -1..1 coordinates. */
const BUD_HALF = `
float budHalf(float y) {
  float t = clamp((y + 0.74) / 1.58, 0.0, 1.0);
  float s = max(sin(3.14159265 * t), 0.0);
  float e = mix(0.58, 1.16, smoothstep(0.12, 0.92, t));
  return 0.56 * pow(s, e) * mix(1.0, 0.72, t);
}
`;

/**
 * A closed teardrop flower bud: wrapped petals with a front fold and a lit ridge, a short curved stem and three
 * sepals cupping the base. c0 is the main petal, c1 the folded shade and stem, c2 the lit rim and sepals.
 */
export const closedFlowerBud = defineShape({
  name: 'closed-flower-bud',
  about: 'A closed teardrop flower bud with wrapped petals, a lit ridge, three sepals cupping the base and a short stem.',
  params: { girth: 1, crease: 1, glint: 1 },
  glsl: `${BUD_HALF}
vec3 budSepal(vec2 p, float ang, vec2 root, float len, float wid) {
  vec2 q = rot2(ang) * (p - root);
  float t = clamp(q.x / len, 0.0, 1.0);
  float bw = wid * pow(max(sin(3.14159265 * t), 0.0), 0.7) * mix(1.0, 0.52, t);
  float d = abs(q.y) - bw;
  return vec3(d * 0.82, t, clamp(q.y / max(bw, 0.02), -1.0, 1.0));
}
vec4 shape(vec2 uv) {
  float hw = max(budHalf(uv.y) * p_girth, 0.02);
  float dBud = (abs(uv.x) - hw) * 0.86;
  dBud = max(dBud, max(-0.74 - uv.y, uv.y - 0.84));
  float xn = uv.x / hw;

  // Petal body: lit from the left, folding into shade on the right.
  vec3 petal = mix(c0, c1, smoothstep(-0.55, 0.78, xn + 0.10 * sin(uv.y * 2.4)));
  // Dark vertical folds where the wrapped petals overlap, converging at the tip.
  float fold1 = abs(xn - (0.14 + 0.10 * sin((uv.y + 0.20) * 2.2)));
  float fold2 = abs(xn + 0.40 + 0.07 * sin((uv.y - 0.02) * 2.6));
  float fold3 = abs(xn - 0.62 - 0.05 * sin((uv.y + 0.10) * 2.0));
  float fold = min(fold1, min(fold2, fold3));
  petal = mix(petal, c1, 0.9 * p_crease * fillw(fold - 0.055, 0.12));
  // Lit leading edges beside the folds.
  float lead1 = abs(xn - (0.06 + 0.10 * sin((uv.y + 0.20) * 2.2)));
  float lead2 = abs(xn + 0.49 + 0.07 * sin((uv.y - 0.02) * 2.6));
  petal = mix(petal, c2, 0.58 * p_glint * fillw(min(lead1, lead2) - 0.035, 0.1));
  // Accent rim along the wrapped petal edges and a soft sheen toward the tip.
  petal = mix(petal, c2, p_glint * 0.88 * smoothstep(0.62, 0.95, abs(xn)));
  petal = mix(petal, c2, 0.32 * p_glint * smoothstep(0.42, 0.82, uv.y));
  // Subtle inner shade at the base of the bud.
  petal = mix(petal, c1, 0.45 * (1.0 - smoothstep(-0.74, -0.42, uv.y)));

  // Short curved stem behind the base.
  float sy = clamp((uv.y + 0.9) / 0.26, 0.0, 1.0);
  float stemX = 0.035 * (1.0 - sy) * (1.0 - sy);
  float dStem = abs(uv.x - stemX) - (0.052 + 0.02 * sy);
  dStem = max(dStem, max(-0.9 - uv.y, uv.y + 0.64));
  vec3 stemCol = mix(c1, c2, 0.55 * fillw(abs(uv.x - stemX + 0.014) - 0.016, 0.1));

  // Three sepals cupping the base and hugging the sides.
  vec3 sL = budSepal(uv, 2.06, vec2(-0.03, -0.64), 0.68, 0.155);
  vec3 sR = budSepal(uv, 1.08, vec2(0.03, -0.64), 0.66, 0.15);
  vec3 sC = budSepal(uv, 1.62, vec2(0.00, -0.68), 0.56, 0.12);
  float dSep = min(sL.x, min(sR.x, sC.x));
  vec3 sep = sL.x <= sR.x && sL.x <= sC.x ? sL : (sR.x <= sC.x ? sR : sC);
  vec3 sepCol = mix(c1, c2, smoothstep(0.04, 0.72, sep.y));
  sepCol = mix(sepCol, c1, 0.5 * fillw(abs(sep.z) - 0.12, 0.2) * sep.y);

  vec3 col = petal;
  col = mix(col, stemCol, fillw(dStem, 0.35));
  col = mix(col, sepCol, fillw(dSep, 0.3));
  float edge = min(dBud, min(dStem, dSep));
  return vec4(inked(col, edge), fillw(edge, 0.55));
}`,
});

/**
 * Hairline splits creeping up the closed bud from its base: each a kinked line with one side fork, clipped to the
 * bud silhouette. `grow` 0..1 opens them; `cracks` (1..8) counts the roots, `reach` how far they climb, `width`
 * their half-thickness, `jag` their crookedness and `branch` the fork length. c0 is the hot seam, c1 the cool tips
 * and soft light beside the seam.
 */
export const budHairlineSplits = defineShape({
  name: 'bud-hairline-splits',
  about: 'Kinked hairline cracks with side forks creeping up a closed flower bud silhouette; grow opens them, c0 is hot in the seam and c1 the cool tips and glow.',
  params: { grow: 1, cracks: 5, reach: 0.92, width: 0.02, jag: 1, branch: 1, fan: 1.45, root: 0, bloom: 1 },
  thin: 'width',
  glsl: `${BUD_HALF}
float splitKink(float x, float s) {
  float i = floor(x);
  return mix(hash21(vec2(i, s)), hash21(vec2(i + 1.0, s)), x - i) * 2.0 - 1.0;
}
float splitOff(float x, float seed, float jag) {
  return jag * 0.05 * (splitKink(x * 3.4, seed) + 0.42 * splitKink(x * 8.6, seed + 7.3));
}
float splitD(vec2 q, float len, float seed, float jag, out float along) {
  along = clamp(q.x, 0.0, len);
  float off = splitOff(along, seed, jag);
  float cap = max(max(-q.x, q.x - len), 0.0);
  return length(vec2(cap, q.y - off)) * 0.78;
}
vec4 shape(vec2 uv) {
  float g = clamp(p_grow, 0.0, 1.0);
  if (g <= 0.001) return vec4(0.0);
  // Only across the closed bud's body, never out into the air.
  float inside = fillw(abs(uv.x) - budHalf(uv.y) + 0.008, 0.5);
  inside *= smoothstep(-0.75, -0.64, uv.y) * (1.0 - smoothstep(0.80, 0.845, uv.y));
  float best = 9.0;
  float where = 0.0;
  float bestW = 0.02;
  float n = clamp(floor(p_cracks + 0.5), 1.0, 8.0);
  float seedBase = PLAY * 53.0 + 1.7;
  for (int i = 0; i < 8; i++) {
    float k = float(i);
    if (k < n) {
      float lane = (k + 0.5) / n;
      float h1 = hash21(vec2(k + 1.3, seedBase));
      float h2 = hash21(vec2(k + 5.7, seedBase + 11.0));
      float h3 = hash21(vec2(k + 9.1, seedBase + 23.0));
      // Roots spread along the lower body; the splits fan upward across the petals.
      float rx = mix(-0.34, 0.34, lane) + (h1 - 0.5) * 0.05;
      float ry = -0.58 + 0.44 * h2 + p_root;
      vec2 root = vec2(rx, ry);
      float ang = 1.5707963 + (lane - 0.5) * p_fan * 0.9 + (h3 - 0.5) * 0.24 + rx * 0.45;
      vec2 dir = vec2(cos(ang), sin(ang));
      vec2 nrm = vec2(-dir.y, dir.x);
      vec2 rel = uv - root;
      vec2 q = vec2(dot(rel, dir), dot(rel, nrm));
      float armGrow = clamp((g - 0.18 * h2) / 0.82, 0.0, 1.0);
      armGrow = 1.0 - pow(1.0 - armGrow, 1.7);
      float len = max(p_reach * 1.65 * (0.65 + 0.35 * h1) * armGrow, 0.0001);
      float along = 0.0;
      float d = splitD(q, len, k * 3.17 + 2.0 + seedBase, p_jag, along);
      float s = along / len;
      float w = p_width * mix(1.0, 0.24, s);
      float tw = s;
      // A side fork leaving the main split part way up.
      float bt = 0.40 * len;
      float bAng = (h3 > 0.5 ? 1.0 : -1.0) * (0.55 + 0.30 * h1);
      float bOff = splitOff(bt, k * 3.17 + 2.0 + seedBase, p_jag);
      vec2 rq = q - vec2(bt, bOff);
      vec2 qb = vec2(rq.x * cos(bAng) + rq.y * sin(bAng), -rq.x * sin(bAng) + rq.y * cos(bAng));
      float bGrow = clamp((g - 0.34 - 0.16 * h1) / 0.5, 0.0, 1.0);
      bGrow = 1.0 - pow(1.0 - bGrow, 1.5);
      float blen = max(p_branch * 0.36 * len * (0.55 + 0.45 * h2) * bGrow, 0.0001);
      float bAlong = 0.0;
      float db = splitD(qb, blen, k * 2.71 + 9.0 + seedBase, p_jag * 0.75, bAlong);
      float bs = bAlong / blen;
      float bw = w * 0.64 * mix(1.0, 0.34, bs);
      float useB = step(bt, len - 0.0005) * step(0.002, bGrow);
      if (useB > 0.5 && db < d) {
        d = db;
        w = bw;
        tw = 0.36 + 0.52 * bs;
      }
      if (d < best) {
        best = d;
        where = tw;
        bestW = max(w, 0.006);
      }
    }
  }
  float line = stroke(best, bestW);
  float inner = 1.0 - clamp(best / max(bestW, 1e-4), 0.0, 1.0);
  float sweep = smoothstep(0.15, 0.45, g);
  vec3 hot = mix(c0, c1, smoothstep(0.0, 0.16, where));
  vec3 body = mix(hot, c0, inner * inner * 0.35);
  float glow = EDGE * p_bloom * 0.55 * halo(max(best - bestW, 0.0), bestW * 3.6 + 0.045);
  float a = max(line, glow) * inside * sweep;
  vec3 col = mix(c1, body, clamp(line, 0.0, 1.0));
  return vec4(col, a);
}`,
});
