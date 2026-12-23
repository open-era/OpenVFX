// Shapes for a standing oval magic mirror:
// - `mirrorGlass`: smooth, reflective oval glass with aligned diagonal reflection sheen, live touch-ripple
//   refraction, and organic angular glass fracture + shard-by-shard dissolve on close.
// - `mirrorShine`: slow diagonal twin-ribbon shine drifting across the glass, subtle curved upper-left bevel
//   highlight, concentric touch ripples, and fine gleaming crack lines on close.
// - `mirrorFrame`: uniform-thickness beveled oval frame with sculpted crown crest, base pendant and side clasps
//   that traces itself symmetrically from the top on opening and thins cleanly away on close.
// - `mirrorGlints`: crisp four-point star glints resting right on the oval frame in staggered loop harmony.
//
// Every looping term reads U (0..1) at whole-number frequencies and never reads T or SEED, so loops close cleanly.
import { defineShape } from '../core/define.ts';

// Shared organic glass fracture helper: irregular radiating fracture rays + staggered cross-cracks around an
// off-centre impact point, returning vec3(distToCrack, shardHash, distFromFocus) in oval units.
const CRACK_GLSL = `
vec3 mirrorCrack(vec2 p, float phase) {
  float angOff = phase * 6.2831853;
  vec2 focus = vec2(0.11 * cos(angOff), 0.18 * sin(angOff));
  vec2 q = p - focus;
  float qr = length(q);
  float qa = atan(q.y, q.x);
  // Irregular angular warping so fractured wedges vary naturally in width (never a uniform wheel).
  float warp = 0.045 * sin(qa * 2.0 + angOff) + 0.028 * cos(qa * 3.0 - angOff * 1.3);
  float kink = 0.016 * sin(qr * 12.0 + 1.1) + 0.009 * cos(qr * 23.0 - 0.5);
  float sectors = 5.0;
  float angN = fract(qa / 6.2831853 + phase + warp + kink);
  float secId = floor(angN * sectors);
  float secF = fract(angN * sectors);
  float dRad = min(secF, 1.0 - secF) * qr * (6.2831853 / sectors);

  float seedCell = floor(fract(phase) * 53.0);
  float h1 = hash21(vec2(secId, seedCell));
  float h2 = hash21(vec2(secId + 13.0, seedCell));
  // Skewed chordal cross-cracks whose radius tilts across each sector, and only some sectors carry an outer cross.
  float skew1 = (secF - 0.5) * (0.14 * (h2 - 0.5));
  float rRing1 = 0.28 + 0.24 * h1 + skew1;
  float rRing2 = 0.62 + 0.22 * h2 - skew1;
  float hasOuter = step(0.38, hash21(vec2(secId + 29.0, seedCell)));
  float dCross1 = abs(qr - rRing1);
  float dCross2 = mix(10.0, abs(qr - rRing2), hasOuter);
  float dCross = min(dCross1, dCross2);

  float ringBand = step(rRing1, qr) + hasOuter * step(rRing2, qr);
  float shardH = hash21(vec2(secId + ringBand * 7.0, seedCell + 5.0));
  return vec3(min(dRad, dCross), shardH, qr);
}
`;

export const mirrorGlass = defineShape({
  name: 'mirror-glass',
  about:
    'Smooth reflective oval mirror surface: c0 mid reflection, c1 deeper lower bevel, c2 iridescent upper sheen. ' +
    'Supports clean centre-out opening, concentric touch ripples, and fractured shard dissolve on close.',
  params: {
    radius: 0.72,
    ratio: 0.62,
    open: 1,
    touch: 0,
    ripple: 0,
    hold: 1,
    phase: 0,
    solid: 0,
  },
  glsl: `${CRACK_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.05);
  vec2 p = uv / R;
  float r = length(p);
  float openR = clamp(p_open, 0.0, 1.0);
  float dGlass = (r - openR) * R;
  float body = fill(dGlass) * step(0.01, openR);

  // Concentric ripple refraction when touched or settling open.
  float ripAmp = clamp(p_touch + p_ripple, 0.0, 1.5);
  float ripEnv = smoothstep(0.02, 0.18, r) * (1.0 - smoothstep(0.22, 1.0, r));
  float ripWave = sin(r * 16.0 - 6.2831853 * U * 2.0) * ripEnv;
  float breath = 0.5 + 0.5 * cos(6.2831853 * U);

  // Cohesive diagonal mirror reflection axis (aligned with the drifting diagonal shine):
  // upper-left glossy c2 sheen, smooth luminous c0 mirror midtone, deep polished c1 lower-right depth + bevel.
  float ripBend = mix(0.14, 0.045, S);
  float diag = dot(p, vec2(-0.62, 0.785)) + ripBend * ripAmp * ripWave + 0.035 * (breath - 0.5);
  float bevel = smoothstep(0.62, 0.98, r);
  float innerRimShadow = smoothstep(0.76, 0.98, r);

  // Soft optical reflection gradient vs crisp cel-shaded glossy mirror bands in flat themes.
  float hiSoft = smoothstep(0.08, 0.58, diag);
  float lowSoft = (1.0 - smoothstep(-0.45, 0.05, diag));
  float hiFlat = step(0.16, diag) * step(r, 0.91);
  float lowFlat = clamp(step(diag, -0.22) + step(0.86, r) * step(diag, 0.35), 0.0, 1.0);
  float gleamBand = mix(
    (1.0 - smoothstep(0.0, 0.24, abs(diag + 0.44))) * 0.42,
    step(abs(diag + 0.44), 0.09) * 0.75 * step(r, 0.88),
    S
  );

  float hiF = mix(hiSoft, hiFlat, S);
  float lowF = mix(lowSoft, lowFlat, S);

  vec3 col = mix(c0, c1, clamp(lowF * 0.88 + innerRimShadow * 0.45 * (1.0 - S), 0.0, 1.0));
  col = mix(col, c2, clamp(hiF * 0.88 + gleamBand * 0.85, 0.0, 1.0));
  float ripGlow = max(0.0, ripWave) * ripAmp;
  col = mix(col, c2, clamp(ripGlow * 0.48, 0.0, 0.72));

  // Cracking into tilted glass facets and shard-by-shard dissolve on close (hold: 1 standing -> 0 closed).
  float closeE = clamp(1.0 - p_hold, 0.0, 1.0);
  float crackP = clamp(closeE / 0.36, 0.0, 1.0);
  float vanishP = clamp((closeE - 0.20) / 0.62, 0.0, 1.0);
  vec3 cr = mirrorCrack(p, p_phase);
  float crackReach = crackP * 1.75;
  float cracked = step(0.001, crackP) * smoothstep(crackReach + 0.05, crackReach - 0.04, cr.z);
  float tiltC2 = smoothstep(0.45, 0.9, cr.y);
  float tiltC1 = (1.0 - smoothstep(0.1, 0.55, cr.y));
  vec3 tilted = mix(mix(col, c1, tiltC1 * 0.38), c2, tiltC2 * 0.36);
  col = mix(col, tilted, cracked * 0.9);
  float darkLine = (1.0 - smoothstep(0.008, 0.028, cr.x)) * cracked;
  col = mix(col, c1, darkLine * 0.55);

  float v = vanishP * vanishP;
  float cellThresh = cr.y * 0.68 + 0.14 * (1.0 - clamp(r, 0.0, 1.0) * 0.45);
  float aliveSoft = smoothstep(v - 0.10, v + 0.04, cellThresh) * (1.0 - smoothstep(0.75, 0.95, v));
  float gapCut = step(v * 0.15, cr.x);
  float aliveFlat = step(v, cellThresh) * gapCut * step(v, 0.90);
  float alive = mix(aliveSoft, aliveFlat, S);

  float baseAlpha = mix(0.86 + 0.10 * bevel, 1.0, S);
  float alpha = body * baseAlpha * alive;
  return vec4(inked(col, dGlass), alpha);
}`,
});

export const mirrorShine = defineShape({
  name: 'mirror-shine',
  about:
    'Diagonal specular shine ribbons sweeping across a mirror oval, plus a curved bevel catchlight, ' +
    'outward touch ripples and fine gleaming crack lines on close.',
  params: {
    radius: 0.695,
    ratio: 0.62,
    open: 1,
    sweep: 1,
    band: 1,
    touch: 0,
    ripple: 0,
    hold: 1,
    phase: 0,
    solid: 0,
  },
  glsl: `${CRACK_GLSL}
vec4 shineOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.05);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 p = uv / R;
  float r = length(p);
  float openR = clamp(p_open, 0.0, 1.0);
  float clipIn = fill((r - openR) * R) * step(0.01, openR);
  float closeE = clamp(1.0 - p_hold, 0.0, 1.0);
  float crackP = clamp(closeE / 0.36, 0.0, 1.0);
  float vRaw = clamp((closeE - 0.20) / 0.62, 0.0, 1.0);
  float v = vRaw * vRaw;
  float sheenOn = 1.0 - smoothstep(0.0, 0.45, v);
  float sheenFlat = step(v, 0.36);
  float sheenKeep = mix(sheenOn, sheenFlat, S);

  vec4 col = vec4(c0, 0.0);

  // 1. Slow diagonal twin-ribbon shine drifting across every 2 s (aligned with the glass reflection axis).
  float passes = floor(p_sweep + 0.5);
  float sweepOn = step(0.5, passes) * sheenKeep;
  float diag = dot(p, vec2(-0.62, 0.785));
  float travel = mix(1.45, -1.45, fract(U * max(passes, 1.0) + p_phase));
  float wMain = 0.13 * p_band;
  float wSub = 0.045 * p_band;
  float dMain = abs(diag - travel);
  float dSub = abs(diag - (travel + 0.24 * p_band));

  float mainSoft = (1.0 - smoothstep(0.0, wMain * 1.45, dMain)) * 0.9;
  float subSoft = (1.0 - smoothstep(0.0, wSub * 1.6, dSub)) * 0.65;
  float mainFlat = fill((dMain - wMain * 0.66) * R);
  float subFlat = fill((dSub - wSub * 0.72) * R);
  float mainA = mix(mainSoft, mainFlat, S) * sweepOn;
  float subA = mix(subSoft, subFlat, S) * sweepOn;

  col = shineOver(vec4(mix(c1, c2, 0.5), subA), col);
  col = shineOver(vec4(mix(c1, c0, 0.85), mainA), col);

  // 2. Curved glass bevel specular crescent on the upper-left inside edge.
  float bevAng = dot(normalize(p + vec2(1e-4, 1e-4)), vec2(-0.56, 0.828));
  float bevArc = smoothstep(0.58, 0.92, bevAng);
  float dBev = abs(r - 0.85) * R;
  float bevW = max(0.022 * (1.0 - 0.75 * v), 0.75 * PIXEL * S);
  float bevSoft = (stroke(dBev, bevW) + EDGE * 0.45 * halo(dBev, 0.055)) * bevArc * 0.75 * sheenKeep;
  float bevFlat = stroke(dBev, bevW) * step(0.72, bevAng) * step(0.75 * px, bevW) * sheenFlat;
  col = shineOver(vec4(c0, clamp(mix(bevSoft, bevFlat, S), 0.0, 1.0)), col);

  // 3. Faint outward concentric ripples on 'touch' input (or brief opening settle ripple).
  float ripStr = clamp(p_touch + p_ripple, 0.0, 1.5) * sheenKeep;
  float r1 = fract(U * 2.0 + 0.15);
  float r2 = fract(U * 2.0 + 0.65);
  float e1 = sin(r1 * 3.14159265);
  float e2 = sin(r2 * 3.14159265);
  float dr1 = abs(r - (0.08 + 0.88 * r1)) * R;
  float dr2 = abs(r - (0.08 + 0.88 * r2)) * R;
  float rw1 = max(0.016 * e1 * min(ripStr, 1.2), 0.75 * PIXEL * S);
  float rw2 = max(0.014 * e2 * min(ripStr, 1.2), 0.75 * PIXEL * S);
  float ripSoft = (stroke(dr1, 0.016) * e1 + stroke(dr2, 0.014) * e2
    + EDGE * 0.4 * (halo(dr1, 0.045) * e1 + halo(dr2, 0.045) * e2)) * clamp(ripStr, 0.0, 1.0) * 0.78;
  float ripFlat = max(
    stroke(dr1, rw1) * step(0.75 * px, 0.016 * e1 * ripStr),
    stroke(dr2, rw2) * step(0.75 * px, 0.014 * e2 * ripStr)
  ) * step(0.12, ripStr);
  col = shineOver(vec4(mix(c2, c0, 0.55), clamp(mix(ripSoft, ripFlat, S), 0.0, 1.0)), col);

  // 4. Fine gleaming crack lines etching across the glass on close.
  vec3 cr = mirrorCrack(p, p_phase);
  float crackReach = crackP * 1.75;
  float inReach = step(0.001, crackP) * smoothstep(crackReach + 0.04, crackReach - 0.03, cr.z);
  float crackLife = 1.0 - smoothstep(0.32, 0.82, v);
  float crackW = (0.018 + 0.010 * S) * crackLife;
  float dCrackUv = cr.x * R;
  float crSoft = max(stroke(dCrackUv, crackW), EDGE * 0.65 * halo(dCrackUv, crackW * 2.8)) * inReach * crackLife;
  float crFlat = stroke(dCrackUv, max(crackW, 0.75 * PIXEL)) * step(0.75 * px, crackW) * inReach * step(v, 0.80);
  col = shineOver(vec4(mix(c2, c0, 0.78), clamp(mix(crSoft, crFlat, S), 0.0, 1.0)), col);

  return vec4(col.rgb, col.a * clipIn);
}`,
});

export const mirrorFrame = defineShape({
  name: 'mirror-frame',
  about:
    'Uniform-thickness beveled oval mirror frame with sculpted crown crest, base pendant and side clasps. ' +
    'Traces itself from the top apex via draw (0..1) and thins cleanly away via rim.',
  params: {
    radius: 0.72,
    ratio: 0.62,
    rim: 0.075,
    draw: 1,
    ornate: 1,
    shimmer: 1,
    phase: 0,
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.05);
  float rat = max(p_ratio, 0.2);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_rim * 0.5;
  float rimOn = step(mix(1e-4, 0.75 * px, S), w);

  // Uniform world-space signed distance to the oval boundary in uv.y units.
  vec2 p = uv / R;
  float k0 = length(p);
  float k1 = length(p / vec2(rat, 1.0));
  float dOval = k0 * (k0 - 1.0) / max(k1, 1e-4) * R;
  float dBand = abs(dOval - w * 0.35) - w;

  // Sculpted standing-mirror finials: regal top crown diamond with twin flanking pearls,
  // graceful base pendant drop, and ornate side jewel clasps.
  float orn = clamp(p_ornate, 0.0, 2.0);
  float ornOn = step(0.05, orn);
  float ornSz = max(orn, 0.001) * (0.042 + w * 1.15);
  // Top centre crown crest
  vec2 qTop = vec2(uv.x * rat, uv.y - (R + w * 1.15));
  float dTop = (abs(qTop.x) * 1.15 + abs(qTop.y) * 0.75) - ornSz * 1.15;
  // Twin flanking pearls on the crown shoulder
  vec2 qFlank = vec2((abs(uv.x) - 0.16 * R) * rat, uv.y - (R * 0.99 + w * 0.85));
  float dFlank = length(qFlank) - ornSz * 0.44;
  // Bottom pendant finial
  vec2 qBot = vec2(uv.x * rat, uv.y + (R + w * 1.10));
  float dBot = (abs(qBot.x) * 1.30 + abs(qBot.y) * 0.82) - ornSz * 0.92;
  // Left & right clasps
  vec2 qSide = vec2((abs(uv.x) - R) * rat - w * 0.75, uv.y);
  float dSide = (abs(qSide.x) * 1.05 + abs(qSide.y) * 1.25) - ornSz * 0.70;
  float dFinials = min(min(dTop, dFlank), min(dBot, dSide));
  float dShape = mix(dBand, min(dBand, dFinials), ornOn);

  // Self-drawing opening: symmetric sweep from top apex (0) down both sides to bottom apex (1).
  float drawT = clamp(p_draw, 0.0, 1.0);
  float angTop = abs(atan(p.x, p.y)) / 3.14159265;
  float isDrawing = step(drawT, 0.999);
  float dCut = (angTop - drawT) * 1.6;
  float d = mix(dShape, max(dShape, dCut), isDrawing);
  float tipHot = isDrawing * (1.0 - smoothstep(0.0, 0.11, abs(angTop - drawT))) * step(0.01, drawT);

  // Beveled metallic/crystalline shading: outer half c1 (secondary), inner bevel c0 (primary),
  // bright specular ridge + travelling catchlight + crown highlight in c2 (core).
  float outerSide = mix(smoothstep(-w * 0.25, w * 0.85, dOval - w * 0.35), step(w * 0.38, dOval), S);
  float innerRidge = 1.0 - smoothstep(0.0, max(w * 0.58, 0.75 * PIXEL), abs(dOval + w * 0.12));
  float finialCore = ornOn * (1.0 - smoothstep(0.0, max(ornSz * 0.55, 0.75 * PIXEL), abs(dFinials + ornSz * 0.45)));
  float ang = atan(p.y, p.x);
  float glint = p_shimmer * pow(max(0.0, cos(ang - 6.2831853 * (U + p_phase))), 14.0);
  float glint2 = p_shimmer * pow(max(0.0, cos(ang - 6.2831853 * (U + p_phase + 0.5))), 14.0);
  float hot = clamp(innerRidge * (0.48 + 0.45 * max(glint, glint2)) + finialCore * 0.45 + tipHot * 0.95, 0.0, 1.0);

  vec3 col = mix(c0, c1, outerSide * 0.88);
  col = mix(col, c2, hot);

  float aSoft = max(fill(d), EDGE * 0.48 * halo(max(d, 0.0), 0.12));
  float aFlat = fill(d);
  float a = mix(aSoft, aFlat, S) * rimOn * step(0.01, drawT);
  float inkD = d * max(1.0, 0.06 / max(w, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

export const mirrorGlints = defineShape({
  name: 'mirror-glints',
  about:
    'Crisp four-point star glints resting around an oval frame, twinkling cleanly over a seamless loop.',
  params: {
    radius: 0.74,
    ratio: 0.62,
    count: 5,
    size: 0.12,
    calm: 0,
    phase: 0,
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float R = max(p_radius, 0.05);
  float rat = max(p_ratio, 0.2);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cnt = floor(p_count + 0.5);
  float baseSize = p_size;
  float bestA = 0.0;
  float bestCore = 0.0;
  float bestMix = 0.0;

  for (int idx = 0; idx < 8; idx += 1) {
    float fi = float(idx);
    float on = step(fi, cnt - 0.5);
    float ang = (fi / max(cnt, 1.0) + p_phase) * 6.2831853 + 0.42;
    vec2 pos = vec2(cos(ang), sin(ang)) * R;
    // Aspect-corrected local coords so each star stays round regardless of oval ratio.
    vec2 dq = vec2((uv.x - pos.x) * rat, uv.y - pos.y);
    float ph = fract(U + fi * 0.37 + p_phase * 1.7);
    // Smooth periodic twinkle (0..1..0), held steady in calm reduced-motion mode.
    float tw = mix(pow(max(0.0, sin(ph * 3.14159265)), 2.0), 0.7, clamp(p_calm, 0.0, 1.0));
    float sz = baseSize * (0.18 + 0.82 * tw) * on;
    float szOn = step(max(0.008, 1.4 * px * S), sz);

    // Crisp 4-point star SDF (intersection of two slender diamonds).
    vec2 aq = abs(dq);
    float dStar = min(
      (aq.x + aq.y * 3.2 - sz) * 0.29,
      (aq.y + aq.x * 3.2 - sz) * 0.29
    );
    float aSoft = max(fillw(dStar, sz * 1.15), EDGE * 0.5 * halo(max(dStar, 0.0), sz * 0.58)) * tw;
    float aFlat = fillw(dStar, max(sz, 1.5 * PIXEL)) * step(0.18, tw);
    float a = mix(aSoft, aFlat, S) * szOn * on;
    float core = clamp(1.0 - length(dq) / max(sz * 0.55, 1e-4), 0.0, 1.0);
    float take = step(bestA, a);
    bestA = max(bestA, a);
    bestCore = mix(bestCore, core, take);
    bestMix = mix(bestMix, fract(fi * 0.5), take);
  }

  vec3 tint = mix(c1, c2, bestMix);
  vec3 col = mix(tint, c0, smoothstep(0.2, 0.85, bestCore));
  return vec4(col, bestA);
}`,
});
