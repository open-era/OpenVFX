// Shapes for tech.dip-switch-binary-flip: moulded octal DIP switch housing, glossy flipping rockers, binary readout lamps, and sliding lamp glint.
// Every animated term reads U (0..1) with integer cycle counts so sustained loops wrap seamlessly.
import { defineShape } from '../core/define.ts';

/**
 * The moulded rectangular DIP switch plastic block with chamfered outer bevel, top/bottom metallic pin header legs,
 * recessed switch slots, and a warm sliding desk-lamp bevel sheen.
 * c0 = primary block body, c1 = secondary recessed slot shadows, c2 = accent metallic pin legs & chamfer sheen.
 */
export const dipHousing = defineShape({
  name: 'dip-housing',
  about: 'A moulded DIP switch block with bevelled body (c0), recessed slots (c1), and metallic pin legs and sheen (c2).',
  params: {
    switches: 8,
    bevel: 1,
    slotDepth: 1,
    sweep: 1,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Switch block sits slightly below centre to leave clean headroom for the binary LED row above it.
  vec2 q = uv - vec2(0.0, -0.14);
  vec2 halfB = vec2(0.84, 0.42);
  float N = clamp(floor(p_switches + 0.5), 4.0, 8.0);
  float bev = clamp(p_bevel, 0.35, 2.0) * 0.055;

  // Rounded-chamfer housing SDF.
  vec2 qb = abs(q) - (halfB - vec2(0.04));
  float dBlock = length(max(qb, 0.0)) + min(max(qb.x, qb.y), 0.0) - 0.04;
  float dInner = max(abs(q.x) - (halfB.x - bev), abs(q.y) - (halfB.y - bev));

  // Evenly spaced switch columns across the block interior.
  float rowHalf = halfB.x - 0.1;
  float pitch = (rowHalf * 2.0) / N;
  float col = clamp(floor((q.x + rowHalf) / pitch), 0.0, N - 1.0);
  float cx = -rowHalf + (col + 0.5) * pitch;
  vec2 local = vec2(q.x - cx, q.y);

  // Recessed slot cavities inside the block, darkened by slotDepth.
  vec2 slotHalf = vec2(pitch * 0.34, halfB.y - bev - 0.065);
  float dSlot = max(abs(local.x) - slotHalf.x, abs(local.y) - slotHalf.y);

  // Metallic DIP pin header legs protruding above and below each switch column.
  float pinW = max(pitch * 0.14, 0.8 * PIXEL * S);
  float pinTop = max(abs(local.x) - pinW, abs(q.y - (halfB.y + 0.065)) - 0.075);
  float pinBot = max(abs(local.x) - pinW, abs(q.y + (halfB.y + 0.065)) - 0.075);
  float dPins = min(pinTop, pinBot);

  float covBlock = fillw(dBlock, 0.18);
  float covInner = fillw(dInner, 0.14);
  float covSlot = fillw(dSlot, 0.1) * step(abs(q.x), rowHalf + pitch * 0.1);
  float covPins = fillw(dPins, 0.09) * step(abs(q.x), rowHalf + pitch * 0.1);

  // Warm sliding desk-lamp bevel highlight moving smoothly across the top edge.
  float spin = floor(p_sweep + 0.5);
  float sweepU = fract(U * spin + p_phase);
  float lampX = mix(-rowHalf, rowHalf, sweepU);
  float sheen = exp(-pow(abs((q.x - lampX) / 0.34), 2.0)) * smoothstep(-0.1, halfB.y, q.y);

  // Two-tone sculpted 3D hardware housing: upper deck in c0, lower casing & shaded bevel in rich c1, lit lip in c2.
  float bevelMask = clamp(covBlock - covInner * 0.96, 0.0, 1.0);
  float topLight = step(0.0, q.y - q.x * 0.25);
  float deckSplit = mix(smoothstep(-0.18, 0.18, q.y), step(-0.04, q.y), S);
  vec3 bodyCol = mix(c1 * 0.88, c0, deckSplit);
  vec3 bevelCol = mix(c1, mix(c0, c2, 0.55), mix(smoothstep(-0.2, 0.2, q.y - q.x * 0.2), topLight, S));
  bevelCol = mix(bevelCol, c2, clamp(sheen * 0.75, 0.0, 1.0));

  float depthDark = clamp(0.28 + 0.3 * p_slotDepth, 0.2, 0.82);
  vec3 slotCol = mix(c1 * 0.56, c1 * 0.28, depthDark);
  // Subtle inner slot pocket shadow along top of each slot.
  float pocket = smoothstep(0.0, slotHalf.y, local.y) * clamp(p_slotDepth * 0.55, 0.15, 0.9);
  slotCol = slotCol * (1.0 - 0.45 * pocket);

  vec3 blockRgb = mix(bodyCol, bevelCol, bevelMask);
  blockRgb = mix(blockRgb, slotCol, covSlot * 0.95);

  vec3 pinRgb = mix(c2 * 0.72, mix(c2, c0, 0.35), 0.5 + 0.5 * sheen);
  float totalCov = max(covBlock, covPins);
  vec3 surf = mix(pinRgb, blockRgb, clamp(covBlock / max(totalCov, 1e-4), 0.0, 1.0));

  float edgeGlow = (1.0 - S) * EDGE * 0.35 * halo(max(dBlock, 0.0), 0.12) * (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y))));
  float aSoft = clamp(max(totalCov * 0.96, edgeGlow), 0.0, 1.0);
  float aFlat = totalCov * step(2.0 * px, 0.5);

  vec3 softRgb = mix(c0, surf, clamp(totalCov / max(aSoft, 1e-4), 0.0, 1.0));
  float dAll = min(dBlock, dPins);
  vec3 outRgb = mix(softRgb, inked(surf, dAll), S);
  return vec4(outRgb, mix(aSoft, aFlat, S));
}`,
});

/**
 * Row of 4..8 glossy DIP switch rockers flipping cleanly in binary patterns, with a warm specular top-edge glint
 * sliding along the row like a slow wink.
 * c0 = secondary rocker body, c1 = core sliding top-edge wink glint, c2 = accent active rocker cap trim.
 */
export const dipRockers = defineShape({
  name: 'dip-rockers',
  about: 'A row of flipping DIP rockers (c0 body, c2 active tab) catching a sliding specular top-edge glint (c1).',
  params: {
    switches: 8,
    gloss: 1,
    slotDepth: 1,
    sweep: 1,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  vec2 q = uv - vec2(0.0, -0.14);
  float N = clamp(floor(p_switches + 0.5), 4.0, 8.0);
  float rowHalf = 0.74;
  float pitch = (rowHalf * 2.0) / N;
  float inRow = step(abs(q.x), rowHalf);

  float col = clamp(floor((q.x + rowHalf) / pitch), 0.0, N - 1.0);
  float cx = -rowHalf + (col + 0.5) * pitch;
  float colNorm = (col + 0.5) / N;

  // Seamless integer-cycle lamp wink and binary rocker flip state across U in 0..1.
  float spin = floor(p_sweep + 0.5);
  float sweepPos = fract(U * spin + p_phase);
  float seedBit = step(0.46, fract(sin((col + 1.0) * 19.31 + floor(p_phase * 29.0) * 43.17) * 43758.5453));
  // Smooth circular distance along the row so the wink wraps seamlessly across the period seam.
  float distWrap = abs(fract(colNorm - sweepPos + 0.5) - 0.5);
  float waveFlip = step(0.28, cos((colNorm - sweepPos) * TURN));
  float bitOn = abs(spin) > 0.5 ? abs(seedBit - waveFlip) : seedBit;

  // Rocker shifts cleanly up (ON = 1) or down (OFF = 0) inside its slot.
  float shiftY = mix(-0.125, 0.125, bitOn);
  vec2 local = vec2(q.x - cx, q.y - shiftY);
  vec2 rockHalf = vec2(pitch * 0.28, 0.148);
  float dRock = max(abs(local.x) - rockHalf.x, abs(local.y) - rockHalf.y);

  // Top-edge specular bevel catches the sliding desk-lamp wink in turn along the row.
  float wink = exp(-pow(distWrap / (0.11 + 0.05 * clamp(p_gloss, 0.2, 2.0)), 2.0));
  float glossAmt = clamp(p_gloss, 0.2, 2.0);
  float topEdge = smoothstep(rockHalf.y * 0.2, rockHalf.y * 0.88, local.y);
  float glintBand = topEdge * (0.3 + 1.05 * wink) * clamp(glossAmt * 0.8, 0.2, 1.4);

  // Subtle cast shadow lip under the rocker based on slotDepth.
  float botShadow = (1.0 - smoothstep(-rockHalf.y, -rockHalf.y * 0.25, local.y)) * clamp(p_slotDepth * 0.35, 0.1, 0.65);

  // Clear ON/OFF binary visual contrast: deep secondary body when OFF, secondary + bright accent cap when flipped ON.
  vec3 offCol = c0 * 0.78;
  vec3 onCol = mix(c0, c2, 0.62);
  vec3 baseCol = mix(offCol, onCol, bitOn) * (1.0 - botShadow);
  // Crisp flat specular bar on flat themes, smooth specular sheen on soft themes.
  float specMask = mix(clamp(glintBand, 0.0, 1.0), step(0.42, glintBand), S);
  vec3 rockCol = mix(baseCol, c1, specMask);

  float body = fillw(dRock, max(pitch * 0.35, 0.08)) * inRow;
  float winkGlow = (1.0 - S) * EDGE * 0.55 * wink * glossAmt * halo(max(dRock, 0.0), 0.07) * inRow;
  float aSoft = clamp(max(body, winkGlow), 0.0, 1.0);
  float aFlat = body * step(1.5 * px, rockHalf.x);

  vec3 softRgb = mix(c1, rockCol, clamp(body / max(aSoft, 1e-4), 0.0, 1.0));
  float inkD = dRock * max(1.0, 0.08 / max(rockHalf.x, 1e-4));
  vec3 outRgb = mix(softRgb, inked(rockCol, inkD), S);
  return vec4(outRgb, mix(aSoft, aFlat, S));
}`,
});

/**
 * Row of 4..8 binary readout LED indicator lamps directly above the DIP switch bank, lighting in exact lockstep
 * with the rockers beneath them.
 * c0 = accent lit LED colour, c1 = core bright filament centre, c2 = primary muted socket rim.
 */
export const dipLamps = defineShape({
  name: 'dip-lamps',
  about: 'A row of binary indicator lamps aligned with the DIP rockers: c0 lit lamp, c1 hot centre, c2 socket ring.',
  params: {
    switches: 8,
    glow: 1,
    sweep: 1,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float N = clamp(floor(p_switches + 0.5), 4.0, 8.0);
  float rowHalf = 0.74;
  float pitch = (rowHalf * 2.0) / N;
  float inRow = step(abs(uv.x), rowHalf + pitch * 0.15);

  float col = clamp(floor((uv.x + rowHalf) / pitch), 0.0, N - 1.0);
  float cx = -rowHalf + (col + 0.5) * pitch;
  float colNorm = (col + 0.5) / N;

  // Identical binary state calculation to dipRockers so lamps and switches always agree 1-to-1.
  float spin = floor(p_sweep + 0.5);
  float sweepPos = fract(U * spin + p_phase);
  float seedBit = step(0.46, fract(sin((col + 1.0) * 19.31 + floor(p_phase * 29.0) * 43.17) * 43758.5453));
  float waveFlip = step(0.28, cos((colNorm - sweepPos) * TURN));
  float bitOn = abs(spin) > 0.5 ? abs(seedBit - waveFlip) : seedBit;

  vec2 rel = uv - vec2(cx, 0.59);
  // Crisp LED lens scaled gently by lampGlow, sitting clearly above the top pin legs.
  float rad = min(pitch * 0.33, 0.088) * (0.86 + 0.18 * clamp(p_glow, 0.3, 2.0));
  float dLamp = length(rel) - rad;
  float dCore = length(rel) - rad * 0.54;

  float body = fillw(dLamp, max(rad * 1.4, 0.05)) * inRow;
  float hot = fillw(dCore, max(rad * 0.9, 0.04)) * bitOn;

  vec3 offCol = c2 * 0.38;
  vec3 onCol = mix(c0, c1, hot * 0.82);
  vec3 colRgb = mix(offCol, onCol, bitOn);

  float haloR = min(rad * (0.9 + 0.68 * clamp(p_glow, 0.3, 2.0)), pitch * 0.44);
  float cellFade = 1.0 - smoothstep(pitch * 0.34, pitch * 0.49, abs(uv.x - cx));
  float lampHalo = (1.0 - S) * EDGE * 0.72 * bitOn * clamp(p_glow * 0.75, 0.25, 1.35)
    * halo(max(dLamp, 0.0), haloR) * cellFade * (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y)))) * inRow;

  float aSoft = clamp(max(body * mix(0.75, 1.0, bitOn), lampHalo), 0.0, 1.0);
  float aFlat = body * step(1.2 * px, rad);

  vec3 softRgb = mix(c0, colRgb, clamp(body / max(aSoft, 1e-4), 0.0, 1.0));
  float inkD = dLamp * max(1.0, 0.08 / max(rad, 1e-4));
  vec3 outRgb = mix(softRgb, inked(colRgb, inkD), S);
  return vec4(outRgb, mix(aSoft, aFlat, S));
}`,
});

/**
 * The sliding warm desk-lamp specular wink flare travelling across the top edges of the rocker row.
 * c0 = accent flare arms, c1 = core bright pinpoint, c2 = primary subtle halo.
 */
export const dipGlint = defineShape({
  name: 'dip-glint',
  about: 'A sliding four-point specular wink flare moving along the DIP rocker top edges: c0 rays, c1 core, c2 halo.',
  params: {
    gloss: 1,
    sweep: 1,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float spin = floor(p_sweep + 0.5);
  float sweepPos = fract(U * spin + p_phase);
  // Slides cleanly from left rocker to right rocker and winks gently at the ends.
  float gx = mix(-0.7, 0.7, sweepPos);
  float edgeEnv = sin(sweepPos * 3.14159);
  float gScale = (0.55 + 0.55 * edgeEnv) * clamp(p_gloss, 0.25, 2.0);
  float R = 0.095 * gScale;
  float on = step(max(0.02, 1.5 * px), R);

  vec2 rel = uv - vec2(gx, 0.06);
  vec2 a = abs(rel);
  // Crisp horizontal-biased four-point specular wink star gliding across the rocker top edges.
  float dH = max(a.x - R * 2.15, a.y - R * 0.28);
  float dV = max(a.x - R * 0.28, a.y - R * 1.25);
  float dCore = length(rel) - R * 0.45;
  float dStar = min(min(dH, dV), dCore);

  float body = fillw(dStar, max(R * 1.3, 0.04));
  float core = fillw(dCore, max(R * 0.9, 0.03));

  vec3 col = mix(c0, c1, core);
  float glowA = (1.0 - S) * EDGE * 0.48 * halo(max(dCore, 0.0), R * 1.35 + 0.02) * (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y))));
  float aSoft = clamp(max(body, glowA), 0.0, 1.0) * on;
  float aFlat = body * on;

  vec3 softRgb = mix(c2, col, clamp(body / max(aSoft, 1e-4), 0.0, 1.0));
  float inkD = dStar * max(1.0, 0.08 / max(R, 1e-4));
  vec3 outRgb = mix(softRgb, inked(col, inkD), S);
  return vec4(outRgb, mix(aSoft, aFlat, S));
}`,
});
