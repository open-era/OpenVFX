// Shapes for ambient.pepper-mill-crank (Walnut pepper mill grain gloss):
// 1. windowLightShaft: warm angled kitchen window light beam gliding softly behind the counter & mill.
// 2. wornWoodCounter: chunky bevelled worn timber counter plank anchored cleanly at its top surface.
// 3. turnedWalnutMill: lathe-turned walnut pepper mill with dark wood-grain figure, brass finial/crank & glossy lacquer sweep.
//
// All periodic motion uses integer cycles over U (0..1) so sustained loops close seamlessly with zero seam jump.
import { defineShape } from '../core/define.ts';

/**
 * Gentle angled window light shaft behind the turned pepper mill, subtly breathing and swaying with the light sweep.
 * c0 = sunlit shaft core (accent), c1 = warm ambient air wash (primary), c2 = soft outer rim tint (secondary).
 */
export const windowLightShaft = defineShape({
  name: 'window-light-shaft',
  about:
    'A soft diagonal kitchen window light shaft that glides subtly behind the counter and pepper mill.',
  params: {
    /** Integer light-sweep cycles per period (1..4). */
    sweeps: 2,
    /** Shaft brightness & presence multiplier. */
    strength: 1,
    /** Opening/closing envelope 0..1. */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
    /** 1 for reduced-motion calm beam, 0 for gently swaying sweep. */
    calm: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.02) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float motion = 1.0 - clamp(p_calm, 0.0, 1.0);
  float sweeps = max(1.0, floor(p_sweeps + 0.5));
  float str = clamp(p_strength, 0.2, 2.0);

  // Smooth horizontal glide synced with the lacquer light sweep on the pepper mill!
  float phase = sin(U * sweeps * TURN * motion);
  float shift = phase * 0.22;

  // Angled window beam slanting down-left to lower-right across the kitchen counter.
  float slant = (uv.x - shift) - uv.y * 0.36;
  float edgeGuard = (1.0 - smoothstep(0.66, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.68, 0.96, abs(uv.y)));

  // Soft dual window-pane sunbeams in soft themes.
  float beamA = exp(-pow(abs((slant + 0.14) * 3.2), 2.0));
  float beamB = exp(-pow(abs((slant - 0.24) * 4.4), 2.0)) * 0.68;
  float vertFade = smoothstep(-0.88, -0.20, uv.y) * (1.0 - smoothstep(0.35, 0.92, uv.y));
  float softVal = (beamA + beamB) * vertFade * edgeGuard;

  vec3 softRgb = mix(c2, c1, clamp(0.45 + 0.45 * beamA, 0.0, 1.0));
  softRgb = mix(softRgb, c0, clamp(0.35 + 0.60 * (beamA * 0.8 + beamB * 0.5), 0.0, 0.95));
  float softAlpha = softVal * clamp(0.28 + 0.24 * str, 0.14, 0.68) * smoothstep(0.02, 0.16, open);

  // Flat/cel themes: three slender, delicate diagonal window-light ray streaks (never heavy dark-outlined boards!).
  float rayW = (0.046 + 0.022 * str) * open;
  float dRay1 = max(abs(slant + 0.26) - rayW * 0.72, abs(uv.y - 0.04) - 0.56 * open);
  float dRay2 = max(abs(slant + 0.04) - rayW, abs(uv.y - 0.08) - 0.64 * open);
  float dRay3 = max(abs(slant - 0.24) - rayW * 0.62, abs(uv.y + 0.02) - 0.50 * open);
  float dFlat = min(dRay1, min(dRay2, dRay3));
  float flatMask = fillw(dFlat, 0.16) * smoothstep(0.02, 0.14, open);
  vec3 flatRgb = mix(c1, c0, clamp(fillw(dRay2, 0.14) * 0.82 + fillw(dRay3, 0.14) * 0.55, 0.0, 1.0));

  vec3 finalRgb = mix(softRgb, flatRgb, S);
  float finalAlpha = mix(softAlpha, flatMask, S);
  return vec4(finalRgb, clamp(finalAlpha, 0.0, 1.0));
}
`,
});

/**
 * Chunky bevelled worn wooden kitchen counter slab beneath the pepper mill, anchored at its top surface.
 * c0 = dark worn timber counter (secondary), c1 = lighter wood figure & bevel edge (primary), c2 = passing light sheen (accent).
 */
export const wornWoodCounter = defineShape({
  name: 'worn-wood-counter',
  about:
    'A chunky bevelled worn wooden kitchen counter plinth with dark plank grain lines and a slow passing light sheen.',
  params: {
    /** Integer light-sweep cycles per period (1..4). */
    sweeps: 2,
    /** Wood grain contrast multiplier. */
    grain: 1,
    /** Lacquer sheen strength across the counter top. */
    sheen: 1,
    /** Opening/closing envelope 0..1. */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
    /** 1 for reduced-motion calm counter, 0 for gliding sheen. */
    calm: 0,
  },
  thin: '',
  glsl: `
float wcBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.025) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float motion = 1.0 - clamp(p_calm, 0.0, 1.0);
  float sweeps = max(1.0, floor(p_sweeps + 0.5));
  float gDepth = clamp(p_grain, 0.2, 2.0);
  float sh = clamp(p_sheen, 0.2, 2.0);

  // Anchor vertical scaling cleanly at the top counter surface (uv.y = +0.36) so the mill foot stays seated at all times!
  float invOpen = 1.0 / max(open, 0.05);
  vec2 q = vec2(uv.x / mix(0.35, 1.0, open), (uv.y - 0.36) * invOpen + 0.36);

  // Chunky butcher-block counter surface: top face q.y in [+0.04, +0.36], thick front timber apron q.y in [-0.46, +0.04].
  float dSlab = wcBox(vec2(q.x, q.y + 0.05), vec2(0.84, 0.41), 0.055);
  float dUv = dSlab * open;
  if (dUv > 0.20) return vec4(0.0);

  float mask = fill(dUv) * smoothstep(0.025, 0.14, open);

  // Horizontal worn wood-grain streaks & butcher-block plank seam along the timber.
  float grainWave = sin(q.y * 24.0 + sin(q.x * 5.2 + 0.7) * 1.6);
  float darkStreak = smoothstep(0.10, 0.72, grainWave) * clamp(0.45 + 0.42 * gDepth, 0.2, 1.0);
  float isTopFace = smoothstep(-0.02, 0.08, q.y);
  float bevelLip = (1.0 - smoothstep(0.0, 0.065, abs(q.y - 0.04)));

  // Passing light sweep synced with the turned walnut pepper mill above it!
  float sweepX = motion > 0.5 ? sin(U * sweeps * TURN) * 0.76 : 0.12;
  float lightSpot = exp(-pow(abs((q.x - sweepX) * 2.3), 2.0)) * isTopFace * clamp(0.42 + 0.42 * sh, 0.2, 1.0);
  float millShadow = exp(-pow(abs(q.x * 3.4), 2.0)) * smoothstep(-0.04, 0.32, q.y) * 0.45;

  vec3 col = mix(c0, c1, clamp(0.22 + 0.52 * isTopFace - 0.34 * darkStreak - millShadow * 0.38, 0.0, 0.90));
  col = mix(col, c2, clamp(lightSpot * 0.84 + bevelLip * 0.42, 0.0, 0.95));

  vec3 flatCol = inked(col, dUv * 1.25);
  vec3 finalRgb = mix(col, flatCol, S);
  return vec4(finalRgb, clamp(mask, 0.0, 1.0));
}
`,
});

/**
 * Lathe-turned walnut pepper mill with flowing dark wood-grain figure, brass collar & crank cap, and a slow glossy lacquer light sweep.
 * c0 = rich illuminated walnut wood figure (primary), c1 = dark heartwood grain bands & shaded cylinder side (secondary), c2 = glossy lacquer sweep & brass finial glint (accent).
 */
export const turnedWalnutMill = defineShape({
  name: 'turned-walnut-mill',
  about:
    'A lathe-turned walnut pepper mill with organic dark wood-grain bands, brass finial nut, crank arm, and a slow glossy light sweep that brightens and dims the wood figure.',
  params: {
    /** Glossy lacquer sheen strength. */
    sheen: 1,
    /** Dark wood-grain band contrast depth. */
    grain: 1,
    /** Integer light sweeps per period (1..4). */
    sweeps: 2,
    /** Number of dark wood-grain figure bands across the barrel (3..8). */
    bands: 5,
    /** Opening/closing envelope 0..1. */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
    /** 1 for reduced-motion calm sheen, 0 for gliding light sweep. */
    calm: 0,
  },
  thin: '',
  glsl: `
float pmBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Smooth classic lathe-turned pepper mill half-width profile for y in [-0.72, +0.62].
float millRadiusAt(float y) {
  float foot = 0.31 * exp(-pow(abs((y + 0.66) * 8.0), 2.0));
  float belly = 0.28 * exp(-pow(abs((y + 0.30) * 3.4), 2.0));
  float waist = -0.105 * exp(-pow(abs((y - 0.14) * 5.2), 2.0));
  float head = 0.255 * exp(-pow(abs((y - 0.44) * 5.6), 2.0));
  float taper = (1.0 - smoothstep(0.54, 0.64, y));
  return clamp((0.15 + foot + belly + waist + head) * taper, 0.04, 0.42);
}

vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.025) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float motion = 1.0 - clamp(p_calm, 0.0, 1.0);
  float sh = clamp(p_sheen, 0.2, 2.0);
  float gDepth = clamp(p_grain, 0.2, 2.0);
  float sweeps = max(1.0, floor(p_sweeps + 0.5));
  float nBands = clamp(floor(p_bands + 0.5), 3.0, 8.0);

  // Uniform scale anchored cleanly at the mill's flat foot (uv.y = -0.72) so it rests solidly on the counter as it opens/closes!
  float invOpen = 1.0 / max(open, 0.05);
  vec2 q = vec2(uv.x * invOpen, (uv.y + 0.72) * invOpen - 0.72);

  float rProf = millRadiusAt(q.y);
  float dSide = abs(q.x) - rProf;
  float dVert = max(-0.72 - q.y, q.y - 0.62);
  float dBody = max(dSide, dVert);

  float dFinial = length(vec2(q.x * 1.15, (q.y - 0.675) * 1.15)) - 0.072;
  float dCrankArm = pmBox(vec2(q.x - 0.16, q.y - 0.67), vec2(0.16, 0.028), 0.012);
  float dCrankKnob = pmBox(vec2(q.x - 0.30, q.y - 0.73), vec2(0.044, 0.075), 0.022);

  float dAll = min(min(dBody, dFinial), min(dCrankArm, dCrankKnob));
  float dUv = dAll * open;
  if (dUv > 0.22) return vec4(0.0);

  float mask = fillw(dUv, 0.15) * smoothstep(0.025, 0.14, open);

  float nx = clamp(q.x / max(rProf, 0.04), -1.0, 1.0);
  float nz = sqrt(max(0.0, 1.0 - nx * nx));

  // ---- Organic dark walnut wood-grain figure bands!
  float cathedral = length(vec2((nx - 0.12) * 1.65, (q.y + 0.24) * 0.92 + 0.14 * sin(nx * 3.2)));
  float woodWave = sin(cathedral * nBands * 4.4 + sin(q.y * 7.5 + nx * 2.4) * 0.9);
  float darkBand = smoothstep(-0.15, 0.55, woodWave);
  float figureLight = 1.0 - darkBand;

  float neckGroove = (1.0 - smoothstep(0.005, 0.032, abs(q.y - 0.26))) * step(dBody, 0.01);
  float baseGroove = (1.0 - smoothstep(0.005, 0.028, abs(q.y + 0.56))) * step(dBody, 0.01);

  // ---- Slow glossy light sweep crossing the lacquer (brightens and dims the figure of the wood with it!)
  float sweepCenter = motion > 0.5 ? sin(U * sweeps * TURN) * 0.88 : 0.18;
  float sweepDist = abs(nx - (sweepCenter + q.y * 0.18));
  float sweepWide = exp(-pow(sweepDist * 2.1, 2.0));
  float sweepGloss = exp(-pow(sweepDist * 5.8, 2.0)) * clamp(0.45 + 0.45 * sh, 0.2, 1.15);
  float woodLuma = clamp(0.28 + 0.52 * nz + 0.45 * sweepWide * (0.55 + 0.45 * sh), 0.15, 1.0);

  float brassMask = max(fillw(dFinial * open, 0.14), max(fillw(dCrankArm * open, 0.14), fillw(dCrankKnob * open, 0.14)));
  float capGlint = brassMask * exp(-pow(abs((q.x - sweepCenter * 0.35) * 4.0), 2.0)) * (0.55 + 0.45 * sh);

  float grainBlend = clamp(figureLight * woodLuma * mix(1.0, 0.72, clamp((gDepth - 1.0) * 0.5, 0.0, 0.5)) + (1.0 - clamp(gDepth * 0.75, 0.18, 0.95)) * 0.42, 0.0, 1.0);
  float bandDarken = darkBand * clamp(0.35 + 0.45 * gDepth, 0.2, 0.92);
  vec3 woodCol = mix(c1, c0, clamp(grainBlend * (1.0 - bandDarken * 0.65), 0.0, 0.96));
  woodCol = mix(woodCol, c1, clamp((neckGroove + baseGroove) * 0.78, 0.0, 0.85));

  float flatGloss = smoothstep(0.35, 0.55, sweepGloss);
  float glossAmt = mix(sweepGloss, flatGloss * clamp(0.65 + 0.30 * sh, 0.4, 0.96), S);
  woodCol = mix(woodCol, c2, clamp(glossAmt * 0.88 + sweepWide * figureLight * 0.28 * sh, 0.0, 0.96));

  vec3 brassCol = mix(c0, c2, clamp(0.48 + capGlint * 0.52, 0.0, 0.98));
  vec3 col = mix(woodCol, brassCol, brassMask);

  float edgeGuard = (1.0 - smoothstep(0.72, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.74, 0.96, abs(uv.y)));
  float softHalo = (1.0 - S) * EDGE * 0.32 * sh * (0.45 + 0.55 * sweepWide) * halo(max(dUv, 0.0), 0.12) * edgeGuard * open;

  vec3 flatCol = inked(col, dUv * 1.25);
  vec3 finalRgb = mix(mix(c2, col, clamp(mask * 1.1, 0.0, 1.0)), flatCol, S);
  float finalAlpha = mix(max(mask, softHalo), mask, S);

  return vec4(finalRgb, clamp(finalAlpha, 0.0, 1.0));
}
`,
});
