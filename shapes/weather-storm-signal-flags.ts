// Custom shapes for weather.storm-signal-flags: harbour signal mast and climbing rippled storm flags.
import { defineShape } from '../core/define.ts';

/**
 * Weathered wooden harbour signal mast on a stone quay bollard base, with cleat, taut vertical
 * halyard line, cross-arm yard, and gleaming brass masthead cap.
 * Uses c0 (quay cap, halyard highlight & brass rim), c1 (timber mast & stone plinth), c2 (brass masthead & latch gleam).
 */
export const harbourSignalMast = defineShape({
  name: 'harbour-signal-mast',
  about: 'Wooden harbour storm-signal mast with stone quay bollard, cleat, halyard line and brass masthead cap.',
  thin: '',
  params: {
    tug: 0.0,
    gleam: 0.0,
    snapGlow: 1.0,
    bloom: 0.65,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  vec2 p = uv * 1.26;
  float mx = -0.36;

  // 1. Stone harbour quay plinth & bolted iron base collar.
  float dPlinth = sdRoundBox(p - vec2(mx, -0.74), vec2(0.32, 0.095), 0.04);
  float dCollar = sdRoundBox(p - vec2(mx, -0.61), vec2(0.14, 0.055), 0.02);

  // 2. Tapered wooden harbour mast shaft, tie-off cleat, and small upper yardarm crossbar.
  float mastW = mix(0.068, 0.046, clamp((p.y + 0.65) / 1.4, 0.0, 1.0));
  float dMast = sdRoundBox(p - vec2(mx, 0.04), vec2(mastW, 0.69), 0.018);
  float dCleat = sdRoundBox(p - vec2(mx - 0.11, -0.36), vec2(0.085, 0.026), 0.012);
  float dYard = sdRoundBox(p - vec2(mx + 0.02, 0.56), vec2(0.18, 0.024), 0.01);

  // 3. Taut vertical halyard cord running beside the mast from cleat to pulley.
  float halyardX = mx + 0.095 + 0.012 * sin(p.y * 14.0 - U * 18.0) * p_tug;
  float dHalyard = sdRoundBox(p - vec2(halyardX, 0.1), vec2(0.018, 0.58), 0.008);

  // 4. Brass masthead truck cap & snap-latch gleam star when the hoist reaches the top.
  vec2 capPos = vec2(mx, 0.76);
  float dCap = length(p - capPos) - (0.078 + 0.025 * clamp(p_gleam, 0.0, 1.0) * clamp(p_snapGlow, 0.3, 2.0));
  vec2 gp = p - capPos;
  float starRad = (0.06 + 0.19 * clamp(p_gleam, 0.0, 1.0)) * clamp(0.55 + 0.45 * p_snapGlow, 0.4, 1.6);
  float dStarH = sdRoundBox(gp, vec2(starRad, 0.016), 0.008);
  float dStarV = sdRoundBox(gp, vec2(0.016, starRad), 0.008);
  float dGleamStar = min(dStarH, dStarV);

  float dWood = min(min(dMast, dCleat), min(dYard, dCollar));
  float plinthMask = fillw(dPlinth, 0.3);
  float woodMask = fillw(dWood, 0.24);
  float halyardMask = fillw(dHalyard, 0.14);
  float capMask = fillw(dCap, 0.2);
  float starMask = fillw(dGleamStar, 0.14) * smoothstep(0.04, 0.25, p_gleam);

  // Travelling tension pulse along the halyard cord.
  float pulsePos = mix(-0.45, 0.68, fract(U * 2.2));
  float cordPulse = exp(-pow(abs((p.y - pulsePos) * 6.0), 2.0)) * clamp(p_tug * p_snapGlow, 0.0, 1.5);

  vec3 plinthCol = inked(mix(c1, c0, 0.38), dPlinth);
  vec3 woodCol = inked(mix(c1, c0, 0.24 + 0.28 * smoothstep(-0.08, 0.06, p.x - mx)), dWood);
  vec3 halyardCol = inked(mix(c0, c2, clamp(0.25 + 0.65 * cordPulse, 0.0, 0.95)), dHalyard);
  vec3 capCol = inked(mix(c2, c0, 0.22 + 0.38 * p_gleam), dCap);
  vec3 starCol = mix(c2, c0, 0.35);

  float dUnion = min(min(dPlinth, dWood), min(dHalyard, min(dCap, mix(10.0, dGleamStar, step(0.1, p_gleam)))));
  float solid = max(max(plinthMask, woodMask), max(halyardMask, max(capMask, starMask)));

  vec3 solidCol = plinthCol;
  solidCol = mix(solidCol, woodCol, woodMask);
  solidCol = mix(solidCol, halyardCol, halyardMask);
  solidCol = mix(solidCol, capCol, capMask);
  solidCol = mix(solidCol, starCol, starMask);

  float borderFade = 1.0 - smoothstep(0.84, 0.97, max(abs(uv.x), abs(uv.y)));
  float capGlow = halo(max(dCap, 0.0), 0.22) * (0.25 + 0.85 * p_gleam * p_snapGlow);
  float mastGlow = halo(max(dUnion, 0.0), 0.12) * 0.25;
  float glow = EDGE * p_bloom * (capGlow + mastGlow) * borderFade;
  float alpha = max(solid, glow);
  vec3 glowCol = mix(c0, c2, 0.55);
  return vec4(mix(glowCol, solidCol, clamp(solid / max(alpha, 0.0001), 0.0, 1.0)), alpha);
}`,
});

/**
 * Stacked square harbour storm-signal flags (1..3) climbing the pole one hoist at a time,
 * carrying a travelling cloth ripple and snapping open wide in a crisp fold at the masthead.
 * Uses c0 (storm cloth body), c1 (shaded cloth folds & inner storm-code square), c2 (signal chevron & snap fold edge).
 */
export const stormSignalHoist = defineShape({
  name: 'storm-signal-hoist',
  about: 'Stacked square storm-signal flags climbing a harbour mast with a hoist ripple and masthead snap-fold.',
  thin: '',
  params: {
    hoist: 0.0,
    flags: 2.0,
    ripple: 1.0,
    snap: 0.0,
    life: 1.0,
    bloom: 0.68,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  vec2 p = uv * 1.26;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float life = clamp(p_life, 0.0, 1.0);
  float count = clamp(floor(p_flags + 0.5), 1.0, 3.0);
  float h = clamp(p_hoist, 0.0, 1.0);
  float sn = clamp(p_snap, 0.0, 1.0);
  float rip = clamp(p_ripple, 0.2, 2.2);

  // Align hoist edge flush against the halyard beside the mast (mx = -0.36 -> attach at x = -0.25).
  float attachX = -0.25;
  // Compact vertical pitch & plinth-safe start heights so 1, 2, or 3 flags always start above the quay collar!
  float flagH = count > 2.5 ? 0.125 : (count > 1.5 ? 0.155 : 0.205);
  float gapY = count > 2.5 ? 0.30 : 0.36;
  float startTopY = count > 2.5 ? 0.08 : (count > 1.5 ? -0.10 : -0.32);
  float endTopY = count > 2.5 ? 0.57 : (count > 1.5 ? 0.55 : 0.50);
  float topY = mix(startTopY, endTopY, h);

  // Crisp square nautical storm-flag proportions + snap-open expansion at the masthead!
  float openW = (0.26 + 0.045 * rip) * (0.76 + 0.24 * smoothstep(0.0, 0.55, h) + 0.20 * sn);
  float lifeClean = clamp(life * 1.12 - 0.10, 0.0, 1.0);
  float shrink = pow(lifeClean, 0.82);
  float curW = openW * max(shrink, 0.001);
  float curH = flagH * max(shrink, 0.001);

  float dAll = 10.0;
  float dInAll = 10.0;
  float dStripeAll = 10.0;
  float foldShade = 0.0;
  float snapCrease = 0.0;

  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, count);
    // Lower flags lag slightly behind on the climb, then tighten cleanly into formation at the masthead.
    float lag = fi * 0.042 * (1.0 - h);
    float fy = topY - fi * gapY - lag;
    vec2 q = p - vec2(attachX + curW, fy);

    // Cloth wave rippling from hoist (-curW) toward fly (+curW), plus crisp upward hoist ripple.
    float flyT = clamp((q.x + curW) / max(2.0 * curW, 0.02), 0.0, 1.0);
    float waveAmp = (0.025 + 0.036 * rip) * (0.55 + 0.45 * h + 0.55 * sn) * flyT;
    float wave = sin(flyT * 7.2 - U * 16.0 + fi * 1.4 - h * 8.0) * waveAmp;
    vec2 wq = vec2(q.x, q.y - wave);

    // Subtle swallowtail / wind-taut cloth taper on the outer fly edge.
    float dFlag = sdRoundBox(wq, vec2(curW, curH), 0.022 * shrink);

    // Classic maritime storm-warning emblem: deep centre square (c1) framed by bright signal border/chevron (c2).
    float dCentre = sdRoundBox(wq, vec2(curW * 0.44, curH * 0.48), 0.014 * shrink);
    float dBorder = abs(wq.y) - curH * 0.72;
    float dFlyBand = max(dFlag, -(wq.x - curW * 0.42));
    float dDiag = abs(wq.y - (wq.x * 0.34)) - curH * (0.24 + 0.1 * sn);
    float dEmblem = max(dFlag, min(dFlyBand, max(-dBorder, dDiag)));

    // Travelling cloth fold shading & bright diagonal snap crease when the flag pops open at the masthead.
    float wMask = step(dFlag, 0.04) * on;
    float fWave = 0.5 + 0.5 * cos(flyT * 7.2 - U * 16.0 + fi * 1.4 - h * 8.0);
    foldShade = max(foldShade, fWave * flyT * wMask);
    float crease = exp(-pow(abs((flyT - (0.35 + 0.45 * sn)) * 6.5), 2.0)) * sn * wMask;
    snapCrease = max(snapCrease, crease);

    dAll = min(dAll, mix(10.0, dFlag, on));
    dInAll = min(dInAll, mix(10.0, max(dFlag, dCentre), on));
    dStripeAll = min(dStripeAll, mix(10.0, dEmblem, on));
  }

  float minCut = EDGE < 0.2 ? max(2.2 * px, 0.055) : max(1.2 * px, 0.025);
  float cut = step(minCut, curH);
  float softFade = EDGE >= 0.2 ? lifeClean : 1.0;

  float bodyMask = fillw(dAll, 0.34) * cut * softFade;
  float innerMask = fillw(dInAll, 0.24) * bodyMask;
  float stripeMask = fillw(dStripeAll, 0.22) * bodyMask;

  vec3 clothCol = mix(c0, c1, 0.22 * foldShade);
  clothCol = mix(clothCol, c2, stripeMask * 0.88);
  clothCol = mix(clothCol, c1, innerMask * 0.85);
  clothCol = mix(clothCol, c2, clamp(snapCrease * 0.75, 0.0, 0.85));
  vec3 inkedCol = inked(clothCol, dAll);

  float borderFade = 1.0 - smoothstep(0.84, 0.97, max(abs(uv.x), abs(uv.y)));
  float glow = EDGE * p_bloom * (0.36 + 0.34 * sn) * lifeClean * halo(max(dAll, 0.0), 0.14) * borderFade * cut;
  float alpha = max(bodyMask, glow);
  vec3 glowCol = mix(c0, c2, 0.45);
  return vec4(mix(glowCol, inkedCol, clamp(bodyMask / max(alpha, 0.0001), 0.0, 1.0)), alpha);
}`,
});
