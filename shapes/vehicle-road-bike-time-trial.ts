// Custom shapes for vehicle.road-bike-time-trial: a 3/4 perspective cycling time-trial start ramp gantry with
// sequential countdown lamps that brighten one by one and flip to GO, plus a spreading tarmac launch flash wave.
import { defineShape } from '../core/define.ts';

/**
 * A 3/4 perspective road-bike time-trial start ramp and overhead countdown light gantry.
 * `p_lamps` (2..5) circular countdown lamps span the gantry header; `p_lit` lights them one by one from left to
 * right, each brighter than the last, and `p_go` flips the final lamp and gantry header strip to GO (`c2`).
 * c0 is the warm countdown lamp & deck centre-strip colour, c1 is the ramp gantry & deck structure,
 * and c2 is the GO signal colour & racing chevron accent trim.
 */
export const startRampGantry = defineShape({
  name: 'vehicle-start-ramp-gantry',
  about: 'A road-bike time-trial start ramp and overhead countdown gantry with sequential lamps and GO strip.',
  thin: '',
  params: {
    lamps: 3,
    lit: 0,
    go: 0,
    glowAmt: 1,
    bloom: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Overhead gantry header bar (y in [0.22, 0.58], x in [-0.82, 0.82]).
  vec2 qBar = abs(uv - vec2(0.0, 0.40)) - vec2(0.80, 0.17);
  float dBar = length(max(qBar, 0.0)) + min(max(qBar.x, qBar.y), 0.0) - 0.035;

  // Twin side gantry support pylons descending to the ramp base.
  vec2 qPL = abs(uv - vec2(-0.74, -0.02)) - vec2(0.075, 0.42);
  vec2 qPR = abs(uv - vec2(0.74, -0.02)) - vec2(0.075, 0.42);
  float dPylons = min(
    length(max(qPL, 0.0)) + min(max(qPL.x, qPL.y), 0.0),
    length(max(qPR, 0.0)) + min(max(qPR.x, qPR.y), 0.0)
  ) - 0.015;

  // Perspective sloped start ramp deck beneath the gantry (wider at the bottom tarmac lip, narrower at the crest).
  float deckT = clamp((uv.y + 0.52) / 0.46, 0.0, 1.0);
  float deckHalfW = mix(0.72, 0.48, deckT);
  float dDeckX = abs(uv.x) - deckHalfW;
  float dDeckY = max(-0.54 - uv.y, uv.y + 0.06);
  float dDeck = length(max(vec2(dDeckX, dDeckY), 0.0)) + min(max(dDeckX, dDeckY), 0.0) - 0.014;

  float dFrame = min(dBar, dPylons);
  float d = min(dFrame, dDeck);

  // Structural colours: crisp painted gantry frame (c1) with subtle vertical shading and racing trim (c2).
  float onBar = (1.0 - smoothstep(-0.015, 0.015, dBar - min(dPylons, dDeck)));
  float onDeck = (1.0 - smoothstep(-0.015, 0.015, dDeck - dFrame));
  vec3 frameCol = mix(c1 * 0.78, c1, smoothstep(-0.45, 0.55, uv.y));

  // Racing accent trim band along top lip of gantry & pylon collar stripes (c2).
  float topTrim = (1.0 - smoothstep(0.01, 0.055, abs(uv.y - 0.555))) * (1.0 - smoothstep(0.72, 0.79, abs(uv.x)));
  float pylonBand = (1.0 - smoothstep(0.008, 0.045, abs(uv.y + 0.24))) * (1.0 - smoothstep(-0.015, 0.015, dPylons - dBar));
  frameCol = mix(frameCol, c2, clamp(topTrim * 0.88 + pylonBand * 0.85, 0.0, 0.92));

  // Sloped start ramp deck: crisp painted surface (c1) with centre launch lane (c0) and start-line bar (c2).
  vec3 deckCol = mix(c1 * 0.86, c1 * 0.64, deckT);
  float laneCenter = (1.0 - smoothstep(0.06, 0.11, abs(uv.x))) * smoothstep(0.04, 0.14, deckT) * (1.0 - smoothstep(0.84, 0.96, deckT));
  float sideRail = (1.0 - smoothstep(0.015, 0.055, abs(abs(uv.x) - (deckHalfW - 0.06))));
  float startLine = (1.0 - smoothstep(0.008, 0.045, abs(uv.y + 0.46)));
  deckCol = mix(deckCol, c0, laneCenter * 0.82);
  deckCol = mix(deckCol, c2, clamp(startLine * 0.90 + sideRail * 0.70, 0.0, 0.92));

  // Recessed dark visor slot across the gantry face holding the countdown lamps.
  vec2 qVisor = abs(uv - vec2(0.0, 0.37)) - vec2(0.66, 0.11);
  float dVisor = length(max(qVisor, 0.0)) + min(max(qVisor.x, qVisor.y), 0.0) - 0.02;
  float inVisor = (1.0 - smoothstep(-0.014, 0.014, dVisor));

  // Evenly spaced circular countdown lamps inside the gantry visor.
  float n = clamp(floor(p_lamps + 0.5), 2.0, 5.0);
  float span = mix(0.42, 0.54, (n - 2.0) / 3.0);
  float stepX = (2.0 * span) / max(n - 1.0, 1.0);
  float idx = clamp(floor((uv.x + span + stepX * 0.5) / stepX), 0.0, n - 1.0);
  float lx = -span + idx * stepX;
  float lampR = mix(0.095, 0.066, (n - 2.0) / 3.0);
  float dLamp = length(uv - vec2(lx, 0.37)) - lampR;

  // Progressive countdown illumination: each lamp lights brighter than the previous one.
  float litVal = clamp(p_lit - idx, 0.0, 1.0);
  float stepBoost = mix(0.68, 1.25, idx / max(n - 1.0, 1.0));
  float goAmt = clamp(p_go, 0.0, 1.0);
  float isFinal = step(n - 1.5, idx);

  // Unlit dark lamp lens -> progressive countdown glow (c0) -> vivid GO signal (c2) on the final lamp (and full GO bar).
  vec3 visorBg = c1 * 0.28;
  vec3 lensOff = c1 * 0.42;
  vec3 amberLit = mix(c0 * 0.85, c0 * 1.32, clamp(stepBoost * 0.65, 0.0, 1.0));
  vec3 goLit = c2 * 1.28;
  // On GO, final lamp flips cleanly to vivid GO (c2) while earlier lamps stay warm countdown amber.
  vec3 activeCol = mix(amberLit, goLit, goAmt * mix(0.10, 1.0, isFinal));
  float activeStrength = max(litVal, goAmt);
  vec3 lampCol = mix(lensOff, activeCol, activeStrength);
  // Crisp inner specular ring on lit lamps.
  float lensCore = smoothstep(lampR * 0.72, 0.0, length(uv - vec2(lx, 0.37))) * activeStrength;
  lampCol *= 1.0 + 0.32 * lensCore * clamp(p_glowAmt, 0.3, 1.8);

  // Combine visor, lamps, and halo bleed onto the gantry face.
  vec3 barCol = mix(frameCol, visorBg, inVisor * 0.86);
  float inLamp = (1.0 - smoothstep(-0.012, 0.012, dLamp));
  float lampHalo = exp(-max(dLamp, 0.0) * 14.0) * activeStrength * clamp(p_glowAmt, 0.3, 1.8) * 0.45 * inVisor;
  barCol = mix(barCol, activeCol, clamp(lampHalo, 0.0, 0.65));
  barCol = mix(barCol, lampCol, inLamp);
  // Subtle GO flash sweep across the top gantry trim bar when GO fires.
  barCol = mix(barCol, c2 * 1.25, topTrim * goAmt * 0.85);

  vec3 col = mix(frameCol, barCol, onBar);
  col = mix(col, deckCol, onDeck);

  float bodyA = fillw(d, 0.38);
  // Soft outer rim glow intensifies cleanly as lamps light and peaks on GO.
  float glowDrive = (0.28 + 0.32 * clamp(p_lit / n, 0.0, 1.0) + 0.45 * goAmt) * clamp(p_glowAmt, 0.3, 1.8);
  vec3 rimCol = mix(c0, c2, goAmt);
  float rimGlow = EDGE * p_bloom * 0.48 * glowDrive * halo(max(d, 0.0), 0.14)
    * (1.0 - smoothstep(0.84, 0.99, length(uv)));
  float a = max(bodyA, rimGlow);
  vec3 rgb = mix(rimCol, inked(col, d), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});

/**
 * A perspective tarmac GO flash wave spreading rapidly across the painted start box beneath the ramp
 * and fading cleanly within half a second.
 * c0 is the lane edge & centre sprint-line glow, c1 is the shaded tarmac sheen, and c2 is the bright GO wave front.
 */
export const tarmacFlashWave = defineShape({
  name: 'vehicle-tarmac-flash-wave',
  about: 'A perspective tarmac launch flash wave spreading outward across the start box on GO.',
  thin: '',
  params: {
    spread: 1.15,
    bloom: 0.55,
    flatMode: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Progress U runs 0 -> 1 over the half-second GO tarmac flash.
  float t = clamp(U, 0.0, 1.0);
  float grow = 1.0 - pow(1.0 - t, 3.0);
  float fadeOut = 1.0 - smoothstep(0.32, 0.94, t);

  // Perspective road apron expanding outward from the ramp foot toward the foreground.
  float roadY = clamp((0.35 - uv.y) / 0.85, 0.0, 1.0);
  float halfW = mix(0.42, 0.90, roadY) * (0.45 + 0.55 * grow);
  float maxFwd = mix(0.18, 0.86, grow);
  float dX = abs(uv.x) - halfW;
  float dY = max(-maxFwd - uv.y, uv.y - 0.36);
  float dRoad = length(max(vec2(dX, dY), 0.0)) + min(max(dX, dY), 0.0) - 0.025;

  // Expanding curved GO light front racing down and outward across the tarmac.
  float rEll = length(vec2(uv.x * 0.82, (uv.y - 0.24) * 1.15));
  float waveR = mix(0.14, 0.86, grow);
  float bandW = mix(0.24, 0.04, t);
  float dBand = abs(rEll - waveR) - bandW;
  float waveBand = exp(-pow(abs((rEll - waveR) * 5.2), 2.0));
  float innerSheet = smoothstep(waveR + 0.12, waveR * 0.15, rEll) * (1.0 - t * 0.65);

  // Painted start-box guide rails and centre sprint chevron illuminated by the flash.
  float rail = (1.0 - smoothstep(0.012, 0.055, abs(abs(uv.x) - (halfW - 0.07))));
  float dash = (1.0 - smoothstep(0.010, 0.042, abs(uv.x))) * smoothstep(0.35, 0.55, fract(uv.y * 5.0));
  float startCross = (1.0 - smoothstep(0.010, 0.050, abs(uv.y - 0.16)));

  vec3 col = mix(c1, c2, clamp(innerSheet * 0.72 + waveBand * 0.95, 0.0, 1.0));
  col = mix(col, c0, clamp((rail * 0.75 + dash * 0.65) * (0.55 + 0.45 * waveBand), 0.0, 0.85));
  col = mix(col, c2 * 1.2, clamp(startCross * (1.0 - t * 0.5) * 0.8, 0.0, 0.88));

  // Soft themes fade smoothly with additive halo; flat/pixel themes use crisp hard-cut shrinking wave bands (zero dither).
  float softMask = fillw(dRoad, 0.34) * clamp(innerSheet * 0.78 + waveBand * 1.05 + startCross * 0.55, 0.0, 1.0) * fadeOut;
  float dFlat = max(dRoad, min(dBand, abs(uv.y - 0.16) - mix(0.06, 0.0, smoothstep(0.45, 0.82, t))));
  float flatMask = (t > 0.84) ? 0.0 : fillw(dFlat, 0.28);
  float a = mix(softMask, flatMask, step(0.5, p_flatMode));

  float glowA = EDGE * p_bloom * 0.42 * waveBand * halo(max(dRoad, 0.0), 0.14) * fadeOut
    * (1.0 - smoothstep(0.84, 0.99, length(uv)));
  float outA = max(a, glowA);
  float dInk = mix(dRoad * 1.2, dFlat, step(0.5, p_flatMode));
  vec3 rgb = mix(c2, inked(col, dInk), clamp(a / max(outA, 1e-4), 0.0, 1.0));
  return vec4(rgb, outA);
}`,
});
