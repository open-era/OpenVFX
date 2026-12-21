import { defineShape } from '../core/define.ts';

/** A bib apron with waist ties, neck loop, front pocket and a stitched side hem that lights up as a glint climbs it. */
export const apronCloth = defineShape({
  name: 'apron-hem-cloth',
  about: 'A bib apron with waist ties, neck loop, front pocket and a stitched side hem that lights as a glint climbs it.',
  params: {
    span: 1, drop: 1.12, bib: 0.5, folds: 2.6, hemWidth: 0.17, stitches: 10,
    phase: 0, head: 0, trail: 0.38, pass: 0, hw: 1.02, hh: 1.2, cy: -0.2,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_hw, uv.y * p_hh + p_cy);
  float x = q.x;
  float y = q.y;
  float t = clamp(-y / p_drop, 0.0, 1.0);
  float wS = p_span * (0.72 + 0.28 * t);
  float wB = p_span * (0.46 - 0.06 * clamp(y / max(p_bib, 0.001), 0.0, 1.0));
  float archRx = 0.43 * p_span;
  float archRy = 0.34 * p_span;
  float bandH = 0.07 * p_span;
  float bandY = -0.01 * p_span;
  float hemTop = bandY - bandH;
  // ---- cloth silhouette
  float dSkirt = max(abs(x) - wS, max(y, -p_drop - y));
  float dBib = max(abs(x) - wB, max(-y, y - p_bib));
  float dBand = max(abs(x) - 0.76 * p_span, abs(y - bandY) - bandH);
  float er = length(vec2(x / max(archRx, 0.001), (y - p_bib) / max(archRy, 0.001)));
  float dArch = max(abs(er - 1.0) * archRy - 0.028 * p_span, p_bib - 0.015 * p_span - y);
  float tieLen = 0.30 * p_span;
  float tx = abs(x) - 0.72 * p_span;
  float ty = y - bandY + 0.75 * tx;
  float tw = 0.046 * p_span * (1.0 - 0.26 * clamp(tx / tieLen, 0.0, 1.0));
  float dTie = max(abs(ty) - tw, max(-tx, tx - tieLen));
  float dCloth = min(min(dSkirt, dBib), min(min(dBand, dArch), dTie));
  // ---- front pocket
  float pcy = -0.52 * p_drop;
  vec2 pd = abs(vec2(x, pcy - y)) - vec2(0.29 * p_span, 0.19 * p_drop);
  float dPocket = length(max(pd, vec2(0.0))) + min(max(pd.x, pd.y), 0.0) - 0.032 * p_span;
  if (p_pass < 0.5) {
    float pleat = 0.5 + 0.5 * cos(x / max(p_span, 0.001) * p_folds * 2.2 + p_phase + 1.3 * t);
    float shade = 0.26 + 0.74 * pleat;
    vec3 dye = mix(c1, c0, 0.18 + 0.64 * shade);
    dye *= 0.84 + 0.18 * shade;
    float pk = fillw(max(dPocket, dCloth), 0.10);
    vec3 pkDye = mix(c1, c0, 0.16 + 0.18 * shade);
    float pkTrim = abs(dPocket + 0.016 * p_span) - 0.011 * p_span;
    pkDye = mix(pkDye, c2, 0.72 * fillw(pkTrim, 0.03));
    dye = mix(dye, pkDye, 0.86 * pk);
    float bandCov = fillw(dBand, 0.08);
    vec3 bandDye = mix(c1, c0, 0.52);
    bandDye = mix(bandDye, c2, 0.30 * fillw(abs(y - bandY) - bandH * 0.42, 0.04));
    dye = mix(dye, bandDye, bandCov);
    float tieCov = fillw(max(dTie, dCloth), 0.10);
    dye = mix(dye, mix(c0, c2, 0.32), tieCov * 0.9);
    float archCov = fillw(max(dArch, dCloth), 0.10);
    dye = mix(dye, mix(c0, c1, 0.45), archCov * 0.9);
    return vec4(inked(dye, dCloth * 2.0), fillw(dCloth, 0.12));
  }
  // ---- sewn hem: bottom band, both side bands and running stitches around them
  float hwHalf = 0.5 * p_hemWidth;
  float y0 = -p_drop + p_hemWidth * 0.6;
  float y1 = hemTop - p_hemWidth * 0.2;
  float xL = -wS + hwHalf;
  float xR = wS - hwHalf;
  float sideL = max(abs(x - xL) - hwHalf, max(y - hemTop, -p_drop - y));
  float sideR = max(abs(x - xR) - hwHalf, max(y - hemTop, -p_drop - y));
  float yB = -p_drop + hwHalf;
  float bot = max(abs(y - yB) - hwHalf, abs(x) - p_span);
  float dBorder = min(min(sideL, sideR), bot);
  float spanY = max(y1 - y0, 0.05);
  float tt = clamp((y - y0) / spanY, 0.0, 1.0);
  float pitch = spanY / max(p_stitches, 1.0);
  float localY = (fract((y - y0) / pitch) - 0.5) * pitch;
  float dashHalf = 0.30 * pitch;
  float pxU = PIXEL * min(p_hw, p_hh);
  float tr = max(p_hemWidth * 0.26, 0.62 * pxU);
  float endY = max(y - y1, y0 - y);
  float dStL = max(length(vec2(max(abs(localY) - dashHalf, 0.0), abs(x - xL))) - tr, endY);
  float dStR = max(length(vec2(max(abs(localY) - dashHalf, 0.0), abs(x - xR))) - tr, endY);
  float pitchB = 2.0 * p_span / max(2.0 * p_stitches, 1.0);
  float localB = (fract((x + p_span) / pitchB) - 0.5) * pitchB;
  float dStB = max(length(vec2(max(abs(localB) - 0.30 * pitchB, 0.0), abs(y - yB))) - tr, abs(x) - p_span);
  float dStAll = max(min(min(dStL, dStR), dStB), dCloth);
  float dStLC = max(dStL, dCloth);
  float dBorderC = max(dBorder, dCloth);
  float covB = fillw(dBorderC, 0.10);
  float covS = fillw(dStAll, 0.07);
  if (p_pass < 1.5) {
    float cov = max(covB, covS);
    if (cov < 0.002) return vec4(0.0);
    vec3 borderCol = mix(c1, c0, 0.78);
    borderCol = mix(borderCol, c2, 0.24 * fillw(min(abs(x - xL), abs(x - xR)) - hwHalf * 0.30, 0.06));
    vec3 stitchCol = mix(c0, c2, 0.85);
    return vec4(mix(borderCol, stitchCol, covS), cov);
  }
  // ---- lit hem: the left border and its stitches where the glint has passed
  float behind = p_head - tt;
  float trLen = max(p_trail, 0.02);
  float hot = clamp(1.0 - behind / trLen, 0.0, 1.0);
  float coverS = fillw(dStLC, 0.07);
  float coverB = fillw(max(sideL, dCloth), 0.10);
  float cover = max(coverB, coverS);
  if (cover < 0.002) return vec4(0.0);
  if (EDGE < 0.2) {
    float inTrail = step(0.0, behind) * step(behind, trLen * 0.78);
    float solid = step(0.5, cover);
    float lit = smoothstep(0.0, 0.5, hot);
    vec3 col = mix(mix(c1, c0, lit), mix(c0, c2, 0.12), coverS);
    return vec4(col, solid * inTrail);
  }
  if (behind < 0.0) return vec4(0.0);
  float heat = smoothstep(0.0, 0.03, behind) * pow(hot, 0.85);
  if (heat < 0.002) return vec4(0.0);
  float glow = halo(max(sideL, 0.0), p_hemWidth * 2.2 + 0.10) * 0.62;
  float lit = smoothstep(0.0, 0.5, hot);
  vec3 col = mix(mix(c1, c0, lit), mix(c0, c2, 0.14 * (1.0 - hot)), coverS);
  return vec4(col, clamp(max(cover * heat, glow * heat), 0.0, 1.0));
}`,
});

/** A sharp four-point reflection with diagonal facets and a soft pool of reflected light. */
export const hemStar = defineShape({
  name: 'apron-hem-star',
  about: 'A sharp four-point glint with short diagonal facets, a hot core and a soft pool of reflected light.',
  params: { luster: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = abs(uv);
  float r = length(uv);
  float rayX = max(v.x - 0.96, v.y - 0.115 * (1.0 - v.x));
  float rayY = max(v.y - 0.96, v.x - 0.115 * (1.0 - v.y));
  float dRay = min(rayX, rayY);
  float core = r - 0.25;
  float facet = max(abs(v.x - v.y) * 0.7071 - 0.048 * (1.0 - r), r - 0.44);
  float d = min(min(dRay, core), facet);
  float body = fillw(d, 0.14);
  vec3 col = mix(c1, c0, fillw(r - 0.36, 0.18));
  col = mix(col, c2, 0.42 * p_luster * fillw(facet + 0.02, 0.10));
  float soft = 0.0;
  if (EDGE >= 0.2) soft = 1.0;
  float glow = soft * 0.55 * halo(r, 0.95);
  return vec4(inked(col, d), clamp(max(body, glow), 0.0, 1.0));
}`,
});
