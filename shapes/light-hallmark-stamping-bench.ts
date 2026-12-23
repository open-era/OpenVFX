// Shapes for light.hallmark-stamping-bench: wooden punch rack, upright steel punches with raised letters,
// swinging overhead bench lamp cone, and letter-tip specular glints. All GLSL converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/** Slotted wooden rack standing on the silversmith's bench, lit sequentially as the overhead lamp swings across. */
export const hallmarkRack = defineShape({
  name: 'hallmark-rack',
  about: 'A slotted wooden punch rack with a beveled top rail and recessed mortises catching a sweeping overhead lamp.',
  params: { count: 6, spanRatio: 0.72, slotW: 0.11, lampX: 0, beamW: 0.45, reveal: 1 },
  thin: '',
  glsl: `float sdRackBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.03) return vec4(0.0);
  float n = clamp(floor(p_count + 0.5), 2.0, 8.0);
  float stepX = (2.0 * p_spanRatio) / max(n - 1.0, 1.0);

  // Wooden rail stays anchored at its top slot line (y = 0.56) with generous quad margin so halo never clips the border.
  float halfW = 0.78 * (0.45 + 0.55 * rev);
  float halfH = 0.56 * rev;
  float yShift = uv.y - (0.56 - halfH);
  vec2 p = vec2(uv.x, yShift);
  float dOuter = sdRackBox(p, vec2(halfW - 0.03, max(halfH - 0.06, 0.02))) - 0.03;

  // Sweeping lamp pool across the top bevel of the wooden rack.
  float dx = (uv.x - p_lampX) / max(p_beamW, 0.12);
  float lit = exp(-dx * dx * 1.15);

  // Wood grain striations along the front timber face.
  float grainCoord = fract(uv.x * 1.7 + PLAY * 3.1) * 6.0;
  float grain = 0.5 + 0.5 * sin(yShift * 26.0 + vnoise(vec2(grainCoord, yShift * 4.2)) * 2.2);
  float topBevel = smoothstep(0.03 * rev, 0.25 * rev, yShift);
  float frontLip = stroke(yShift - 0.09 * rev, max(0.045 * rev, PIXEL * 0.6));

  // Nearest punch mortise slot along the top bevel, O(1) without loops.
  float idx = clamp(floor(uv.x / max(stepX, 0.05) + 0.5 + 0.5 * (n - 1.0)), 0.0, n - 1.0);
  float cx = (idx - 0.5 * (n - 1.0)) * stepX;
  vec2 sp = vec2(uv.x - cx, yShift - 0.26 * rev);
  float slotHalfW = max(p_slotW * 0.72, PIXEL * 0.7);
  float dSlot = sdRackBox(sp, vec2(slotHalfW, 0.17 * rev));
  float inSlot = fillw(dSlot, 0.25);

  // c0: secondary (wooden rail body), c1: accent (warm top bevel & lamp pool), c2: primary (rim & slot edge).
  vec3 wood = c0 * (0.72 + 0.24 * grain);
  vec3 bevelCol = mix(c0 * 1.06, c1, 0.42 + 0.54 * lit);
  vec3 col = mix(wood, bevelCol, topBevel);
  col = mix(col, mix(c2, c1, 0.55), frontLip * (0.32 + 0.52 * lit));
  col = mix(col, c0 * 0.32, inSlot * 0.85);
  col += c1 * (0.20 * lit * topBevel * (1.0 - inSlot));

  float body = fillw(dOuter, 0.55);
  float glowA = EDGE > 0.2 ? EDGE * 0.30 * lit * halo(max(dOuter, 0.0), 0.14) * rev : 0.0;
  float a = max(body, glowA);
  return vec4(inked(col, dOuter), a);
}`,
});

/** Row of short upright steel punches with raised hallmark letters at their tips that catch the swinging lamp in order. */
export const hallmarkPunches = defineShape({
  name: 'hallmark-punches',
  about: 'Upright steel punches standing in a neat row, each topped with a raised hallmark letter that catches the lamp left to right.',
  params: { count: 6, spanRatio: 0.72, slotW: 0.12, letterH: 1, lampX: 0, beamW: 0.42, reveal: 1 },
  thin: '',
  glsl: `float sdPunchBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
// Eight crisp geometric hallmark letters (H, A, L, M, T, K, V, E) in normalized [-1, 1] tip space.
float sdHallmarkLetter(vec2 p, float idx) {
  float k = mod(idx, 8.0);
  if (k < 0.5) {
    // H
    float d = sdSeg(p, vec2(-0.62, -0.78), vec2(-0.62, 0.78));
    d = min(d, sdSeg(p, vec2(0.62, -0.78), vec2(0.62, 0.78)));
    return min(d, sdSeg(p, vec2(-0.62, 0.04), vec2(0.62, 0.04)));
  } else if (k < 1.5) {
    // A
    float d = sdSeg(p, vec2(-0.68, -0.78), vec2(0.0, 0.80));
    d = min(d, sdSeg(p, vec2(0.68, -0.78), vec2(0.0, 0.80)));
    return min(d, sdSeg(p, vec2(-0.42, -0.14), vec2(0.42, -0.14)));
  } else if (k < 2.5) {
    // L
    float d = sdSeg(p, vec2(-0.54, -0.78), vec2(-0.54, 0.78));
    return min(d, sdSeg(p, vec2(-0.54, -0.78), vec2(0.64, -0.78)));
  } else if (k < 3.5) {
    // M
    float d = sdSeg(p, vec2(-0.68, -0.78), vec2(-0.68, 0.78));
    d = min(d, sdSeg(p, vec2(-0.68, 0.78), vec2(0.0, -0.10)));
    d = min(d, sdSeg(p, vec2(0.0, -0.10), vec2(0.68, 0.78)));
    return min(d, sdSeg(p, vec2(0.68, -0.78), vec2(0.68, 0.78)));
  } else if (k < 4.5) {
    // T
    float d = sdSeg(p, vec2(-0.70, 0.76), vec2(0.70, 0.76));
    return min(d, sdSeg(p, vec2(0.0, -0.80), vec2(0.0, 0.76)));
  } else if (k < 5.5) {
    // K
    float d = sdSeg(p, vec2(-0.58, -0.78), vec2(-0.58, 0.78));
    d = min(d, sdSeg(p, vec2(-0.50, -0.02), vec2(0.64, 0.78)));
    return min(d, sdSeg(p, vec2(-0.20, 0.16), vec2(0.68, -0.78)));
  } else if (k < 6.5) {
    // V
    float d = sdSeg(p, vec2(-0.68, 0.78), vec2(0.0, -0.80));
    return min(d, sdSeg(p, vec2(0.68, 0.78), vec2(0.0, -0.80)));
  }
  // E
  float d = sdSeg(p, vec2(-0.56, -0.78), vec2(-0.56, 0.78));
  d = min(d, sdSeg(p, vec2(-0.56, 0.76), vec2(0.62, 0.76)));
  d = min(d, sdSeg(p, vec2(-0.56, 0.02), vec2(0.42, 0.02)));
  return min(d, sdSeg(p, vec2(-0.56, -0.76), vec2(0.62, -0.76)));
}
vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.03) return vec4(0.0);
  // Clip cleanly at the wooden rack slot lip (uv.y = -0.80) with generous quad margin top and bottom.
  if (uv.y < -0.82) return vec4(0.0);

  float n = clamp(floor(p_count + 0.5), 2.0, 8.0);
  float stepX = (2.0 * p_spanRatio) / max(n - 1.0, 1.0);
  float idx = clamp(floor(uv.x / max(stepX, 0.05) + 0.5 + 0.5 * (n - 1.0)), 0.0, n - 1.0);
  float cx = (idx - 0.5 * (n - 1.0)) * stepX;

  // Slide vertically out of the wooden rack slot without distorting letter proportions.
  float slot = max(p_slotW, 0.025);
  float px = (uv.x - cx) / slot;
  float lift = (1.0 - rev) * 1.66;
  float ly = (uv.y / 0.84) + lift;

  // Punch profile: sturdy steel shank below, tapered collar, and generous raised square die head on top.
  float halfShank = mix(0.60, 0.52, clamp((ly + 0.94) * 1.15, 0.0, 1.0));
  float halfHead = 0.96;
  float halfProfile = ly < -0.18
    ? halfShank
    : (ly < -0.02 ? mix(halfShank, halfHead, (ly + 0.18) / 0.16) : halfHead);

  float dxBox = abs(px) - halfProfile;
  // Clip bottom of the punch cleanly at the rack slot line (-0.80 in uv.y).
  float dyBox = max(max(-0.94 - ly, (-0.80 - uv.y) / 0.84), ly - 0.94);
  float dNorm = length(max(vec2(dxBox, dyBox), 0.0)) + min(max(dxBox, dyBox), 0.0);
  float dUv = dNorm * slot;

  // Lamp sweep catch factor on this punch.
  float ld = (cx - p_lampX) / max(p_beamW, 0.09);
  float lit = exp(-ld * ld * 1.45);
  float litCore = exp(-ld * ld * 3.6);
  float side = clamp((p_lampX - cx) / max(p_beamW * 0.75, 0.1), -1.0, 1.0);

  // Steel metallic facet shading across the shank and chamfered collar.
  float bevelRidge = exp(-pow(abs((px - side * 0.34) * 2.0), 2.0));
  float facet = clamp(0.45 + 0.48 * bevelRidge + 0.30 * lit, 0.0, 1.15);
  vec3 steel = mix(c0 * 0.54, c0 * 1.08, clamp(facet, 0.0, 1.0));
  // Collar glint band where shank meets stamp head.
  float collarBand = exp(-pow(abs((ly + 0.08) * 14.0), 2.0));
  steel = mix(steel, mix(c1, c2, litCore * 0.65), collarBand * (0.38 + 0.55 * lit));

  // Generous stamp die face at the punch tip (ly in [0.02, 0.90]) with darker recessed field for crisp letter contrast.
  vec2 faceP = vec2(px, (ly - 0.46) / 0.42);
  float dFace = sdPunchBox(faceP, vec2(0.82, 0.88));
  float inFace = fillw(dFace * slot, 0.09);
  vec3 faceCol = mix(c0 * 0.42, mix(c0 * 0.72, c1 * 0.85, 0.28), lit);
  vec3 col = mix(steel, faceCol, inFace);

  // Bold raised hallmark letter centered on the punch die face, scaled by letterHeight.
  // Use tight fillw scales matching the letter's true share of the row quad so strokes stay razor-crisp in soft themes too.
  float lh = clamp(p_letterH, 0.5, 1.55);
  vec2 lp = vec2(px / 0.65, (ly - 0.46) / (0.32 * lh));
  float strokeW = max(0.23, PIXEL / max(slot * 0.65, 0.02) * 0.55);
  float dLetRaw = sdHallmarkLetter(lp, idx) - strokeW;
  float dLetUv = dLetRaw * slot * 0.65;
  // Offset relief shadow behind the raised letter away from the swinging lamp.
  float dShadRaw = sdHallmarkLetter(lp + vec2(side * 0.16, 0.16), idx) - strokeW;
  float letShadow = fillw(dShadRaw * slot * 0.65, 0.07) * inFace;
  float letFill = fillw(dLetUv, 0.055) * inFace;

  // Specular glint bar sweeping across the raised letter face as the lamp passes.
  float sheen = exp(-pow(abs((lp.x - side * 1.1) * 1.8), 2.0)) * lit;
  vec3 letterCol = mix(c1 * 1.05, c2, clamp(0.22 + 0.78 * litCore + 0.52 * sheen, 0.0, 1.0));

  col = mix(col, c0 * 0.18, letShadow * 0.70 * (1.0 - letFill));
  col = mix(col, letterCol, letFill);

  // Lit rim highlight along the bevel edge of the punch head facing the lamp.
  float rim = smoothstep(0.55, 0.92, px * sign(side + 0.001)) * lit * 0.48;
  col = mix(col, mix(c1, c2, litCore * 0.5), rim * (1.0 - letFill));

  // Scale distance for ink outline so individual punches keep a clean, thin cartoon border.
  float inkD = dUv * max(1.0, 0.14 / slot);
  float body = fillw(dUv, 0.13);
  // Luminous letter-catch bloom in soft themes only.
  float letGlow = EDGE > 0.2 ? EDGE * 0.88 * lit * halo(max(dLetUv, 0.0), 0.14) * inFace * rev : 0.0;
  float a = max(body, letGlow);
  vec3 finalRgb = body > 0.01 ? inked(col, inkD) : mix(c1, c2, litCore);
  return vec4(finalRgb, a);
}`,
});

/** Swinging overhead bench lamp shade, cord, and warm angled light cone sweeping left-to-right across the punch row. */
export const benchLampBeam = defineShape({
  name: 'bench-lamp-beam',
  about: 'A swinging workshop lamp shade and broad angled light cone sweeping left to right across the stamp row.',
  params: { swing: 0, width: 0.55, strength: 1, sweepSpan: 1.1 },
  thin: '',
  glsl: `float sdLampSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float st = clamp(p_strength, 0.0, 1.0);
  if (st < 0.02) return vec4(0.0);

  // Work in isotropic coordinates (height = 2, width = 2 * ASPECT) so the lamp shade and light cone never squash.
  // Keep every pixel strictly inside [-0.92, 0.92] of the quad so neither cord nor light cone clips the border.
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  vec2 lampPos = vec2(p_swing * p_sweepSpan * 0.46, 0.62);
  vec2 aimPos = vec2(p_swing * p_sweepSpan, -0.82);
  vec2 axis = aimPos - lampPos;
  float len = max(length(axis), 0.1);
  vec2 dir = axis / len;
  vec2 perp = vec2(-dir.y, dir.x);

  vec2 rel = p - lampPos;
  float along = dot(rel, dir);
  float t = along / len;
  float across = dot(rel, perp);

  // Broad, inviting bench-lamp cone widening smoothly from the shade mouth toward the punch rack.
  float coneHalf = (0.19 + 0.62 * clamp(t, 0.0, 1.15)) * p_width * st;
  float dCone = abs(across) - coneHalf;

  // Hanging cord ending safely inside the top border (y = 0.86) with a clean taper.
  vec2 hoodTop = lampPos - dir * (0.12 * st);
  float dCord = sdLampSeg(p, vec2(p_swing * p_sweepSpan * 0.22, 0.86), hoodTop) - max(0.022 * st, PIXEL * 0.85);

  // Conical workshop lamp shade oriented along the beam + snug glowing bulb tucked inside the shade mouth.
  float shadeH = 0.16 * st;
  float shadeT = clamp((along + shadeH) / max(shadeH, 0.01), 0.0, 1.0);
  float shadeHalfW = mix(0.065, 0.22, shadeT) * st;
  float dShade = max(abs(across) - shadeHalfW, max(-along - shadeH, along - 0.01));
  float dBulb = length(vec2(across / max(0.11 * st, 0.01), (along - 0.015) / max(0.05 * st, 0.01))) - 1.0;

  // Safe border guard so soft glow never touches the quad edge.
  float edgeGuard = (1.0 - smoothstep(0.86, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));

  if (EDGE <= 0.2) {
    // Flat / pixel themes: crisp cel-shaded light beam + solid lamp shade that collapses cleanly to zero.
    float inSpan = step(0.01, t) * step(t, 0.90) * step(abs(uv.x), 0.93) * step(abs(uv.y), 0.93);
    float outerBand = fillw(dCone, 0.30) * inSpan;
    float innerBand = fillw(abs(across) - coneHalf * 0.56, 0.25) * inSpan;
    float coreRay = fillw(abs(across) - max(coneHalf * 0.22, PIXEL * 0.6), 0.20) * step(0.01, t) * step(t, 0.84) * step(abs(uv.x), 0.93);
    float shade = fillw(dShade, 0.20);
    float cord = fillw(dCord, 0.20);
    float bulb = fillw(dBulb * 0.05, 0.20);

    vec3 col = mix(c1, c0, innerBand);
    col = mix(col, c2, max(coreRay, bulb));
    col = mix(col, inked(c1 * 0.72, dShade * 1.4), max(shade, cord));
    float a = max(max(outerBand, bulb), max(shade, cord));
    return vec4(col, a);
  }

  // Soft themes: warm volumetric swinging lamp cone with subtle light rays, dome shade, and snug glowing bulb.
  float topMask = smoothstep(0.0, 0.07, t);
  float botMask = 1.0 - smoothstep(0.62, 0.98, t);
  float sideMask = 1.0 - smoothstep(0.0, 1.0, abs(across) / max(coneHalf, 0.02));
  sideMask = pow(sideMask, 1.45);
  float rays = 0.86 + 0.14 * sin((across / max(coneHalf, 0.05)) * 7.5 + p_swing * 3.0 + PLAY * 6.28);
  float beamA = topMask * botMask * sideMask * rays * 0.54 * st;
  float coreShaft = topMask * botMask * exp(-pow(abs(across / max(coneHalf * 0.42, 0.02)), 2.0)) * 0.34 * st;

  float shade = fillw(dShade, 0.16);
  float cord = fillw(dCord, 0.16);
  float bulbGlow = halo(max(dBulb * 0.055, 0.0), 0.10) * st;

  vec3 col = mix(c1, c0, smoothstep(0.0, 0.70, sideMask));
  col = mix(col, c2, clamp(coreShaft * 1.25 + bulbGlow * 0.92, 0.0, 1.0));
  col = mix(col, mix(c1 * 0.65, c0 * 0.92, shadeT), max(shade, cord));
  float a = clamp(max(beamA + coreShaft * 0.38 + bulbGlow * 0.82, max(shade, cord)), 0.0, 1.0) * edgeGuard;
  return vec4(col, a);
}`,
});

/** Crisp four-point specular starburst glint pinned directly onto a raised letter face as the lamp swings past. */
export const hallmarkGlint = defineShape({
  name: 'hallmark-glint',
  about: 'A crisp four-point metallic glint star with a hot core and slender cross rays for letter-tip catches.',
  params: { open: 1, sharp: 1.9 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = clamp(p_open, 0.0, 1.0);
  if (s < 0.04) return vec4(0.0);
  vec2 q = abs(uv) / s;

  // Bold tapered four-point optical cross + shorter 45-degree accents + hot inner diamond.
  // Keep spikes and soft halo strictly inside [-0.90, 0.90] so the glint never clips against its quad border.
  float armW = 0.18 / max(p_sharp * 0.5, 0.5);
  float dH = max(q.x - 0.66, q.y - max(0.0, (1.0 - q.x / 0.66) * armW));
  float dV = max(q.y - 0.66, q.x - max(0.0, (1.0 - q.y / 0.66) * armW));
  vec2 r45 = abs(rot2(0.785398) * uv) / s;
  float dDiag = max(max(r45.x, r45.y) - 0.34, min(r45.x, r45.y) - 0.06);
  float dCore = (q.x + q.y - 0.26) * 0.7071;

  float dStar = min(min(dH, dV), min(dDiag, dCore)) * s;
  float starFill = fillw(dStar, 0.30);
  float coreFill = fillw(dCore * s, 0.22);

  float rad = length(q) / 0.68;
  // c0: core (hot centre), c1: accent (star arms), c2: primary (outer ray tips & halo).
  vec3 col = mix(c1, c2, smoothstep(0.32, 0.94, rad));
  col = mix(col, c0, max(coreFill, 1.0 - smoothstep(0.0, 0.36, rad)));

  float haloA = EDGE > 0.2 ? EDGE * 0.60 * halo(max(dStar, 0.0), 0.22 * s) * s : 0.0;
  float a = max(starFill, haloA);
  vec3 finalRgb = starFill > 0.01 ? inked(col, dStar * 1.8) : mix(c1, c2, 0.4);
  return vec4(finalRgb, a);
}`,
});
