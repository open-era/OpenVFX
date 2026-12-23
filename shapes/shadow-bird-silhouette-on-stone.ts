// Shapes for shadow.bird-silhouette-on-stone: a rugged weathered stone monolith and a cast perched bird silhouette.
import { defineShape } from '../core/define.ts';

/**
 * A rugged weathered stone monolith / boulder face with chiseled angular rock facets,
 * a natural perched terrace contour, hairline fractures, and directional sunlight catch-light.
 * c0 is the sunlit stone face (primary), c1 is shaded rock bevel & mineral fissures (accent),
 * c2 is the bright sunlit upper stone facet highlight (core).
 */
export const weatheredStoneSlab = defineShape({
  name: 'weathered-stone-slab',
  about: 'A rugged chiseled stone boulder face with angular facets, mineral strata and sunlit bevels.',
  params: { lightAngle: 0.45, grain: 1.0, seed: 0.0 },
  thin: '',
  glsl: `float stSegD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float stSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// Half-plane distance helper for sculpted angular stone facets.
float stPlane(vec2 p, vec2 n, float d0) {
  return dot(p, normalize(n)) - d0;
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.004);
  float softMix = smoothstep(0.18, 0.45, EDGE);
  float sAng = p_seed * 6.28318;
  float flip = sin(sAng) >= 0.0 ? 1.0 : -1.0;

  // Sculpted asymmetric standing stone / craggy boulder made from beveled rock planes.
  vec2 q = uv;
  float jag = 0.022 * sin(q.y * 7.5 + sAng) + 0.014 * cos(q.x * 8.0 - sAng * 1.4);

  // Main standing rock slab: wider rugged base, tapered craggy sides, sloped shoulder & flat-ish top ridge.
  float pBot = -q.y - 0.72;
  float pTop = stPlane(q, vec2(0.16 * flip, 1.0), 0.68);
  float pTopCut = stPlane(q, vec2(-0.52 * flip, 0.85), 0.66);
  float pLeft = stPlane(q, vec2(-0.96, 0.24), 0.72);
  float pRight = stPlane(q, vec2(0.95, 0.28), 0.74);
  float pRightStep = stPlane(q, vec2(0.74, 0.67), 0.76);
  float pBotLeft = stPlane(q, vec2(-0.78, -0.62), 0.88);
  float pBotRight = stPlane(q, vec2(0.80, -0.60), 0.90);

  float dMain = max(max(pBot, pTop), max(pTopCut, pRightStep));
  dMain = max(dMain, max(pLeft, pRight));
  dMain = max(dMain, max(pBotLeft, pBotRight)) - 0.035 + jag;

  // Low side rock buttress / shoulder anchoring the stone naturally on one side.
  vec2 shC = vec2(flip * 0.56, -0.44);
  vec2 shRel = abs(q - shC) - vec2(0.24, 0.20);
  float dButtress = length(max(shRel, 0.0)) + min(max(shRel.x, shRel.y), 0.0) - 0.06 + jag * 0.7;
  float d = stSmin(dMain, dButtress, 0.07);

  // Subtle carved chisel notch near upper shoulder.
  float dNotch = length(q - vec2(-flip * 0.62, 0.48)) - 0.11;
  d = max(d, -dNotch);

  float edgeFade = 1.0 - smoothstep(0.92, 1.0, max(abs(uv.x), abs(uv.y)));
  float bodyCov = fillw(d, 0.42) * edgeFade;
  float outerHalo = softMix * halo(max(d, 0.0), 0.07) * 0.24 * edgeFade;
  float alpha = max(bodyCov, outerHalo);
  if (alpha <= 0.001) return vec4(0.0);

  // Directional virtual sunlight vector across the stone face.
  vec2 lightDir = normalize(vec2(-sin(p_lightAngle), cos(p_lightAngle)));
  vec2 stoneNormal = normalize(vec2(q.x * 1.1, q.y * 0.95) + vec2(0.001));
  float rimFactor = smoothstep(-0.24, -0.015, d);
  float lightFace = dot(stoneNormal, lightDir);

  // Crisp sunlit upper-side rock chamfer and broad shaded lower-opposite rock bevel.
  float sunBevel = rimFactor * smoothstep(0.08, 0.68, lightFace);
  float shadeBevel = rimFactor * smoothstep(-0.04, 0.66, -lightFace);
  float buttressShade = (1.0 - smoothstep(-0.08, 0.08, dButtress)) * 0.48;

  // Natural layered stone strata and fine chiseled rock grain (wrapped for GPU hash stability).
  vec2 nCoord = fract((q * 2.4 + vec2(p_seed * 1.7, p_seed * 0.9)) * 0.25) * 4.0;
  float grainN = vnoise(nCoord * 2.8);
  float strata = 0.5 + 0.5 * sin(q.y * 12.0 + q.x * 3.8 + grainN * 2.4 + sAng);
  float grainAmt = clamp(p_grain, 0.3, 1.6);

  // Horizontal weathered perch ledge line near bottom-third where the bird shadow anchors.
  float ledgeY = -0.46 + 0.02 * sin(q.x * 6.0 + sAng);
  float dLedge = stSegD(q, vec2(-0.56, ledgeY), vec2(0.58, ledgeY + 0.02)) - max(0.012, 0.75 * px);
  float ledgeMask = fillw(dLedge, 0.045) * 0.62;

  // Angular stone fractures near corners (leaving central face clean so the bird silhouette shines).
  float cShift = 0.05 * sin(sAng);
  float dCrack1 = stSegD(q, vec2(-0.64, 0.30 + cShift), vec2(-0.34, 0.18 + cShift));
  float dCrack1b = stSegD(q, vec2(-0.34, 0.18 + cShift), vec2(-0.26, 0.02 + cShift));
  float dCrack2 = stSegD(q, vec2(0.60, -0.22 - cShift), vec2(0.32, -0.36 - cShift));
  float dCrack = min(min(dCrack1, dCrack1b), dCrack2) - max(0.012, 0.75 * px);
  float crackMask = fillw(dCrack, 0.045) * 0.76 * clamp(grainAmt * 0.85, 0.35, 1.0);

  // Chiseled stone shading: bright sunlit central face (c0), sunlit upper chamfer & strata (c2),
  // shaded lower-opposite rock bevel, side buttress & carved fractures (c1).
  float faceGrad = clamp(0.5 + 0.42 * dot(q, lightDir), 0.0, 1.0);
  vec3 rgb = mix(c0, c2, clamp(faceGrad * 0.24 + sunBevel * 0.68 + strata * 0.16 * grainAmt, 0.0, 0.78));
  rgb = mix(rgb, c1, clamp(shadeBevel * 0.78 + buttressShade * 0.85 + crackMask * 0.72 + ledgeMask * 0.56, 0.0, 0.88));

  vec3 inkedRgb = inked(rgb, d);
  vec3 haloRgb = mix(c0, c2, 0.45);
  float solidShare = clamp(bodyCov / max(alpha, 0.0001), 0.0, 1.0);
  vec3 outRgb = mix(haloRgb, inkedRgb, solidShare);
  return vec4(outRgb, alpha);
}`,
});

/**
 * A crisp cast silhouette of a perched bird with head, pointed beak, arched fluttering wing with fanned
 * primary feathers, forked tail and slender talons, leaning and shifting with the virtual light angle.
 * c0 is the shadow umbra (secondary), c1 is the penumbra rim (accent), c2 is subtle stone-grain bleed (primary).
 */
export const perchedBirdSilhouette = defineShape({
  name: 'perched-bird-silhouette',
  about: 'A cast silhouette of a perched bird with pointed beak, arched fluttering wings, forked tail and penumbra rim.',
  params: { lightAngle: 0.45, sway: 0.0, wingLift: 0.55, flap: 0.0, soft: 0.45, bob: 0.0 },
  thin: '',
  glsl: `float bdSegD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float bdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

float bdSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.004);
  float softMix = smoothstep(0.18, 0.45, EDGE);

  // Cast-shadow lean and subtle vertical stretch driven by virtual light angle and sway.
  float lean = clamp(p_lightAngle * 0.24 + p_sway * 0.08, -0.32, 0.32);
  float stretchY = 1.0 + 0.08 * abs(p_lightAngle);
  vec2 p = vec2(uv.x - (uv.y + 0.42) * lean, uv.y / stretchY);

  float lift = clamp(p_wingLift + 0.16 * p_flap, 0.04, 1.12);
  float headBob = clamp(p_bob, -1.0, 1.0);

  // 1. Plump bird torso & curved breast (tilted upward-right).
  float dTorso = bdTaper(p, vec2(-0.15, -0.17), vec2(0.14, 0.14), 0.125, 0.105);
  float dBreast = length(p - vec2(0.11, -0.02)) - 0.138;
  float dBody = bdSmin(dTorso, dBreast, 0.06);

  // 2. Neck, crisp rounded head, subtle nape crest and razor-clear pointed beak facing +x.
  vec2 headC = vec2(0.25 + 0.018 * headBob, 0.37 + 0.022 * headBob);
  float dNeck = bdTaper(p, vec2(0.11, 0.12), headC + vec2(-0.02, -0.04), 0.082, 0.068);
  float dHead = length(p - headC) - 0.110;
  float dCrest = bdTaper(p, headC + vec2(-0.04, 0.07), headC + vec2(-0.15, 0.11 + 0.01 * headBob), 0.032, 0.008);
  vec2 beakBase = headC + vec2(0.08, 0.005);
  vec2 beakTip = headC + vec2(0.30, 0.028 + 0.022 * headBob);
  float dBeak = bdTaper(p, beakBase, beakTip, 0.046, max(0.007, 0.65 * px));

  dBody = bdSmin(dBody, dNeck, 0.045);
  dBody = bdSmin(dBody, dHead, 0.028);
  dBody = bdSmin(dBody, dCrest, 0.016);
  dBody = bdSmin(dBody, dBeak, 0.012);

  // 3. Notched / forked tail feathers sweeping downward-left to balance the perched silhouette.
  float dTailTop = bdTaper(p, vec2(-0.12, -0.14), vec2(-0.58, -0.37), 0.058, max(0.024, 0.9 * px));
  float dTailBot = bdTaper(p, vec2(-0.15, -0.19), vec2(-0.48, -0.50), 0.052, max(0.022, 0.9 * px));
  float dTail = bdSmin(dTailTop, dTailBot, 0.020);
  dBody = bdSmin(dBody, dTail, 0.038);

  // 4. Primary near wing: folds sleekly along back at low wingLift, arches high & fans wide at high wingLift.
  vec2 sh = vec2(0.02, 0.08);
  vec2 wrist = mix(vec2(-0.18, 0.04), vec2(-0.26, 0.42), lift);
  vec2 tip = mix(vec2(-0.36, -0.15), vec2(-0.64, 0.54), lift);
  float dWIn = bdTaper(p, sh, wrist, 0.115, 0.088);
  float dWOut = bdTaper(p, wrist, tip, 0.084, 0.038);
  float dWing = bdSmin(dWIn, dWOut, 0.052);

  // 4 fanned primary pinion feathers extending from the raised wingtip when lifted.
  float fanAmt = smoothstep(0.12, 0.65, lift);
  float dPinions = 10.0;
  for (int i = 0; i < 4; i++) {
    float frac = float(i) / 3.0;
    vec2 fRoot = mix(wrist + vec2(-0.08, 0.04), tip, 0.45 + 0.55 * frac);
    float ang = mix(2.20, 3.04, frac) + 0.14 * (1.0 - lift);
    float fLen = mix(0.23, 0.16, frac) * (0.28 + 0.72 * fanAmt);
    vec2 fTip = fRoot + vec2(cos(ang), sin(ang)) * fLen;
    float df = bdTaper(p, fRoot, fTip, max(0.026, 0.85 * px), max(0.011, 0.75 * px));
    dPinions = min(dPinions, df);
  }
  dWing = bdSmin(dWing, dPinions, 0.018);

  // 5. Far / second raised wing peeking clearly above the back shoulder for instant twin-wing clarity.
  vec2 farRoot = vec2(0.08, 0.13);
  vec2 farWrist = mix(vec2(0.01, 0.15), vec2(0.06, 0.48), lift);
  vec2 farTip = mix(vec2(-0.12, 0.05), vec2(-0.16, 0.70), lift);
  float dFarIn = bdTaper(p, farRoot, farWrist, 0.072, 0.058);
  float dFarOut = bdTaper(p, farWrist, farTip, 0.055, max(0.018, 0.85 * px));
  float dFarWing = bdSmin(dFarIn, dFarOut, 0.038);

  float dBird = bdSmin(dBody, dWing, 0.034);
  dBird = bdSmin(dBird, dFarWing, 0.028);

  // 6. Slender perched legs, gripping talons and stone-perch contact bar.
  float legW = max(0.020, 0.95 * px);
  float dLeg1 = bdSegD(p, vec2(0.06, -0.18), vec2(0.09, -0.45)) - legW;
  float dLeg2 = bdSegD(p, vec2(-0.04, -0.18), vec2(-0.02, -0.43)) - legW * 0.92;
  float dToe1 = bdSegD(p, vec2(0.01, -0.45), vec2(0.18, -0.46)) - max(0.016, 0.85 * px);
  float dToe2 = bdSegD(p, vec2(-0.09, -0.43), vec2(0.05, -0.44)) - max(0.015, 0.85 * px);
  float dPerchShadow = bdTaper(p, vec2(-0.22, -0.48), vec2(0.26, -0.48), 0.024, 0.020);
  float dLegs = min(min(dLeg1, dLeg2), min(dToe1, dToe2));
  dLegs = bdSmin(dLegs, dPerchShadow, 0.018);

  float d = bdSmin(dBird, dLegs, 0.015);

  // Penumbra width controlled cleanly by p_soft; fillw keeps beak, feathers and talons crisp in soft themes.
  float penW = mix(0.018, 0.098, clamp(p_soft, 0.0, 1.0));
  float edgeFade = 1.0 - smoothstep(0.92, 1.0, max(abs(uv.x), abs(uv.y)));

  float umbraCov = fillw(d, 0.22) * edgeFade;
  float penCov = fillw(d - penW * 0.58, 0.28) * edgeFade;
  float rimOnly = clamp(penCov - umbraCov, 0.0, 1.0);
  float softHalo = softMix * halo(max(d, 0.0), penW * 1.15 + 0.020) * 0.42 * edgeFade;

  // Solid opaque silhouette in both soft and flat themes so it cuts boldly across the sunlit stone.
  float umbraA = umbraCov * mix(1.0, 0.98, softMix);
  float rimA = rimOnly * mix(1.0, 0.82, softMix);
  float alpha = max(umbraA, max(rimA, softHalo));
  if (alpha <= 0.001) return vec4(0.0);

  // Deepen the cast shadow umbra in soft/luminous themes while preserving its full role hue (c0),
  // and frame it with a vivid penumbra rim (c1) so the bird silhouette pops on every backdrop and element.
  float grain = 0.5 + 0.5 * sin(p.y * 22.0 + p.x * 9.0);
  vec2 lightDir = normalize(vec2(-sin(p_lightAngle), cos(p_lightAngle)));
  float litSide = smoothstep(-0.35, 0.45, dot(normalize(p + vec2(0.001)), lightDir));

  float umbraShade = mix(0.92, 0.52, softMix);
  vec3 deepUmbra = c0 * umbraShade;
  vec3 umbraRgb = mix(deepUmbra, c2 * mix(0.68, 0.40, softMix), 0.11 * grain + 0.06 * litSide);
  vec3 penRgb = mix(c1 * mix(1.0, 0.86, softMix), c2 * mix(0.95, 0.58, softMix), 0.14 * litSide);
  vec3 haloRgb = mix(c1 * 0.65, c0 * 0.48, 0.5);

  vec3 bodyRgb = mix(penRgb, umbraRgb, clamp(umbraCov, 0.0, 1.0));
  vec3 inkedRgb = inked(bodyRgb, d - penW * 0.46);
  float solidShare = clamp(max(umbraCov, rimOnly) / max(alpha, 0.0001), 0.0, 1.0);
  vec3 outRgb = mix(haloRgb, inkedRgb, solidShare);
  return vec4(outRgb, alpha);
}`,
});
