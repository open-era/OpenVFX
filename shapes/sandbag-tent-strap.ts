import { defineShape } from '../core/index.ts';

export const tentCorner = defineShape({
  name: 'tent-corner',
  about: 'A triangular canvas corner with a stitched hem, a cross seam, a round metal grommet and folds that pull toward the tie.',
  params: { height: 1.35, pull: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = vec2(-1.87, 1.52) + uv * vec2(0.55, 1.20);
  float h = p_height;
  float pl = p_pull;
  vec2 tip = vec2(-1.46 + 0.07 * pl, h - 0.045 * pl);
  vec2 tl = vec2(-2.35, h + 0.95);
  vec2 ll = vec2(-2.35, h - 0.62);
  vec2 A = vec2(-1.62 + 0.07 * pl, h + 0.04 - 0.045 * pl);

  float mT = (tip.y - tl.y) / (tip.x - tl.x);
  float yU = tl.y + mT * (w.x - tl.x);
  float dTop = (w.y - yU) / sqrt(1.0 + mT * mT);

  float mB = (tip.y - ll.y) / (tip.x - ll.x);
  float yL = ll.y + mB * (w.x - ll.x);
  float dBot = (yL - w.y) / sqrt(1.0 + mB * mB);

  float dLeft = -2.35 - w.x;
  float d = max(max(dTop, dBot), dLeft);
  float inside = -d;

  vec2 r = w - A;
  float ang = atan(r.y, r.x);
  float rad = length(r);

  // Cloth light from the upper left, with folds fanning out from the grommet as the strap pulls.
  float lit = clamp(0.46 + 0.38 * ((w.x + 2.35) * 0.55 - (w.y - h) * 0.34), 0.0, 1.0);
  float fold = cos(ang * 7.0 + 0.6 + rad * 2.0);
  float foldAmt = (0.12 + 0.22 * pl) * (1.0 - smoothstep(0.08, 0.95, rad)) * smoothstep(0.0, 0.10, inside);
  float tone = clamp(lit + foldAmt * fold * 0.6, 0.0, 1.0);
  vec3 paint = mix(c1, c0, tone);

  // Cross seam sewn back from the tip, dividing the corner panel into two cloth fields.
  float seamX = -2.02 + 0.03 * sin((w.y - h) * 3.8);
  float seamD = abs(w.x - seamX);
  float seamM = 1.0 - smoothstep(0.012, 0.030, seamD);
  paint = mix(paint, c1 * 0.80, 0.55 * seamM);
  float seamSt = (1.0 - smoothstep(0.006, 0.016, seamD)) * step(0.42, fract(w.y * 13.0));
  paint = mix(paint, c2, 0.7 * seamSt);

  // Hem band and dashed stitches along the two slanted edges and the left edge.
  float edgeDist = min(min(-dTop, -dBot), -dLeft);
  float hem = 1.0 - smoothstep(0.080, 0.112, edgeDist);
  paint = mix(paint, mix(c1 * 0.78, c0 * 0.88, 0.30 + 0.30 * fold), hem * 0.84);
  float sTop = 1.0 - smoothstep(0.009, 0.022, abs(-dTop - 0.062));
  float sBot = 1.0 - smoothstep(0.009, 0.022, abs(-dBot - 0.062));
  float sLft = 1.0 - smoothstep(0.009, 0.022, abs(-dLeft - 0.062));
  float dash = step(0.36, fract((w.x * 0.85 + w.y * 0.65) * 9.5));
  float stitch = max(max(sTop, sBot), sLft) * dash;
  paint = mix(paint, c2, 0.92 * stitch);

  // Reinforced round patch sewn around the grommet.
  float patchM = 1.0 - smoothstep(0.165, 0.185, rad);
  paint = mix(paint, mix(c1 * 0.86, c2, 0.24 + 0.10 * fold), patchM * 0.80);
  float pStitch = (1.0 - smoothstep(0.006, 0.016, abs(rad - 0.158))) * step(0.28, fract(ang * 4.5));
  paint = mix(paint, c2, 0.92 * pStitch);

  // Metal grommet ring with its dark eye.
  float ringD = abs(rad - 0.078) - 0.033;
  float ringMask = 1.0 - smoothstep(-0.004, 0.007, ringD);
  vec3 metal = mix(c1, c2, 0.55 + 0.45 * cos(ang + 2.3));
  paint = mix(paint, metal, ringMask * 0.96);
  float holeMask = 1.0 - smoothstep(0.040, 0.048, rad);
  paint = mix(paint, c1 * 0.30, holeMask * 0.95);

  return vec4(inked(paint, d * 1.26), fillw(d, 0.20));
}`,
});

export const tentStrap = defineShape({
  name: 'tent-webbing-strap',
  about: 'A long webbing strap from a tent grommet to a ground peg, with a ladder-lock buckle, stitched edges and a taut snap wave.',
  params: { height: 1.35, sag: 0.78, thickness: 0.105, pin: 0, whip: 0, phase: 0, pull: 0, pinX: 0 },
  glsl: `float strapLine(float x, vec2 A, vec2 P, float Bx, float By, float gy, float sag, float pin, float amp, float phase) {
  float t = clamp((x - A.x) / (P.x - A.x), 0.0, 1.0);
  float raw = mix(A.y, P.y, t) - sag * sin(3.14159265 * t);
  float dy = raw - gy;
  float loose = gy + 0.50 * (dy + sqrt(dy * dy + 0.0016));
  float uAB = clamp((x - A.x) / (Bx - A.x), 0.0, 1.0);
  float pinned = mix(A.y, By, uAB);
  if (x > Bx) {
    pinned = mix(By, P.y, clamp((x - Bx) / (P.x - Bx), 0.0, 1.0));
  }
  float wgt = (x > A.x && x < Bx) ? sin(3.14159265 * uAB) : 0.0;
  return mix(loose, pinned, pin) + amp * sin((x - A.x) * 10.5 - phase) * wgt;
}

vec4 shape(vec2 uv) {
  vec2 w = vec2(-0.035, 0.77) + uv * vec2(1.79, 1.25);
  float h = p_height;
  float pl = p_pull;
  vec2 A = vec2(-1.62 + 0.07 * pl, h + 0.04 - 0.045 * pl);
  vec2 P = vec2(1.46, 0.075);
  float gy = 0.075;
  float Bx = p_pinX;
  float By = gy + 0.014;
  float halfW = p_thickness;

  float yc = strapLine(w.x, A, P, Bx, By, gy, p_sag, p_pin, p_whip, p_phase);
  float ym = strapLine(w.x - 0.02, A, P, Bx, By, gy, p_sag, p_pin, p_whip, p_phase);
  float yp = strapLine(w.x + 0.02, A, P, Bx, By, gy, p_sag, p_pin, p_whip, p_phase);
  float slope = (yp - ym) / 0.04;
  float inv = 1.0 / sqrt(1.0 + slope * slope);
  float perp = (w.y - yc) * inv;
  float dBand = max(abs(perp) - halfW, max((A.x - w.x) * inv, (w.x - P.x) * inv));
  dBand = min(dBand, length(w - A) - halfW * 1.14);
  dBand = min(dBand, length(w - P) - halfW * 1.14);

  // Striped webbing with darker edges and dashed edge stitches.
  float crossN = clamp(perp / halfW, -1.0, 1.0);
  float rib = 0.5 + 0.5 * sin(perp * 50.0);
  float edgeShade = smoothstep(0.35, 0.95, abs(crossN));
  vec3 cloth = mix(c0, c1, 0.22 + 0.44 * edgeShade + 0.09 * rib);
  float stitchLine = 1.0 - smoothstep(0.008, 0.020, abs(abs(perp) - halfW * 0.62));
  float dash = step(0.40, fract(w.x * 9.5 + 0.35));
  cloth = mix(cloth, c2, 0.88 * stitchLine * dash);

  // Ladder-lock buckle riding on the strap's tent side.
  float xb = -0.84;
  float yb = strapLine(xb, A, P, Bx, By, gy, p_sag, p_pin, p_whip, p_phase);
  float ybm = strapLine(xb - 0.02, A, P, Bx, By, gy, p_sag, p_pin, p_whip, p_phase);
  float ybp = strapLine(xb + 0.02, A, P, Bx, By, gy, p_sag, p_pin, p_whip, p_phase);
  float slb = (ybp - ybm) / 0.04;
  float ilb = 1.0 / sqrt(1.0 + slb * slb);
  vec2 tb = vec2(ilb, slb * ilb);
  vec2 nb = vec2(-tb.y, tb.x);
  vec2 qb = w - vec2(xb, yb);
  float lx = dot(qb, tb);
  float ly = dot(qb, nb);
  float bx = 0.150;
  float by = halfW + 0.070;
  float dFOut = max(abs(lx) - bx, abs(ly) - by);
  float dFIn = max(abs(lx) - (bx - 0.052), abs(ly) - (by - 0.052));
  float dFrame = max(dFOut, -dFIn);
  float dBar = max(abs(lx) - 0.042, abs(ly) - by);
  float dBuckle = min(dFrame, dBar);
  vec3 metal = mix(c1, c2, 0.40 + 0.52 * clamp(0.5 + ly / by, 0.0, 1.0));

  // Ground peg: an eyelet ring and a tapered stake driven into the ground.
  vec2 pr = P + vec2(0.0, 0.055);
  float rd = length(w - pr);
  float dRingP = abs(rd - 0.094) - 0.038;
  vec2 s0 = vec2(P.x + 0.012, P.y - 0.004);
  vec2 s1 = vec2(P.x + 0.165, P.y - 0.400);
  vec2 se = s1 - s0;
  float sl = length(se);
  vec2 st = se / max(sl, 0.001);
  vec2 sq = w - s0;
  float slx = clamp(dot(sq, st), 0.0, sl);
  float dShaft = length(sq - st * slx) - (0.056 - 0.022 * slx / sl);
  float dPeg = min(dRingP, dShaft);
  vec3 pegPaint = mix(c1, c2, 0.30 + 0.58 * smoothstep(P.y - 0.38, P.y + 0.18, w.y));

  float d = dBand;
  vec3 paint = cloth;
  if (dBuckle < d) { d = dBuckle; paint = metal; }
  if (dPeg < d) { d = dPeg; paint = pegPaint; }

  return vec4(inked(paint, d * 1.40), fillw(d, 0.20));
}`,
});

export const pinnedSandbag = defineShape({
  name: 'pinned-sandbag',
  about: 'A plump burlap sandbag lying with a ruffled tied neck, twine band and tails, stitched seam, creases and a woven patch.',
  params: { squash: 0, plump: 0.85, lean: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float gy = -0.50;
  float sq = p_squash;
  float sy = 1.0 - 0.24 * sq;
  float sx = 1.0 + 0.10 * sq;
  vec2 q = vec2(uv.x / sx, gy + (uv.y - gy) / sy);
  q.x += p_lean * (q.y - gy);

  float pl = p_plump;
  float rx = 0.480 + 0.105 * pl;
  float ry = 0.385 + 0.105 * pl;
  float cx = 0.16;
  float cy = gy + ry - 0.004;
  vec2 c = q - vec2(cx, cy);
  float taper = 1.0 - 0.18 * smoothstep(0.0, 0.95, c.y / ry) + 0.05 * smoothstep(0.0, 0.80, -c.y / ry);
  float ax = abs(c.x) / (rx * taper);
  float ay = abs(c.y) / ry;
  float bodyE = pow(pow(ax, 2.7) + pow(ay, 2.7), 1.0 / 2.7) - 1.0;
  float dBody = bodyE * 0.42;

  // Fat ruffled mouth of the tied sack, fanning out to the upper left.
  vec2 n0 = vec2(-0.24, 0.13);
  vec2 nax = vec2(-0.935, 0.355);
  vec2 npv = vec2(-0.355, -0.935);
  vec2 nq = q - n0;
  float al = dot(nq, nax);
  float ac = dot(nq, npv);
  float fan = clamp(al / 0.50, 0.0, 1.0);
  float hw = 0.070 + 0.125 * fan;
  float endW = 0.250 + 0.038 * cos(ac * 36.0);
  float dNeck = max(abs(al - 0.250) - endW, abs(ac) - hw);

  float d = min(dBody, dNeck);

  // Shading and burlap weave.
  float lit = clamp(0.50 + 0.64 * (q.y - gy) / 0.98 - 0.18 * (q.x - cx), 0.0, 1.0);
  vec3 paint = mix(c1 * 0.78, c0, lit);
  float weave = 0.5 + 0.5 * sin(q.x * 52.0 + q.y * 11.0) * sin(q.y * 52.0 - q.x * 9.0);
  paint = mix(paint, c1 * 0.86, 0.18 * weave);

  // Gathered folds in the neck, and creases that deepen as the sack squashes.
  float neckM = 1.0 - smoothstep(-0.012, 0.014, dNeck - dBody);
  paint = mix(paint, c1 * 0.80, 0.30 * neckM * (0.5 + 0.5 * cos(ac * 42.0)));
  float creaseAmp = 0.16 + 0.40 * smoothstep(0.05, 0.65, p_squash);
  float crease = (1.0 - smoothstep(0.014, 0.042, abs(q.y + 0.34 + 0.07 * q.x * q.x))) * creaseAmp;
  paint = mix(paint, c1 * 0.68, crease);
  paint = mix(paint, c1 * 0.76, 0.34 * (1.0 - smoothstep(-0.48, -0.16, q.y)));

  // Stitched seam across the top.
  float seamY = 0.17 + 0.17 * (1.0 - smoothstep(0.0, 0.50, abs(q.x - cx)));
  float seamD = abs(q.y - seamY);
  float seamLine = 1.0 - smoothstep(0.020, 0.042, seamD);
  paint = mix(paint, c1 * 0.64, 0.50 * seamLine);
  paint = mix(paint, c2, 0.62 * seamLine * step(0.42, fract(q.x * 11.0)));

  // Woven square patch sewn on the flank.
  vec2 pq = q - vec2(0.36, -0.17);
  float patchD = max(abs(pq.x) - 0.18, abs(pq.y) - 0.135);
  float patchM = 1.0 - smoothstep(-0.010, 0.020, patchD);
  paint = mix(paint, mix(c0, c1, 0.46), patchM * 0.70);
  float patchSt = (1.0 - smoothstep(0.008, 0.024, abs(patchD + 0.036))) * step(0.38, fract((pq.x + pq.y) * 12.0));
  paint = mix(paint, c2, 0.66 * patchSt);

  // Twine band and knot at the neck, with two loose ends.
  float dTie = max(abs(al - 0.105) - 0.038, abs(ac) - (hw + 0.055));
  vec3 twine = mix(c2, c1, 0.36 * (0.5 + 0.5 * cos(ac * 34.0)));
  float twineMask = 1.0 - smoothstep(-0.008, 0.012, dTie);
  paint = mix(paint, twine, 0.92 * twineMask);
  d = min(d, dTie);

  // Knot and two short twine tails on the lower side of the band.
  float hwT = 0.070 + 0.125 * (0.105 / 0.50);
  vec2 kp = vec2(0.105, hwT + 0.012);
  float knotD = length(vec2((al - kp.x) * 1.0, (ac - kp.y) * 0.85)) - 0.050;
  vec2 t1a = kp + vec2(-0.020, 0.020);
  vec2 t1b = kp + vec2(-0.060, 0.155);
  vec2 t2a = kp + vec2(0.020, 0.020);
  vec2 t2b = kp + vec2(0.075, 0.135);
  vec2 e1 = t1b - t1a; float l1 = length(e1); vec2 u1 = e1 / max(l1, 0.001);
  vec2 q1 = vec2(al, ac) - t1a; float h1 = clamp(dot(q1, u1), 0.0, l1);
  float tail1 = length(q1 - u1 * h1) - (0.024 - 0.012 * h1 / l1);
  vec2 e2 = t2b - t2a; float l2 = length(e2); vec2 u2 = e2 / max(l2, 0.001);
  vec2 q2 = vec2(al, ac) - t2a; float h2 = clamp(dot(q2, u2), 0.0, l2);
  float tail2 = length(q2 - u2 * h2) - (0.024 - 0.012 * h2 / l2);
  float dTwine = min(knotD, min(tail1, tail2));
  float twineM = 1.0 - smoothstep(-0.008, 0.012, dTwine);
  paint = mix(paint, mix(c2, c0, 0.16 + 0.16 * sin(al * 55.0 + ac * 30.0)), 0.92 * twineM);
  d = min(d, dTwine);

  return vec4(inked(paint, d * 1.1), fillw(d, 0.15));
}`,
});
