import { defineShape } from '../core/define.ts';

/** A top-down knitted pullover lying flat: crew neck, angled sleeves, ribbed hem and cuffs, a patterned chest band, shrinking and felting. */
export const woolSweater = defineShape({
  name: 'wool-sweater',
  about: 'A knitted wool sweater seen from above on a table, its stitches tightening into creased felt as it shrinks.',
  params: { tighten: 0, amount: 0.42, felt: 0, stitch: 1, wrinkle: 1, angle: 0, seed: 0 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float sdTaper(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 ba = b - a;
  float h = clamp(dot(p - a, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(p - (a + ba * h)) - mix(r0, r1, h);
}
vec4 shape(vec2 uv) {
  float ca = cos(p_angle), sa = sin(p_angle);
  vec2 rv = vec2(ca * uv.x + sa * uv.y, ca * uv.y - sa * uv.x);
  float tight = clamp(p_tighten, 0.0, 1.0);
  float amount = clamp(p_amount, 0.0, 0.9);
  float felt = clamp(p_felt, 0.0, 1.0);
  float soft = clamp(EDGE, 0.0, 1.0);
  float art = step(0.0005, PIXEL);
  float kAmt = mix(1.0, 0.38, art);
  float col = max(0.30, 1.0 - amount * tight);
  vec2 q = rv / col;

  // Mirror to the right side: one torso and one sleeve define the whole silhouette.
  vec2 px = vec2(abs(q.x), q.y);
  float sl = 1.0 - 0.30 * tight * (amount / 0.42);
  vec2 A = vec2(0.255, 0.245);
  vec2 B = A + (vec2(0.720, -0.175) - A) * sl;
  float dTorso = sdRoundBox(q - vec2(0.0, -0.035), vec2(0.345, 0.465), 0.115);
  float dSleeve = sdTaper(px, A, B, 0.145, 0.100);
  float dCloth = min(dTorso, dSleeve);
  // Crew neck scoop: a dark recessed opening painted inside the collar ribbing.
  vec2 ne = (q - vec2(0.0, 0.395)) / vec2(0.150, 0.098);
  float neckD = (length(ne) - 1.0) * 0.098;
  float d = dCloth;

  // Wool fibre edge: soft fuzzy fringe that mats tighter as the knit felts.
  float fibre = vnoise(q * 52.0 + vec2(p_seed * 7.31, 1.73));
  float wool = fbm(q * 8.0 + vec2(p_seed * 4.17, 2.3));
  d += (fibre - 0.5) * (0.008 + 0.012 * felt) * mix(0.35, 1.0, soft);
  d -= felt * 0.008;

  // Stockinette V-stitches in natural garment coordinates, so stitches tighten with the cloth.
  // Pixel-art themes coarsen the gauge so a stitch is several art pixels wide instead of noisy dither.
  float gs = 21.0 * max(p_stitch, 0.2);
  if (PIXEL > 0.0) gs = max(4.0, min(gs, col / (3.2 * PIXEL)));
  vec2 cell = fract(q * gs) - 0.5;
  float arm = abs(abs(cell.x) - (cell.y + 0.5) * 0.50);
  float ridge = 1.0 - smoothstep(0.03, 0.20, arm);
  float gutter = smoothstep(0.30, 0.48, abs(cell.x));
  float ridgeK = mix(0.55, ridge, kAmt);
  // Colour-blocked pullover: primary body, accent sleeves and trim.
  vec3 base = mix(c0, c2, fillw(dSleeve, 0.45));
  vec3 colr = base * (mix(0.72, 1.02, ridgeK) * (1.0 - 0.20 * gutter * kAmt));
  colr = mix(colr, mix(base, c1, 0.30), 0.20 * ridgeK * kAmt);

  // Patterned band across the chest: an accent band with primary stripes and a row of diamonds.
  float diaK = 13.0;
  if (PIXEL > 0.0) diaK = max(4.5, min(diaK, col / (4.0 * PIXEL)));
  float cw = 1.0 / diaK;
  float lx = (fract(q.x * diaK + 0.5) - 0.5) * cw;
  float ly = q.y - 0.105;
  float bandZone = fillw(abs(ly) - 0.112, 0.16);
  float stripes = fillw(abs(abs(ly) - 0.092) - 0.015, 0.09);
  float dia = fillw(abs(lx) * 1.15 + abs(ly) - 0.060 * (0.0769 / cw), 0.12);
  float pat = max(stripes, dia) * bandZone * fillw(dTorso, 0.3);
  float bandFill = bandZone * fillw(dTorso, 0.3);
  colr = mix(colr, c2 * (0.80 + 0.22 * ridgeK), bandFill * 0.94);
  colr = mix(colr, c0 * (0.86 + 0.16 * ridgeK), pat * 0.94);

  // Ribbing frequency adapts for pixel art so ribs stay clean blocks.
  float ribK = 118.0;
  if (PIXEL > 0.0) ribK = max(18.0, min(ribK, 6.2831853 * col / (3.2 * PIXEL)));

  // Ribbed hem along the bottom of the torso in the accent role.
  float hem = fillw(q.y + 0.352, 0.14) * fillw(dTorso, 0.25);
  float hemRib = 0.5 + 0.5 * sin(q.x * ribK);
  colr = mix(colr, c2 * (0.70 + 0.44 * hemRib), hem);

  // Sleeve frame: accent ribbed cuffs near the wrist end, an accent band on the upper arm, bunching folds along the arm.
  vec2 ba = B - A;
  float blen = length(ba);
  vec2 eAx = ba / max(blen, 1e-4);
  float along = clamp(dot(px - A, eAx) / max(blen, 1e-4), 0.0, 1.0);
  float across = dot(px - A, vec2(-eAx.y, eAx.x));
  float cuff = fillw((0.82 - along) * blen, 0.12) * fillw(dSleeve, 0.2);
  float cuffRib = 0.5 + 0.5 * sin(across * ribK);
  colr = mix(colr, c2 * (0.70 + 0.44 * cuffRib), cuff);
  float armBand = fillw(abs(along - 0.24) * blen - 0.045, 0.10) * fillw(dSleeve, 0.25) * (1.0 - cuff);
  colr = mix(colr, c0 * (0.84 + 0.16 * ridgeK), armBand * 0.92);

  // Ribbed collar band around the crew neck in the accent role.
  float collar = fillw(neckD - 0.078, 0.15);
  float collarRib = 0.5 + 0.5 * sin(atan(ne.y, ne.x + 0.00001) * 26.0);
  colr = mix(colr, c2 * (0.70 + 0.42 * collarRib), collar);

  // Felting creases across the body.
  float foldW = vnoise(q * 5.0 + vec2(p_seed * 5.3, p_seed * 2.7));
  float foldA = sin(((q.x * 6.5 + q.y * 3.0) * max(p_wrinkle, 0.2) + 1.5 * foldW) * 3.14159 + p_seed * 6.28);
  float crease = smoothstep(0.15, 0.95, foldA);
  float crest = smoothstep(0.15, 0.95, -foldA);
  colr *= 1.0 - 0.30 * felt * crease;
  colr = mix(colr, mix(c0, c1, 0.45), 0.18 * felt * crest);

  // Bunched folds on the sleeves as the wool pulls in.
  float bunch = sin(across * 44.0 * max(p_wrinkle, 0.2) + along * 9.0 + p_seed * 5.0);
  float sleeveMask = fillw(dSleeve, 0.3) * (1.0 - cuff);
  colr *= 1.0 - 0.20 * felt * sleeveMask * smoothstep(0.2, 0.95, bunch);

  // Matted fibre surface.
  float fuzzN = vnoise(q * 150.0 + vec2(p_seed * 3.7, 8.1)) - 0.5;
  colr *= 1.0 + fuzzN * (0.06 + 0.22 * felt) * mix(0.3, 1.0, soft);
  colr *= mix(1.0, 0.94 + 0.10 * wool, soft);

  // Recessed dark interior of the crew neck opening, shaded deeper toward the back.
  float neckHole = fillw(neckD, 0.2);
  colr = mix(colr, c1 * 0.30, neckHole * 0.94);
  colr = mix(colr, c0 * 0.14, neckHole * 0.55 * smoothstep(-0.2, 0.9, ne.y));

  float alpha = fillw(d, 0.35);
  return vec4(inked(colr, d * 1.35), alpha);
}`,
});

/** A top-down wooden tabletop with soft grain, plank seams, a knot and a bevelled edge. */
export const woodTable = defineShape({
  name: 'wood-table',
  about: 'A warm wooden tabletop seen from above, with soft grain, plank seams, a knot and a bevelled rim.',
  params: { grain: 1, seed: 0 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float dOuter = sdRoundBox(uv, vec2(0.955, 0.915), 0.085);
  float dTop = sdRoundBox(uv, vec2(0.842, 0.802), 0.060);
  float detail = clamp(EDGE, 0.0, 1.0);
  // Plank boards with slightly different tone and grain phase.
  float plankId = floor(uv.x * 2.0 + 0.42);
  float plankTone = hash21(vec2(plankId, 3.0 + p_seed));
  vec2 gp = vec2(uv.x * 1.9 + p_seed * 4.0 + plankTone * 2.0, uv.y * 9.0 * p_grain + 0.6 * vnoise(vec2(uv.x * 3.0, uv.y * 5.0 + p_seed * 3.0 + plankTone)));
  float band = fbm(gp);
  float lines = smoothstep(0.40, 0.62, band);
  float woodShade = 0.62 + (lines - 0.5) * (0.10 + 0.22 * detail) + 0.06 * (plankTone - 0.5);
  vec3 wood = c0 * woodShade;
  // Plank seams.
  float seamD = abs(fract(uv.x * 2.0 + 0.42) - 0.5);
  float seam = 1.0 - smoothstep(0.010, 0.026, seamD);
  vec3 top = mix(wood, c0 * 0.38, seam * 0.75);
  // A knot in the wood.
  vec2 kc = vec2(-0.45 + 0.9 * fract(p_seed * 2.3 + 0.17), -0.30 + 0.6 * fract(p_seed * 5.1 + 0.31));
  float kd = length((uv - kc) * vec2(1.0, 1.7));
  float ring = 0.5 + 0.5 * sin(kd * 42.0);
  float knot = (1.0 - smoothstep(0.02, 0.15, kd)) * (0.30 + 0.30 * ring);
  top = mix(top, c0 * 0.36, knot * (0.35 + 0.25 * detail));
  // Bevelled rim around the board.
  vec3 rim = c2 * 0.62;
  vec3 col = mix(rim, top, fillw(dTop, 0.12));
  // A painted accent bead line set just inside the bevel on the tabletop.
  float beadD = abs(sdRoundBox(uv, vec2(0.816, 0.776), 0.060)) - 0.017;
  col = mix(col, c2 * 0.80, fillw(beadD, 0.09) * fillw(dTop, 0.18) * 0.88);
  col *= 0.92 + 0.08 * smoothstep(-0.28, 0.0, dOuter);
  return vec4(inked(col, dOuter * 1.5), fillw(dOuter, 0.25));
}`,
});

/** A slightly wobbly felt ripple spreading across the tabletop. */
export const feltRipple = defineShape({
  name: 'felt-ripple',
  about: 'A soft wobbling ripple ring that spreads over the table as the wool tightens.',
  params: { radius: 0.7, width: 0.12, wobble: 0.8, bloom: 1, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x + 0.00001);
  float r = length(uv);
  float wob = 1.0 + p_wobble * (0.03 * sin(ang * 7.0 + p_seed * 6.2831) + 0.015 * sin(ang * 13.0 - p_seed * 4.1));
  float rr = r / max(wob, 0.2);
  float d = abs(rr - p_radius) - p_width * 0.5;
  float a = max(fillw(d, 0.30), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), p_width * 1.6 + 0.03));
  float band = clamp(d / max(p_width, 0.001) + 0.5, 0.0, 1.0);
  float mixv = smoothstep(0.45, 1.0, band);
  float inkD = d * max(1.0, 0.12 / max(p_width, 1e-4));
  return vec4(inked(mix(c0, c1, mixv), inkD), a);
}`,
});

/** Rising puffs of warm vapour: three soft rolling blobs with curling inner streaks. */
export const woolSteam = defineShape({
  name: 'wool-steam',
  about: 'Rising puffs of warm vapour off hot wool, drawn as three soft rolling blobs with curling streaks.',
  params: { rise: 0, puff: 0.8, curl: 0.5, seed: 0 },
  glsl: `float puffD(vec2 p, float r, float sd) {
  float ang = atan(p.y, p.x + 0.00001);
  float art = step(0.0005, PIXEL);
  float wob = 1.0 + 0.10 * sin(ang * 5.0 + sd * 6.2831) + 0.06 * (1.0 - art) * sin(ang * 8.0 - sd * 4.1);
  return length(p) - r * wob;
}
vec4 shape(vec2 uv) {
  float rise = clamp(p_rise, 0.0, 1.0);
  float puff = clamp(p_puff, 0.15, 1.25);
  float art = step(0.0005, PIXEL);
  vec2 p1 = uv - vec2(-0.26 + 0.10 * sin(p_seed * 6.3 + rise * 2.0), -0.26 + 0.14 * rise);
  vec2 p2 = uv - vec2(0.22 + 0.08 * sin(p_seed * 4.7 + 1.0), 0.02 + 0.18 * rise);
  vec2 p3 = uv - vec2(-0.02 + 0.10 * sin(p_seed * 9.1 + 2.0), 0.36 + 0.20 * rise);
  float d1 = puffD(p1, 0.36 * puff, p_seed * 1.7);
  float d2 = puffD(p2, 0.42 * puff, p_seed * 2.3 + 0.3);
  float d3 = puffD(p3, 0.28 * puff, p_seed * 3.1 + 0.7);
  float d = min(d1, min(d2, d3));
  float lit = clamp(0.5 + 0.55 * (-uv.x * 0.5 + uv.y * 0.7), 0.0, 1.0);
  vec3 col = mix(c1, c2, smoothstep(0.55, 0.95, lit));
  col = mix(col, c0, 0.78 * (1.0 - smoothstep(0.15, 0.55, lit)));
  float sw = sin((uv.x * 3.0 + uv.y * 5.0 + p_curl * 1.4 + p_seed * 6.0) * 3.14159);
  col = mix(col, c0, 0.30 * (1.0 - art) * smoothstep(0.35, 0.95, sw) * fillw(d + 0.06, 0.5));
  return vec4(inked(col, d * 1.2), fillw(d, 0.6));
}`,
});
