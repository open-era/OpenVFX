import { defineShape } from '../core/define.ts';

/**
 * Wide, low-slung backlit horizon/wave crest sitting flush on the waterline (uv.y = 0) with a blazing
 * luminous rim-light contour hugging its entire upper silhouette edge.
 * Centered at pos [0, 0] with waterline at uv.y = 0 so intro/close scaling never detaches from the water.
 * c0: deep backlit crest silhouette (secondary),
 * c1: bold luminous amber rim band (primary),
 * c2: molten specular rim highlight & travelling light crest (core / primary).
 */
export const amberRimCrest = defineShape({
  name: 'amber-rim-crest',
  about: 'A wide low-slung backlit horizon ridge with a bright glowing rim-light contour tracing its upper edge above a waterline.',
  params: {
    thickness: 1.0,
    arch: 0.72,
    phase: 0.0,
    pulse: 0.75,
    glow: 0.9,
  },
  glsl: `vec4 shape(vec2 uv) {
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float thick = clamp(p_thickness, 0.4, 2.0);
  float archH = clamp(p_arch, 0.3, 1.25);
  float pulseAmt = clamp(p_pulse, 0.0, 1.6);
  float seedOff = PLAY * 6.2831853;

  // Waterline at uv.y = 0.0; wide panoramic coastline / ocean swell spanning uv.x in [-0.88, +0.88].
  float xSpan = 0.88;
  float xNorm = clamp(uv.x / xSpan, -1.0, 1.0);
  float env = pow(max(0.0, 1.0 - xNorm * xNorm), 0.55);

  // Broad, rolling organic horizon ridge (two gentle coastal swells, low-slung so it never reads as a steep tent/triangle).
  float swellA = 0.76 * exp(-pow(abs((xNorm + 0.20) * 1.45), 2.0));
  float swellB = 0.64 * exp(-pow(abs((xNorm - 0.34) * 1.65), 2.0));
  float swellC = 0.32 * exp(-pow(abs((xNorm + 0.62) * 2.2), 2.0));
  float contour = 0.032 * sin(xNorm * 6.2831853 + seedOff * 0.45) * env;
  float crestH = (0.11 + 0.30 * archH) * env * (0.36 + 0.64 * max(max(swellA, swellB), swellC)) + contour;
  crestH = max(0.0, crestH);

  // Smooth signed distance to the dark backlit horizon silhouette sitting flush on uv.y = 0.
  float dTop = uv.y - crestH;
  float dBot = -uv.y;
  float dSide = abs(uv.x) - xSpan;
  float dBody = max(max(dTop, dBot), dSide);

  // Generous luminous rim-light band hugging the entire upper edge, bold enough to read in neon, toon and pixel.
  float crownW = pow(env, 0.28);
  float minPx = max(PIXEL * 1.8, 0.040);
  float rimW = max(minPx, (0.078 + 0.072 * thick) * (0.50 + 0.50 * crownW));
  float coreW = max(PIXEL * 1.35, rimW * 0.56);

  // Vivid travelling light crest gliding seamlessly across the rim contour (period 1 in p_phase).
  float sweepArg = xNorm * 3.1415926 - p_phase * 6.2831853;
  float travelWave = 0.5 + 0.5 * cos(sweepArg);
  float glintCrest = pow(travelWave, 3.0);
  float rimBoost = 1.0 + 0.55 * pulseAmt * glintCrest;

  // Rim band sits right on the top silhouette contour, slightly flaring where the travelling glint passes.
  float localRimW = rimW * (1.0 + 0.24 * pulseAmt * glintCrest);
  float localCoreW = coreW * (1.0 + 0.28 * pulseAmt * glintCrest);
  float rimBandD = max(abs(dTop + localRimW * 0.10) - localRimW * 0.54, max(dBot - 0.025, dSide + 0.01));
  float rimCoreD = max(abs(dTop - localCoreW * 0.04) - localCoreW * 0.48, max(dBot - 0.01, dSide + 0.03));

  // Subtle reflected amber bounce kissing the bottom edge where the silhouette meets the bright waterline.
  float baseBounce = fillw(abs(uv.y - 0.028) - 0.024, 0.14) * fillw(dBody, 0.16) * (0.35 + 0.65 * crownW);

  float bodyMask = fillw(dBody, 0.20);
  float rimMask = fillw(rimBandD, 0.16);
  float coreMask = fillw(rimCoreD, 0.13);

  // High-contrast backlit silhouette: keep interior purely deep c0 (secondary) so the glowing rim pops dramatically.
  float rimBleed = smoothstep(-localRimW * 1.15, 0.0, dTop) * bodyMask;
  vec3 col = mix(c0, c1, clamp(rimBleed * 0.22 + baseBounce * 0.42, 0.0, 1.0));
  col = mix(col, c1, rimMask * 0.96);
  col = mix(col, c2, clamp(coreMask * (0.82 + 0.18 * glintCrest), 0.0, 1.0));

  // Crisp outer ink on the silhouette base & sides, keeping the blazing upper rim highlight bright and un-muddied.
  float dOuter = min(dBody, rimBandD);
  vec3 inkedCol = inked(col, dOuter);
  col = mix(inkedCol, mix(c1, c2, coreMask), clamp(coreMask * 0.78 + rimMask * 0.25, 0.0, 1.0));

  float aSolid = max(bodyMask, rimMask);
  // Soft themes spill a radiant golden rim aura upward off the contour.
  float upperMask = smoothstep(-0.02, 0.04, uv.y) * (1.0 - smoothstep(0.72, 0.96, abs(uv.x)));
  float rimGlow = softMix * p_glow * 0.84 * rimBoost * halo(max(rimBandD, 0.0), 0.18 + 0.07 * thick) * upperMask;
  float a = max(aSolid, rimGlow);
  vec3 haloCol = mix(c1, c2, 0.40 + 0.38 * glintCrest);
  vec3 outCol = mix(haloCol, col, clamp(aSolid / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/**
 * Wide, horizontal perspective water sheet hanging flush beneath the waterline (uv.y = 0).
 * Keeps a wide panoramic horizontal footprint (NOT a pointed triangle/bowl) broken into staggered
 * undulating wave-bands, carrying a shimmering tapered column of reflected amber rim light down the centre.
 * c0: shaded water plane & wave troughs (secondary),
 * c1: luminous reflected rim-light bars (primary),
 * c2: molten waterline seam & sparkling specular wave crests (accent).
 */
export const amberRimWater = defineShape({
  name: 'amber-rim-water',
  about: 'A wide horizontal rippling water plane with shimmering broken bars of reflected rim light beneath a waterline.',
  params: {
    phase: 0.0,
    waveFreq: 1.0,
    shimmer: 0.75,
    glow: 0.9,
  },
  glsl: `vec4 shape(vec2 uv) {
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float freq = clamp(p_waveFreq, 0.4, 2.0);
  float shim = clamp(p_shimmer, 0.1, 1.6);
  float seedOff = PLAY * 6.2831853;

  // Water sits strictly below uv.y = 0.0 down to uv.y = -0.82 (perspective depth yDepth 0..1).
  float yDepth = clamp(-uv.y / 0.82, 0.0, 1.0);
  float tAng = p_phase * 6.2831853;

  // Perspective horizontal wavelets: tight near the horizon, broader and rolling toward the foreground.
  float perspY = pow(yDepth + 0.05, 0.62) * (6.4 + 7.2 * freq);
  float swayX = uv.x * (4.4 + 2.2 * freq) + seedOff;
  float w1 = sin(perspY * 3.1415926 - tAng * 2.0 + 0.46 * sin(swayX));
  float w2 = sin(perspY * 4.8 + tAng * 1.0 - 0.52 * cos(swayX * 1.4 + 1.1));
  float waveField = 0.64 * w1 + 0.36 * w2;

  // Wide panoramic rectangular-wavy water sheet (stays wide 0.88 -> 0.68 so it reads as an open water plane, never a cone/bowl!).
  float edgeRipple = 0.085 * sin(perspY * 2.5 - tAng + seedOff);
  float halfW = mix(0.88, 0.68, pow(yDepth, 1.15)) + edgeRipple * (0.25 + 0.75 * yDepth);
  float dTop = uv.y - 0.014;
  float dBot = -0.80 - uv.y;
  float dSides = abs(uv.x) - halfW;
  float dWater = max(max(dTop, dBot), dSides);

  // Tapered shimmering reflection column down the centre of the wide water plane, breaking into dancing horizontal light-bars.
  float reflHalfW = mix(0.66, 0.24, pow(yDepth, 0.70)) * (0.86 + 0.22 * shim);
  float barShift = (0.068 + 0.048 * shim) * sin(perspY * 2.7 - tAng + seedOff);
  float xRefl = abs(uv.x - barShift);
  float inPath = 1.0 - smoothstep(reflHalfW * 0.24, reflHalfW, xRefl);

  // Horizontal reflected light bars across the sun-path.
  float barSignal = inPath * (0.44 + 0.56 * waveField);
  float flatBar = step(0.28 - 0.07 * shim, barSignal);
  float softBar = smoothstep(0.16, 0.58, barSignal);
  float barMask = mix(flatBar, softBar, softMix);

  // Bright specular wave-crest glints along the reflection spine and right under the waterline.
  float specSignal = inPath * (0.34 + 0.66 * w1) * (1.0 - 0.34 * yDepth);
  float flatSpec = step(0.52 - 0.08 * shim, specSignal);
  float softSpec = smoothstep(0.40, 0.78, specSignal);
  float specMask = mix(flatSpec, softSpec, softMix);

  // Crisp luminous horizontal waterline seam directly under the rim crest (uv.y just below 0).
  float seamW = max(PIXEL * 1.5, 0.044);
  float waterlineMask = fillw(abs(uv.y + seamW * 0.42) - seamW * 0.52, 0.15) * (1.0 - smoothstep(0.62, 0.86, abs(uv.x)));

  // Subtle horizontal wave-crest lines across the wide shaded water wings.
  float wingWave = mix(step(0.56, w1), smoothstep(0.32, 0.84, w1), softMix) * (1.0 - yDepth * 0.30);

  vec3 col = mix(c0, c1, clamp(wingWave * 0.28 + barMask * 0.88, 0.0, 1.0));
  col = mix(col, c2, clamp(max(specMask * 0.94, waterlineMask * 0.96), 0.0, 1.0));

  // In flat themes, separate the deeper foreground into crisp staggered horizontal ripple bands!
  float fgBreak = smoothstep(0.38, 0.86, yDepth) * step(waveField, -0.22) * (1.0 - softMix);
  float sideBreak = smoothstep(0.55, 0.92, abs(uv.x) / max(halfW, 0.1)) * step(w2, -0.15) * (1.0 - softMix);
  float dWaterFlat = dWater + max(fgBreak, sideBreak * 0.7) * 0.32;
  vec3 flatCol = inked(col, dWaterFlat);

  float aFlat = fillw(dWaterFlat, 0.18);
  // Soft themes feather the wide left, right, and foreground edges smoothly into any game water.
  float softEnv = (1.0 - smoothstep(-0.22, 0.06, dSides)) * (1.0 - smoothstep(-0.05, 0.02, dTop)) * (1.0 - smoothstep(0.32, 0.98, yDepth));
  float aSoftPool = fillw(dWater, 0.22) * (0.24 + 0.76 * softEnv);
  float aSoftBars = barMask * (1.0 - smoothstep(0.14, 0.98, yDepth)) * (1.0 - smoothstep(-0.03, 0.02, dTop)) * (0.56 + 0.32 * shim);
  float aSoftGlow = softMix * p_glow * 0.34 * halo(max(dWater, 0.0), 0.14) * (0.45 + 0.55 * inPath) * (1.0 - smoothstep(-0.04, 0.06, uv.y));

  float a = mix(aFlat, max(max(aSoftPool, aSoftBars), aSoftGlow), softMix);
  vec3 outCol = mix(flatCol, mix(c1, col, clamp(max(aSoftPool, aSoftBars) / max(a, 1e-4), 0.0, 1.0)), softMix);
  return vec4(outCol, a);
}`,
});

/**
 * Wide, graceful atmospheric backlight halo and slender fanning sunbeams rising above the rim crest (uv.y = 0).
 * In flat themes draws tall, crisp, clearly separated golden-hour sun-rays radiating high above the ridge!
 * c0: warm outer horizon backlight wash (primary),
 * c1: fanning grazing rays (accent),
 * c2: bright inner backlight crown (core / primary).
 */
export const amberRimHalo = defineShape({
  name: 'amber-rim-halo',
  about: 'Wide low grazing horizon backlight rays and a soft atmospheric glow fanning upward behind a rim-lit crest.',
  params: {
    breath: 0.5,
    spread: 0.85,
    phase: 0.0,
    glow: 0.95,
  },
  glsl: `vec4 shape(vec2 uv) {
  float softMix = smoothstep(0.15, 0.35, EDGE);
  float sp = clamp(p_spread, 0.2, 1.6);
  float br = clamp(p_breath, 0.0, 1.0);
  float seedAng = PLAY * 3.1415926;

  // Horizon origin sits at uv.y = 0.0; elliptical framing keeps the backlight wide and panoramic.
  vec2 q = vec2(uv.x * 0.76, uv.y * 1.02);
  float r = length(q);
  float ang = atan(max(uv.y, 0.0), uv.x);
  float aboveLine = uv.y;

  // 5 graceful fanning sunbeams rising high above the rim crest and gently breathing/swaying.
  float raySweep = 0.16 * sin(p_phase * 6.2831853 + seedAng);
  float rayWave = 0.5 + 0.5 * cos((ang - 1.5707963) * 8.0 + raySweep);
  float raySharp = pow(rayWave, 3.2);
  float rayReach = clamp(0.54 + 0.22 * sp + 0.05 * br, 0.44, 0.88);
  float inFan = smoothstep(0.06, 0.24, ang) * (1.0 - smoothstep(2.90, 3.08, ang));
  float rayFadeR = smoothstep(rayReach, 0.08, r);

  // Soft themes: wide silky horizontal golden-hour haze + luminous fanning sunbeams.
  float domeR = clamp(0.46 + 0.22 * sp + 0.05 * br, 0.38, 0.82);
  float softHaze = smoothstep(domeR + 0.08, 0.04, r) * smoothstep(-0.01, 0.09, aboveLine);
  float softRays = rayFadeR * raySharp * inFan * smoothstep(-0.01, 0.07, aboveLine);
  float aSoft = clamp(softHaze * (0.48 + 0.22 * br) + softRays * (0.46 + 0.24 * br) * p_glow, 0.0, 0.92);

  // Flat themes (toon & pixel): crisp, long separated sunbeam rays fanning well above the silhouette ridge!
  float beamHalfAng = 0.52 - 0.14 * clamp(r / max(rayReach, 0.1), 0.0, 1.0);
  float wedgeAngleDist = (beamHalfAng - raySharp) * 0.26;
  float wedgeInner = 0.16 - r;
  float wedgeOuter = r - (rayReach * (0.82 + 0.18 * raySharp));
  float dWedges = max(max(max(wedgeOuter, wedgeInner), wedgeAngleDist), max(-aboveLine + 0.06, 0.18 - inFan));
  float aFlat = fillw(dWedges, 0.15);

  float coreW = smoothstep(domeR * 0.55, 0.04, r) * step(0.0, aboveLine);
  vec3 col = mix(c0, c1, clamp(mix(0.78, raySharp * 0.92, softMix), 0.0, 1.0));
  col = mix(col, c2, clamp(coreW * 0.78, 0.0, 1.0));
  vec3 flatCol = inked(col, dWedges);

  float a = mix(aFlat, aSoft, softMix);
  vec3 outCol = mix(flatCol, col, softMix);
  return vec4(outCol, a);
}`,
});
