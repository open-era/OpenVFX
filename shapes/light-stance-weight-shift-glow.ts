// Custom shapes for light.stance-weight-shift-glow: a packed-earth bare-heel pressure imprint,
// spreading pale pressure rings with radial load lines, and a brief damp catch-light sheen on lift.
import { defineShape } from '../core/define.ts';

const SWS_HELPERS = `
float swsEllipse(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}

float swsSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 swsOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

/** Compacted earth ground bed with a bare-heel pressure indentation, organic soil displacement and damp sheen. */
export const packedEarthPrint = defineShape({
  name: 'sws-packed-earth',
  about:
    'A pressed patch of compacted earth under a bare heel: c0 packed soil bed, c1 displaced pale earth rim and contours, c2 mottled damp moisture sheen.',
  params: {
    /** Pressure depth & rim prominence. */
    pressure: 1.0,
    /** Strength of the damp earth sheen catching light around the heel depression. */
    damp: 1.0,
    /** Whole number of breathing pressure waves per loop period. */
    waves: 1,
    /** Constant per-play angle/phase offset 0..1. */
    phase: 0,
    /** 1 for flat themes (crisp inked earth patch & cel-shaded dampness), 0 for soft feathered ground decal. */
    solid: 0,
  },
  glsl: `${SWS_HELPERS}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = (1.0 - smoothstep(0.78, 0.98, max(abs(uv.x), abs(uv.y))));

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float nWave = max(1.0, floor(p_waves + 0.5));
  float breath = 0.5 + 0.5 * cos(TURN * (U * nWave + p_phase));

  // Organic compacted-earth patch with natural wavy soil edge (feathered into ground in soft themes, crisp in flat).
  float edgeWobble = (vnoise(vec2(cos(ang), sin(ang)) * 3.4 + PLAY * 5.0) - 0.5) * 0.14
                   + (vnoise(vec2(cos(ang), sin(ang)) * 7.2 + 2.1) - 0.5) * 0.05;
  float dBed = r - (0.76 + edgeWobble);
  float bedSoft = mix(0.42, 0.14, S);
  float bedA = fillw(dBed, bedSoft);
  float soilTex = vnoise(uv * 11.0 + 3.1);
  float soilFine = vnoise(uv * 22.0 + 7.4);
  vec3 bedCol = mix(c0 * 0.70, c0, 0.30 + 0.45 * soilTex + 0.18 * soilFine * (1.0 - 0.45 * S));

  // Mottled organic dampness pool radiating outward around the pressed heel (strong real share of accent c2, non-bullseye!).
  float dampNoise = vnoise(uv * 4.5 + vec2(PLAY * 3.0, 1.4));
  float dDampPool = r - (0.58 + (dampNoise - 0.5) * 0.24);
  float dampMask = fillw(dDampPool, mix(0.34, 0.14, S)) * bedA;
  float sheenDir = 0.52 + 0.48 * cos(ang - 0.75 - TURN * U);
  float dampAmt = clamp(p_damp * (0.48 + 0.42 * sheenDir), 0.22, 1.45);
  bedCol = mix(bedCol, c2, dampMask * clamp(0.36 + 0.30 * dampAmt, 0.28, 0.76));

  // Unmistakable bare-heel & midfoot arch indentation pressed into the packed earth.
  float dHeel = swsEllipse(uv - vec2(-0.02, -0.10), vec2(0.18, 0.21));
  float dMid = swsEllipse(rot2(-0.18) * (uv - vec2(0.05, 0.16)), vec2(0.13, 0.15));
  float dPrint = swsSmin(dHeel, dMid, 0.08);
  float printIn = fillw(dPrint, 0.15) * bedA;
  // Depressed inner heel darker; displaced compacted earth mound around the heel rim bright in c1/c2.
  bedCol = mix(bedCol, c0 * 0.48, printIn * 0.68);
  float mound = (1.0 - smoothstep(0.0, 0.12, max(dPrint, 0.0))) * (1.0 - printIn) * bedA;
  bedCol = mix(bedCol, mix(c1, c2, 0.38), mound * clamp(0.55 + 0.35 * p_pressure * (0.72 + 0.28 * breath), 0.35, 0.96));

  // Fine compacted rim contour ridge near the pressed earth perimeter.
  float rimW = max(0.020 * clamp(p_pressure, 0.4, 1.8), 0.90 * PIXEL);
  float printRim = stroke(dPrint, rimW) * bedA;
  bedCol = mix(bedCol, c1, printRim * 0.82);

  // Soft outer fade in soft themes so the packed earth blends seamlessly into the courtyard floor.
  float softOuter = mix((1.0 - smoothstep(0.46, 0.84, r + edgeWobble * 0.5)), 1.0, S);
  float outA = bedA * mix(0.86 * softOuter, 1.0, S);
  return vec4(inked(bedCol, dBed), clamp(outA * edgeFade, 0.0, 1.0));
}`,
});

/** Spreading pale earth-pressure rings & radial load-bearing lines pulsing seamlessly outward from the heel. */
export const heelPressureRings = defineShape({
  name: 'sws-pressure-rings',
  about:
    'Pale concentric rings of pressed earth and radial load lines spreading seamlessly outward from a settled heel: c0 main pressure rings, c1 bright heel core and crest, c2 radial stress ticks and damp glow.',
  params: {
    /** Strength & width of the spreading pressure rings and radial load lines. */
    pressure: 1.0,
    /** How gradually outward rings linger before fading (0.45 snappy near heel, 1.8 broad lingering rings). */
    linger: 1.0,
    /** Whole number of spreading pulses per loop period. */
    waves: 1,
    /** Number of radial load-bearing earth ticks around the heel (rounded to whole). */
    radials: 10,
    /** Damp catch-light glow factor. */
    damp: 1.0,
    /** Constant per-play phase offset 0..1. */
    phase: 0,
    /** Thickness multiplier (thinned cleanly on close). */
    width: 1.0,
    /** 1 for flat themes (crisp un-inked solid lines), 0 for luminous soft lines. */
    solid: 0,
  },
  thin: 'width',
  glsl: `${SWS_HELPERS}
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float edgeFade = (1.0 - smoothstep(0.78, 0.98, max(abs(uv.x), abs(uv.y))));

  float wMul = max(p_width, 0.0);
  float on = step(mix(0.005, 1.4 * px, S), wMul);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float pres = clamp(p_pressure, 0.25, 2.2);
  float linger = clamp(p_linger, 0.35, 2.0);
  float nWave = max(1.0, floor(p_waves + 0.5));

  // Subtle organic earth ripple distortion so the spreading rings read as pressed earth, not rigid laser circles.
  float organic = (vnoise(vec2(cos(ang), sin(ang)) * 4.5 + PLAY * 3.0) - 0.5) * 0.045;
  float ro = r + organic;

  // Primary bold spreading pressed-earth ring + finer secondary echo ring (seamless fract loop!).
  float t1 = fract(U * nWave + p_phase);
  float t2 = fract(U * nWave + p_phase + 0.55);
  float r1 = mix(0.20, 0.86, 1.0 - (1.0 - t1) * (1.0 - t1));
  float r2 = mix(0.20, 0.82, 1.0 - (1.0 - t2) * (1.0 - t2));
  float fadeCut = clamp(0.50 + 0.42 * (linger - 0.35) / 1.65, 0.42, 0.96);
  float env1 = smoothstep(0.0, 0.12, t1) * (1.0 - smoothstep(fadeCut * 0.52, fadeCut, t1));
  float env2 = smoothstep(0.0, 0.14, t2) * (1.0 - smoothstep(fadeCut * 0.50, fadeCut * 0.92, t2));

  float ringW1 = max(0.036 * wMul * (0.65 + 0.35 * pres) * (0.45 + 0.55 * env1), 0.95 * PIXEL);
  float ringW2 = max(0.020 * wMul * (0.65 + 0.35 * pres) * (0.45 + 0.55 * env2), 0.85 * PIXEL);
  float dR1 = abs(ro - r1);
  float dR2 = abs(ro - r2);
  float a1 = max(stroke(dR1, ringW1) * step(0.08, env1), (1.0 - S) * EDGE * 0.72 * halo(dR1, 0.065 * (0.7 + 0.3 * pres)) * env1) * mix(env1, step(0.14, env1), S);
  float a2 = max(stroke(dR2, ringW2) * step(0.10, env2), (1.0 - S) * EDGE * 0.48 * halo(dR2, 0.045 * (0.7 + 0.3 * pres)) * env2) * mix(env2 * 0.78, step(0.20, env2) * 0.9, S);

  vec3 col1 = mix(c0, c1, clamp(0.42 + 0.55 * (1.0 - t1), 0.0, 1.0));
  vec3 col2 = mix(c2, c0, clamp(0.40 + 0.45 * (1.0 - t2), 0.0, 1.0));
  vec4 acc = vec4(col1, clamp(a1, 0.0, 1.0));
  acc = swsOver(vec4(col2, clamp(a2, 0.0, 1.0)), acc);

  // Settled-heel core pressure contour breathing gently with weight shift.
  float breath = 0.5 + 0.5 * cos(TURN * (U * nWave + p_phase));
  float dCore = abs(ro - (0.23 + 0.018 * breath));
  float coreW = max(0.024 * wMul * (0.7 + 0.3 * pres), 0.95 * PIXEL);
  float coreA = max(stroke(dCore, coreW) * step(0.12, wMul), (1.0 - S) * EDGE * 0.65 * pres * halo(dCore, 0.06));
  acc = swsOver(vec4(mix(c0, c1, 0.68 + 0.25 * breath), clamp(coreA, 0.0, 1.0)), acc);

  // Fine radial earth-load fissures fanning outward around the settled heel as the wave passes.
  float nRad = max(4.0, floor(p_radials + 0.5));
  float sector = TURN / nRad;
  float aMod = abs(mod(ang + sector * 0.5, sector) - sector * 0.5);
  float dAng = aMod * max(r, 0.16);
  float radOuter = min(0.36 + 0.28 * clamp(pres * 0.65, 0.25, 1.05) * (0.7 + 0.3 * linger * 0.6), max(r1, 0.44));
  float inRadSpan = smoothstep(0.24, 0.29, r) * (1.0 - smoothstep(radOuter - 0.06, radOuter, r));
  float radW = max(0.014 * wMul * (0.65 + 0.35 * pres), 0.85 * PIXEL);
  float waveHit = max(exp(-pow(abs((ro - r1) / 0.14), 2.0)) * env1, exp(-pow(abs((ro - r2) / 0.12), 2.0)) * env2);
  float radA = max(stroke(dAng, radW), (1.0 - S) * EDGE * 0.48 * halo(dAng, 0.035)) * inRadSpan * mix(0.45 + 0.55 * waveHit, 0.92, S) * step(0.14, wMul);
  vec3 radCol = mix(c2, c1, clamp(waveHit * 0.85, 0.0, 1.0));
  acc = swsOver(vec4(radCol, clamp(radA * (0.62 + 0.35 * clamp(p_damp, 0.2, 1.6)), 0.0, 1.0)), acc);

  return vec4(acc.rgb, clamp(acc.a * on * edgeFade, 0.0, 1.0));
}`,
});

/** Brief damp catch-light sheen gliding across the pressed heel print as the foot lifts off on stop(). */
export const dampCatchSheen = defineShape({
  name: 'sws-damp-sheen',
  about:
    'A brief pale dampness sheen that catches light across the lifted heel imprint: c0 bright damp catch-light, c1 soft moisture ring.',
  params: {
    /** Sweep position of the light catch across the damp heel print (-0.8 to +0.8). */
    sweep: 0.0,
    /** Damp sheen brightness. */
    damp: 1.0,
    /** Width/size scale for clean flat-theme shrinking. */
    width: 1.0,
    /** 1 for flat themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `${SWS_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float edgeFade = (1.0 - smoothstep(0.78, 0.98, max(abs(uv.x), abs(uv.y))));
  float wMul = max(p_width, 0.0);
  float dHeel = swsEllipse(uv - vec2(-0.02, -0.08), vec2(0.28 * wMul, 0.31 * wMul));
  float dArch = swsEllipse(rot2(-0.18) * (uv - vec2(0.05, 0.16)), vec2(0.20 * wMul, 0.22 * wMul));
  float dOval = swsSmin(dHeel, dArch, 0.08);
  float mask = fillw(dOval, 0.18) * step(0.10, wMul);
  float diag = dot(uv, vec2(0.76, 0.65));
  float band = 1.0 - smoothstep(0.0, mix(0.28, 0.18, S), abs(diag - p_sweep));
  float a = mask * (0.28 + 0.72 * band) * clamp(p_damp * 0.85, 0.25, 1.0);
  float flatA = mask * step(0.28, band) * step(0.18, wMul);
  vec3 col = mix(c1, c0, clamp(band * 0.9, 0.0, 1.0));
  return vec4(col, clamp(mix(a, flatA, S) * edgeFade, 0.0, 1.0));
}`,
});
