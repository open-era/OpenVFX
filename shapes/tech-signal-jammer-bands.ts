// Shapes for tech.signal-jammer-bands (Ferrite Roll Band Sweep).
// All shapes are pure SDF GLSL ES 3.00 written to convert cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * A stylised rounded-bezel CRT monitor frame with a glowing display screen, test reticle/signal bars,
 * and a tinted rolling noise band that sweeps downward and pushes the picture above it sideways,
 * then wraps cleanly after a brief settled pause.
 * c0: screen phosphor lines & signal display; c1: monitor bezel housing & dark screen recess; c2: rolling jammer tint & status LEDs.
 */
export const ferriteMonitorFrame = defineShape({
  name: 'ferrite-monitor-frame',
  about: 'A stylised CRT monitor frame whose picture shifts sideways above a rolling tinted interference band.',
  params: { open: 1, bandH: 0.24, cycles: 1, tint: 1, shift: 1, grain: 1 },
  thin: '',
  glsl: `float rbox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float open = max(p_open, 0.0);
  if (open < mix(0.02, 0.14, hard)) return vec4(0.0);

  // Keep monitor housing well inside 0.74 of quad so soft glow halos never clip against borders.
  float sc = open * 0.74;
  vec2 q = uv / sc;

  // Monitor outer housing (4:3 rounded CRT casing) + low trapezoidal pedestal foot.
  float dCase = rbox(q - vec2(0.0, 0.05), vec2(0.88, 0.68), 0.12);
  float dFoot = rbox(q - vec2(0.0, -0.71), vec2(0.42, 0.10), 0.04);
  float dOuter = min(dCase, dFoot);

  // Recessed inner CRT glass screen aperture.
  vec2 sp = q - vec2(0.0, 0.07);
  float dScreen = rbox(sp, vec2(0.74, 0.52), 0.07);

  float dScaled = dOuter * sc;
  float bodyA = fillw(dScaled, 0.30);
  float softHalo = EDGE * 0.32 * halo(max(dScaled, 0.0), 0.10 * open);
  float a = max(bodyA, softHalo);
  if (a < 0.002) return vec4(0.0);

  // Seamless rolling cycle over U using integer cycles (+0.28 phase so loop opens mid-sweep and settles cleanly).
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float ph = fract(U * cyc + 0.28);
  float bandOn = smoothstep(0.0, 0.06, ph) * (1.0 - smoothstep(0.74, 0.84, ph));
  float rollT = clamp(ph / 0.78, 0.0, 1.0);
  // Band centre rolls downward from +0.58 to -0.58 across the screen height (-0.52..+0.52).
  float bandY = mix(0.60, -0.60, rollT);
  float halfBand = clamp(p_bandH, 0.06, 0.42) * 0.5;
  float bandDist = abs(sp.y - bandY);
  float inBand = (1.0 - smoothstep(halfBand * 0.72, halfBand * 1.15, bandDist)) * bandOn;

  // Picture ABOVE the rolling band is pushed visibly sideways; below the band (and during settle beat) sits straight!
  float aboveMask = smoothstep(bandY - halfBand * 0.25, bandY + halfBand * 0.35, sp.y) * bandOn;
  float pushX = aboveMask * 0.20 * p_shift * (0.78 + 0.22 * sin(sp.y * 16.0 + ph * 12.566));
  vec2 pic = vec2(sp.x - pushX, sp.y);

  // Stylised monitor broadcast test picture: horizon bar, vertical calibration columns, central reticle & scanlines.
  float scan = 0.5 + 0.5 * sin(pic.y * 54.0);
  float hBar = (1.0 - smoothstep(0.012, 0.048, abs(pic.y - 0.04)));
  float vCol1 = (1.0 - smoothstep(0.010, 0.036, abs(pic.x + 0.36)));
  float vCol2 = (1.0 - smoothstep(0.010, 0.036, abs(pic.x - 0.36)));
  float reticle = (1.0 - smoothstep(0.010, 0.036, abs(length(pic) - 0.27)));
  float crossH = (1.0 - smoothstep(0.006, 0.022, abs(pic.y))) * step(abs(pic.x), 0.36);
  float crossV = (1.0 - smoothstep(0.006, 0.022, abs(pic.x))) * step(abs(pic.y), 0.36);
  float signalArt = clamp(max(max(hBar * 0.80, max(vCol1, vCol2) * 0.72), max(reticle, max(crossH, crossV))), 0.0, 1.0);
  float sigBand = mix(signalArt, step(0.35, signalArt), hard);

  // Tinted static noise streaks inside the rolling jammer band.
  float gScale = max(0.35, p_grain);
  float rowIdx = floor((sp.y + 0.6) * 28.0 / gScale);
  float tickStep = floor(ph * 24.0);
  float stripeNoise = hash21(vec2(rowIdx + 3.1, fract(PLAY * 41.3) + tickStep * 0.17));
  float fineGrain = vnoise(vec2(sp.x * 16.0 / gScale + stripeNoise * 7.0, sp.y * 34.0 / gScale + tickStep * 1.9));
  float noisePattern = clamp(0.45 * stripeNoise + 0.55 * fineGrain, 0.0, 1.0);
  float noiseBand = mix(noisePattern, step(0.46, noisePattern), hard);

  // Screen interior colouring: crisp contrast between outer housing bezel and recessed CRT glass aperture.
  float inScreen = (1.0 - smoothstep(-0.018, 0.018, dScreen));
  float bezelRim = (1.0 - smoothstep(0.0, 0.045, abs(dScreen)));

  // Bezel details: two small indicator LEDs on lower-right bezel & horizontal grille vents on lower-left.
  float led1 = (1.0 - smoothstep(0.015, 0.045, length(q - vec2(0.62, -0.53))));
  float led2 = (1.0 - smoothstep(0.012, 0.038, length(q - vec2(0.48, -0.53))));
  float ventMask = (1.0 - smoothstep(0.004, 0.015, abs(fract((q.x + 0.7) * 14.0) - 0.5) - 0.2))
    * step(-0.68, q.x) * step(q.x, -0.25) * step(abs(q.y + 0.53), 0.040);

  // Combine bezel & screen colours cleanly using only c0, c1, c2.
  vec3 bezelCol = mix(c1, c0, clamp(0.10 + 0.20 * smoothstep(-0.6, 0.7, q.y) + 0.55 * bezelRim - 0.25 * ventMask, 0.0, 1.0));
  bezelCol = mix(bezelCol, c2, clamp(led1 * (0.68 + 0.32 * bandOn) + led2 * 0.58 + bezelRim * 0.28, 0.0, 1.0));

  vec3 screenBase = mix(c1, c0, clamp(0.24 + 0.16 * scan + 0.76 * sigBand, 0.0, 1.0));
  // Tint the rolling noise band strongly with c2 (scaled by bandTint).
  float tintMix = clamp(inBand * (0.48 + 0.48 * p_tint) * (0.45 + 0.55 * noiseBand), 0.0, 1.0);
  vec3 screenCol = mix(screenBase, mix(c0, c2, clamp(0.55 + 0.45 * noiseBand, 0.0, 1.0)), tintMix);
  // Crisp bright leading edge line at bottom of rolling jammer band.
  float leadEdge = (1.0 - smoothstep(0.008, 0.038, abs(sp.y - (bandY - halfBand)))) * bandOn;
  screenCol = mix(screenCol, c2, leadEdge * 0.85);

  vec3 col = mix(bezelCol, screenCol, inScreen);
  float inkD = dScaled * 1.25;
  vec3 finalRgb = mix(c0, inked(col, inkD), bodyA / max(a, 1e-4));
  return vec4(finalRgb, a);
}`,
});

/**
 * A luminous rolling interference noise bar sweeping down the CRT screen aperture,
 * with crisp horizontal static streaks and a hot scanning crest.
 * c0: tinted jammer bar; c1: hot interference crest; c2: speckled phosphor noise.
 */
export const ferriteRollBar = defineShape({
  name: 'ferrite-roll-bar',
  about: 'A rolling horizontal bar of speckled static interference sweeping across a monitor screen.',
  params: { open: 1, tint: 1, grain: 1, cycles: 1 },
  thin: '',
  glsl: `float barRbox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float open = max(p_open, 0.0);
  if (open < mix(0.03, 0.16, hard)) return vec4(0.0);

  vec2 q = uv / max(open * 0.78, 0.02);
  float dBar = barRbox(q, vec2(0.88, 0.62), 0.08) * open * 0.78;
  float bodyA = fillw(dBar, 0.25);
  float softHalo = EDGE * 0.42 * halo(max(dBar, 0.0), 0.14 * open);

  float cyc = max(1.0, floor(p_cycles + 0.5));
  float ph = fract(U * cyc + 0.28);
  float gScale = max(0.35, p_grain);
  float tick = floor(ph * 28.0);
  float row = floor((q.y + 1.0) * 9.0 / gScale);
  float hRow = hash21(vec2(row + 5.7, fract(PLAY * 53.1) + tick * 0.19));
  float speck = vnoise(vec2(q.x * 14.0 / gScale + hRow * 9.0, q.y * 10.0 / gScale + tick * 2.1));
  float pat = clamp(0.45 * hRow + 0.55 * speck, 0.0, 1.0);
  float patBand = mix(pat, step(0.42, pat), hard);

  // Structured horizontal scan-slat banding so the rolling bar reads cleanly in both soft and flat themes.
  float crestEdge = (1.0 - smoothstep(0.0, 0.26, abs(q.y + 0.44))) + (1.0 - smoothstep(0.0, 0.22, abs(q.y - 0.44))) * 0.7;
  float scanCut = mix(0.58 + 0.42 * pat, step(0.26, max(pat, crestEdge)), hard);
  float alphaScale = clamp(0.45 + 0.38 * p_tint, 0.38, 0.96);
  float barA = bodyA * mix(alphaScale * scanCut, step(0.20, scanCut), hard);
  float a = max(barA, softHalo);
  if (a < 0.002) return vec4(0.0);

  // Bright leading edge along bottom crest (q.y near -0.52).
  float crest = (1.0 - smoothstep(0.0, 0.24, abs(q.y + 0.46)));
  vec3 col = mix(c2, c0, patBand);
  col = mix(col, c1, crest * 0.85);
  float inkD = dBar * 1.45;
  vec3 finalRgb = mix(c0, inked(col, inkD), barA / max(a, 1e-4));
  return vec4(finalRgb, a);
}`,
});

/**
 * Scene warp: pushes the game's actual scene image sideways above the rolling jammer band,
 * settling cleanly during the wrap pause before the next downward pass.
 * Used with fx.post(..., { fallback: 'none' }).
 */
export const ferriteBandWarp = defineShape({
  name: 'ferrite-band-warp',
  about: 'Pushes the scene sideways above a downward-rolling horizontal jammer band inside a monitor area.',
  params: { width: 1.4, height: 1.05, bandH: 0.24, strength: 0.075, cycles: 1 },
  warp: true,
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  vec2 norm = (q - vec2(0.0, 0.06)) / vec2(max(p_width, 0.1), max(p_height, 0.1));
  float mask = (1.0 - smoothstep(0.76, 1.0, abs(norm.x))) * (1.0 - smoothstep(0.76, 1.0, abs(norm.y)));
  if (mask <= 0.001) return vec2(0.0);

  float cyc = max(1.0, floor(p_cycles + 0.5));
  float ph = fract(U * cyc + 0.28);
  float bandOn = smoothstep(0.0, 0.06, ph) * (1.0 - smoothstep(0.74, 0.84, ph));
  float rollT = clamp(ph / 0.78, 0.0, 1.0);
  float bandY = mix(1.05, -1.05, rollT);
  float above = smoothstep(bandY - p_bandH, bandY + p_bandH * 0.5, norm.y);
  float bandRipple = exp(-pow(abs((norm.y - bandY) / max(p_bandH, 0.08)), 2.0)) * sin(norm.y * 24.0 + ph * 18.85) * 0.65;
  return vec2((above + bandRipple) * bandOn * mask * p_strength * UNIT, 0.0);
}`,
});
