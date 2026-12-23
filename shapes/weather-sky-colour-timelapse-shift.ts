// Shapes for weather.sky-colour-timelapse-shift (Vessa Tor drift rig plumes):
// 1. skyTimelapseCanopy: organic cloud-banked atmospheric sky dome with dramatic timelapse colour-shift waves.
// 2. driftRigPlateau: sculpted asymmetric mesa plateau ridgeline with tall architectural terraforming drift rigs.
//
// All periodic animation uses integer cycles over U (0..1) so sustained loops close seamlessly with zero seam jump.
import { defineShape } from '../core/define.ts';

/**
 * Wide atmospheric sky dome & layered drifting cloud banks shifting colour in a timelapse wave.
 * c0 = tinted watery clear sky (primary), c1 = lower plateau dust haze (secondary), c2 = sunlit zenith/cloud crest (accent).
 */
export const skyTimelapseCanopy = defineShape({
  name: 'sky-timelapse-canopy',
  about:
    'An organic arched atmospheric sky canopy with drifting cloud banks and a dramatic timelapse shift from c1 dust haze to c0 watery sky and c2 sunlit crests.',
  params: {
    /** Strength and vertical richness of the timelapse colour shift. */
    tint: 1,
    /** Timelapse colour-shift waves per period. Rounded to a whole number. */
    cycles: 1,
    /** Horizontal cloud-bank drift cycles per period. Rounded to a whole number. */
    drift: 1,
    /** Plume cloud-deck thickening factor. */
    density: 1,
    /** Opening/closing scale envelope 0..1. */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft translucent skies. */
    solid: 0,
    /** 1 for reduced-motion calm sky, 0 for animated timelapse motion. */
    calm: 0,
    /** Constant per-play phase offset 0..1. */
    phase: 0,
  },
  thin: '',
  glsl: `
// Smooth scalloped cumulus/stratocumulus ridge height across x in [-1, 1], tapering naturally to the horizon ends.
float cloudBankArch(float x, float driftT, float phase, float dens) {
  float x2 = x * x;
  float dome = max(0.0, 1.0 - x2 * 1.16);
  float arch = -0.62 + 1.40 * pow(dome, 0.70);
  // Multi-lobed organic cloud billows along the dome crest, scaled down near the horizon tips.
  float lobe = 0.082 * sin(x * 5.0 - driftT + phase)
             + 0.052 * cos(x * 9.2 - driftT * 2.0 + phase * 1.6)
             + 0.028 * sin(x * 13.5 - driftT * 2.0 - phase);
  return arch + lobe * dome * (0.65 + 0.35 * dens);
}

vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.015) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float motion = 1.0 - clamp(p_calm, 0.0, 1.0);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float drf = max(1.0, floor(p_drift + 0.5));
  float phase = p_phase * TURN;
  float tWave = U * cyc * TURN * motion;
  float tDrift = U * drf * TURN * motion;

  // Collapse smoothly toward the plateau horizon line when opening/closing so flat themes never leave a ghost.
  vec2 q = uv;
  q.y = (q.y + 0.74) / max(open, 0.05) - 0.74;
  q.x /= mix(0.28, 1.0, open);

  // Horizon floor line curves gently downward at the outer wings so the sky tapers gracefully into space.
  float baseLine = -0.72 + 0.14 * q.x * q.x;
  float topEdge = cloudBankArch(q.x, tDrift, phase, p_density);

  // Smooth signed distance to the arched sky dome (no flat vertical box walls).
  float dTop = q.y - topEdge;
  float dBot = baseLine - q.y;
  float dWing = abs(q.x) - 0.91;
  float dDome = max(max(dTop, dBot), dWing);

  // Normalised altitude inside the arched canopy (0 at horizon, 1 at zenith).
  float spanH = max(topEdge - baseLine, 0.08);
  float h = clamp((q.y - baseLine) / spanH, 0.0, 1.0);

  // Dramatic timelapse shift wave: sweeps smoothly from dusty haze (0) to luminous clear watery sky (1) and back.
  float timePulse = 0.5 - 0.5 * cos(tWave + phase * 0.25);
  float sweep = clamp(timePulse * 0.84 + 0.16 * (0.5 + 0.5 * sin(tWave - q.x * 1.5 + phase)), 0.0, 1.0);
  float tintAmt = clamp(0.22 + 0.56 * p_tint, 0.16, 1.0);

  // Rising colour front: dusty c1 occupies most of the sky at trough, then c0 watery sky climbs & overtakes at peak.
  float frontH = mix(0.76, 0.08, sweep * tintAmt);
  float clearZone = smoothstep(frontH - 0.20, frontH + 0.24, h + 0.08 * sin(q.x * 4.2 - tDrift));

  // Luminous upper zenith / sunlit cloud-crest band (c2) strengthens as the clear sky blooms.
  float crestFront = mix(0.95, 0.44, sweep * tintAmt);
  float crestZone = smoothstep(crestFront - 0.16, crestFront + 0.22, h + 0.09 * cos(q.x * 5.0 - tDrift + tWave));

  // ---- Soft atmospheric rendering (neon & soft generated styles)
  float wispA = 0.5 + 0.5 * sin(q.y * 10.2 + sin(q.x * 3.4 - tDrift + phase) * 1.5 - tWave * 0.5);
  float wispB = 0.5 + 0.5 * cos(q.y * 6.4 - q.x * 3.0 + tDrift + phase * 0.7);
  float wisps = mix(0.60, 1.0, wispA * 0.62 + wispB * 0.38);

  float radialFade = 1.0 - smoothstep(0.55, 0.92, abs(q.x));
  float softTop = 1.0 - smoothstep(-0.24, 0.14, dTop);
  float softBot = smoothstep(-0.08, 0.24, q.y - baseLine);
  float softMask = radialFade * softTop * softBot;

  float horizonBand = exp(-pow(abs((h - 0.22) * 4.0), 2.0)) * (0.30 + 0.70 * sweep);
  vec3 softRgb = mix(c1, c0, clearZone);
  softRgb = mix(softRgb, c2, clamp(crestZone * 0.80 + horizonBand * 0.40 * tintAmt, 0.0, 0.92));
  float softAlpha = softMask * wisps * clamp(0.46 + 0.34 * p_tint, 0.30, 0.88) * smoothstep(0.015, 0.18, open);

  // ---- Flat / cel-shaded rendering (toon, pixel & flat generated styles)
  float flatMask = fill(dDome) * smoothstep(0.015, 0.10, open);

  float billow1 = 0.06 * sin(q.x * 6.2 - tDrift + phase) + 0.032 * cos(q.x * 10.2 - tDrift * 2.0);
  float billow2 = 0.052 * cos(q.x * 5.0 - tDrift + phase * 1.3) + 0.028 * sin(q.x * 8.8 - tDrift);
  float yClear = baseLine + spanH * mix(0.70, 0.14, sweep * tintAmt) + billow1;
  float yCrest = baseLine + spanH * mix(0.92, 0.52, sweep * tintAmt) + billow2;

  float inClear = fillw(yClear - q.y, 0.16);
  float inCrest = fillw(yCrest - q.y, 0.16);
  float shelfD = abs(q.y - (yClear + 0.07)) - (0.028 + 0.018 * p_density);
  float shelfStripe = fillw(shelfD, 0.12) * step(0.10, h) * step(h, 0.88);

  vec3 flatCol = c1;
  flatCol = mix(flatCol, c0, inClear);
  flatCol = mix(flatCol, c2, clamp(inCrest + shelfStripe * 0.72 * tintAmt, 0.0, 1.0));
  flatCol = inked(flatCol, dDome);

  vec3 finalRgb = mix(softRgb, flatCol, S);
  float finalAlpha = mix(softAlpha, flatMask, S);
  return vec4(finalRgb, clamp(finalAlpha, 0.0, 1.0));
}
`,
});

/**
 * Vessa Tor sculpted mesa plateau ridge & tall architectural terraforming drift rigs.
 * c0 = sunlit rig spires & plateau crest highlight (primary), c1 = shaded mesa rock & rig bracing (secondary), c2 = glowing diffuser vents & beacons (core).
 */
export const driftRigPlateau = defineShape({
  name: 'drift-rig-plateau',
  about:
    'A sculpted asymmetric mesa plateau ridge topped by 2 to 5 tall architectural terraforming drift rigs with flared diffuser crowns.',
  params: {
    /** Number of seeding rigs spaced along the ridge (2..5). */
    rigs: 3,
    /** Half-spread of the rig row in uv.x units. */
    spread: 0.62,
    /** Opening/closing reveal factor 0..1. */
    open: 1,
    /** Nozzle vent breathing cycles per period. Rounded to a whole number. */
    pulse: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
    /** 1 for reduced-motion calm beacons, 0 for pulsing vents. */
    calm: 0,
  },
  thin: '',
  glsl: `
float rigBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

float rigTrapezoid(vec2 p, float botW, float topW, float h) {
  float t = clamp((p.y + h) / max(2.0 * h, 1e-4), 0.0, 1.0);
  float w = mix(botW, topW, t);
  vec2 d = vec2(abs(p.x) - w, abs(p.y) - h);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

// Sculpted Vessa Tor plateau crest height in uv.y units (mirrored exactly in TS).
float plateauCrestY(float x) {
  return -0.28 + 0.11 * cos(x * 2.1 - 0.25) + 0.04 * sin(x * 5.2) - 0.22 * x * x;
}

float plateauFootY(float x) {
  return -0.84 + 0.16 * pow(abs(x), 1.5);
}

vec4 rigOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.025) return vec4(0.0);

  float S = clamp(p_solid, 0.0, 1.0);
  float motion = 1.0 - clamp(p_calm, 0.0, 1.0);
  float pulCyc = max(1.0, floor(p_pulse + 0.5));
  float nRigs = clamp(floor(p_rigs + 0.5), 2.0, 5.0);
  float spread = clamp(p_spread, 0.30, 0.76);

  // ---- Sculpted plateau mesa silhouette
  float crest = plateauCrestY(uv.x);
  float foot = plateauFootY(uv.x);
  float openCrest = mix(foot, crest, open);
  float heightSpan = max(openCrest - foot, 0.02);
  float rockSlope = (0.88 - 0.15 * clamp((uv.y - foot) / heightSpan, 0.0, 1.0)) * mix(0.45, 1.0, open);
  float dRidge = max(max(uv.y - openCrest, foot - uv.y), abs(uv.x) - rockSlope);

  // Mesa rock shading: secondary basalt body, sunlit primary escarpment lip and layered canyon strata.
  float crestRim = (1.0 - smoothstep(0.0, 0.16, openCrest - uv.y));
  float strataA = 1.0 - smoothstep(0.0, 0.042, abs(uv.y - (openCrest - 0.17 + 0.025 * sin(uv.x * 6.0))));
  float strataB = 1.0 - smoothstep(0.0, 0.036, abs(uv.y - (openCrest - 0.32 - 0.02 * cos(uv.x * 4.5))));
  vec3 ridgeRgb = mix(c1, c0, clamp(crestRim * 0.72 + strataA * 0.28 + strataB * 0.16, 0.0, 0.86));
  float ridgeA = fill(dRidge) * smoothstep(0.025, 0.15, open);
  vec4 outCol = vec4(inked(ridgeRgb, dRidge), ridgeA);

  // ---- Tall architectural terraforming drift rigs (2 to 5), anchored directly to the rising/retracting openCrest!
  float rigMinD = 10.0;
  float ventGlowMax = 0.0;
  float ribMask = 0.0;
  float collarMask = 0.0;
  float rigOpen = smoothstep(0.12, 1.0, open);
  float rigVis = smoothstep(0.14, 0.30, open);

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < nRigs) {
      float slot = fi / max(nRigs - 1.0, 1.0);
      float rx = (slot - 0.5) * 2.0 * spread * mix(0.45, 1.0, open);
      // Base stays locked right on the plateau surface at every instant of open (0..1): never floats!
      float rigFoot = plateauFootY(rx);
      float rigCrest = mix(rigFoot, plateauCrestY(rx), open);
      float baseY = rigCrest - 0.05 * open;
      float fullH = 0.94 + 0.11 * cos(fi * 2.2 + 0.4);
      float rigH = fullH * rigOpen;
      float topY = baseY + rigH;
      float midY = (baseY + topY) * 0.5;
      float halfH = max(rigH * 0.5, 0.004);

      float wScale = mix(1.08, 0.84, clamp((nRigs - 2.0) / 3.0, 0.0, 1.0)) * mix(0.35, 1.0, rigOpen);
      float px = uv.x - rx;

      // Stepped tripod/buttress base pad + tall tapered spire + wide flared atmospheric diffuser crown.
      float dPad = rigTrapezoid(vec2(px, uv.y - (baseY + 0.09 * rigOpen)), 0.098 * wScale, 0.058 * wScale, max(0.095 * rigOpen, 0.003));
      float dMast = rigTrapezoid(vec2(px, uv.y - midY), 0.056 * wScale, 0.032 * wScale, halfH);
      float dCrown = rigTrapezoid(vec2(px, uv.y - (topY - 0.062 * rigOpen)), 0.036 * wScale, 0.076 * wScale, max(0.068 * rigOpen, 0.003));
      float dFins = rigBox(vec2(abs(px) - 0.044 * wScale, uv.y - (topY - 0.22 * rigOpen)), vec2(0.022 * wScale, max(0.075 * rigOpen, 0.003)));
      float dTower = min(min(dPad, dMast), min(dCrown, dFins));
      rigMinD = min(rigMinD, dTower);

      // Horizontal structural cooling louvers along the spire.
      float localH = clamp((uv.y - baseY) / max(rigH, 0.04), 0.0, 1.0);
      float ribs = step(0.18, localH) * step(localH, 0.80) * (1.0 - smoothstep(0.004, 0.026, abs(fract(localH * 5.0) - 0.5) * 0.16));
      ribMask = max(ribMask, ribs * step(dMast, 0.01));

      // Secondary collar ring right beneath the diffuser nozzle.
      float dCollar = rigBox(vec2(px, uv.y - (topY - 0.135 * rigOpen)), vec2(0.062 * wScale, max(0.026 * rigOpen, 0.002)));
      collarMask = max(collarMask, fillw(dCollar, 0.12));

      // Luminous diffuser vent mouth at the rig crown.
      float phaseShift = fi * 1.15;
      float breath = 0.72 + 0.28 * sin(U * pulCyc * TURN * motion + phaseShift);
      float dVent = rigBox(vec2(px, uv.y - (topY - 0.018 * rigOpen)), vec2(0.062 * wScale, max(0.034 * rigOpen, 0.002)));
      float ventFill = fillw(dVent, 0.12) * rigVis;
      float ventHalo = (1.0 - S) * EDGE * 0.90 * halo(max(dVent, 0.0), 0.12 * wScale) * breath * rigVis;
      ventGlowMax = max(ventGlowMax, max(ventFill, ventHalo));
    }
  }

  // Composite tall bright white-tinted rigs over the plateau ridge.
  float rigFill = fillw(rigMinD, 0.16) * rigVis;
  vec3 rigRgb = mix(c0, c2, 0.52);
  rigRgb = mix(rigRgb, c1, clamp(ribMask * 0.55 + collarMask * 0.65, 0.0, 0.82));
  rigRgb = mix(rigRgb, c2, clamp(ventGlowMax, 0.0, 1.0));
  rigRgb = inked(rigRgb, rigMinD);

  vec4 rigLayer = vec4(rigRgb, max(rigFill, ventGlowMax * (1.0 - S)));
  outCol = rigOver(rigLayer, outCol);

  return vec4(outCol.rgb, clamp(outCol.a, 0.0, 1.0));
}
`,
});
