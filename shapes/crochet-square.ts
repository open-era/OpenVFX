import { defineShape } from '../core/define.ts';

/**
 * A crocheted granny square seen flat: a thick stitched border cord, an inset frame ring, a ring of open chain
 * loops and a round centre medallion over a stitched base. A linking loop is stitched round the square's top
 * corner (larger when `hook` is 1, for the ring it hangs from). `lace` opens the loops and lets the base fill
 * pull away so the cloth turns airy, `yarn` thickens every thread and `spin` turns the ring of loops. `c0` lights
 * the threads, `c1` is the yarn body and `c2` is the crease shadow.
 */
export const crochetSquare = defineShape({
  name: 'crochet-square',
  about: 'A crocheted granny square with a thick stitched border, an inset frame, a ring of open chain loops round a medallion and a linking loop at its corner.',
  params: { lace: 0.35, yarn: 0.072, spin: 0, link: 0.16, linkW: 0.055, hook: 0 },
  thin: 'yarn',
  glsl: `vec4 shape(vec2 uv) {
  float H = 0.68;
  float lace = clamp(p_lace, 0.0, 1.0);
  float yw = max(p_yarn, 0.001);
  vec2 q = abs(uv);
  float r = length(uv);
  float side = 0.5 + 0.5 * dot(uv / max(r, 1e-4), vec2(-0.54, 0.84));
  float env = 0.5 + 0.5 * side;
  float kw = 1.15 / max(yw, 0.02);
  float weave = 0.5 + 0.5 * sin((uv.x + uv.y) * kw) * sin((uv.x - uv.y) * kw);
  float tex = EDGE < 0.2 ? 0.5 : weave;

  // Premultiplied back-to-front compositing.
  vec3 pc = vec3(0.0);
  float pr = 0.0;

  // Stitched base inside the frame: solid at lace 0, pulled away to almost nothing at lace 1.
  float Rfill = (H * 0.50 - yw) * max(1.0 - 0.94 * lace, 0.0);
  if (Rfill > 0.012) {
    float dF = max(q.x, q.y) - Rfill;
    float covF = fillw(dF, 0.4);
    float rows = 0.5 + 0.5 * sin(max(q.x, q.y) * 2.6 / max(yw, 0.02));
    vec3 colF = mix(c2, c1, 0.34 + 0.52 * env);
    colF = mix(colF, c0, 0.28 * smoothstep(0.55, 0.95, tex) * env);
    colF *= 0.90 + 0.14 * rows + 0.06 * tex;
    pc = colF * covF + pc * (1.0 - covF);
    pr = covF + pr * (1.0 - covF);
  }

  // Ring of eight open chain loops around the medallion.
  float stepA = 0.7853982;
  float ang = atan(uv.y, uv.x) + p_spin;
  float kA = floor(ang / stepA + 0.5);
  float da = ang - kA * stepA;
  float Rr = H * (0.24 + 0.06 * lace);
  float aR = H * (0.105 + 0.04 * lace);
  float aT = H * (0.10 - 0.06 * lace);
  float lx = r - Rr;
  float ly = r * sin(da);
  float ell = length(vec2(lx / aR, ly / aT));
  float dP = (ell - 1.0) * aT;
  float wP = yw * 0.72;
  float tP = clamp(dP / max(wP, 1e-4), -1.0, 1.0);
  float tubeP = sqrt(max(1.0 - tP * tP, 0.0));
  float litP = tubeP * (0.5 + 0.5 * env);
  vec3 colP = mix(c1, c2, smoothstep(0.0, 0.52, litP));
  colP = mix(colP, c0, smoothstep(0.52, 0.96, litP) * (0.68 + 0.32 * tex));
  colP *= 0.92 + 0.13 * tex;
  float covP = stroke(dP, wP);
  pc = colP * covP + pc * (1.0 - covP);
  pr = covP + pr * (1.0 - covP);

  // Round centre medallion.
  float rC = H * (0.15 - 0.04 * lace);
  float dC = r - rC;
  float covC = fillw(dC, 0.3);
  float tC = clamp(dC / max(rC, 0.01), -1.0, 1.0);
  float dome = sqrt(max(1.0 - tC * tC, 0.0));
  float litC = dome * (0.52 + 0.48 * env);
  vec3 colC = mix(c2, c0, smoothstep(0.0, 0.55, litC));
  colC = mix(colC, c1, smoothstep(0.55, 0.96, litC) * (0.55 + 0.45 * tex));
  colC *= 0.92 + 0.13 * tex;
  pc = colC * covC + pc * (1.0 - covC);
  pr = covC + pr * (1.0 - covC);

  // Inset frame ring.
  float R1 = H * 0.50;
  float w1 = yw * 0.92;
  float d1 = max(q.x, q.y) - R1;
  float t1 = clamp(d1 / max(w1, 1e-4), -1.0, 1.0);
  float tube1 = sqrt(max(1.0 - t1 * t1, 0.0));
  float lit1 = tube1 * (0.5 + 0.5 * env);
  vec3 col1 = mix(c2, c1, smoothstep(0.0, 0.52, lit1));
  col1 = mix(col1, c0, smoothstep(0.52, 0.96, lit1) * (0.62 + 0.38 * tex));
  col1 *= 0.92 + 0.13 * tex;
  float cov1 = stroke(d1, w1);
  pc = col1 * cov1 + pc * (1.0 - cov1);
  pr = cov1 + pr * (1.0 - cov1);

  // Thick outer border cord.
  float wB = yw * 1.5;
  float R0 = H - wB;
  float d0 = max(q.x, q.y) - R0;
  float t0 = clamp(d0 / max(wB, 1e-4), -1.0, 1.0);
  float tube0 = sqrt(max(1.0 - t0 * t0, 0.0));
  float lit0 = tube0 * (0.5 + 0.5 * env);
  vec3 col0 = mix(c2, c1, smoothstep(0.0, 0.52, lit0));
  col0 = mix(col0, c0, smoothstep(0.52, 0.96, lit0) * (0.64 + 0.36 * tex));
  col0 *= 0.92 + 0.13 * tex;
  float cov0 = stroke(d0, wB);
  pc = col0 * cov0 + pc * (1.0 - cov0);
  pr = cov0 + pr * (1.0 - cov0);

  // Linking loop stitched round the top corner (the hanging ring when hook is 1).
  vec2 cj = vec2(H, H);
  float ringScale = mix(1.0, 1.45, clamp(p_hook, 0.0, 1.0));
  float Rj = p_link * ringScale;
  float rr = length(uv - cj);
  float dj = rr - Rj;
  float tj = clamp(dj / max(p_linkW, 1e-4), -1.0, 1.0);
  float tubeJ = sqrt(max(1.0 - tj * tj, 0.0));
  float sideJ = 0.5 + 0.5 * dot((uv - cj) / max(rr, 1e-4), vec2(-0.54, 0.84));
  float litJ = tubeJ * (0.5 + 0.5 * sideJ);
  vec3 colJ = mix(c2, c1, smoothstep(0.0, 0.52, litJ));
  colJ = mix(colJ, c0, smoothstep(0.52, 0.96, litJ) * (0.62 + 0.38 * tex));
  colJ *= 0.92 + 0.13 * tex;
  float covJ = stroke(dj, p_linkW);
  pc = colJ * covJ + pc * (1.0 - covJ);
  pr = covJ + pr * (1.0 - covJ);

  float dSqS = max(q.x, q.y) - H;
  float dRingS = rr - (Rj + p_linkW);
  float dSil = min(dSqS, dRingS);
  vec3 col = pc / max(pr, 1e-4);
  col = inked(col, dSil);
  return vec4(col, clamp(pr, 0.0, 1.0));
}`,
});

/**
 * A small tassel of wavy yarn strands hanging from the knot: strands fan out from the top, wave in the breeze,
 * taper at their tips and lighten there. `yarn`, `spread`, `curl` and `salt` are in the quad's uv units.
 */
export const crochetTassel = defineShape({
  name: 'crochet-tassel',
  about: 'A tassel of wavy yarn strands hanging from a knot, thick at the top and tapered and lighter at the tips.',
  params: { strands: 3, yarn: 0.14, spread: 0.34, curl: 0.12, salt: 0 },
  thin: 'yarn',
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((0.88 - uv.y) / 1.70, 0.0, 1.0);
  float m = max(p_strands, 1.0);
  float mid = (m - 1.0) * 0.5;
  float bestDist = 1e3;
  float bestCx = 0.0;
  float bestW = p_yarn;
  float waveW = 6.2831853 * 1.25;
  for (int k = 0; k < 5; k++) {
    float fk = float(k);
    if (fk < m - 0.01) {
      float x0 = (fk - mid) * p_spread;
      float ph = fk * 1.7 + p_salt * 6.2831853;
      float a = t * waveW + ph;
      float cx = x0 * (0.42 + 0.58 * t) + p_curl * t * sin(a);
      float dcdt = x0 * 0.58 + p_curl * (sin(a) + t * cos(a) * waveW);
      float slope = -0.5 * dcdt;
      float dd = abs(uv.x - cx) / sqrt(1.0 + slope * slope);
      float w = p_yarn * (1.0 - 0.42 * t * t);
      if (dd / max(w, 1e-4) < bestDist / max(bestW, 1e-4)) {
        bestDist = dd;
        bestCx = cx;
        bestW = w;
      }
    }
  }
  float across = clamp((uv.x - bestCx) / max(bestW, 1e-4), -1.0, 1.0);
  float tube = sqrt(max(1.0 - across * across, 0.0));
  float side = clamp(0.52 - 0.42 * across + 0.22 * (0.5 - uv.x * 0.5), 0.0, 1.0);
  float lit = tube * (0.5 + 0.5 * side);
  vec3 col = mix(c2, c1, smoothstep(0.0, 0.55, lit));
  col = mix(col, c0, smoothstep(0.55, 0.97, lit) * (0.55 + 0.3 * t));
  col = mix(col, c0, 0.22 * smoothstep(0.62, 1.0, t));
  float yMask = (1.0 - smoothstep(0.88, 0.94, uv.y)) * smoothstep(-0.88, -0.82, uv.y);
  float cov = stroke(bestDist, bestW) * yMask;
  col = inked(col, bestDist - bestW);
  return vec4(col, cov);
}`,
});
