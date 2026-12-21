import { defineShape } from '../core/define.ts';

/** A woven plaid cloth folding over a mound: a rolled leading fold, gathered pleats, selvedge stripes and fringe. */
export const wovenDrape = defineShape({
  name: 'woven-cloth-fold',
  about: 'A draped woven plaid cloth over a mound, with a rolled fold lip, radiating pleats, wavy hem and fringe.',
  params: {
    fold: 0.95, lip: 0.105, pleats: 7, weave: 10, plaid: 3.4, hem: 0.11,
    fringe: 0.1, ripple: 0, flutter: 0.2, sheen: -3, shine: 0.55,
  },
  glsl: `float plaidWide(float u) {
  float f = fract(u);
  float aa = max(fwidth(u) * 0.8, 0.012);
  return smoothstep(0.06 - aa, 0.06 + aa, f) * (1.0 - smoothstep(0.40 - aa, 0.40 + aa, f));
}
float plaidThin(float u) {
  float f = fract(u);
  float aa = max(fwidth(u) * 0.8, 0.012);
  return smoothstep(0.54 - aa, 0.54 + aa, f) * (1.0 - smoothstep(0.64 - aa, 0.64 + aa, f));
}
vec4 shape(vec2 uv) {
  float RD = 1.16;
  float TOP = 1.09;
  float BOT = -0.58;
  vec2 q = uv * vec2(1.48, 1.0) + vec2(0.0, 0.09);
  float x = q.x;
  float y = q.y;
  float ax = x / RD;
  float s = sqrt(max(0.0, 1.0 - ax * ax));
  float pr = pow(max(s, 0.0), 0.78);
  float yUp = TOP * pr * (1.0 + 0.03 * sin(x * 2.1 + 0.7));
  float c = clamp(p_fold, 0.0, 1.0);
  // Leading fold edge: a down-bulging arc from a folded cap on the crown to the front ground hem.
  float hemWave = p_hem * c * c * (0.95 * sin(x * (1.1 + p_pleats * 0.8) + 0.45) + 0.4 * sin(x * 1.7 + 1.9));
  float ripCut = p_ripple * 0.085 * (0.35 + pr) * sin(x * 4.6 + 0.8);
  float yCut = mix(0.95, 0.0, c) - mix(0.22, -BOT, c) * pr + (hemWave + ripCut) * pr;
  float dEdge = y - yCut;
  float dCloth = max(-dEdge, y - yUp);
  // Fold coordinates: warp yarns converge toward the crown, weft yarns arc over the dome.
  float yy = clamp(y / TOP, -1.0, 0.985);
  float conv = max(0.36, sqrt(max(0.1, 1.0 - yy * yy)));
  float gather = 1.0 - 0.82 * smoothstep(0.78, 0.97, yy);
  float wx = x / conv;
  float wy = y - 0.09 * x * x;
  float wob = (vnoise(vec2(wx * 2.4, wy * 2.4)) - 0.5) * 0.055;
  float ux = wx * p_plaid + wob;
  float uy = wy * p_plaid + wob;
  float wX = plaidWide(ux);
  float wY = plaidWide(uy);
  float tX = plaidThin(ux);
  float tY = plaidThin(uy);
  float wide = max(wX, wY) * gather;
  float crossW = wX * wY * gather;
  float thin = max(tX, tY) * gather;
  // Basket weave of warp and weft threads.
  vec2 g = vec2(wx, wy) * p_weave;
  vec2 gc = floor(g);
  vec2 gf = fract(g);
  float odd = mod(gc.x + gc.y, 2.0);
  float th = 0.5 + 0.5 * cos((gf.y - 0.5) * 3.14159265);
  float tv = 0.5 + 0.5 * cos((gf.x - 0.5) * 3.14159265);
  float weave = mix(th, tv, odd);
  float fw = fwidth(g.x) + fwidth(g.y);
  float wv = mix(0.92, weave, clamp(1.0 - fw * 1.5, 0.0, 1.0));
  // Gathered pleats radiate from the crown and deepen toward the hem.
  float dy = max(0.0, 1.02 - y) + 0.13;
  float ang = atan(x, dy);
  float foldW = smoothstep(0.06, 0.72, dy);
  float ph0 = 0.55 + 0.9 * p_ripple + 0.5 * p_flutter * sin(T * 8.5 + x * 2.0);
  float rid = (sin(ang * p_pleats * 2.6 + ph0) + 0.45 * sin(ang * p_pleats * 1.25 + ph0 * 1.7 + 2.1)) / 1.45;
  float ridge = 0.5 + 0.5 * rid;
  float foldMul = 1.0 + (ridge - 0.5) * 0.8 * foldW;
  // Light from the upper left; the cloth darkens low on the drape.
  float lit = 0.76 + 0.32 * clamp(0.55 - 0.55 * ax + 0.35 * (y / TOP), 0.0, 1.0);
  float low = (yUp - y) / max(1e-3, yUp - BOT * pr);
  float hemShade = 1.0 - 0.24 * smoothstep(0.68, 1.02, low);
  float aw = 0.82 + 0.34 * wv;
  vec3 base = c0 * (lit * hemShade * aw);
  vec3 col = base;
  col = mix(col, c2 * (0.78 + 0.34 * lit) * aw, wide * 0.7);
  col = mix(col, c1 * (0.85 + 0.3 * lit), crossW * 0.5);
  col = mix(col, c1 * (0.88 + 0.24 * lit) * aw, thin * 0.85);
  col = col * foldMul;
  // Late light sweep across the weave.
  float sb = clamp(1.0 - abs(x * 0.85 + y * 0.5 - p_sheen) / 0.44, 0.0, 1.0);
  sb = sb * sb * p_shine;
  col = mix(col, mix(c2, c0, 0.3) * 1.3, sb * 0.5);
  // Rolled fold lip along the leading edge.
  float lipT = p_lip * (0.72 + 0.55 * (1.0 - c));
  float rl = clamp(dEdge / max(lipT, 1e-3), 0.0, 1.0);
  float rollShade = 0.52 + 0.78 * pow(sin(3.14159265 * rl), 0.85);
  vec3 rollCol = mix(c0, c2, 0.16) * rollShade * aw;
  float stitch = fillw(abs(rl - 0.52) - 0.04, 0.08) * step(0.5, fract(x * 13.0 + 0.25));
  rollCol = mix(rollCol, c1, stitch * 0.5);
  // Woven selvedge stripes just above the roll.
  float bd = dEdge - lipT;
  float stripe1 = fillw(abs(bd - 0.032) - 0.013, 0.09);
  float stripe2 = fillw(abs(bd - 0.072) - 0.007, 0.09);
  float crease = fillw(abs(bd - 0.002) - 0.01, 0.06);
  col = mix(col, c1 * 0.5, crease * 0.6);
  col = mix(col, c2 * (0.82 + 0.3 * lit) * aw, stripe1 * 0.85);
  col = mix(col, c1 * (0.9 + 0.2 * lit), stripe2 * 0.8);
  float inRoll = 1.0 - smoothstep(lipT - 0.02, lipT + 0.004, dEdge);
  col = mix(col, rollCol, inRoll);
  // Fringe tassels hang from the leading hem.
  float dOut = -dEdge;
  float fsway = p_flutter * sin(T * 8.5 + x * 2.2);
  float fN = 22.0;
  float fs = (x + fsway * 0.22) * fN + 0.5;
  float fid = floor(fs);
  float ffrac = fs - fid - 0.5;
  float fLen = p_fringe * (0.62 + 0.38 * hash21(vec2(fid, 3.7))) * clamp(pr * 2.4, 0.0, 1.0);
  float tf = clamp(dOut / max(fLen, 1e-3), 0.0, 1.0);
  float halfW = 0.34 * (1.0 - 0.55 * tf);
  float dFringe = max((abs(ffrac) - halfW) / fN, max(-dOut, dOut - fLen));
  float aFringe = fillw(dFringe, 0.4) * smoothstep(0.002, 0.02, fLen);
  vec3 fringeCol = mix(c2, c0, 0.14) * (0.8 + 0.5 * (1.0 - tf));
  float aCloth = clamp(fill(dCloth), 0.0, 1.0);
  vec3 rgbCloth = inked(col, dCloth);
  vec3 rgb = mix(fringeCol, rgbCloth, aCloth);
  return vec4(rgb, max(aCloth, aFringe));
}`,
});
