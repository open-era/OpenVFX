// Shapes for ice.snow-piping-roofs: a carved wooden rooftop eave sill receiving a neatly coiled fluted bead of piped
// snow icing, plus a gleaming conical brass piping nozzle with pleated collar squeezing the first thread of snow.
import { defineShape } from '../core/define.ts';

/**
 * Wooden rooftop eave sill with scalloped snow-lace trim and a layered coiling rosette bead of piped frost.
 * - `coil` (0..1): growth of the stacked coiled snow bead on the sill (tiers build cleanly from bottom up).
 * - `set` (0..1): crystalline frost-setting sheen sweeping across the finished bead once piped.
 * - `turns` (2..5): number of stacked piped snow swirl tiers (loop of 5 <= 8 max).
 * - `height` (0.65..1.45): vertical puffiness of the frosted bead.
 * Strictly inside [-0.86, 0.86] x [-0.72, 0.72] with edgeGuard so halo never clips quad borders.
 * Paint with color 'primary' (creamy piped snow), color2 'secondary' (carved wooden sill), color3 'accent' (frost ridges & sheen).
 */
export const pipingRoofSill = defineShape({
  name: 'ice-piping-roof-sill',
  about: 'A carved wooden rooftop sill where a tiered fluted swirl of piped snow builds and sets into a bead of frost.',
  params: { coil: 0.8, set: 0, turns: 3, height: 1, tip: 1, shrink: 1, px: 0 },
  thin: 'shrink',
  glsl: `float sdRBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(c0, 0.0);
  float sc = 1.0 / max(p_shrink, 0.15);
  vec2 p = uv * sc;
  float hard = step(0.5, p_px);
  float soft = smoothstep(0.15, 0.4, EDGE);

  // 1. Clean carved wooden rooftop sill & slanted eave lip along the lower third.
  float dSillTop = sdRBox(p - vec2(0.0, -0.34), vec2(0.80, 0.075), 0.032);
  float dSillBase = sdRBox(p - vec2(0.0, -0.45), vec2(0.72, 0.07), 0.028);
  float dSill = min(dSillTop, dSillBase);
  float fSill = mix(fillw(dSill / sc, 0.1), step(dSill, 0.0), hard);
  // Crisp wood plank grain groove & warm top sill bevel.
  float dGroove = abs(p.y + 0.415) - 0.012;
  float fGroove = mix(fillw(dGroove / sc, 0.1), step(dGroove, 0.0), hard) * fSill;
  float sillHi = smoothstep(-0.36, -0.27, p.y) * fSill;

  // Decorative piped snow-lace scallops resting softly along the outer sill edges as the frost sets.
  float laceProg = smoothstep(0.32, 0.92, p_coil);
  float dLace = 1.0;
  for (int j = 0; j < 6; j++) {
    float fj = float(j);
    float lx = mix(-0.64, 0.64, fj / 5.0);
    float lr = (0.048 + 0.018 * clamp(p_tip, 0.55, 1.6)) * laceProg;
    if (lr > 0.01) {
      dLace = min(dLace, length(p - vec2(lx, -0.265)) - lr);
    }
  }
  float fLace = mix(fillw(dLace / sc, 0.11), step(dLace, 0.0), hard);

  // 2. Layered spiral frost coil / rounded snow rosette bead mounding neatly on the sill centre.
  float cnt = clamp(floor(p_turns + 0.5), 2.0, 5.0);
  float bh = clamp(p_height, 0.65, 1.45);
  float tipW = clamp(p_tip, 0.55, 1.6);
  float dBead = 1.0;
  float fluteCrest = 0.0;
  float tierShade = 0.5;
  float topY = -0.25;

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, cnt);
    float u = cnt > 1.5 ? fi / (cnt - 1.0) : 0.0;
    float tierStart = fi / cnt * 0.78;
    float tGrow = smoothstep(tierStart, tierStart + 0.28, p_coil);
    float w = mix(0.40, 0.14, u) * (0.85 + 0.15 * tipW) * tGrow;
    float h = (0.088 + 0.022 * bh) * (0.95 - 0.18 * u) * tGrow;
    float ty = -0.23 + u * (0.34 * bh);
    // Subtle organic alternating pastry-coil shift for each stacked tier.
    float tx = (mod(fi, 2.0) < 0.5 ? -0.02 : 0.02) * (1.0 - u);
    vec2 qp = p - vec2(tx, ty);
    // Fluted star-tip icing scallops along each tier contour.
    float scallop = 0.015 * cos(qp.x * 24.0 + fi * 1.4) * (1.0 - 0.4 * u);
    float dt = sdRBox(qp, vec2(max(w, 0.02), max(h, 0.02)), min(w, h) * 0.85) - scallop;
    if (on > 0.5 && tGrow > 0.02) {
      if (dt < dBead) {
        dBead = dt;
        // Soft 3D cylindrical coil shading from cool underside shadow to bright sunlit crown.
        tierShade = smoothstep(-h * 0.9, h * 0.65, qp.y);
      }
      topY = max(topY, ty + h);
      // Highlight crease along the upper ridge of each piped coil ring.
      float dCrest = abs(qp.y - h * 0.38) - 0.014;
      float fC = mix(fillw(dCrest / sc, 0.12), step(dCrest, 0.0), hard) * step(dt, 0.015);
      fluteCrest = max(fluteCrest, fC);
    }
  }

  // Rounded frost peak curl crowning the top of the settled coil seamlessly.
  float peakGrow = smoothstep(0.65, 0.98, p_coil);
  if (peakGrow > 0.02) {
    vec2 pk = p - vec2(0.015, topY - 0.012);
    float dPeak = length(vec2(pk.x * 1.25 - pk.y * 0.35, pk.y)) - 0.088 * peakGrow * (0.82 + 0.18 * tipW);
    dBead = min(dBead, dPeak);
  }
  float fBead = mix(fillw(dBead / sc, 0.11), step(dBead, 0.0), hard);

  // Crisp frost-setting crystalline sheen gliding upward over the finished snow bead.
  float sheenY = mix(-0.32, 0.45, clamp(p_set, 0.0, 1.0));
  float sheenBand = (1.0 - smoothstep(0.02, 0.16, abs(p.y - p.x * 0.25 - sheenY))) * step(0.02, p_set) * step(p_set, 0.98);
  float sheenMask = max(fBead, fLace) * sheenBand;

  float dAll = min(min(dSill, dLace), dBead);

  // Role-balanced painting: secondary wooden sill, primary creamy snow coil, accent frost crest & crystalline sheen.
  vec3 woodCol = mix(c1 * 0.80, c1 * 1.12, sillHi);
  woodCol = mix(woodCol, c1 * 0.62, fGroove * 0.65);

  float snowShade = mix(0.80, 1.12, tierShade);
  vec3 snowCol = mix(c0 * snowShade, mix(c0, c1, 0.22), (1.0 - tierShade) * 0.35);
  snowCol = mix(snowCol, c2, fluteCrest * 0.68);
  vec3 laceCol = mix(c0 * 0.96, c2, 0.42);

  vec3 col = woodCol;
  float a = fSill;
  col = mix(col, laceCol, fLace);
  a = max(a, fLace);
  col = mix(col, snowCol, fBead);
  a = max(a, fBead);
  col = mix(col, c2 * 1.24, sheenMask * 0.85);
  col = inked(col, dAll / sc);

  float edgeGuard = (1.0 - smoothstep(0.76, 0.96, max(abs(uv.x), abs(uv.y))));
  float glowA = soft * EDGE * 0.42 * p_shrink * edgeGuard * halo(max(min(dBead, dLace) / sc, 0.0), 0.12);
  vec3 outCol = mix(mix(c0, c2, 0.5), col, a);
  return vec4(outCol, max(a, glowA));
}`,
});

/**
 * Conical fluted brass pastry-style piping nozzle & pleated snow-sack collar hovering and lifting cleanly over the sill.
 * - `tip` (0.55..1.6): opening width of the fluted brass tip.
 * - `squeeze` (0..1): subtle compression squeeze on the snow-sack cuff + emerging white snow drop at the tip.
 * - `tilt` (0.15..0.75): lean angle of the nozzle in radians.
 * Strictly inside [-0.84, 0.84] x [-0.84, 0.84] with edgeGuard so halo never clips quad borders.
 * Paint with color 'accent' (gleaming brass cone), color2 'secondary' (pleated canvas cuff), color3 'primary' (snow drop).
 */
export const brassConeNozzle = defineShape({
  name: 'ice-brass-cone-nozzle',
  about: 'A conical brass piping nozzle with pleated cuff and emerging snow bead pressing and lifting over the roof sill.',
  params: { tip: 1, squeeze: 0.6, tilt: 0.42, shrink: 1, px: 0 },
  thin: 'shrink',
  glsl: `float sdRBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(c0, 0.0);
  float sc = 1.0 / max(p_shrink, 0.15);
  vec2 p = uv * sc;
  float hard = step(0.5, p_px);
  float soft = smoothstep(0.15, 0.4, EDGE);

  // Tilt nozzle around its tip near (0, -0.34).
  vec2 tipPt = vec2(0.0, -0.34);
  float ang = clamp(p_tilt, 0.1, 0.8);
  float ca = cos(ang);
  float sa = sin(ang);
  vec2 q = p - tipPt;
  vec2 lp = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);

  float tipW = 0.055 + 0.055 * clamp(p_tip, 0.55, 1.6);
  float sq = clamp(p_squeeze, 0.0, 1.0);

  // 1. Gleaming tapered conical brass piping nozzle pointing down to lp.y = 0.
  float coneH = 0.56;
  float yn = clamp(lp.y / coneH, 0.0, 1.0);
  float halfW = mix(tipW, 0.25, yn);
  float dCone = max(abs(lp.x) - halfW, max(-lp.y, lp.y - coneH));
  // Subtle artisanal fluted star-tip contour right at the nozzle mouth.
  float teeth = 0.011 * cos(lp.x * 36.0) * (1.0 - smoothstep(0.0, 0.09, lp.y));
  dCone += teeth;
  float fCone = mix(fillw(dCone / sc, 0.1), step(dCone, 0.0), hard);
  // Crisp rolled lip band around the nozzle mouth.
  float dMouth = sdRBox(lp - vec2(0.0, 0.02), vec2(tipW * 1.06, 0.02), 0.01);
  float fMouth = mix(fillw(dMouth / sc, 0.1), step(dMouth, 0.0), hard);

  // Specular metallic ridge running down the brass cone.
  float dSpec = max(abs(lp.x + halfW * 0.34) - 0.032, max(-lp.y + 0.04, lp.y - coneH + 0.04));
  float fSpec = mix(fillw(dSpec / sc, 0.12), step(dSpec, 0.0), hard) * fCone;

  // Rolled brass coupler collar ring joining the nozzle to the pleated snow sack.
  float dRing = sdRBox(lp - vec2(0.0, coneH + 0.02), vec2(0.275, 0.042), 0.02);
  float fRing = mix(fillw(dRing / sc, 0.1), step(dRing, 0.0), hard);

  // 2. Pleated canvas snow-sack cuff above the collar that visibly pinches inward under squeezePressure.
  float sackW = 0.31 - 0.055 * sq;
  float dSack = sdRBox(lp - vec2(0.0, coneH + 0.20), vec2(sackW, 0.15), 0.07);
  float fSack = mix(fillw(dSack / sc, 0.1), step(dSack, 0.0), hard);
  float pleat = 0.5 + 0.5 * cos(lp.x * 28.0);

  // 3. Plump snow icing drop protruding from the fluted brass tip during squeeze.
  float dropR = tipW * (0.65 + 0.45 * sq);
  float dDrop = length(lp - vec2(0.0, -dropR * 0.45)) - dropR;
  float fDrop = mix(fillw(dDrop / sc, 0.1), step(dDrop, 0.0), hard) * step(0.05, sq);

  float dAll = min(min(dCone, dRing), min(dSack, min(dDrop, dMouth)));

  // Brass cone = accent (c0), pleated snow sack = secondary (c1), emerging snow drop = primary (c2).
  vec3 brassCol = mix(c0 * 0.80, c0 * 1.14, (1.0 - smoothstep(-0.22, 0.22, lp.x)));
  brassCol = mix(brassCol, mix(c0, c2, 0.55) * 1.22, fSpec * 0.82);
  vec3 ringCol = mix(c0 * 0.92, c0 * 1.2, smoothstep(0.0, 0.04, lp.y - coneH));
  vec3 sackCol = mix(c1 * 0.84, c1 * 1.10, pleat * 0.7);
  vec3 dropCol = mix(c2 * 0.95, c2 * 1.15, smoothstep(-dropR, dropR * 0.5, lp.y));

  vec3 col = sackCol;
  float a = fSack;
  col = mix(col, brassCol, fCone);
  a = max(a, fCone);
  col = mix(col, ringCol, fMouth);
  a = max(a, fMouth);
  col = mix(col, ringCol, fRing);
  a = max(a, fRing);
  col = mix(col, dropCol, fDrop);
  a = max(a, fDrop);
  col = inked(col, dAll / sc);

  float edgeGuard = (1.0 - smoothstep(0.76, 0.96, max(abs(uv.x), abs(uv.y))));
  float glowA = soft * EDGE * 0.36 * p_shrink * edgeGuard * halo(max(dAll / sc, 0.0), 0.1);
  vec3 outCol = mix(mix(c0, c2, 0.5), col, a);
  return vec4(outCol, max(a, glowA));
}`,
});
