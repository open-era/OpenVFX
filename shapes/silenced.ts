// Silenced status shapes: floating arcane speech-bubble rune and a diagonal prohibition bar that jolts and snaps in two.
// Every periodic pulse reads U (0..1 per 4/3 s loop) so stepped themes loop cleanly with zero seam jump.
import { defineShape } from '../core/define.ts';

const SDF_HELPERS = `
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

float sdDiamond(vec2 p, vec2 r) {
  vec2 q = abs(p);
  return (q.x / max(r.x, 1e-4) + q.y / max(r.y, 1e-4) - 1.0) * min(r.x, r.y) * 0.7071;
}

float strainPulse(float u, float joltAmt) {
  // Periodic straining pulse around U = 0.48..0.78 of each 1.33 s loop.
  float w = clamp((u - 0.48) / 0.30, 0.0, 1.0);
  float env = sin(w * 3.14159265);
  float peak = env * env * step(0.48, u) * step(u, 0.78);
  return clamp(peak * joltAmt, 0.0, 2.0);
}
`;

export const silenceRune = defineShape({
  name: 'silence-rune',
  about:
    'A floating speech-bubble holding a glowing arcane spell-rune: c0 accent rune & rim, c1 core flicker & freed radiance, c2 secondary bubble body. intact drops 1..0 on stop to glow free then vanish.',
  params: {
    jolt: 1,
    intact: 1,
    calm: 0,
    solid: 0,
  },
  glsl: `
${SDF_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float freed = clamp(1.0 - p_intact, 0.0, 1.0);
  float strain = strainPulse(U, p_jolt) * step(0.95, p_intact);
  float baseTension = clamp(p_jolt * 0.16, 0.0, 0.34) * step(0.95, p_intact);

  // Freed scale curve: swells brightly as the bar snaps away (freed 0..0.52), then shrinks cleanly to 0 by freed=0.86.
  float swell = 1.0 + 0.24 * sin(clamp(freed / 0.56, 0.0, 1.0) * 3.14159265);
  float shrink = 1.0 - smoothstep(0.54, 0.86, freed);
  float scale = mix(1.0 + 0.055 * strain, swell * shrink, step(0.005, freed));
  float live = step(0.04, scale);

  // Subtle horizontal tremor during the strain jolt (calm holds steady).
  float tremor = (1.0 - p_calm) * strain * 0.03 * sin(U * 88.0);
  vec2 p = (uv - vec2(tremor, 0.0)) / max(scale, 0.02);

  // Crisp speech bubble tucked cleanly inside the prohibition ring, with an unmistakable angled speech tail.
  float dBody = sdRoundBox(p - vec2(0.0, 0.09), vec2(0.48, 0.33), 0.20);
  // Speech tail: clean wedge pointing down-left toward the character's head.
  vec2 tp = p - vec2(-0.18, -0.26);
  float dTailL = dot(tp, normalize(vec2(-0.92, -0.39))) - 0.02;
  float dTailR = dot(tp, normalize(vec2(0.62, -0.78))) - 0.05;
  float dTailTop = tp.y - 0.14;
  float dTailBot = -tp.y - 0.20;
  float dTail = max(max(dTailL, dTailR), max(dTailTop, dTailBot));
  float dBubble = mix(10.0, min(dBody, dTail), live);

  // Mystical arcane spell-rune inside the bubble: bold hollow arcane diamond frame + radiant core star + flanking rune dots.
  vec2 rp = p - vec2(0.0, 0.09);
  float dOuterDia = abs(sdDiamond(rp, vec2(0.21, 0.21)));
  float dInnerCore = sdDiamond(rp, vec2(0.075, 0.075));
  float dHorizBar = sdSeg(rp, vec2(-0.16, 0.0), vec2(0.16, 0.0));
  float dVertBar = sdSeg(rp, vec2(0.0, -0.21), vec2(0.0, 0.21));
  float dDots = min(length(rp - vec2(-0.31, 0.0)) - 0.046, length(rp - vec2(0.31, 0.0)) - 0.046);

  float strokeW = max(mix(0.032, 0.040, S), 0.72 * PIXEL);
  float runeFrame = stroke(dOuterDia, strokeW);
  float runeCross = stroke(min(dHorizBar, dVertBar), strokeW * 0.75);
  float glyphA = max(max(runeFrame, runeCross), max(fillw(dInnerCore, 0.3), fillw(dDots, 0.3)));

  // Crisp speech-bubble inner rim highlight.
  float rimW = max(0.032, 0.72 * PIXEL);
  float rimA = stroke(dBubble + 0.035, rimW) * fillw(dBubble, 0.4);

  vec2 bFade = 1.0 - smoothstep(0.88, 0.99, abs(uv));
  float borderMask = bFade.x * bFade.y;

  float bodyMask = fillw(dBubble, 0.4);
  float freeFlare = sin(clamp(freed / 0.70, 0.0, 1.0) * 3.14159265) * step(0.005, freed);
  float flicker = clamp(strain * (0.55 + 0.45 * abs(sin(U * 64.0))) + baseTension + freeFlare * 1.15, 0.0, 1.2);

  // Soft outer arcane glow (crisp & controlled on light bg, brighter when freed); flat themes stay solid.
  float outerGlow = (1.0 - S) * EDGE * (0.28 + 0.48 * freeFlare + 0.22 * strain) * halo(max(dBubble, 0.0), 0.16 + 0.1 * freeFlare);

  // Bubble shading: rich c2 secondary body with crisp upper cel highlight, c0 accent rim & arcane sigil, c1 core flicker.
  float innerGrad = (1.0 - smoothstep(-0.28, 0.0, dBubble));
  float topSheen = smoothstep(0.14, 0.34, rp.y) * bodyMask * 0.25;
  vec3 fillCol = mix(c2, mix(c2, c0, 0.38), clamp(innerGrad * 0.55 + topSheen, 0.0, 1.0));
  fillCol = mix(fillCol, c0, clamp(rimA * 0.9, 0.0, 1.0));
  vec3 runeCol = mix(c0, c1, clamp(0.32 + 0.60 * flicker, 0.0, 1.0));
  vec3 col = mix(fillCol, runeCol, clamp(glyphA * bodyMask, 0.0, 1.0));
  col = mix(col, c1, clamp(freeFlare * 0.52 * bodyMask, 0.0, 0.74));

  float softA = max(bodyMask * clamp(0.84 + 0.16 * max(glyphA, rimA) + 0.14 * freeFlare, 0.0, 0.98), outerGlow);
  float a = mix(softA, bodyMask, S) * borderMask * live;
  vec3 outCol = inked(col, dBubble);

  return vec4(outCol, a * step(0.005, a));
}`,
});

export const silenceBar = defineShape({
  name: 'silence-bar',
  about:
    'A diagonal prohibition bar and ring in the bad role (c0 bad, c1 core flash, c2 secondary rim): jolts every 1.33 s and snaps cleanly into two separating halves as intact drops 1..0.',
  params: {
    thick: 1,
    jolt: 1,
    intact: 1,
    calm: 0,
    solid: 0,
  },
  glsl: `
${SDF_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float split = clamp(1.0 - p_intact, 0.0, 1.0);
  float strain = strainPulse(U, p_jolt) * step(0.95, p_intact);
  float baseClamp = clamp(p_jolt * 0.12, 0.0, 0.25) * step(0.95, p_intact);

  // When intact: bar jolts sharply with a quick rotational kick & scale clamp every 1.33 s.
  float joltRot = (1.0 - p_calm) * strain * 0.13 * sin(U * 54.0);
  float joltScale = 1.0 + 0.08 * strain;

  // When stopping (split 0..1): snaps apart fast with ease-out so the two halves visibly separate right away!
  float breakRaw = clamp(split / 0.72, 0.0, 1.0);
  float breakT = 1.0 - pow(1.0 - breakRaw, 2.2);
  float halfScale = 1.0 - smoothstep(0.40, 0.75, split);
  float live = step(0.05, halfScale);

  vec2 q = rot2(joltRot) * (uv / max(joltScale, 0.05));
  vec2 along = vec2(0.7071068, -0.7071068);
  vec2 perp = vec2(0.7071068, 0.7071068);
  float side = dot(q, along) >= 0.0 ? 1.0 : -1.0;

  // Separate the two snapped halves cleanly along the diagonal and kick them apart in opposite rotations.
  float sep = breakT * 0.30 * step(0.005, split);
  float breakAng = side * breakT * 0.34 * step(0.005, split) * (1.0 - 0.5 * p_calm);
  vec2 p = q - along * (side * sep) - perp * (side * sep * 0.24);
  p = rot2(-breakAng) * p;
  p /= max(halfScale, 0.05);

  float barHalfW = 0.076 * clamp(p_thick, 0.45, 1.8) * mix(1.0, 1.12, S);
  float ringW = 0.060 * clamp(p_thick, 0.45, 1.8) * mix(1.0, 1.10, S);
  float ringR = 0.69;

  // Outer prohibition ring + bold diagonal slash bar across the rune.
  float dRing = abs(length(p) - ringR) - ringW;
  float dSlash = sdSeg(p, vec2(-0.48, 0.48), vec2(0.48, -0.48)) - barHalfW;
  float dSign = min(dRing, dSlash);

  // Jagged snap fracture cleanly bisecting the bar and ring into two separate pieces on stop.
  float notch = 0.028 * sin(dot(p, perp) * 30.0);
  float cutDist = (0.04 + 0.04 * breakT) - side * dot(p, along) + notch;
  float dFinal = mix(dSign, max(dSign, cutDist), step(0.005, split));
  dFinal = mix(10.0, dFinal, live);

  vec2 bFade = 1.0 - smoothstep(0.88, 0.99, abs(uv));
  float borderMask = bFade.x * bFade.y;

  float body = fillw(dFinal, 0.38);
  float outerGlow = (1.0 - S) * EDGE * (0.36 + 0.32 * strain) * halo(max(dFinal, 0.0), 0.13);

  // Punchy bad-role colour with deep c2 bevel shadow and crisp c1 flash on strain jolt & snapped fracture tips.
  float centerRidge = 1.0 - smoothstep(0.0, barHalfW * 0.75, abs(dFinal + barHalfW * 0.68));
  float breakFlash = step(0.005, split) * (1.0 - smoothstep(0.0, 0.16, abs(cutDist))) * (1.0 - breakRaw * 0.35);
  float bevelShadow = smoothstep(-barHalfW * 0.35, 0.0, dFinal);

  vec3 col = mix(c0, c2, bevelShadow * 0.26);
  col = mix(col, c1, clamp(centerRidge * (0.16 + 0.52 * strain + baseClamp) + breakFlash * 0.94, 0.0, 0.95));

  float softA = max(body * 0.98, outerGlow);
  float a = mix(softA, body, S) * borderMask * live;
  float inkScale = max(1.0, 0.055 / max(min(barHalfW, ringW), 0.01));
  vec3 outCol = inked(col, dFinal * inkScale);

  return vec4(outCol, a * step(0.005, a));
}`,
});
