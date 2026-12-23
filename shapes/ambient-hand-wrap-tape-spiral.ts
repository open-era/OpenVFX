// Shapes for ambient.hand-wrap-tape-spiral: a wound cotton wrapping-cloth roll with rotating spiral
// layers and cardboard core, a wooden dressing-room bench plank, and a single overhead pendant lamp beam.
import { defineShape } from '../core/define.ts';

/** Wound cotton wrapping-cloth spool with turning concentric spiral layers, hollow cardboard core and top lamp sheen. */
export const cottonTapeRoll = defineShape({
  name: 'cotton-tape-roll',
  about: 'A side-view roll of wound cotton wrapping cloth with turning spiral layers, cardboard core and warm top sheen.',
  params: { angle: 0.0, sheen: 0.72, close: 1.0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  float sc = clamp(p_close, 0.0, 1.08);
  if (sc < 0.04) return vec4(0.0);

  // Leave generous margin inside uv -1..1 so outer glow never clips the quad border.
  float outerR = 0.76 * sc;
  float coreOuterR = 0.28 * sc;
  float coreHoleR = 0.17 * sc;
  float r = length(uv);

  // Donut silhouette: outer cloth circumference with hollow centre spindle hole.
  float dOuter = r - outerR;
  float dRing = max(dOuter, coreHoleR - r);
  float dCoreWall = max(r - coreOuterR, coreHoleR - r);

  // Rotate coordinates with the turning spool so spiral layers and weave marks visibly turn!
  vec2 rp = rot2(-p_angle) * uv;
  float rAng = atan(rp.y, rp.x);

  // Tightly wound Archimedean spiral cloth wraps between coreOuterR and outerR.
  float clothBand = smoothstep(coreOuterR, coreOuterR + 0.04 * sc, r) * smoothstep(outerR, outerR - 0.02 * sc, r);
  float spiralPhase = (r / max(outerR, 0.05)) * 6.0 * 6.2831853 + rAng;
  float spiralGroove = smoothstep(0.65, 0.96, cos(spiralPhase)) * clothBand;

  // Two subtle rotating radial weave seams + cardboard core seam notch so slow rotation reads unmistakably.
  float seam1 = smoothstep(0.95, 0.995, cos(rAng * 2.0)) * clothBand;
  float coreNotch = smoothstep(0.88, 0.98, cos(rAng)) * fillw(dCoreWall, 0.22);

  // Overhead lamp illumination stays fixed to world +y while the roll spins beneath it!
  float topLit = smoothstep(-0.35 * sc, 0.72 * sc, uv.y + uv.x * 0.25);
  float crownBand = smoothstep(0.32 * sc, 0.74 * sc, uv.y + uv.x * 0.2) * smoothstep(outerR + 0.01, outerR - 0.18 * sc, r);

  // Base cotton cloth in c0 (primary), shaded grooves & cardboard core in c1 (secondary), overhead lamp sheen in c2 (accent).
  vec3 clothCol = mix(mix(c1, c0, 0.58), c0, topLit);
  clothCol = mix(clothCol, c1, spiralGroove * (soft > 0.2 ? 0.36 : 0.48));
  clothCol = mix(clothCol, c2, clamp(crownBand * (0.42 + 0.45 * clamp(p_sheen, 0.0, 1.3)) + seam1 * 0.28, 0.0, 1.0));

  // Inner cardboard tube core rim in richer c1 (secondary) with turning accent notch.
  vec3 coreCol = mix(c1 * 0.72, c0, 0.22 + 0.35 * topLit);
  coreCol = mix(coreCol, c2, coreNotch * 0.65);

  float isCore = fillw(dCoreWall, 0.18);
  vec3 rgb = mix(clothCol, coreCol, isCore);

  // Crisp bright catch-light arc along the upper-right rim where the loose cloth band peels free.
  float dCrownArc = abs(r - (outerR - 0.045 * sc)) - max(0.025 * sc, PIXEL * 0.7);
  float arcSide = smoothstep(0.15, 0.78, uv.y / max(r, 0.01));
  rgb = mix(rgb, c2, fillw(dCrownArc, 0.2) * arcSide * clamp(0.45 + 0.4 * p_sheen, 0.0, 1.0));

  float body = fill(dRing);
  float glowA = soft * (0.28 + 0.26 * clamp(p_sheen, 0.0, 1.3)) * halo(max(dOuter, 0.0), 0.18);
  float a = max(body, glowA);
  vec3 outCol = body > 0.01 ? inked(rgb, dRing) : mix(c0, c2, 0.55);
  return vec4(outCol, a);
}`,
});

/** Solid wooden dressing-room bench plank with subtle wood grain, lit top bevel, and soft spool contact shadow. */
export const woodBenchTop = defineShape({
  name: 'wood-bench-top',
  about: 'A wooden dressing-room bench plank with subtle timber grain, lamplit top bevel and spool shadow.',
  params: { lampSpread: 0.85, shadowX: -0.32, close: 1.0 },
  thin: '',
  glsl: `float sdBoxW(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  float sc = clamp(p_close, 0.0, 1.08);
  if (sc < 0.04) return vec4(0.0);

  // Wide wooden bench plank sitting inside uv -0.82..0.82 with clean rounded edges.
  vec2 halfB = vec2(0.82 * sc, 0.26 * sc);
  float dPlank = sdBoxW(uv, halfB, 0.07 * sc);

  // Subtle horizontal wood grain streaks along the bench plank.
  float grain = 0.5 + 0.5 * sin(uv.y * 36.0 + vnoise(vec2(uv.x * 5.0 + PLAY * 7.0, uv.y * 12.0)) * 3.2);
  float grainBand = smoothstep(0.35, 0.8, grain);

  // Warm overhead lamp pool illuminating the centre-top of the bench.
  float pool = exp(-pow(abs(uv.x / max(0.32 + 0.36 * p_lampSpread, 0.15)), 2.0));
  float topEdge = smoothstep(-0.14 * sc, 0.24 * sc, uv.y);

  // Contact shadow resting directly beneath the cloth roll at x = p_shadowX.
  float dShadow = length(vec2((uv.x - p_shadowX * sc) * 1.15, (uv.y - 0.16 * sc) * 3.2)) - 0.24 * sc;
  float shadowMask = (soft > 0.2 ? (1.0 - smoothstep(-0.08, 0.1, dShadow)) * 0.52 : fillw(dShadow, 0.22) * 0.42);

  // Timber plank body in c0 (secondary), warm lit wood in c1 (primary), crisp lit top bevel in c2 (accent).
  vec3 rgb = mix(c0 * 0.74, mix(c0, c1, 0.65), clamp(pool * (0.45 + 0.45 * topEdge), 0.0, 1.0));
  rgb = mix(rgb, c0 * 0.62, grainBand * 0.22);

  // Crisp bright bevel edge along the top surface of the bench under the lamp.
  float dBevel = sdBoxW(uv - vec2(0.0, 0.20 * sc), vec2(0.76 * sc, 0.045 * sc), 0.025 * sc);
  rgb = mix(rgb, c2, fillw(dBevel, 0.2) * (0.35 + 0.55 * pool));

  // Darken gently right where the cloth spool rests on the wood.
  rgb *= (1.0 - shadowMask);

  float body = fill(dPlank);
  float glowA = soft * 0.22 * pool * halo(max(dPlank, 0.0), 0.16);
  float a = max(body, glowA);
  vec3 outCol = body > 0.01 ? inked(rgb, dPlank) : mix(c1, c2, 0.5);
  return vec4(outCol, a);
}`,
});

/** Single overhead dressing-room pendant lamp shade and downward warm light cone over the bench. */
export const dressingLampPool = defineShape({
  name: 'dressing-lamp-pool',
  about: 'A single overhead dressing-room pendant lamp shade casting a warm cone of light down onto the bench.',
  params: { spread: 0.85, sheen: 0.72, close: 1.0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  float sc = clamp(p_close, 0.0, 1.08);
  if (sc < 0.04) return vec4(0.0);

  // Small classic industrial pendant lamp shade near the top (y = 0.64).
  vec2 lp = uv - vec2(0.0, 0.62 * sc);
  float shadeW = mix(0.14, 0.34, clamp((0.12 * sc - lp.y) / max(0.24 * sc, 0.05), 0.0, 1.0)) * sc;
  float dShade = max(abs(lp.x) - shadeW, abs(lp.y) - 0.11 * sc);
  // Thin cord above shade.
  float dCord = max(abs(lp.x) - max(0.024 * sc, PIXEL * 0.65), max(lp.y - 0.26 * sc, 0.08 * sc - lp.y));
  // Bright glowing bulb peeking just below the rim of the shade.
  float dBulb = length(lp - vec2(0.0, -0.11 * sc)) - 0.11 * sc;

  float dFixture = min(dShade, dCord);
  float shadeCov = fillw(dFixture, 0.22);
  float bulbCov = fillw(dBulb, 0.2);

  // Downward conical light wash spreading toward the wooden bench below.
  float coneT = clamp((0.52 * sc - uv.y) / max(1.36 * sc, 0.1), 0.0, 1.0);
  float coneHalf = mix(0.22, 0.52 + 0.26 * clamp(p_spread, 0.3, 1.45), coneT) * sc;
  float belowLamp = smoothstep(0.56 * sc, 0.44 * sc, uv.y) * smoothstep(-0.88 * sc, -0.58 * sc, uv.y);

  if (soft > 0.2) {
    float coneFall = smoothstep(coneHalf * 1.18, coneHalf * 0.22, abs(uv.x)) * belowLamp;
    float beamA = coneFall * (0.28 + 0.24 * clamp(p_sheen, 0.0, 1.3)) * (1.0 - 0.35 * coneT);
    float bulbHalo = 0.58 * halo(max(dBulb, 0.0), 0.28 * sc);
    float a = max(max(shadeCov, bulbCov), max(beamA, bulbHalo)) * (1.0 - smoothstep(0.86, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));
    vec3 beamCol = mix(c1, c0, 0.58 + 0.32 * (1.0 - coneT));
    vec3 shadeCol = mix(c2, c1, smoothstep(-0.1, 0.12, lp.y) * 0.4 + 0.2);
    vec3 rgb = bulbCov > 0.01 ? c0 : (shadeCov > 0.01 ? shadeCol : beamCol);
    return vec4(rgb, a);
  }

  // Flat themes (toon/pixel): crisp solid pendant shade + glowing bulb + 3 short comic lamp-ray fans directly below the bulb.
  float raySpan = 0.24 + 0.18 * clamp(p_spread, 0.3, 1.45);
  vec2 rp = uv - vec2(0.0, 0.48 * sc);
  float rDist = length(rp);
  float rAng = atan(rp.x, -rp.y);
  // Three crisp angled rays (-0.52 rad, 0 rad, +0.52 rad) fanning downward cleanly above the spool.
  float dAngL = abs(rAng + 0.52) * max(rDist, 0.05);
  float dAngC = abs(rAng) * max(rDist, 0.05);
  float dAngR = abs(rAng - 0.52) * max(rDist, 0.05);
  float rayW = max(0.022 * sc, PIXEL * 0.75);
  float dRayL = max(dAngL - rayW, max(rDist - (0.14 + raySpan) * sc, 0.12 * sc - rDist));
  float dRayC = max(dAngC - rayW, max(rDist - (0.10 + raySpan * 0.85) * sc, 0.12 * sc - rDist));
  float dRayR = max(dAngR - rayW, max(rDist - (0.14 + raySpan) * sc, 0.12 * sc - rDist));
  float rayCov = max(fillw(dRayL, 0.2), max(fillw(dRayC, 0.2), fillw(dRayR, 0.2))) * step(0.15, p_spread);

  float a = max(max(shadeCov, bulbCov), rayCov);
  vec3 shadeCol = inked(mix(c2, c1, 0.35), dFixture);
  vec3 bulbCol = inked(c0, dBulb);
  vec3 rgb = shadeCov > 0.01 ? shadeCol : (bulbCov > 0.01 ? bulbCol : c0);
  return vec4(rgb, a);
}`,
});
