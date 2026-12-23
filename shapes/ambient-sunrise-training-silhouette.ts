// Shapes for ambient.sunrise-training-silhouette: rising dawn sun & dewy grass lawn,
// and articulated side-profile practitioner silhouette performing a slow forward fold and spine roll-up.
import { defineShape } from '../core/define.ts';

const SILHOUETTE_SDF = `
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdEll(vec2 p, vec2 r) {
  vec2 rr = max(r, vec2(1e-4));
  float k0 = length(p / rr);
  float k1 = length(p / (rr * rr));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
// Smooth union for organic silhouette joints.
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
`;

/**
 * Low rising dawn sun behind a contoured wet grass lawn strip with morning dew tips.
 * c0: dawn sky glow & dewy grass tips (primary), c1: deep wet lawn ground (secondary),
 * c2: rising sunrise disc & warm solar crest (accent).
 */
export const sunriseHorizonLawn = defineShape({
  name: 'sunrise-horizon-lawn',
  about: 'A low rising dawn sun disc behind a wet grass training lawn catching first morning light.',
  thin: '',
  params: {
    sunSize: 1.0,
    rimGlow: 1.0,
    calm: 0,
  },
  glsl: `${SILHOUETTE_SDF}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float px = max(PIXEL, 0.004);
  float flatMode = step(EDGE, 0.2);
  float phase = p_calm > 0.5 ? 0.0 : U * 6.2831853;
  float breathe = 0.5 - 0.5 * cos(phase);

  float horizonY = -0.44;
  float sunR = clamp(0.38 * p_sunSize, 0.22, 0.58) * (1.0 + 0.03 * breathe);
  vec2 sunC = vec2(-0.08, horizonY + sunR * 0.56);

  // Rising sun clipped cleanly at the lawn horizon.
  float dSun = max(length(p - sunC) - sunR, horizonY - p.y);
  float dSunRing = max(abs(length(p - sunC) - (sunR + 0.075)) - max(0.018, px * 0.9), horizonY - p.y);

  // Contoured wet lawn mound & grass blade fringe along the horizon.
  float grassWave = 0.022 * sin(p.x * 16.0) + 0.014 * sin(p.x * 29.0 + 1.3);
  float lawnHalfW = min(0.92, ASPECT * 0.84);
  float dLawn = sdEll(vec2(p.x, p.y - (horizonY - 0.14) - grassWave * 0.5), vec2(lawnHalfW, 0.17));
  float dGroundFlat = max(dLawn, p.y - (horizonY + 0.02 + grassWave));

  // Keep sky glow strictly inside the quad border so quad-clipped stays 0%.
  float quadGuard = 1.0 - smoothstep(0.76, 0.96, max(abs(uv.x), abs(uv.y)));

  if (flatMode > 0.5) {
    float dAll = min(min(dSun, dGroundFlat), dSunRing);
    float aSun = fillw(dSun, 0.22);
    float aRing = fillw(dSunRing, 0.16);
    float aLawn = fillw(dGroundFlat, 0.20);
    float a = max(max(aSun, aLawn), aRing);

    vec3 rgb = c2;
    rgb = mix(rgb, mix(c2, c0, 0.45), aRing * (1.0 - aSun));
    // Sun core brightens near top edge.
    float sunTop = clamp((p.y - horizonY) / max(sunR * 1.4, 0.2), 0.0, 1.0);
    rgb = mix(rgb, mix(c2, c0, 0.35 * sunTop), aSun);
    // Wet lawn body in rich darkened c1 (secondary) with bright dewy grass-tip rim in c0 (primary).
    float dewRim = fillw(abs(p.y - (horizonY + 0.01 + grassWave)) - max(0.024, px * 1.1), 0.12) * aLawn;
    vec3 lawnCol = mix(c1 * 0.56, c0 * 0.95, dewRim * clamp(0.65 * p_rimGlow, 0.4, 1.0));
    rgb = mix(rgb, lawnCol, aLawn);
    return vec4(inked(rgb, dAll), a);
  }

  // Soft themes: glowing dawn sun, atmospheric warm horizon aura, and dewy wet lawn.
  float aSun = fillw(dSun, 0.26);
  float sunHalo = halo(max(dSun, 0.0), 0.34 * clamp(p_rimGlow, 0.5, 1.4)) * step(horizonY - 0.02, p.y) * quadGuard;
  float horWash = halo(abs(p.y - horizonY), 0.24) * (1.0 - smoothstep(lawnHalfW * 0.55, lawnHalfW * 1.05, abs(p.x))) * quadGuard * 0.42;
  float aLawn = fillw(dGroundFlat, 0.22);

  float a = clamp(max(max(aSun, aLawn), max(sunHalo * 0.72, horWash)), 0.0, 1.0);

  vec3 skyCol = mix(c0, c2, 0.45);
  vec3 sunCol = mix(c2, mix(c2, c0, 0.35), clamp((p.y - horizonY) / max(sunR * 1.5, 0.2), 0.0, 1.0));
  float dewRim = (1.0 - smoothstep(0.0, 0.055, abs(p.y - (horizonY + 0.01 + grassWave)))) * aLawn;
  vec3 lawnCol = mix(c1 * 0.42, c0 * 0.96, dewRim * clamp(0.75 * p_rimGlow, 0.45, 1.0));

  vec3 rgb = skyCol;
  rgb = mix(rgb, sunCol, clamp(aSun + sunHalo * 0.55, 0.0, 1.0));
  rgb = mix(rgb, lawnCol, aLawn);
  return vec4(rgb, a);
}`,
});

/**
 * Side-profile silhouetted martial-arts practitioner standing on the wet lawn,
 * folding forward slowly and rolling their spine smoothly back up.
 * c0: deep silhouette figure (secondary), c1: warm sunrise back rim light (primary),
 * c2: tiny caught dew glints along the curved spine (core).
 */
export const practitionerSpineRoll = defineShape({
  name: 'practitioner-spine-roll',
  about: 'A silhouetted practitioner folding forward on a wet lawn and rolling the spine smoothly up in sunrise light.',
  thin: '',
  params: {
    fold: 0.5,
    rimGlow: 1.0,
    calm: 0,
  },
  glsl: `${SILHOUETTE_SDF}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float px = max(PIXEL, 0.004);
  float flatMode = step(EDGE, 0.2);

  // Articulated sequential spine roll: lower back hinges first, upper back curls over, head follows last.
  float f = clamp(p_fold, 0.0, 1.0);
  float fLow = smoothstep(0.0, 0.72, f);
  float fMid = smoothstep(0.12, 0.88, f);
  float fTop = smoothstep(0.24, 1.0, f);

  // Planted grounded martial-arts stance on the wet lawn (y = -0.46) with clear front/back leg separation.
  vec2 footBack = vec2(-0.18, -0.46);
  vec2 footFront = vec2(0.06, -0.46);
  vec2 kneeBack = vec2(-0.14 + 0.03 * fLow, -0.22 - 0.02 * fLow);
  vec2 kneeFront = vec2(0.04 + 0.04 * fLow, -0.22 - 0.02 * fLow);
  vec2 hip = vec2(-0.08 - 0.05 * fLow, 0.02 - 0.04 * fLow);

  // Spine segments roll smoothly from poised upright stance forward into a graceful arched back.
  float aLow = mix(1.52, 0.36, fLow);
  float aMid = mix(1.56, -0.24, fMid);
  float aTop = mix(1.50, -0.82, fTop);

  vec2 midBack = hip + vec2(cos(aLow), sin(aLow)) * 0.23;
  vec2 shoulder = midBack + vec2(cos(aMid), sin(aMid)) * 0.23;
  vec2 headC = shoulder + vec2(cos(aTop), sin(aTop)) * 0.17;
  // Subtle martial-arts hair knot at back of head for unmistakable silhouette craft.
  vec2 knotC = headC - vec2(cos(aTop), sin(aTop)) * 0.04 + vec2(-sin(aTop), cos(aTop)) * 0.095;

  // Arms hang softly toward the dewy grass blades when folded, resting gracefully at the side when upright.
  vec2 handBase = shoulder + vec2(0.08 * (1.0 - f) + 0.04 * f, -0.30 - 0.06 * f);
  vec2 elbow = mix(shoulder, handBase, 0.50) + vec2(-0.05 * (1.0 - f), -0.02);

  // Flowing martial-arts training gi / tunic trousers and chest silhouette.
  float dLegB = min(sdSeg(p, footBack, kneeBack) - 0.056, sdSeg(p, kneeBack, hip) - 0.068);
  float dLegF = min(sdSeg(p, footFront, kneeFront) - 0.052, sdSeg(p, kneeFront, hip) - 0.064);
  float dLegs = smin(dLegB, dLegF, 0.035);

  float dTorsoLow = sdSeg(p, hip, midBack) - 0.084;
  float dTorsoUp = sdSeg(p, midBack, shoulder) - 0.092;
  // Gentle flowing tunic hem at the waist.
  float dTunic = sdSeg(p, hip - vec2(0.02, 0.06), hip + vec2(0.06, -0.08)) - 0.075;
  float dSpine = smin(smin(dTorsoLow, dTorsoUp, 0.045), dTunic, 0.04);

  float dArm = min(sdSeg(p, shoulder, elbow) - 0.044, sdSeg(p, elbow, handBase) - 0.036);
  float dNeck = sdSeg(p, shoulder, headC) - 0.044;
  float dHead = min(min(length(p - headC) - 0.092, length(p - knotC) - 0.038), dNeck);

  float dBody = smin(smin(dLegs, dSpine, 0.045), smin(dArm, dHead, 0.025), 0.035);

  float aFill = fillw(dBody, 0.20);
  float aRimGlow = flatMode > 0.5 ? 0.0 : EDGE * 0.34 * halo(max(dBody, 0.0), 0.065) * clamp(p_rimGlow, 0.4, 1.5);
  float a = max(aFill, aRimGlow);

  // Warm sunrise rim light tracing the outer curved back & shoulders.
  float edgeBand = flatMode > 0.5
    ? fillw(abs(dBody + 0.026) - max(0.022, px * 1.0), 0.12) * aFill
    : smoothstep(-0.062, -0.004, dBody) * aFill;
  float backBias = clamp(0.45 + 0.55 * smoothstep(-0.35, 0.25, p.y - hip.y + 0.25), 0.35, 1.0);
  float rimAmt = clamp(edgeBand * backBias * clamp(0.80 * p_rimGlow, 0.35, 1.25), 0.0, 1.0);

  // Hue-pure dark silhouette body in c0 * 0.26 (secondary) with glowing c1 (primary) sunrise rim.
  vec3 silRgb = mix(c0 * 0.26, c1, rimAmt * 0.94);

  // Tiny caught dew beads gleaming strictly along the upper curved back contour in c2 (core).
  float dDewSpine = sdSeg(p, midBack, shoulder);
  float upperBack = step(midBack.y - 0.02, p.y);
  float beadRow = (1.0 - smoothstep(0.006, 0.024, abs(dDewSpine - 0.088))) * step(0.66, fract((p.x * 8.0 + p.y * 8.0))) * upperBack;
  silRgb = mix(silRgb, c2, beadRow * aFill * 0.85 * (0.4 + 0.6 * f));

  // Crisp scaled ink outline in toon so the dawn rim light shines clearly inside the silhouette edge.
  vec3 outRgb = mix(c1 * 0.9, inked(silRgb, dBody * 1.45), aFill);
  return vec4(outRgb, a);
}`,
});
