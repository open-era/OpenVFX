import { defineShape } from '../core/index.ts';

/**
 * Custom fragment shapes for `debuff.gilding-creep-hex`.
 *
 * Strictly periodic over `U` (0..1) using integer cycle counts so sustained loops wrap cleanly,
 * paints exclusively with theme role slots (`c0`, `c1`, `c2`, `INK`), stays inside the quad via `quadMask`,
 * avoids translucent alpha in flat themes (`EDGE < 0.2`), and converts cleanly to WGSL.
 */

/**
 * Turned oak chair rung with lathe-carved bead collars, flowing wood grain, two oval wood knots,
 * creeping metallic gilt wicking along the grain fibres, and a sweeping specular sheen.
 */
export const gildedOakRung = defineShape({
  name: 'debuff-gilding-creep-hex-rung',
  about: 'Lathe-turned oak chair rung with wood knots and creeping metallic gilding wicking along its grain.',
  params: {
    cycles: 2,
    sheen: 1,
    reach: 0.72,
    open: 1,
  },
  glsl: /* glsl */ `
const float TAU = 6.2831853;

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.80, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = U * cyc * TAU;
  float sheenAmt = clamp(p_sheen, 0.3, 2.0);
  float reachAmt = clamp(p_reach, 0.25, 1.0);
  float openAmt = clamp(p_open, 0.0, 1.0);

  // Horizontal lathe-turned oak chair rung spanning x in [-0.82, +0.82].
  float ax = abs(uv.x);
  // Classic turned furniture spindle profile: slender tapered tenon tips, twin bead-and-cove collars,
  // and a slightly fuller turned belly along the middle shaft.
  float swellCenter = 0.27 + 0.075 * cos(uv.x * 2.1);
  float bead1 = 0.095 * exp(-pow(abs((ax - 0.50) / 0.062), 2.0));
  float cove1 = -0.065 * exp(-pow(abs((ax - 0.60) / 0.048), 2.0));
  float bead2 = 0.060 * exp(-pow(abs((ax - 0.69) / 0.042), 2.0));
  float tenonTaper = (1.0 - smoothstep(0.72, 0.84, ax));
  float halfH = (swellCenter + bead1 + cove1 + bead2) * (0.58 + 0.42 * tenonTaper);

  float dX = ax - 0.81;
  float dY = abs(uv.y) - halfH;
  // Slightly rounded lathe ends.
  float dRung = length(max(vec2(dX, dY), vec2(0.0))) + min(max(dX, dY), 0.0) - 0.015;

  float ew = mix(0.015, 0.042, softMode);
  float bodySoft = smoothstep(ew, -ew, dRung);
  float bodyFlat = step(0.0, -dRung);

  // Normalized coordinate along the rung: s = 0 at left tenon, s = 1 at right tenon.
  float s = clamp((uv.x + 0.81) / 1.62, 0.0, 1.0);
  float ny = uv.y / max(halfH, 0.08);

  // Two distinct carved oak wood knots along the shaft where the gilt creep eddies & pools!
  vec2 k1P = (uv - vec2(-0.18, 0.06)) / vec2(0.125, 0.088);
  vec2 k2P = (uv - vec2(0.24, -0.06)) / vec2(0.11, 0.080);
  float rK1 = length(k1P);
  float rK2 = length(k2P);
  float knotCore = max((1.0 - smoothstep(0.35, 0.85, rK1)), (1.0 - smoothstep(0.35, 0.85, rK2)));
  float knotMask = max((1.0 - smoothstep(0.62, 1.18, rK1)), (1.0 - smoothstep(0.62, 1.18, rK2)));
  float knotRing = max(exp(-pow(abs((rK1 - 0.94) / 0.22), 2.0)), exp(-pow(abs((rK2 - 0.94) / 0.22), 2.0)));

  // Organic flowing oak wood grain fibres deflecting smoothly around both knots.
  float deflect1 = 0.34 * exp(-rK1 * rK1 * 0.72) * (uv.y - 0.06);
  float deflect2 = 0.30 * exp(-rK2 * rK2 * 0.80) * (uv.y + 0.06);
  float grainCoord = (ny + deflect1 + deflect2) * 15.0 + 0.72 * sin(s * 9.5);
  float grainFibre = 0.5 + 0.5 * sin(grainCoord + 0.50 * sin(grainCoord * 2.1 + s * 6.0));
  float fibreThread = pow(grainFibre, 2.2);

  // Creeping gilt front: wicks finger-like metallic threads ahead along individual wood fibres,
  // pausing subtly as it pools around the knots and surging cleanly in periodic waves!
  float creepPulse = 0.5 - 0.5 * cos(phase);
  float activeReach = reachAmt * openAmt * (0.62 + 0.38 * creepPulse);
  // Each grain fibre wicks noticeably ahead of the solid metallic front!
  float wickAdvance = activeReach + 0.25 * fibreThread + 0.07 * sin(ny * 10.0 - phase) - 0.08 * knotCore;
  float distFront = s - wickAdvance;

  float giltSolidSoft = (1.0 - smoothstep(-0.05, 0.08, distFront));
  float giltSolidFlat = step(distFront, 0.0);

  // Blazing leading wicking edge where raw oak is actively turning into bright metal!
  float activeEdge = exp(-pow(abs(distFront / 0.09), 2.0)) * (0.58 + 0.42 * fibreThread);
  // Active pulsing gilt veins running back through the already-gilded grain fibres.
  float veinWave = 0.5 + 0.5 * sin(s * 16.0 - phase + grainFibre * 3.2);
  float giltVein = fibreThread * smoothstep(0.30, 0.85, veinWave) * giltSolidSoft;

  // Sweeping metallic specular sheen band gliding diagonally across the gilded wood (exact periodic wrap).
  float sweepX = -0.35 + 1.70 * fract(U * cyc);
  float sheenBand = exp(-pow(abs((s - sweepX + ny * 0.18) / (0.13 + 0.08 * sheenAmt)), 2.0)) * sheenAmt;
  float cylHighlight = exp(-pow(abs((ny - 0.34) / 0.32), 2.0));
  float cylShadow = (1.0 - smoothstep(-0.95, -0.12, ny));

  // Turned lathe groove dark accents at the bead/cove necks.
  float latheGroove = max(
    exp(-pow(abs((ax - 0.60) / 0.026), 2.0)),
    exp(-pow(abs((ax - 0.42) / 0.022), 2.0))
  );

  // Colour composition across all three theme roles:
  // c0 = secondary (un-gilded oak wood grain, dark wood knots & turned lathe shadow grooves),
  // c1 = primary (creeping solid metallic gilt coat & glowing grain threads),
  // c2 = accent (blazing leading wicking edge, pooled knot rings & sweeping metallic specular sheen).
  vec3 oakCol = mix(c0, mix(c0, INK, 0.56), clamp(0.36 * (1.0 - grainFibre) + 0.44 * cylShadow + 0.50 * latheGroove + 0.55 * knotCore, 0.0, 0.86));
  vec3 giltCol = mix(c1, mix(c1, c0, 0.46), cylShadow * 0.44 + latheGroove * 0.36 + knotCore * 0.30);
  giltCol = mix(giltCol, c2, clamp(0.42 * cylHighlight * sheenAmt + 0.50 * giltVein + 0.78 * sheenBand, 0.0, 0.94));

  float giltMix = mix(giltSolidFlat, giltSolidSoft, softMode);
  vec3 col = mix(oakCol, giltCol, giltMix);

  // Highlight active wicking frontier & glowing pooled gilt rings around both wood knots!
  float knotGlow = knotRing * smoothstep(activeReach + 0.24, activeReach - 0.08, s);
  float hotEdge = clamp(activeEdge * 0.95 + knotGlow * 0.90, 0.0, 1.0);
  float bandHot = mix(step(0.42, hotEdge), hotEdge, softMode);
  col = mix(col, c2, bandHot * 0.92);

  // Crisp graphic ink outline in flat themes (toon/pixel).
  float outline = step(-0.038, dRung) * step(dRung, 0.018);
  col = mix(col, INK, (1.0 - softMode) * outline * 0.88);

  float aSoft = bodySoft * step(0.01, openAmt) * quadMask;
  float aFlat = max(bodyFlat, outline) * step(0.05, openAmt) * step(0.10, quadMask);

  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});

/**
 * Cursed alchemical gilt filigree halo pulsing around the hexed oak rung.
 */
export const giltHexRing = defineShape({
  name: 'debuff-gilding-creep-hex-halo',
  about: 'Pulsing alchemical gilt filigree halo ring with ornate cursed notches framing the oak rung.',
  params: {
    cycles: 2,
    sheen: 1,
    open: 1,
  },
  glsl: /* glsl */ `
const float TAU = 6.2831853;

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.80, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = U * cyc * TAU;
  float sheenAmt = clamp(p_sheen, 0.3, 2.0);
  float openAmt = clamp(p_open, 0.0, 1.0);

  float r = length(uv);
  float ang = atan(uv.y, uv.x);

  // Slowly turning ornate hex ring with 8 filigree points (exact integer cycle wrap in U).
  float rotAng = ang - U * TAU;
  float pulse = 0.025 * sin(phase);
  float mainR = (0.64 + pulse) * (0.45 + 0.55 * openAmt);
  float innerR = (0.48 - pulse * 0.6) * (0.45 + 0.55 * openAmt);

  // Subtle 8-point cursed filigree scalloping on outer halo.
  float scallop = 0.035 * cos(rotAng * 8.0);
  float dOuter = abs(r - (mainR + scallop));
  float dInner = abs(r - innerR);

  // Ornate radial diamond rune pips at the 8 filigree vertices.
  float sector = abs(fract((rotAng / TAU) * 8.0 + 0.5) - 0.5);
  float tickMask = (1.0 - smoothstep(0.04, 0.16, sector)) * (1.0 - smoothstep(0.01, 0.12, abs(r - (mainR + 0.06))));

  float wOuter = 0.026 + 0.012 * sheenAmt;
  float wInner = 0.018 + 0.008 * sheenAmt;

  float outerSoft = exp(-pow(dOuter / max(wOuter, 0.014), 2.0));
  float innerSoft = exp(-pow(dInner / max(wInner, 0.012), 2.0)) * 0.72;
  float outerFlat = step(dOuter, wOuter * 1.05);
  float innerFlat = step(dInner, wInner * 0.95);
  float tickFlat = step(0.45, tickMask);

  // Shimmer wave chasing around the hex halo.
  float chase = 0.5 + 0.5 * sin(rotAng * 2.0 - phase);

  // Colour roles:
  // c0 = primary (main gilded filigree hoop),
  // c1 = accent (chasing specular nodes & 8 rune pips),
  // c2 = secondary (inner shadowed ring & soft aura haze).
  vec3 colSoft = mix(c2, c0, clamp(outerSoft * 0.85 + innerSoft * 0.4, 0.0, 1.0));
  colSoft = mix(colSoft, c1, clamp(tickMask * 0.9 + chase * outerSoft * 0.65, 0.0, 0.95));

  vec3 colFlat = c2;
  colFlat = mix(colFlat, c0, step(0.45, outerFlat));
  colFlat = mix(colFlat, c1, step(0.45, max(tickFlat, step(0.68, chase) * outerFlat)));

  float flatBody = clamp(outerFlat + innerFlat + tickFlat, 0.0, 1.0);
  float inkBorder = step(abs(dOuter - wOuter * 1.05), 0.018);
  colFlat = mix(colFlat, INK, inkBorder * 0.80);

  float aSoft = clamp(outerSoft * 0.78 + innerSoft * 0.45 + tickMask * 0.82, 0.0, 1.0) * openAmt * quadMask;
  float aFlat = max(step(0.45, flatBody), step(0.5, inkBorder)) * step(0.08, openAmt) * step(0.10, quadMask);

  vec3 col = mix(colFlat, colSoft, softMode);
  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});

/**
 * Ground-plane reflected gilt sheen cast onto the workshop sill beneath the hexed oak rung.
 */
export const giltFloorGlow = defineShape({
  name: 'debuff-gilding-creep-hex-floor',
  about: 'Reflected gilded shadow and creeping sheen pool cast onto the surface beneath the oak rung.',
  params: {
    cycles: 2,
    reach: 0.72,
    open: 1,
  },
  glsl: /* glsl */ `
const float TAU = 6.2831853;

vec4 shape(vec2 uv) {
  float quadMask = (1.0 - smoothstep(0.80, 0.97, max(abs(uv.x), abs(uv.y))));
  if (quadMask <= 0.001) return vec4(0.0);

  float softMode = smoothstep(0.10, 0.30, EDGE);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float phase = U * cyc * TAU;
  float reachAmt = clamp(p_reach, 0.25, 1.0);
  float openAmt = clamp(p_open, 0.0, 1.0);

  // Soft elongated shadow/reflection oval directly under the oak spindle.
  float r = length(vec2(uv.x / 0.82, uv.y / 0.62));
  float dOval = r - (0.35 + 0.65 * openAmt);

  float ew = mix(0.02, 0.14, softMode);
  float bodySoft = smoothstep(ew, -ew, dOval);
  float bodyFlat = step(0.0, -dOval);

  float s = clamp((uv.x + 0.82) / 1.64, 0.0, 1.0);
  float creepPulse = 0.5 - 0.5 * cos(phase);
  float front = reachAmt * (0.72 + 0.28 * creepPulse);
  float litMask = smoothstep(front + 0.12, front - 0.12, s);
  float ripple = 0.5 + 0.5 * sin(s * 14.0 - phase);

  // Colour roles:
  // c0 = secondary (dark workshop cast shadow),
  // c1 = primary (reflected metallic gold puddle),
  // c2 = accent (bright shimmering floor glint along the advancing creep edge).
  vec3 colSoft = mix(c0, c1, litMask * 0.75);
  float glint = exp(-pow(abs((s - front) / 0.14), 2.0)) * (0.55 + 0.45 * ripple);
  colSoft = mix(colSoft, c2, clamp(glint * 0.85, 0.0, 0.90));

  vec3 colFlat = mix(c0, c1, step(s, front));
  colFlat = mix(colFlat, c2, step(0.50, glint));

  float outline = step(-0.04, dOval) * step(dOval, 0.018);
  colFlat = mix(colFlat, INK, outline * 0.78);

  float aSoft = bodySoft * (0.48 + 0.32 * litMask + 0.20 * glint) * quadMask;
  float aFlat = max(bodyFlat, outline) * step(0.06, openAmt) * step(0.10, quadMask);

  vec3 col = mix(colFlat, colSoft, softMode);
  float alpha = mix(aFlat, aSoft, softMode);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}
`,
});
