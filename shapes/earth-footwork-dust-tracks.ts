// Shapes for earth.footwork-dust-tracks: a forward martial-arts zenkutsu stance sinking into packed sand,
// carving a shallow organic sand bowl under the front foot, an offset rear-foot brace mark, and a forward sand spill crest.
import { defineShape } from '../core/define.ts';

const HELPERS = `
float sdEllipseApprox(vec2 p, vec2 ab) {
  vec2 q = p / max(ab, vec2(0.01));
  float len = length(q);
  return (len - 1.0) * min(ab.x, ab.y);
}
float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h) - r;
}`;

/**
 * Main front-stance packed sand bowl (space: 'ground'):
 * organic concave basin with radial sand-slide striations, a crisp planted foot imprint (toes + ball + heel),
 * and an asymmetric crescent sand lip heaped ahead of the lunge (+x).
 * As `level` rises (0 -> 1), the sand softens and levels out organically from the rim inward rather than shrinking into a dot.
 * c0: raised sand lip (primary), c1: sunken bowl basin & contours (secondary), c2: sunlit displaced crest (accent).
 */
export const zenkutsuSandBowl = defineShape({
  name: 'zenkutsu-sand-bowl',
  about: 'Shallow packed-sand bowl carved by a forward stance, with raised crescent lip, slide ripples and foot imprint.',
  params: {
    carve: 1,
    level: 0,
    depth: 1,
    rim: 1,
    phase: 0,
    flat: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float cv = clamp(p_carve, 0.0, 1.0);
  float lv = clamp(p_level, 0.0, 1.0);
  float strength = cv * (1.0 - lv);
  if (strength < 0.02) return vec4(0.0);

  // Organic scalloped sand-mound outline and granular texture.
  float ang = atan(uv.y, uv.x);
  float n1 = vnoise(vec2(cos(ang) * 2.4, sin(ang) * 2.4) + p_phase * 9.3);
  float n2 = vnoise(uv * 5.8 + p_phase * 13.7);
  float rimScallop = (n1 - 0.5) * 0.085 + (n2 - 0.5) * 0.045;

  // Bowl expands fast on carve; as it levels out (lv -> 1), the lip slumps thinner and sand erodes into granules.
  float grow = 0.35 + 0.65 * cv;
  float slump = 1.0 - lv * 0.78;
  float rimThick = (0.12 + 0.095 * p_rim) * grow * (0.32 + 0.68 * slump);

  // Asymmetric forward crescent: thicker displaced mound on the forward (+x) side where weight drives forward.
  float fwdBias = smoothstep(-0.7, 0.75, uv.x);
  vec2 basinAb = vec2(0.56, 0.50) * grow * (1.0 - lv * 0.25);
  vec2 outerAb = basinAb + vec2(rimThick * (0.7 + 0.9 * fwdBias), rimThick * (0.85 + 0.25 * fwdBias));

  vec2 basinUv = uv + vec2(0.065 * grow, 0.0);
  float dBasin = sdEllipseApprox(basinUv, basinAb) + rimScallop * 0.55;
  float dOuter = sdEllipseApprox(uv, outerAb) + rimScallop;

  float quadSafe = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));

  // Organic sand erosion when leveling: loose grains dissolve outer skirt and soften basin edges.
  float erode = lv * (0.42 + 0.68 * n2);
  float dOuterEroded = dOuter + erode * 0.28;
  float dBasinEroded = dBasin + erode * 0.22;

  float outerMask = fill(dOuterEroded) * quadSafe;
  if (outerMask < 0.002 && EDGE < 0.2) return vec4(0.0);

  float basinMask = fillw(dBasinEroded, 0.42) * outerMask;
  float lipMask = clamp(outerMask - basinMask * 0.88, 0.0, 1.0);

  // Radial sand-slide striations + concentric bowl step ripples inside the concave slope.
  float rNorm = length(basinUv / max(basinAb, vec2(0.05)));
  float bowlSlope = clamp(1.0 - rNorm * rNorm, 0.0, 1.0);
  float slideGrain = vnoise(vec2(ang * 4.5, rNorm * 2.2) + p_phase * 5.1);
  float ripple = abs(fract(rNorm * (2.5 + 0.85 * p_depth) - 0.12 * cv) - 0.5);
  float rippleMask = fillw(ripple - 0.085, 0.28) * basinMask * step(0.28, rNorm) * (1.0 - lv * 0.65);

  // Sculpted martial-arts front foot imprint (clear barefoot ball + arch + heel + toe ridge inside the bowl).
  vec2 fp = basinUv;
  float dBall = sdEllipseApprox(fp - vec2(0.14 * grow, 0.02 * grow), vec2(0.165, 0.14) * grow);
  float dHeel = sdEllipseApprox(fp - vec2(-0.18 * grow, -0.02 * grow), vec2(0.12, 0.10) * grow);
  float dMid = sdCapsule(fp, vec2(-0.14, -0.015) * grow, vec2(0.11, 0.01) * grow, 0.064 * grow);
  float dToes = sdEllipseApprox(fp - vec2(0.28 * grow, 0.045 * grow), vec2(0.065, 0.115) * grow);
  float dFoot = min(min(dBall, dHeel), min(dMid, dToes)) + erode * 0.16;
  float footMask = fillw(dFoot, 0.28) * basinMask;

  // Sunlit displaced sand crest heaped along the forward (+x) rim lip.
  float crestDist = abs(dBasinEroded - rimThick * 0.42) - rimThick * 0.3;
  float crestMask = fillw(crestDist, 0.34) * outerMask * (0.35 + 0.65 * fwdBias) * (1.0 - lv * 0.4);

  // Sculptural sand shading driven by bowlDepth (darkened c1 in basin, bright c0/c2 on heaped forward lip).
  float depthK = clamp(0.38 + 0.36 * p_depth, 0.38, 0.94) * (1.0 - lv * 0.35);
  vec3 basinCol = mix(c1 * 0.94, c1 * (1.0 - 0.52 * depthK), bowlSlope);
  basinCol = mix(basinCol, c0 * 0.88, (rippleMask * 0.45 + slideGrain * 0.16) * (1.0 - footMask * 0.65));
  basinCol = mix(basinCol, c1 * 0.30, footMask * (0.62 + 0.24 * p_depth));

  vec3 lipCol = mix(c0 * 0.84, c0 * 1.12, n2 * 0.55 + fwdBias * 0.45);
  lipCol = mix(lipCol, c2, crestMask * (0.72 + 0.2 * p_depth));

  vec3 col = mix(lipCol, basinCol, basinMask);
  float speck = step(0.66, hash21(floor((uv + p_phase) * 30.0)));
  col = mix(col, c2, speck * 0.2 * outerMask * (1.0 - p_flat * 0.35));

  float bloom = p_flat > 0.5 ? 0.0 : EDGE * 0.3 * halo(max(dOuterEroded, 0.0), 0.13) * quadSafe;
  float bodyA = outerMask * (p_flat > 0.5 ? 1.0 : mix(0.55, 0.95, max(lipMask * 0.85, basinMask * (0.68 + 0.18 * p_depth))) * (1.0 - lv * 0.55));
  float a = max(bodyA, bloom * (1.0 - lv * 0.7)) * (p_flat > 0.5 ? 1.0 : smoothstep(0.0, 0.2, strength));

  vec3 finalRgb = mix(c0, inked(col, dOuterEroded), clamp(bodyA / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Offset rear-foot braced heel-wedge track behind and laterally staggered from the front sand bowl (space: 'ground'):
 * authentic hip-width zenkutsu stance rear foot imprint angled outward, separated cleanly from the front bowl.
 * c0: pushed-back sand lip (primary), c1: pressed heel wedge (secondary), c2: bright outer rim crest (accent).
 */
export const zenkutsuRearTrack = defineShape({
  name: 'zenkutsu-rear-track',
  about: 'Offset angled rear-foot heel-brace impression and banked sand ridge for a forward martial-arts stance.',
  params: {
    carve: 1,
    level: 0,
    depth: 1,
    rim: 1,
    phase: 0,
    flat: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float cv = clamp(p_carve, 0.0, 1.0);
  float lv = clamp(p_level, 0.0, 1.0);
  float strength = cv * (1.0 - lv);
  if (strength < 0.02) return vec4(0.0);

  // Rotate rear foot impression ~38 degrees outward (authentic braced zenkutsu rear foot stance angle).
  vec2 ru = rot2(-0.66) * uv;
  float grow = 0.38 + 0.62 * cv;
  float n = vnoise(ru * 6.2 + p_phase * 8.9);
  float wobble = (n - 0.5) * 0.055;
  float erode = lv * (0.4 + 0.6 * n);

  // Distinct braced barefoot/sandal print: broad forefoot pad + pinched arch + rounded heel pad (not a thin handle).
  vec2 heel = vec2(-0.24 * grow, -0.02 * grow);
  vec2 ball = vec2(0.18 * grow, 0.03 * grow);
  float dHeel = sdEllipseApprox(ru - heel, vec2(0.18, 0.17) * grow);
  float dBall = sdEllipseApprox(ru - ball, vec2(0.22, 0.23) * grow);
  float dArch = sdCapsule(ru, heel, ball, 0.115 * grow);
  float dFoot = min(min(dHeel, dBall), dArch) + wobble * 0.5 + erode * 0.16;

  // Compact sand mound banked behind the braced rear heel where the rear leg drives forward.
  float ridgeW = (0.12 + 0.08 * p_rim) * grow * (1.0 - lv * 0.65);
  float dOuter = min(
    sdEllipseApprox(ru - heel - vec2(-0.07 * grow, 0.0), vec2(0.25 + ridgeW, 0.24 + ridgeW * 0.9) * grow),
    sdEllipseApprox(ru - ball, vec2(0.25 + ridgeW * 0.75, 0.26 + ridgeW * 0.75) * grow)
  ) + wobble + erode * 0.24;

  float quadSafe = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float outerMask = fill(dOuter) * quadSafe;
  if (outerMask < 0.002 && EDGE < 0.2) return vec4(0.0);

  float footMask = fillw(dFoot, 0.38) * outerMask;
  float backBias = (1.0 - smoothstep(-0.45, 0.35, ru.x));
  float crestD = abs(dFoot - ridgeW * 0.45) - ridgeW * 0.32;
  float crestMask = fillw(crestD, 0.32) * outerMask * (0.35 + 0.65 * backBias);

  vec3 footCol = mix(c1 * 0.85, c1 * (0.46 - 0.1 * clamp(p_depth, 0.3, 1.8)), 0.55 + 0.45 * backBias);
  vec3 bankCol = mix(c0 * 0.88, c2, crestMask * 0.72);
  vec3 col = mix(bankCol, footCol, footMask);

  float bloom = p_flat > 0.5 ? 0.0 : EDGE * 0.22 * halo(max(dOuter, 0.0), 0.12) * quadSafe;
  float bodyA = outerMask * (p_flat > 0.5 ? 1.0 : mix(0.5, 0.9, max(crestMask, footMask * 0.84)) * (1.0 - lv * 0.55));
  float aOut = max(bodyA, bloom * (1.0 - lv * 0.7)) * (p_flat > 0.5 ? 1.0 : smoothstep(0.0, 0.2, strength));

  vec3 finalRgb = mix(c0, inked(col, dOuter), clamp(bodyA / max(aOut, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, clamp(aOut, 0.0, 1.0));
}`,
});

/**
 * Forward-spilling sand wave fan (space: 'ground'):
 * loose sand pushed outward in a crescent arc ahead of the front knee as the stance lands,
 * expanding cleanly and thinning away to zero without leaving a flat ghost.
 * c0: leading spilled sand crest (accent), c1: displaced sand body (primary), c2: trailing dust apron (secondary).
 */
export const sandSpillCrest = defineShape({
  name: 'sand-spill-crest',
  about: 'Forward-biased crescent fan of displaced sand spilling outward from a stance impact.',
  params: {
    reach: 0.6,
    width: 0.16,
    phase: 0,
    flat: 0,
  },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float w = max(p_width, 0.0);
  if (w < 0.004) return vec4(0.0);

  vec2 q = uv * vec2(1.0, 1.12);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float grain = (vnoise(vec2(ang * 3.5, r * 4.8) + p_phase * 13.1) - 0.5) * 0.08;

  // Forward crescent fan spanning +/-120 degrees around +x, tapering cleanly toward the rear.
  float arcWeight = (1.0 - smoothstep(0.5, 2.4, abs(ang)));
  float localW = w * (0.25 + 0.75 * arcWeight);
  float dRing = abs(r - (p_reach + grain * 0.6)) - localW * 0.5;

  float innerR = max(0.08, p_reach - localW * 1.1);
  float dInner = abs(r - innerR) - localW * 0.3;

  float quadSafe = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float mainMask = fillw(dRing, 0.38) * step(0.08, arcWeight) * quadSafe;
  float subMask = fillw(dInner, 0.35) * step(0.28, arcWeight) * quadSafe;

  float cover = max(mainMask, subMask * (p_flat > 0.5 ? 1.0 : 0.72));
  float bloom = p_flat > 0.5 ? 0.0 : EDGE * 0.42 * halo(max(dRing, 0.0), localW * 1.4 + 0.05) * arcWeight * quadSafe;
  float a = max(cover, bloom);
  if (a < 0.002) return vec4(0.0);

  float lead = clamp(0.5 + (r - p_reach) / max(localW, 0.01), 0.0, 1.0);
  vec3 mainCol = mix(c1, c0, lead);
  vec3 col = mix(c2, mainCol, clamp(mainMask / max(cover, 1e-4), 0.0, 1.0));
  float inkD = dRing * max(1.0, 0.1 / max(localW, 0.005));
  vec3 finalRgb = mix(c0, inked(col, inkD), clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, clamp(a, 0.0, 1.0));
}`,
});
