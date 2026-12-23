// Custom shapes for energy.standing-wave-node-rings:
// 1) tonewellVessel: stepped stone plinth, brass base & crown collars, and slender cylindrical glass walls.
// 2) standingWaveColumn: luminous air haze filling the bore into pulsing antinode bellies & crisp still nodes.
// 3) heldNodeRing: foreshortened harmonic ring held fixed at a still plane with gentle shimmer nodes.
// All colours derive strictly from c0, c1, c2 so recolouring reaches 100% of every shape.
import { defineShape } from '../core/define.ts';

/**
 * Slender sealed glass tonewell standing on a stepped carved stone plinth with brass collars.
 * c0: primary (glass specular walls & collar highlights),
 * c1: secondary (stepped stone plinth & brass collar bodies),
 * c2: accent (etched plinth rune strip & brass crown trim).
 */
export const tonewellVessel = defineShape({
  name: 'tonewell-vessel',
  about: 'A slender glass tonewell tube standing on a stepped stone plinth with flanged brass collars.',
  params: {
    hum: 1,
    aspect: 3.8,
  },
  glsl: `float sdBox2(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  // Keep full vessel comfortably inside |uv.x| <= 0.84, |uv.y| <= 0.84 so quad borders never clip.
  float hum = clamp(p_hum, 0.25, 2.2);
  float glassHalfW = 0.42;
  float wallThick = 0.068;

  // Stepped stone plinth at the base (uv.y in [-0.82, -0.58]).
  float dPlinthBot = sdBox2(uv - vec2(0.0, -0.755), vec2(0.76, 0.068)) - 0.015;
  float dPlinthTop = sdBox2(uv - vec2(0.0, -0.645), vec2(0.62, 0.058)) - 0.014;
  float dPlinth = min(dPlinthBot, dPlinthTop);

  // Lower & upper machined brass collars sealing the glass bore.
  float dCapBot = sdBox2(uv - vec2(0.0, -0.555), vec2(0.51, 0.044)) - 0.012;
  float dCapTop = sdBox2(uv - vec2(0.0, 0.715), vec2(0.51, 0.046)) - 0.012;
  // Flared acoustic bell lip above the top collar.
  float lipFlare = clamp((uv.y - 0.755) / 0.065, 0.0, 1.0);
  float dLip = sdBox2(uv - vec2(0.0, 0.785), vec2(0.51 + 0.085 * lipFlare, 0.032)) - 0.01;
  float dCaps = min(min(dCapBot, dCapTop), dLip);

  // Cylindrical glass tube side walls spanning from bottom collar (-0.52) to top collar (+0.68).
  float dTubeOuter = sdBox2(uv - vec2(0.0, 0.08), vec2(glassHalfW, 0.60)) - 0.01;
  float dTubeInner = sdBox2(uv - vec2(0.0, 0.08), vec2(glassHalfW - wallThick, 0.59));
  float dGlassWalls = max(dTubeOuter, -dTubeInner);

  float dSolid = min(min(dPlinth, dCaps), dGlassWalls);

  // Cylindrical lighting across x so the glass, collars and plinth feel genuinely round and three-dimensional.
  float cylX = clamp(uv.x / 0.52, -1.0, 1.0);
  float cylShade = 0.62 + 0.38 * cos((cylX + 0.22) * 1.45);
  float stoneTex = 0.90 + 0.20 * vnoise(uv * vec2(11.0, 18.0));

  // Stone plinth derived strictly from c1 (secondary), with an etched c2 (accent) rune seam.
  vec3 c1Mid = mix(vec3(dot(c1, VFX_LUMA)), c1, 0.78);
  vec3 plinthCol = mix(c1Mid * 0.56, c1 * 1.04, cylShade * 0.85) * stoneTex;
  float runeBand = exp(-pow(abs((uv.y + 0.65) / 0.018), 2.0)) * step(abs(uv.x), 0.54);
  plinthCol = mix(plinthCol, c2 * 1.08, runeBand * (0.55 + 0.25 * clamp(hum, 0.3, 1.6)));

  // Brass collars derived from c1 (secondary) with bright c0 (primary) specular bevel & c2 (accent) rim line.
  vec3 capCol = mix(c1 * 0.72, c0 * 1.05, pow(max(cylShade, 0.0001), 2.2) * 0.58);
  float crownRim = exp(-pow(abs((uv.y - 0.79) / 0.018), 2.0)) * step(abs(uv.x), 0.58);
  capCol = mix(capCol, c2 * 1.12, crownRim * 0.72);

  // Glass walls: bright c0 specular rim on the left side and crisp c2 refraction edge on the right.
  float leftSide = (1.0 - smoothstep(-0.35, -0.08, uv.x));
  vec3 glassCol = mix(c2 * 1.04, c0 * 1.12, leftSide);

  float capMask = fillw(dCaps, 0.22);
  float glassMask = fillw(dGlassWalls, 0.28);
  vec3 rgb = mix(plinthCol, capCol, capMask);
  rgb = mix(rgb, glassCol, glassMask * (1.0 - capMask * 0.85));
  rgb = inked(rgb, dSolid * 1.2);

  float bodyAlpha = fillw(dSolid, 0.32);

  // Subtle glassy interior wash on soft themes ONLY (zero on flat/pixel themes where EDGE is 0).
  float softInterior = clamp(EDGE * 2.0, 0.0, 1.0) * fillw(dTubeInner, 0.25);
  float glassSheen = exp(-pow(abs((uv.x + 0.21) / 0.075), 2.0)) * 0.24 + 0.08;
  float washAlpha = softInterior * glassSheen * 0.65;

  float edgeFade = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  float alpha = clamp(max(bodyAlpha, washAlpha), 0.0, 1.0) * edgeFade;
  vec3 outRgb = mix(c0 * 0.96, rgb, clamp(bodyAlpha / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});

/**
 * Standing-wave resonant air column filling the glass bore: pulsing bright antinode bellies separated by
 * quiet still-node planes, filling smoothly from bottom to top during attack.
 * c0: primary (luminous air haze & outer belly envelope),
 * c1: core (bright pulsing antinode hearts),
 * c2: secondary (quiet shadowed node troughs between bellies).
 */
export const standingWaveColumn = defineShape({
  name: 'standing-wave-column',
  about: 'A glowing standing-wave air column with pulsing antinode bellies and still node planes.',
  params: {
    bellies: 4,
    phase: 0,
    hum: 1,
    glowAmt: 1,
    fill: 1,
    calm: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Bore spans uv.y in [-0.62, +0.70] (matches tonewellVessel glass interior).
  float s = (uv.y + 0.62) / 1.32;
  float ySoft = mix(0.008, 0.04, clamp(EDGE * 2.0, 0.0, 1.0));
  float inY = smoothstep(-ySoft, ySoft, s) * (1.0 - smoothstep(1.0 - ySoft, 1.0 + ySoft, s));

  // Progressive bottom-to-top fill during opening attack.
  float fillEdge = clamp(p_fill, 0.0, 1.0);
  float fillSoft = mix(0.015, 0.12, clamp(EDGE * 2.0, 0.0, 1.0));
  float fillMask = 1.0 - smoothstep(max(fillEdge - fillSoft, -0.05), fillEdge + 0.015, s);
  float nBellies = clamp(floor(p_bellies + 0.5), 2.0, 7.0);
  float hum = clamp(p_hum, 0.25, 2.2);
  float gAmt = clamp(p_glowAmt, 0.3, 2.2);

  // Genuine mathematical standing wave: spatial envelope |sin(s * PI * nBellies)| with adjacent bellies
  // breathing in alternating acoustic phase (real standing-wave pressure antinodes).
  float sClamped = clamp(s, 0.0, 0.999);
  float spatial = abs(sin(sClamped * 3.14159265 * nBellies));
  float bellyIdx = floor(sClamped * nBellies);
  float phaseSign = mod(bellyIdx, 2.0) < 0.5 ? 1.0 : -1.0;
  float altWave = 0.5 + 0.5 * cos(p_phase * 6.2831853 * 2.0) * phaseSign;
  float breathWave = 0.5 + 0.5 * sin(p_phase * 6.2831853);
  float osc = mix(0.28 + 0.72 * mix(altWave, breathWave, 0.35), 0.72 + 0.28 * breathWave, clamp(p_calm, 0.0, 1.0));
  float belly = pow(max(spatial, 0.0001), 0.78) * (0.42 + 0.58 * osc);

  // Column narrows sharply at still nodes and swells boldly outward at cresting antinode bellies with hum level.
  float baseHalfW = 0.21 + 0.06 * clamp(gAmt * 0.55, 0.0, 1.0);
  float swellW = baseHalfW + (0.17 + 0.14 * hum) * belly;
  float ax = abs(uv.x);
  float dCol = ax - swellW;

  // Quiet still-node horizontal bands where spatial -> 0.
  float nodeBand = exp(-pow(spatial / 0.19, 2.0));
  // Bright pulsing antinode heart core where spatial -> 1 and ax -> 0.
  float coreRad = swellW * (0.46 + 0.22 * clamp(gAmt * 0.5, 0.0, 1.0));
  float coreSpot = exp(-pow(ax / max(coreRad, 0.02), 2.0)) * pow(max(spatial, 0.0001), 1.3) * (0.36 + 0.64 * osc);

  // Subtle rising harmonic shimmer grain inside the humming column.
  float mist = 0.90 + 0.20 * vnoise(vec2(uv.x * 7.5, s * 10.0 - p_phase * 4.0));

  // Blend strictly across c2 (quiet node troughs) -> c0 (luminous column haze) -> c1 (bright pulsing antinode core).
  vec3 rgb = mix(c0 * mist, c2 * 0.82, nodeBand * 0.72);
  rgb = mix(rgb, c1 * (1.04 + 0.16 * clamp(gAmt * 0.5, 0.0, 1.0)), clamp(coreSpot * 1.18, 0.0, 1.0));
  rgb = inked(rgb, dCol * 1.35);

  float body = fillw(dCol, 0.45);
  float haloGlow = EDGE * 0.45 * halo(max(dCol, 0.0), 0.24) * (0.45 + 0.55 * belly);
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(ax, abs(uv.y)));

  // Keep flat/pixel interior solid alpha = 1.0 (zero Bayer checkerboard dither); modulate glowAmt on soft alpha & brightness.
  float softGain = mix(1.0, clamp(0.65 + 0.35 * gAmt, 0.45, 1.0), clamp(EDGE * 2.0, 0.0, 1.0));
  float rawAlpha = max(body * mix(1.0, 0.88, EDGE), haloGlow) * inY * fillMask;
  float alpha = clamp(rawAlpha * softGain, 0.0, 1.0) * edgeFade;
  vec3 outRgb = mix(c0, rgb * clamp(0.82 + 0.22 * gAmt, 0.72, 1.24), clamp(body / max(rawAlpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});

/**
 * Foreshortened horizontal harmonic ring held fixed at a still plane outside the glass tonewell.
 * c0: accent (main glowing harmonic ring),
 * c1: core (orbiting shimmer bead & bright inner edge),
 * c2: primary (soft harmonic rim halo & anchor pips).
 */
export const heldNodeRing = defineShape({
  name: 'held-node-ring',
  about: 'A foreshortened harmonic ring locked around a still plane of a standing wave.',
  params: {
    phase: 0,
    hum: 1,
    thickness: 0.12,
    tilt: 3.1,
    calm: 0,
    half: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float tilt = clamp(p_tilt, 1.6, 4.5);
  vec2 ep = vec2(uv.x, uv.y * tilt);
  float r = length(ep);
  float ang = atan(ep.y, ep.x);
  float hum = clamp(p_hum, 0.25, 2.2);

  // Subtle harmonic standing tremor along the ring perimeter (zero in reduced motion).
  float vibAmp = mix(0.022 * hum, 0.0, clamp(p_calm, 0.0, 1.0));
  float vib = vibAmp * sin(ang * 4.0 + p_phase * 6.2831853) * sin(p_phase * 6.2831853 * 2.0);
  float ringR = 0.74 + vib;

  // Analytic ellipse-distance normalization so stroke thickness stays sculptural and even all the way around.
  float gradLen = length(vec2(ep.x, ep.y * tilt)) / max(r, 0.0001);
  float frontFactor = (1.0 - smoothstep(-0.24, 0.24, uv.y));
  float thick = clamp(p_thickness, 0.05, 0.22) * mix(0.84, 1.12, frontFactor);
  float dRing = abs(r - ringR) / max(gradLen, 0.5) - thick * 0.55;

  // Optional depth split so back half draws behind the glass cylinder (half < 0) and front half draws in front (half > 0).
  float halfMask = 1.0;
  if (p_half < -0.5) {
    halfMask = smoothstep(-0.025, 0.015, uv.y);
  }
  if (p_half > 0.5) {
    halfMask = (1.0 - smoothstep(-0.015, 0.025, uv.y));
  }

  // Two opposing shimmer beads travelling smoothly around the held node ring.
  float orbit = ang - p_phase * 6.2831853;
  float bead = pow(max(abs(cos(orbit)), 0.0001), 6.0) * (1.0 - smoothstep(0.0, thick * 1.1, abs(r - ringR) / max(gradLen, 0.5)));

  // Four tiny cardinal node pips marking the locked harmonic plane.
  float pip = pow(max(abs(cos(ang * 2.0)), 0.0001), 14.0) * (1.0 - smoothstep(0.0, thick * 1.2, abs(r - ringR) / max(gradLen, 0.5)));

  vec3 baseCol = mix(c2 * 0.88, c0 * 1.06, 0.55 + 0.36 * frontFactor);
  vec3 rgb = mix(baseCol, c1 * 1.18, clamp(bead * 0.88 + pip * 0.48, 0.0, 1.0));
  rgb = inked(rgb, dRing * 1.35);

  float body = fillw(dRing, 0.3);
  float softHalo = EDGE * 0.48 * halo(max(dRing, 0.0), 0.18) * (0.65 + 0.35 * frontFactor);
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float alpha = clamp(max(body, softHalo), 0.0, 1.0) * edgeFade * halfMask;
  vec3 outRgb = mix(c0, rgb, clamp(body / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});
