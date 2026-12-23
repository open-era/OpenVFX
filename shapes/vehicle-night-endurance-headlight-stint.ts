// Custom shapes for vehicle.night-endurance-headlight-stint:
// 1. twinHighBeams: twin overlapping volumetric racing headlight cones shooting along +x from
//    two headlamp housings on the left, with rolling damp-night fog waves, road-dip pitch,
//    and clean dip-to-short-wash collapse on stop.
// 2. headlampFlares: twin glowing racing headlamp housings with horizontal anamorphic glare bars
//    and bezel halos at x = 0.
import { defineShape } from '../core/define.ts';

/** Twin overlapping high-beam cones cutting along +x through rolling damp-hollow fog. */
export const twinHighBeams = defineShape({
  name: 'vehicle-twin-high-beams',
  about:
    'Twin overlapping volumetric racing headlight cones flaring along +x through rolling night fog: ' +
    'c0 main beam shafts, c1 blazing overlapping centre core, c2 damp fog-scatter outer wash.',
  params: {
    /** Active reach fraction along the quad, 0 (off) to 1 (full high beam); shrinks smoothly on dip/close. */
    reach: 1,
    /** Half-separation between the two lamp origins in uv.y units (0.12..0.38). */
    gap: 0.24,
    /** Fog wave density & scatter inside the twin cones, 0.15..2.0. */
    fog: 1,
    /** Road-dip pitch & fog swell amplitude, 0..2.0. */
    dip: 1,
    /** Seamless loop phase 0..1. */
    phase: 0,
  },
  thin: 'reach',
  glsl: `float singleConeSdf(vec2 p, float len, float rStart, float rEnd) {
  // Cone extending from x = 0 to x = len along +x with smooth flare from rStart to rEnd.
  float t = clamp(p.x / max(len, 1e-4), 0.0, 1.0);
  float r = mix(rStart, rEnd, pow(t, 0.85));
  float dy = abs(p.y) - r;
  float dx = max(-p.x, p.x - len);
  vec2 q = max(vec2(dy, dx), 0.0);
  return length(q) + min(max(dy, dx), 0.0);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_reach <= 0.02) return vec4(0.0);

  // Lamp origins sit at x = -0.86, y = +-p_gap; beams shoot rightward along +x.
  float cyc = sin(p_phase * 6.2831853);
  float dipWave = cos(p_phase * 6.2831853);
  float tx = (uv.x + 0.86) / 1.72; // 0 at lamp mouths, 1 near far right border
  // Gentle road-dip pitch bends the far end of the twin cones slightly up and down.
  float pitchY = 0.075 * p_dip * cyc * clamp(tx, 0.0, 1.0);
  float len = 1.66 * clamp(p_reach, 0.0, 1.0);

  vec2 pTop = vec2(uv.x + 0.86, uv.y - p_gap - pitchY);
  vec2 pBot = vec2(uv.x + 0.86, uv.y + p_gap - pitchY);

  float rStart = 0.075;
  float rEnd = mix(0.42, 0.56, clamp(p_fog * 0.5, 0.0, 1.0)) * (0.45 + 0.55 * p_reach);
  float dTop = singleConeSdf(pTop, len, rStart, rEnd);
  float dBot = singleConeSdf(pBot, len, rStart, rEnd);
  float dUnion = min(dTop, dBot);

  // Longitudinal attenuation: hottest near the lenses, fanning and softening down the hollow.
  float along = clamp((uv.x + 0.86) / max(len, 0.05), 0.0, 1.0);
  // Rolling fog pockets thickening & thinning seamlessly with each dip in the road.
  float fogBand = 0.5 + 0.5 * cos((along * 2.0 - p_phase * 2.0) * 6.2831853 + uv.y * 2.2);
  float fogNoise = fbm(vec2(along * 2.8 + 0.35 * cyc + fract(SEED) * 4.0, uv.y * 2.6 + 0.25 * dipWave));
  float fogMod = mix(1.0, 0.62 + 0.55 * fogBand * (0.55 + 0.45 * fogNoise), clamp(p_fog * 0.65, 0.0, 1.0));
  float dipBright = 1.0 + 0.14 * clamp(p_dip, 0.0, 2.0) * dipWave;

  // Overlap region where left and right high-beam cones cross in the centre of the road.
  float inTop = (1.0 - smoothstep(-0.1, 0.08, dTop));
  float inBot = (1.0 - smoothstep(-0.1, 0.08, dBot));
  float overlap = inTop * inBot;

  if (EDGE < 0.2) {
    // Flat/pixel themes: crisp twin-lobed headlight cones locked to the lamps on the left & rounded smoothly on the right.
    if (p_reach < 0.14 || len < 2.2 * px) return vec4(0.0);
    float farTopX = max(pTop.x - len * 0.44, 0.0);
    float farBotX = max(pBot.x - len * 0.44, 0.0);
    float capR = len * 0.54;
    float lobeTop = length(vec2(farTopX, pTop.y * 0.75)) - capR;
    float lobeBot = length(vec2(farBotX, pBot.y * 0.75)) - capR;
    float dFlat = min(max(dTop, lobeTop), max(dBot, lobeBot));
    float body = fill(dFlat);
    if (body <= 0.01) return vec4(0.0);
    // Outer damp fog apron (c2), main twin beam body (c0), hot overlapping centre & lamp throat (c1).
    float outerBand = step(0.46, along + (1.0 - max(inTop, inBot)) * 0.55 + (1.0 - fogBand) * 0.24 * clamp(p_fog, 0.0, 1.5));
    vec3 col = mix(c0, c2, outerBand);
    float hotZone = max(step(0.32, overlap) * step(along, 0.72), step(along, 0.24));
    col = mix(col, c1, hotZone);
    float inkD = dFlat * max(1.0, 0.14 / max(rEnd, 0.08));
    return vec4(inked(col, inkD), body);
  }

  // Soft themes: velvety volumetric twin high-beam cones dissolving seamlessly into damp night fog.
  float edgeMask = (1.0 - smoothstep(0.76, 0.98, max(abs(uv.x), abs(uv.y))));
  float softW = mix(0.06, 0.17, clamp(p_fog * 0.55, 0.0, 1.0));
  float coneTop = smoothstep(softW, -softW * 0.85, dTop);
  float coneBot = smoothstep(softW, -softW * 0.85, dBot);
  float beams = clamp(coneTop + coneBot - 0.35 * coneTop * coneBot, 0.0, 1.0);

  // Seamless fade to zero before the far end so the cones never show a vertical cutoff edge.
  float farFade = pow((1.0 - smoothstep(0.06, 0.98, along)), 0.9);
  float startSoft = smoothstep(-0.04, 0.04, uv.x + 0.86);
  float haloOut = EDGE * 0.38 * clamp(p_fog * 0.65, 0.25, 1.2) * halo(max(dUnion, 0.0), 0.16) * farFade * startSoft;
  float beamA = beams * farFade * startSoft * fogMod * dipBright * 0.92;
  float a = clamp(max(beamA, haloOut) * edgeMask, 0.0, 1.0);

  // Colour stratification: c2 outer fog scatter & far wash, c0 main twin shafts, c1 blazing overlapping core.
  float outerShare = smoothstep(0.18, 0.92, along * 0.82 + (1.0 - beams) * 0.55);
  vec3 col = mix(c0, c2, clamp(outerShare * (0.6 + 0.4 * clamp(p_fog * 0.6, 0.0, 1.0)), 0.0, 1.0));
  float coreHeat = clamp((overlap * 0.75 + (1.0 - smoothstep(0.0, 0.34, along)) * beams) * 0.85, 0.0, 1.0);
  col = mix(col, c1, coreHeat);
  return vec4(col, a);
}`,
});

/** Twin glowing endurance racing headlamp lenses with horizontal anamorphic flare bars. */
export const headlampFlares = defineShape({
  name: 'vehicle-headlamp-flares',
  about:
    'A pair of endurance headlamp lenses stacked vertically with horizontal anamorphic glare bars: ' +
    'c0 racing lens ring & glare flare, c1 blinding filament heart, c2 outer damp-air lens bloom.',
  params: {
    /** Overall scale (thinned to 0 on stop). */
    scale: 0.72,
    /** Half-separation between the two lamps in uv.y units. */
    gap: 0.46,
    /** Length multiplier for the horizontal anamorphic glare bars, 0.4..1.8. */
    flare: 1,
    /** Seamless loop phase 0..1 for subtle road-bump shimmer. */
    phase: 0,
  },
  thin: 'scale',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_scale <= 0.02) return vec4(0.0);

  float shimmer = 0.92 + 0.08 * cos(p_phase * 6.2831853 * 2.0);
  float rLamp = 0.24 * p_scale * shimmer;
  float flareW = 0.66 * p_scale * clamp(p_flare, 0.35, 1.45);
  float flareH = 0.072 * p_scale;

  // Symmetric fold along y to evaluate both upper and lower racing headlamps at once.
  vec2 p = vec2(uv.x, abs(uv.y) - p_gap * p_scale);
  float r = length(p);
  float dLamp = r - rLamp;
  float dRing = abs(r - rLamp * 0.92) - rLamp * 0.26;
  // Horizontal anamorphic glare bar + tiny vertical cross star.
  float dBarH = max(abs(p.x) - flareW, abs(p.y) - flareH * max(0.15, 1.0 - abs(p.x) / max(flareW, 0.05)));
  float dBarV = max(abs(p.y) - rLamp * 1.65, abs(p.x) - flareH * 0.65 * max(0.15, 1.0 - abs(p.y) / max(rLamp * 1.65, 0.05)));
  float dStar = min(dBarH, dBarV);

  if (EDGE < 0.2) {
    // Flat/pixel themes: crisp glowing headlamp rings + bold horizontal anamorphic glare bar.
    if (rLamp < 1.1 * px) return vec4(0.0);
    float lampA = fill(dLamp);
    float starA = fill(dStar);
    float a = max(lampA, starA);
    if (a <= 0.01) return vec4(0.0);
    vec3 col = mix(c0, c2, step(0.45, abs(p.x) / max(flareW, 0.05)) * starA * (1.0 - lampA));
    col = mix(col, c1, fill(r - rLamp * 0.62));
    float dOut = min(dLamp, dStar);
    float inkD = dOut * max(1.0, 0.14 / max(rLamp, 0.05));
    return vec4(inked(col, inkD), a);
  }

  // Soft themes: blinding headlamp filament hearts, warm amber/accent lens ring, and soft horizontal glare.
  float edgeMask = (1.0 - smoothstep(0.72, 0.98, max(abs(uv.x), abs(uv.y))));
  float coreA = fill(r - rLamp * 0.65);
  float ringA = max(fill(dRing), EDGE * 0.75 * halo(max(dRing, 0.0), 0.14));
  float barA = max(fill(dBarH), EDGE * 0.65 * halo(max(dBarH, 0.0), 0.12)) * smoothstep(flareW * 1.25, 0.0, abs(p.x));
  float outerHalo = EDGE * 0.48 * halo(max(dLamp, 0.0), 0.24);
  float a = clamp(max(max(coreA, ringA * 0.9), max(barA * 0.85, outerHalo)) * edgeMask, 0.0, 1.0);

  vec3 col = mix(c2, c0, clamp(ringA * 0.8 + barA * 0.75, 0.0, 1.0));
  col = mix(col, c1, clamp(coreA + pow(clamp(1.0 - r / max(rLamp * 1.25, 0.04), 0.0, 1.0), 2.2), 0.0, 1.0));
  return vec4(col, a);
}`,
});
