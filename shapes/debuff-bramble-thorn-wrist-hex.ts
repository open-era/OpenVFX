// Custom shapes for debuff.bramble-thorn-wrist-hex: a 3D-layered spiraling bramble vine cuff with bold hooked thorns,
// nestled hex buds and breathing sap ripples, plus a foreshortened thorned wrist-collar sigil ring.
import { defineShape } from '../core/define.ts';

/** Helical thorned bramble vine coiling around an invisible wrist with continuous front/back depth, thorns and buds. */
export const brambleCuff = defineShape({
  name: 'bramble-cuff',
  about: 'A spiraling bramble vine cuff with continuous front and back coils, bold hooked thorns and glowing hex buds.',
  params: { phase: 0, turns: 3, thorns: 6, thick: 0.078, breath: 1.0, bloom: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float tau = 6.2831853;
  float ang = p_phase * tau;

  // Gentle forearm taper (narrower at the wrist bottom, wider toward forearm top) + rhythmic coil breath.
  float yNorm = clamp((uv.y + 0.56) / 1.12, 0.0, 1.0);
  float breathWave = sin(uv.y * 4.5 - ang);
  float cuffW = 0.30 + 0.09 * yNorm + 0.036 * p_breath * breathWave;

  float xBox = abs(uv.x) - cuffW;
  float yBox = abs(uv.y) - 0.56;
  float inY = (1.0 - smoothstep(-0.02, 0.02, yBox));

  // Exact continuous 3D cylindrical wrap: front and back helices meet seamlessly at abs(uv.x) == cuffW.
  float sx = clamp(uv.x / max(cuffW, 0.05), -0.999, 0.999);
  float theta = asin(sx);
  float nTurns = max(1.0, p_turns);
  float stemPitch = 1.12 / nTurns;

  float frontCoord = yNorm * nTurns - theta / tau - p_phase;
  float backCoord = yNorm * nTurns + theta / tau - p_phase + 0.5;
  float fDist = abs(fract(frontCoord + 0.5) - 0.5) * stemPitch;
  float bDist = abs(fract(backCoord + 0.5) - 0.5) * stemPitch;

  // Vine stem thickness breathes subtly as the hex ripple climbs upward.
  float vineR = clamp(p_thick, 0.03, 0.105) * (0.94 + 0.14 * breathWave * clamp(p_breath, 0.0, 1.6));
  float dFront = max(fDist - vineR, max(xBox, yBox));
  float dBack = max(bDist - vineR * 0.84, max(xBox, yBox));

  // Bold hooked rose-bramble thorns jutting outward along both outer silhouette rims, spaced by p_thorns.
  float sideOut = abs(uv.x) - (cuffW - 0.03);
  float nThorns = max(2.0, p_thorns);
  float thornPitch = 1.12 / nThorns;
  float thornCoord = yNorm * nThorns - p_phase;
  float ty = (fract(thornCoord + 0.5) - 0.5) * thornPitch;
  float tFrac = clamp(sideOut / 0.21, 0.0, 1.0);
  // Hooked rose-thorn curve sweeping upward to a sharp barbed point.
  float tyHook = ty - 0.068 * tFrac * tFrac;
  float thornHalfW = 0.054 * max(0.0, 1.0 - tFrac * 0.94);
  float dThorn = max(abs(tyHook) - thornHalfW, max(max(-sideOut, sideOut - 0.21), yBox));

  // Small glowing rose-hex buds nestled directly along the front spiral vine centerline.
  float budX = abs(uv.x) - cuffW * 0.36;
  float dBud = max(length(vec2(budX, fDist)) - 0.038, max(xBox, yBox));

  float dVine = min(dFront, dBack);
  float dAll = min(min(dVine, dThorn), dBud);

  // Depth shading: back coils take c1 (secondary), front coils take c0 (primary), thorns & buds shine in c2 (accent).
  float frontMask = 1.0 - smoothstep(-0.014, 0.014, dFront);
  float budMask = 1.0 - smoothstep(-0.012, 0.012, dBud);
  float thornMask = (1.0 - smoothstep(-0.012, 0.012, dThorn)) * (1.0 - frontMask * 0.65);
  float cylShade = sqrt(max(0.0, 1.0 - sx * sx));
  float ripple = pow(0.5 + 0.5 * sin(uv.y * 5.4 - ang), 2.8) * clamp(0.45 + 0.48 * p_breath, 0.0, 1.3);

  vec3 backCol = mix(c1, c2, 0.16 + 0.18 * ripple);
  vec3 frontCol = mix(c0, c2, clamp(ripple * 0.48, 0.0, 0.85));
  frontCol = mix(c1, frontCol, 0.34 + 0.66 * cylShade);
  vec3 thornCol = mix(c2, c0, 0.22 * (1.0 - tFrac));
  vec3 budCol = mix(c2, c0, 0.18);

  vec3 col = mix(backCol, frontCol, frontMask);
  col = mix(col, thornCol, thornMask);
  col = mix(col, budCol, budMask * inY);

  float body = fillw(dAll, 0.18);
  float softHalo = EDGE * 0.44 * p_bloom * (0.4 + 0.6 * ripple) * halo(max(dAll, 0.0), 0.10);
  float alpha = mix(max(body, softHalo), body, flatMode);
  float inkD = dAll * 1.4;
  return vec4(inked(col, inkD), alpha);
}`,
});

/** Rotating thorned hex collar ring snugly hugging the wrist base in foreshortened perspective. */
export const wristSigil = defineShape({
  name: 'wrist-sigil',
  about: 'A rotating thorned hex collar ring hugging the wrist base.',
  params: { spin: 0, spikes: 6, bloom: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + p_spin;

  float nSpikes = max(3.0, p_spikes);
  float barb = pow(0.5 + 0.5 * sin(ang * nSpikes), 3.0) * 0.13;
  float dRing = abs(r - (0.56 + barb * 0.32)) - (0.058 + barb * 0.3);

  // Paint roles: c0 ring collar (accent), c1 shaded inner band (secondary), c2 bright thorn tips (core/primary).
  float tip = smoothstep(0.58, 0.68, r);
  float inner = (1.0 - smoothstep(0.48, 0.56, r));
  vec3 col = mix(c0, c1, inner * 0.68);
  col = mix(col, c2, tip * 0.78);

  float body = fillw(dRing, 0.18);
  float softHalo = EDGE * 0.45 * p_bloom * halo(max(dRing, 0.0), 0.11);
  float alpha = mix(max(body, softHalo), body, flatMode);
  float inkD = dRing * 1.45;
  return vec4(inked(col, inkD), alpha);
}`,
});
