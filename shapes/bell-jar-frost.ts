// Frost creeping up a glass bell jar and spreading as rime on the floor around its foot.
// Both shapes share the same creeping-front logic: a pale crystalline frost body with a jagged, bright
// advancing edge and branching ice veins, animate `spread` 0..1 to creep and `melt` 0..1 to recede.
import { defineShape } from '../core/define.ts';

export const bellJarFrost = defineShape({
  name: 'bell-jar-frost',
  about:
    'Frost creeping up the glass of a bell jar from its bottom rim: a pale crystalline rime body with a jagged ' +
    'advancing front, bright icy rim and climbing fern-like ice veins (c0 frost body, c1 bright crystals and front, ' +
    'c2 deep crystal shade). Animate spread 0..1 to creep upward, then melt 0..1 to melt back down.',
  params: {
    /** How far the frost has crept up the glass, 0..1. */
    spread: 0,
    /** How far the frost has melted away, 0..1. */
    melt: 0,
    /** Number of main frost crystal stems climbing the glass; rounded to an integer. */
    branches: 6,
    /** Density of the side twigs branching off the main stems. */
    twigs: 1,
    /** Weight of the frost pattern and its lines. */
    weight: 1,
    /** Brightness of the advancing icy front rim, 0..1. */
    front: 1,
    /** Per-play angle offset, 0..1. */
    phase: 0,
    /** 1 for flat themes with no see-through paint; 0 for soft glowing frost. */
    solid: 0,
  },
  glsl: `
// Glass bell jar outer profile, bottom rim (0.19) to knob top (1.425), slightly inset by the caller.
float jjRadius(float y) {
  if (y < 0.19 || y > 1.425) return 0.0;
  if (y < 0.235) return mix(0.440, 0.455, (y - 0.190) / 0.045);
  if (y < 0.420) return mix(0.455, 0.475, (y - 0.235) / 0.185);
  if (y < 0.680) return mix(0.475, 0.482, (y - 0.420) / 0.260);
  if (y < 0.900) return mix(0.482, 0.475, (y - 0.680) / 0.220);
  if (y < 1.000) return mix(0.475, 0.445, (y - 0.900) / 0.100);
  if (y < 1.090) return mix(0.445, 0.385, (y - 1.000) / 0.090);
  if (y < 1.160) return mix(0.385, 0.295, (y - 1.090) / 0.070);
  if (y < 1.215) return mix(0.295, 0.185, (y - 1.160) / 0.055);
  if (y < 1.245) return mix(0.185, 0.105, (y - 1.215) / 0.030);
  if (y < 1.265) return mix(0.105, 0.055, (y - 1.245) / 0.020);
  if (y < 1.300) return mix(0.055, 0.048, (y - 1.265) / 0.035);
  if (y < 1.335) return mix(0.048, 0.082, (y - 1.300) / 0.035);
  if (y < 1.365) return mix(0.082, 0.090, (y - 1.335) / 0.030);
  if (y < 1.395) return mix(0.090, 0.072, (y - 1.365) / 0.030);
  if (y < 1.415) return mix(0.072, 0.035, (y - 1.395) / 0.020);
  return mix(0.035, 0.0, (y - 1.415) / 0.010);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float grow = clamp(p_spread, 0.0, 1.0) * (1.0 - clamp(p_melt, 0.0, 1.0));
  if (grow <= 0.002) return vec4(0.0);

  // Quad half-size 0.76 units centred at height 0.72: map uv to jar coordinates.
  float X = uv.x * 0.76;
  float Y = 0.72 + uv.y * 0.76;
  float rIn = jjRadius(Y) - 0.008;
  float insideD = abs(X) - rIn;
  if (insideD > 0.02 || rIn <= 0.0) return vec4(0.0);
  float inside = fillw(insideD, 0.5);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv))) * 0.76;

  float seedMix = fract(PLAY * 17.31 + p_phase * 5.17);
  vec2 nOff = vec2(seedMix * 13.7, fract(seedMix * 3.9) * 21.3);

  // Advancing front height in jar units.
  float baseY = mix(0.195, 1.445, grow);
  float nCoarse = vnoise(vec2(X * 4.2, Y * 1.9) + nOff);
  float nFine = vnoise(vec2(X * 10.5, Y * 4.2) + nOff * 1.6);

  // Climbing crystal stems, each with its own leading tip.
  float D = 5.0 + 2.3 * floor(p_branches + 0.5);
  float sxw = X * D + 0.26 * sin(Y * 7.5 + nOff.x * 6.0) + 0.10 * sin(Y * 18.0 + nOff.y * 3.0);
  float sId = floor(sxw + 0.5);
  float sF = fract(sxw + 0.5) - 0.5;
  float sRnd = hash21(vec2(mod(sId, 37.0) + 1.7, seedMix * 11.3));
  float xOff = sF / D;
  float dStem = abs(xOff);
  float lead = 0.17 * (0.30 + 0.85 * sRnd) * (1.0 - smoothstep(0.0, 0.11, dStem));
  float jag = (nCoarse - 0.5) * 0.17 + (nFine - 0.5) * 0.06 + lead;
  float yFront = baseY + jag;
  float dMask = Y - yFront;
  float cover = fillw(dMask, 0.45) * inside;

  // Frost body with ice grain and evaporation holes while melting.
  float grain = 0.55 * vnoise(vec2(X * 21.0, Y * 21.0) + nOff) + 0.45 * vnoise(vec2(X * 43.0, Y * 43.0) - nOff * 1.3);
  float rim = 1.0 - smoothstep(0.0, 0.065, yFront - Y);
  float meltN = vnoise(vec2(X * 8.0, Y * 6.0) + nOff * 2.3);
  float holeS = smoothstep(0.55, 0.92, meltN * 0.55 + p_melt * 0.75) * step(0.002, p_melt);
  float holes = mix(holeS, step(0.5, holeS), S);
  cover *= 1.0 - holes;

  // Ice veins: main climbing stems and slanted side twigs, strongest inside the frosted area.
  float liveMask = smoothstep(yFront + 0.006, yFront - 0.045, Y) * (1.0 - holes);
  float mainW = max(0.0105 * p_weight * (1.15 - 0.38 * (Y - 0.19) / 1.23) * (1.0 + 0.7 * S), mix(0.0028, 0.85 * px, S));
  float stemLine = stroke(dStem, mainW) * liveMask * step(0.18, sRnd);
  float twigFreq = 5.5 + 4.5 * p_twigs;
  float sTw = (Y * 1.12 - abs(xOff) * 2.6) * twigFreq + sRnd * 7.0;
  float dTwig = abs(fract(sTw) - 0.5) / (twigFreq * 1.35);
  float reach = 0.040 + 0.055 * sRnd;
  float onTwig = smoothstep(reach + 0.006, reach - 0.014, abs(xOff)) * smoothstep(0.215, 0.295, Y) * step(0.12, p_twigs);
  float twigW = max(0.0068 * p_weight * (1.0 + 0.6 * S), mix(0.0022, 0.7 * px, S));
  float twigLine = stroke(dTwig, twigW) * onTwig * liveMask * step(0.22, sRnd);
  float vein = clamp(max(stemLine, twigLine), 0.0, 1.0);

  // Colour: deep c2 frost interior, pale c0 rime, bright c1 crystals, veins and advancing front.
  float polish = clamp(p_weight - 0.3, 0.0, 1.2);
  vec3 crystal = mix(c1, c0, mix(0.20, 0.12, S));
  vec3 col = mix(c2, c0, clamp(0.28 + 0.30 * grain + 0.20 * rim, 0.0, 1.0));
  col = mix(col, crystal, clamp(0.16 * grain + 0.48 * vein + 0.58 * rim * p_front + 0.10 * polish, 0.0, 1.0));
  col = mix(col, c1, mix(0.12, 0.10, S) * (0.6 + 0.4 * grain));

  float dOuter = max(dMask, insideD);
  if (S > 0.5) return vec4(inked(col, dOuter), cover);

  float softA = cover * clamp((0.34 + 0.26 * rim * p_front + 0.16 * grain + 0.30 * vein) * p_weight, 0.0, 0.84);
  float glow = EDGE * 0.30 * halo(max(dMask, 0.0), 0.075) * inside * p_front;
  return vec4(col, clamp(max(softA, glow), 0.0, 1.0));
}`,
});

export const groundFrost = defineShape({
  name: 'ground-frost',
  about:
    'Rime creeping outward over the floor from around the foot of an object: a pale frosted patch with a jagged ' +
    'crystalline front, bright icy rim and radial ice veins (c0 frost body, c1 bright crystals and front, c2 deep ' +
    'crystal shade). Animate spread 0..1 to creep outward and melt 0..1 to recede.',
  params: {
    /** How far the rime has crept outward, 0..1. */
    spread: 0,
    /** How far the rime has melted away, 0..1. */
    melt: 0,
    /** Number of main radial frost stems; rounded to an integer. */
    branches: 8,
    /** Density of the side twigs branching off each main stem. */
    twigs: 1,
    /** Weight of the frost lines. */
    weight: 1,
    /** Brightness of the advancing icy front rim, 0..1. */
    front: 1,
    /** Per-play angle offset, 0..1. */
    phase: 0,
    /** 1 for flat themes with no see-through paint; 0 for soft glowing frost. */
    solid: 0,
    /** Radius of the foot of the object in uv units: the frost starts creeping outward from here. */
    inner: 0.46,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float grow = clamp(p_spread, 0.0, 1.0) * (1.0 - clamp(p_melt, 0.0, 1.0));
  if (grow <= 0.002) return vec4(0.0);
  const float TURN = 6.2831853;
  float r = length(uv);
  if (r > 1.0) return vec4(0.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float sSeed = fract(PLAY * 13.71 + p_phase * 7.13);
  vec2 nOff = vec2(sSeed * 19.3, fract(sSeed * 5.7) * 23.1);
  float nCoarse = vnoise(uv * 3.4 + nOff);
  float nFine = vnoise(uv * 9.5 + nOff * 1.4);

  // Polar sectors for the main radial frost stems.
  float N = max(3.0, floor(p_branches + 0.5));
  float ang = atan(uv.y, uv.x);
  float secF = (ang / TURN + 0.5 + p_phase) * N;
  float sec = mod(floor(secF), N);
  float secRand = hash21(vec2(sec * 2.31 + 0.7, sSeed * 11.3));
  float uAng = (fract(secF) - 0.5) * (TURN / N);
  float xPerp = r * uAng;
  float kink = (vnoise(uv * 7.0 + nOff + 3.1) - 0.5) * 0.055 * smoothstep(0.3, 0.55, r);
  float stemX = xPerp + kink;
  float dMain = abs(stemX);

  // Jagged crystalline perimeter with leading stem tips.
  float tipLead = 0.085 * (0.30 + 0.85 * secRand) * (1.0 - smoothstep(0.0, 0.11, dMain));
  float baseR = clamp(p_inner, 0.05, 0.9);
  float liveR = mix(baseR, 0.80, grow);
  float frontR = liveR + (nCoarse - 0.5) * 0.15 + (nFine - 0.5) * 0.05 + tipLead;
  float dMask = r - frontR;
  float cover = fillw(dMask, 0.5);
  if (cover <= 0.0) return vec4(0.0);

  // Melting holes while thawing.
  float meltN = vnoise(uv * 5.5 + nOff * 2.3);
  float holeS = smoothstep(0.55, 0.92, meltN * 0.55 + p_melt * 0.75) * step(0.002, p_melt);
  float holes = mix(holeS, step(0.5, holeS), S);
  cover *= 1.0 - holes;

  float grain = 0.55 * vnoise(uv * 17.0 + nOff) + 0.45 * vnoise(uv * 36.0 - nOff * 1.3);
  float rim = 1.0 - smoothstep(0.0, 0.065, frontR - r);
  float liveMask = smoothstep(frontR + 0.006, frontR - 0.04, r) * (1.0 - holes) * smoothstep(baseR * 0.7, baseR * 1.05, r);

  // Main radial stems and slanted side twigs.
  float mainW = max(0.011 * p_weight * (1.1 - 0.35 * r) * (1.0 + 0.7 * S), mix(0.0028, 0.85 * px, S));
  float stemLine = stroke(dMain, mainW) * liveMask * step(0.15, secRand);
  float twigFreq = 5.5 + 4.0 * p_twigs;
  float sTw = (r * 1.15 - abs(stemX) * 2.2) * twigFreq + secRand * 7.0;
  float dTwig = abs(fract(sTw) - 0.5) / (twigFreq * 1.35);
  float twigReach = min(r * (TURN / (N * 2.0)) * 0.96, 0.06 + 0.08 * secRand);
  float onTwig = smoothstep(twigReach + 0.006, twigReach - 0.02, abs(stemX)) * smoothstep(baseR + 0.04, baseR + 0.14, r) * step(0.12, p_twigs);
  float twigW = max(0.0068 * p_weight * (1.0 + 0.6 * S), mix(0.0022, 0.7 * px, S));
  float twigLine = stroke(dTwig, twigW) * onTwig * liveMask * step(0.22, secRand);
  float vein = clamp(max(stemLine, twigLine), 0.0, 1.0);

  float polish = clamp(p_weight - 0.3, 0.0, 1.2);
  vec3 crystal = mix(c1, c0, mix(0.20, 0.12, S));
  vec3 col = mix(c2, c0, clamp(0.28 + 0.30 * grain + 0.20 * rim, 0.0, 1.0));
  col = mix(col, crystal, clamp(0.16 * grain + 0.48 * vein + 0.58 * rim * p_front + 0.10 * polish, 0.0, 1.0));
  col = mix(col, c1, mix(0.12, 0.10, S) * (0.6 + 0.4 * grain));

  if (S > 0.5) return vec4(inked(col, dMask), cover);

  float softA = cover * clamp((0.38 + 0.26 * rim * p_front + 0.10 * grain + 0.28 * vein) * p_weight, 0.0, 0.84);
  float glow = EDGE * 0.26 * halo(max(dMask, 0.0), 0.07) * p_front * (1.0 - smoothstep(0.9, 1.0, r));
  return vec4(col, clamp(max(softA, glow), 0.0, 1.0));
}`,
});
