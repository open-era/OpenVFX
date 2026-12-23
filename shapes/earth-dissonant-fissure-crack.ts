// A buzzing stone rift along a grey scarp, drawn as two paired shapes that share one jagged fault line:
// `fissureScarp` is the fractured rock body (c1 asymmetric rocky scarp slabs, c0 buzzing lip shoulders,
// c2 recessed tectonic chasm) and `fissureLip` is the crisp skipping spark line and acoustic buzz aura drawn over it.
//
// All periodic motion reads `U * rate + p_phase` with an integer `rate`, never `T` or `SEED`, so the loop
// wraps cleanly at every frame rate (12 fps pixel, 15 fps toon, 60 fps neon).
import { defineShape } from '../core/define.ts';

const FISSURE_PARAMS = {
  /** Lip and crack width scale (0.45..1.85). */
  lip: 1,
  /** Jaggedness of the fault zigzags (0.25..1.5). */
  jag: 0.85,
  /** Buzz jolt cycles per period. Rounded to a whole number for seamless looping. */
  rate: 2,
  /** Buzz jolt and lip-shiver amplitude (0.3..1.8). */
  amp: 1,
  /** Edge spark-skip spacing density along both lips (0.45..1.85). */
  skip: 1,
  /** 1 for full buzz shiver, 0 for reduced motion. */
  calm: 1,
  /** Unzip progress along the crack length, 0..1. */
  open: 1,
  /** Phase offset in cycles (used to match intro handoff to the standing loop). */
  phase: 0,
};

const FISSURE_GLSL = `
float fissTri(float v) {
  return abs(fract(v) * 2.0 - 1.0) * 2.0 - 1.0;
}

float fissSpine(float x, float jag) {
  float y = 0.088 * fissTri(x * 1.1 + 0.16)
          + 0.052 * fissTri(x * 2.35 - 0.28)
          + 0.022 * fissTri(x * 4.7 + 0.54);
  return y * jag;
}

float fissSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

struct FissureField {
  float dy;
  float gap;
  float crackD;
  float branchD;
  float shoulderD;
  float plateD;
  float jolt;
  float tCyc;
  float along;
  float rock;
};

FissureField evalFissure(vec2 uv) {
  FissureField f;
  float rate = max(0.0, floor(p_rate + 0.5));
  f.tCyc = U * rate + p_phase;
  float cyc = 6.2831853 * f.tCyc;
  // Crisp short-jolt envelope: taut hum rising in sudden jolts, strictly periodic in tCyc.
  f.jolt = pow(0.5 + 0.5 * sin(cyc - 0.55 * sin(cyc)), 2.8) * p_calm;

  float bScale = clamp(p_open, 0.08, 1.0);
  float halfLen = 0.86 * bScale;
  // Needle-sharp tectonic taper to 0 at both crack tips (no blunt rectangular ends).
  float normX = abs(uv.x) / max(halfLen, 0.05);
  float taper = clamp(1.0 - normX * normX, 0.0, 1.0);
  taper = pow(taper, 0.72);
  f.along = (1.0 - smoothstep(0.28, 1.02, normX));

  float spine = fissSpine(uv.x, p_jag);
  float rawDy = uv.y - spine;
  float side = rawDy >= 0.0 ? 1.0 : -1.0;

  // Both sides of the crack shiver sharply against each other during each jolt.
  float shiver = sin(6.2831853 * f.tCyc * 5.0 + uv.x * 16.0) * 0.024 * f.jolt * p_amp * f.along;
  vec2 q = vec2(uv.x + side * shiver, uv.y);
  float spineQ = fissSpine(q.x, p_jag);
  f.dy = q.y - spineQ;

  float lipW = clamp(p_lip, 0.4, 2.0);
  float baseGap = (0.028 + 0.036 * lipW) * taper;
  float pulseGap = baseGap * (0.78 + 0.68 * f.jolt * p_amp);
  float edgeTooth = 0.011 * fissTri(q.x * 7.8 + side * 0.35) * p_jag * taper;
  f.gap = max(0.002, pulseGap + edgeTooth);

  // Main pinched tectonic crack SDF (negative inside the open chasm).
  float endCap = abs(q.x) - halfLen;
  float mainCrack = max(abs(f.dy) - f.gap, endCap);

  // Three crisp angular branch cracks scaled cleanly by bScale so intro never leaks outside the opening rift.
  vec2 a1 = vec2(-0.26 * bScale, fissSpine(-0.26 * bScale, p_jag));
  vec2 b1 = a1 + vec2(-0.22, 0.25 + 0.05 * p_jag) * bScale;
  float len1 = max(length(b1 - a1), 0.03);
  float t1 = clamp(1.0 - length(q - a1) / len1, 0.0, 1.0);
  float kink1 = 0.014 * fissTri(q.x * 6.4) * p_jag * bScale;
  float dB1 = fissSeg(q + vec2(0.0, kink1), a1, b1) - (0.014 + 0.010 * lipW) * t1;

  vec2 a2 = vec2(0.30 * bScale, fissSpine(0.30 * bScale, p_jag));
  vec2 b2 = a2 + vec2(0.23, -0.24 - 0.05 * p_jag) * bScale;
  float len2 = max(length(b2 - a2), 0.03);
  float t2 = clamp(1.0 - length(q - a2) / len2, 0.0, 1.0);
  float kink2 = 0.014 * fissTri(q.x * 5.8 + 0.4) * p_jag * bScale;
  float dB2 = fissSeg(q + vec2(0.0, kink2), a2, b2) - (0.013 + 0.009 * lipW) * t2;

  vec2 a3 = vec2(0.03 * bScale, fissSpine(0.03 * bScale, p_jag));
  vec2 b3 = a3 + vec2(0.15, 0.19 + 0.04 * p_jag) * bScale;
  float len3 = max(length(b3 - a3), 0.03);
  float t3 = clamp(1.0 - length(q - a3) / len3, 0.0, 1.0);
  float dB3 = fissSeg(q, a3, b3) - (0.011 + 0.008 * lipW) * t3;

  f.branchD = min(dB1, min(dB2, dB3));
  f.crackD = min(mainCrack, f.branchD);

  // Buzzing inner fracture shoulders hugging both sides of the rift and branches.
  float shWidth = (0.058 + 0.046 * lipW) * (0.45 + 0.55 * taper);
  f.shoulderD = min(max(abs(f.dy) - (f.gap + shWidth), endCap - 0.03 * bScale), f.branchD - 0.042 * bScale);

  // Asymmetric, stratified rock scarp ledges flanking the fault (grounded horizontal stone slabs, no vertical tufts).
  float rockNoise = fbm(q * vec2(2.8, 3.6) + vec2(1.4, -1.9));
  f.rock = rockNoise;
  float slabEnv = pow(clamp(1.0 - pow(abs(q.x) / max(halfLen + 0.08 * bScale, 0.06), 1.9), 0.0, 1.0), 0.52);
  float topProfile = (0.19 + 0.095 * lipW) * slabEnv
                   + (0.042 * sin(q.x * 2.8 + 0.6) + 0.022 * fissTri(q.x * 1.9 - 0.35) + (rockNoise - 0.5) * 0.055) * bScale;
  float botProfile = (0.175 + 0.095 * lipW) * slabEnv
                   + (0.038 * cos(q.x * 2.5 - 0.85) + 0.020 * fissTri(q.x * 1.7 + 0.65) + (rockNoise - 0.5) * 0.055) * bScale;
  float slabY = f.dy >= 0.0 ? (f.dy - max(0.025, topProfile)) : (-f.dy - max(0.025, botProfile));
  float slabX = abs(q.x) - (halfLen + 0.075 * bScale);
  float plateMain = max(slabY, slabX);
  float plateBranch = f.branchD - (0.072 + 0.028 * lipW) * bScale;
  f.plateD = min(plateMain, plateBranch);
  return f;
}
`;

export const fissureScarp = defineShape({
  name: 'fissure-scarp',
  about:
    'Fractured stone scarp and jagged fault crack: c1 asymmetric faceted rock ledges, c0 buzzing lip shoulders ' +
    'hugging the fault and branches, and a c2 deep tectonic chasm down the centre.',
  params: FISSURE_PARAMS,
  glsl: `${FISSURE_GLSL}
vec4 shape(vec2 uv) {
  FissureField f = evalFissure(uv);
  float edgeGuard = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));

  float plateA = fill(f.plateD) * edgeGuard;
  float shA = fill(f.shoulderD) * plateA;
  float crackA = fill(f.crackD) * plateA;

  // Crisp terraced rock shading on the scarp plates (stepped cel bevels on flat/pixel themes).
  float flatMode = 1.0 - smoothstep(0.05, 0.25, EDGE);
  float slopeShade = clamp(0.62 + 0.32 * (uv.y - fissSpine(uv.x, p_jag)) * 2.4, 0.38, 1.0);
  float facetRaw = f.rock * 0.62 + 0.38 * slopeShade;
  float facet = mix(facetRaw, floor(facetRaw * 3.0 + 0.35) / 3.0, flatMode);
  vec3 rockCol = c1 * (0.68 + 0.48 * facet);

  // Raised buzzing lip shoulders in c0 brightening sharply on jolts.
  float lipWave = 0.80 + 0.36 * f.jolt * p_amp + 0.12 * fissTri(uv.x * 9.0);
  vec3 lipCol = c0 * clamp(lipWave, 0.70, 1.32);

  // Deep recessed tectonic chasm in c2 (darker outer walls, bright energized throat seam).
  float throat = smoothstep(0.0, -max(f.gap * 0.65, 0.015), f.crackD);
  vec3 chasmCol = mix(c2 * 0.58, c2 * (1.12 + 0.32 * f.jolt), throat);

  vec3 col = mix(rockCol, lipCol, shA);
  col = mix(col, chasmCol, crackA);

  // Crisp bevel fracture line separating rock ledges from inner lip shoulders on inked themes.
  float innerInk = stroke(f.shoulderD, 0.014) * plateA * smoothstep(0.0, 0.08, uStyle.z);
  col = mix(col, INK, innerInk * 0.58);
  // Crisp crevice rim line around the open crack on inked themes.
  float crackInk = stroke(f.crackD, 0.012) * plateA * smoothstep(0.0, 0.08, uStyle.z);
  col = mix(col, INK, crackInk * 0.65);

  vec3 outCol = inked(col, f.plateD);
  return vec4(outCol, clamp(plateA, 0.0, 1.0));
}
`,
});

export const fissureLip = defineShape({
  name: 'fissure-lip',
  about:
    'Crisp skipping spark beads racing along both jagged rift lips plus an electric buzz rim and soft acoustic halo.',
  params: FISSURE_PARAMS,
  glsl: `${FISSURE_GLSL}
vec4 fissOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

vec4 shape(vec2 uv) {
  FissureField f = evalFissure(uv);
  float edgeGuard = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));

  // Soft outer buzz aura on glowing themes only (restrained so the jagged crack silhouette stays crisp).
  float haloA = EDGE * (0.24 + 0.30 * f.jolt * p_amp) * halo(max(f.crackD, 0.0), 0.20) * edgeGuard;
  vec4 outCol = vec4(c2, clamp(haloA, 0.0, 0.68));

  // Fine electric rim tracing the crack perimeter and branch fissures, surging on each jolt.
  float rimW = 0.014 + 0.010 * f.jolt * p_amp;
  float rimA = max(stroke(f.crackD, rimW), EDGE * 0.45 * halo(abs(f.crackD), 0.048)) * edgeGuard;
  outCol = fissOver(vec4(c0, clamp(rimA * (0.58 + 0.42 * f.jolt), 0.0, 1.0)), outCol);

  // Distinct skipping white/core spark beads darting in opposite directions along the upper and lower crack lips.
  float skipFreq = 3.2 + 3.8 * clamp(p_skip, 0.4, 2.0);
  float phaseMove = 6.2831853 * f.tCyc * 2.0;
  float wTop = sin(uv.x * skipFreq * 3.1415926 - phaseMove + 0.7 * fissTri(uv.x * 3.1));
  float wBot = sin(uv.x * skipFreq * 3.1415926 + phaseMove - 0.7 * fissTri(uv.x * 3.3 + 0.4));
  // Tight, high-contrast spark beads so each edge shows crisp skipping pinpoints/dashes instead of a blur.
  float beadTop = smoothstep(0.72, 0.95, wTop);
  float beadBot = smoothstep(0.72, 0.95, wBot);

  float dTop = abs(f.dy - f.gap);
  float dBot = abs(f.dy + f.gap);
  float bandW = 0.022 + 0.010 * clamp(p_lip, 0.4, 2.0);
  float topMask = stroke(dTop, bandW) * beadTop * f.along * edgeGuard;
  float botMask = stroke(dBot, bandW) * beadBot * f.along * edgeGuard;
  float skipA = clamp(max(topMask, botMask) * (0.85 + 0.45 * f.jolt), 0.0, 1.0);

  vec3 sparkCol = mix(c0, c1, clamp(0.62 + 0.38 * max(beadTop, beadBot), 0.0, 1.0));
  outCol = fissOver(vec4(sparkCol, skipA), outCol);

  // Fine keening central filament flaring inside the chasm on jolts.
  float coreLine = stroke(abs(f.dy), 0.009 + 0.007 * f.jolt) * fill(f.crackD) * edgeGuard;
  outCol = fissOver(vec4(mix(c0, c1, 0.72), coreLine * (0.45 + 0.55 * f.jolt)), outCol);

  return vec4(outCol.rgb, clamp(outCol.a, 0.0, 1.0));
}
`,
});
