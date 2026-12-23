import { defineShape } from '../core/index.ts';

/** Distance from a point to a line segment. */
const GLSL = `
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float creaseField(vec2 p, float topEdge, float yb, float cuffY, float pf, float wrinkle, float seed, float gx, float apexY, float hard) {
  float w = (0.015 + 0.007 * wrinkle) * (1.0 + 0.65 * hard);
  float c = 0.0;
  float wave = 0.011 * sin(p.x * 6.5 + seed * 2.3);
  c = max(c, 1.0 - smoothstep(0.0, w * 1.2, abs(p.y - (cuffY + wave))));
  vec2 ga = vec2(-gx, yb + 0.26 - 0.05 * pf);
  vec2 gb = vec2(0.0, apexY);
  float sg = min(sdSeg(p, ga, gb), sdSeg(p, vec2(gx, ga.y), gb));
  c = max(c, 1.0 - smoothstep(0.0, w * 1.05, sg));
  float cw = 0.012 * sin(p.y * 8.5 + seed * 3.1) + 0.007 * sin(p.y * 16.0 + seed);
  float midMask = smoothstep(yb + 0.03, yb + 0.14, p.y) * (1.0 - smoothstep(cuffY - 0.06, cuffY - 0.01, p.y));
  c = max(c, (0.55 - 0.30 * pf) * (1.0 - smoothstep(0.0, w * 1.35, abs(p.x - cw))) * midMask);
  float tw = 0.35 + 0.65 * pf;
  float s1 = min(sdSeg(p, vec2(-0.35, topEdge - 0.15), vec2(-0.12, topEdge - 0.33)),
                 sdSeg(p, vec2(0.35, topEdge - 0.15), vec2(0.12, topEdge - 0.33)));
  float s2 = min(sdSeg(p, vec2(-0.48, yb + 0.17), vec2(-0.24, yb + 0.35)),
                 sdSeg(p, vec2(0.48, yb + 0.17), vec2(0.24, yb + 0.35)));
  c = max(c, tw * max(1.0 - smoothstep(0.0, w, s1), 1.0 - smoothstep(0.0, w, s2)));
  return c;
}
`;

export const paperBag = defineShape({
  name: 'paper-bag',
  about: 'A folded paper sack with a pinked mouth that puffs out into a bulging pillow; pass 0 body, 1 creases, 2 sheen.',
  params: { pass: 0, puff: 1, wrinkle: 1, bulge: 0.85, shine: 1, sweep: 0.5, seed: 0, solid: 0 },
  glsl: `${GLSL}vec4 shape(vec2 uv) {
  float puff = clamp(p_puff, 0.0, 1.4);
  float pf = clamp(puff, 0.0, 1.0);
  float hard = step(0.5, p_solid);
  vec2 q = uv - vec2(0.0, -0.02);
  // The sack is a little shorter and rounder once it is full of air.
  float yb = -0.74 + 0.04 * pf;
  float yt0 = 0.66 - 0.03 * pf;
  // Pinked (zigzag) paper mouth along the top.
  float saw = abs(fract((q.x + 1.7) * 6.5) - 0.5) * 2.0;
  float topEdge = yt0 - 0.045 * saw * (1.0 - 0.25 * pf);
  float cy = 0.5 * (yb + topEdge);
  float hh = max(0.5 * (topEdge - yb), 0.08);
  float v = (q.y - cy) / hh;
  float vc = clamp(v, -1.0, 1.0);
  // Narrower at the mouth, wider at the base; air pushes the belly outward.
  float baseW = mix(0.58, 0.46, 0.5 + 0.5 * vc);
  float belly = pow(max(1.0 - vc * vc, 0.0), 0.60);
  float hw = baseW * (1.0 + 0.20 * pf * p_bulge * belly);
  hw += 0.014 * p_wrinkle * (fbm(vec2(v * 4.4, p_seed * 0.63)) - 0.5) * (1.0 - 0.45 * pf);
  hw = max(hw, 0.09);
  // Superellipse: a creased flat sack rounding into a taut pillow.
  float n = mix(5.4, 3.3, pf);
  float xn = q.x / hw;
  float f = pow(abs(xn), n) + pow(abs(v), n);
  float d = (pow(max(f, 1e-5), 1.0 / n) - 1.0) * min(hw, hh);
  vec2 sOff = vec2(p_seed * 0.63, p_seed * 0.41);
  vec2 nq = q + sOff;
  float fibre = fbm(nq * 8.5);
  float bandH = mix(0.16, 0.115, pf) * (2.0 * hh);
  float cuffY = topEdge - bandH;
  float cuff = smoothstep(cuffY - 0.012, cuffY + 0.012, q.y);
  float inside = mix((1.0 - smoothstep(-0.015, 0.015, d)), step(d, 0.0), hard);
  if (p_pass < 0.5) {
    float ld = length((q - vec2(-0.24, 0.15)) * vec2(0.85, 1.05));
    float lit = 1.0 - smoothstep(0.02, 0.95, ld);
    lit = lit * lit * (0.45 + 0.55 * lit);
    float rim = smoothstep(0.60, 1.02, max(abs(xn), abs(v)));
    float under = (1.0 - smoothstep(-0.98, -0.35, v));
    float foldN = fbm(nq * vec2(9.0, 13.0) + 2.9);
    float shade = clamp(0.16 + 0.60 * (1.0 - lit) * (0.55 + 0.45 * pf) + 0.35 * rim + 0.35 * under, 0.0, 0.96);
    vec3 paper = mix(c0, c1, shade);
    paper = mix(paper, c1, clamp(0.36 * p_wrinkle * (0.45 + 0.55 * (1.0 - pf)) * smoothstep(0.34, 0.62, foldN), 0.0, 0.55));
    paper *= 0.92 + 0.16 * fibre;
    float cLit = 1.0 - smoothstep(0.0, 0.90, length((q - vec2(-0.24, topEdge - 0.07)) * vec2(0.9, 1.4)));
    vec3 rimCol = mix(c2, c0, clamp(0.18 + 0.42 * cLit, 0.0, 0.72));
    float cuffLine = 1.0 - smoothstep(0.0, 0.026, abs(q.y - cuffY));
    paper = mix(paper, c1, 0.62 * cuffLine);
    paper = mix(paper, rimCol, cuff);
    paper = mix(paper, c2, 0.28 * under * (1.0 - cuff) * smoothstep(0.30, 0.88, foldN) * p_wrinkle);
    return vec4(inked(paper, d), fillw(d, 0.24));
  }
  if (p_pass < 1.5) {
    float gx = 0.46 * hw + 0.14 * pf * p_bulge;
    float apexY = yb + 0.08 + 0.035 * pf;
    float cHi = creaseField(q, topEdge, yb, cuffY, pf, p_wrinkle, p_seed, gx, apexY, hard);
    float cLo = creaseField(q - vec2(0.013, -0.016), topEdge, yb, cuffY, pf, p_wrinkle, p_seed, gx, apexY, hard);
    // Side gusset folds running down both flanks of the sack.
    float w = (0.015 + 0.007 * p_wrinkle) * (1.0 + 0.65 * hard);
    float sideX = 0.40 * hw;
    float sideWave = 0.014 * sin(q.y * 7.0 + p_seed * 2.0);
    float sideMask = smoothstep(yb + 0.06, yb + 0.16, q.y) * (1.0 - smoothstep(cuffY - 0.08, cuffY - 0.02, q.y));
    float sHi = (0.55 + 0.25 * (1.0 - pf)) * (1.0 - smoothstep(0.0, w * 1.2, abs(abs(q.x) - sideX + sideWave))) * sideMask;
    float sLo = (0.45 + 0.25 * (1.0 - pf)) * (1.0 - smoothstep(0.0, w * 1.5, abs(abs(q.x - 0.012) - sideX + sideWave))) * sideMask;
    cHi = max(cHi, sHi);
    cLo = max(cLo, sLo);
    float crN = abs(fbm(nq * vec2(5.2, 7.4) + vec2(4.1, 2.6)) - 0.5);
    float cr = 1.0 - smoothstep(0.0, 0.042, crN);
    float crAmt = p_wrinkle * (0.32 + 0.46 * (1.0 - pf));
    float cov = max(cHi, cLo * 0.78);
    cov = max(cov, cr * 0.42 * crAmt);
    vec3 col = mix(c1, c0, clamp(cHi + cr * 0.35 * crAmt, 0.0, 1.0));
    float a = mix(clamp(cov, 0.0, 1.0), step(0.42, cov), hard) * inside;
    return vec4(col, a);
  }
  // Taut paper sheen: a crescent highlight along the upper-left bulge, plus a soft sweeping glint.
  float on = smoothstep(0.12, 0.55, puff);
  vec2 hc = vec2(-0.27 + 0.04 * sin(p_sweep * 6.2831853), 0.13);
  vec2 dq = rot2(-0.62) * (q - hc);
  float eOuter = length(dq * vec2(1.0, 2.15)) - 0.22 * p_shine;
  float eInner = length((dq - vec2(0.05, -0.065)) * vec2(1.0, 2.15)) - 0.19 * p_shine;
  float e1 = max(eOuter, -eInner);
  float bandPos = -0.42 + 0.84 * p_sweep;
  float e2 = abs(q.x * 0.72 + q.y * 0.69 - bandPos) - 0.048 * p_shine;
  float face = (1.0 - smoothstep(0.55, 0.82, length(q * vec2(0.9, 1.1))));
  float s1 = mix((1.0 - smoothstep(-0.03, 0.07, e1)), fillw(e1, 0.10), hard);
  float s2 = (1.0 - smoothstep(-0.02, 0.06, e2)) * face * (1.0 - hard) * 0.7;
  float cov = max(s1, s2 * 0.9) * on;
  cov = mix(cov, step(0.45, cov), hard) * inside;
  vec3 col = mix(c1, c0, clamp(0.35 + 0.65 * cov, 0.0, 1.0));
  return vec4(col, cov);
}`,
});
