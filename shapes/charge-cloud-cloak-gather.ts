// Shapes for charge.cloud-cloak-gather: a tall hooded robed figure whose draped shoulders weave rising
// cumulus mist into a bright cloud cloak, and a wide high-altitude nimbus cloud canopy overhead where
// the rising taut vapour threads anchor into the sky.
// Every shape keeps generous margins inside its quad so nothing ever clips a quad border.
import { defineShape } from '../core/define.ts';

// Smooth-min and segment helpers for sculpted hood folds and organic cumulus billows.
const CLOUD_HELPERS = `
float ccSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float ccSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

export const cloudMantleSilhouette = defineShape({
  name: 'cloud-mantle-silhouette',
  about:
    'A hooded robed figure whose shoulders weave gathering mist into a billowing cumulus mantle: ' +
    'bright gathered cloud cloak in c0, deep draped robe folds and hood shadow in c1, silver lining trim and shoulder clasp in c2.',
  params: {
    /** Gathering progression (0..1): brightens and expands the cumulus cloud mantle across the shoulders. */
    gather: 0.8,
    /** Cumulus puff fullness around the shoulders and cloak hem, 0.4..1.8. */
    loft: 1,
    /** Overall open/close scale, 0..1. */
    scale: 1,
  },
  thin: '',
  glsl: `${CLOUD_HELPERS}
vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  float minSc = EDGE < 0.2 ? 0.16 : 0.02;
  if (sc < minSc) return vec4(0.0);

  float g = clamp(p_gather, 0.0, 1.0);
  float lf = clamp(p_loft, 0.35, 1.9);
  float puff = 0.82 + 0.22 * min(lf, 1.6) * (0.35 + 0.65 * g);

  vec2 q = uv / max(sc, 0.05);
  float sway = 0.014 * sin(q.y * 5.0 + U * 4.2 + PLAY * 6.2831853) * g;

  // 1. Tall draped robe body: narrow at neck/collar (y = +0.26), sweeping out gracefully to a broad cloak hem (y = -0.74).
  float hemY = -0.74;
  float neckY = 0.26;
  float tY = clamp((q.y - hemY) / max(neckY - hemY, 0.01), 0.0, 1.0);
  // Graceful A-line cloak silhouette with curved shoulders and gently pleated lower hem.
  float halfW = mix(0.56, 0.22, pow(tY, 1.35)) + 0.14 * sin(tY * 3.14159265) * (0.85 + 0.15 * g);
  float hemRipple = 0.032 * cos(q.x * 13.0) * (1.0 - tY * 0.8);
  float dRobe = max(abs(q.x - sway * 0.4) - halfW, max(q.y - neckY, hemY + hemRipple - q.y)) - 0.035;

  // 2. Graceful rounded traveller hood / cowl rising cleanly above the shoulders (y = +0.18 .. +0.66).
  float ht = clamp((q.y - 0.18) / 0.48, 0.0, 1.0);
  float hoodHalfW = mix(0.27, 0.10, pow(ht, 1.35));
  float dHood = max(abs(q.x) - hoodHalfW, max(q.y - 0.64, 0.16 - q.y)) - 0.068 * (1.0 - 0.45 * ht);
  float dFigure = ccSmin(dRobe, dHood, 0.09);

  // 3. Billowing cumulus cloud mantle blooming over both shoulders as the threads draw mist in!
  float rSh = 0.185 * puff;
  float rOut = 0.165 * puff;
  float cL1 = length(q - vec2(-0.27, 0.14 + sway)) - rSh;
  float cR1 = length(q - vec2(0.27, 0.14 - sway)) - rSh;
  float cL2 = length(q - vec2(-0.46, -0.02 - sway * 0.6)) - rOut;
  float cR2 = length(q - vec2(0.46, -0.02 + sway * 0.6)) - rOut;
  float cHemL = length(q - vec2(-0.44, -0.58)) - (0.14 * puff);
  float cHemR = length(q - vec2(0.44, -0.58)) - (0.14 * puff);
  float dCloudShoulders = ccSmin(min(cL1, cR1), min(cL2, cR2), 0.10);
  float dCloudAll = min(dCloudShoulders, min(cHemL, cHemR));

  float dBody = ccSmin(dFigure, dCloudAll, 0.09) * sc;
  float bodyCov = fillw(dBody, EDGE < 0.2 ? 0.12 : 0.28);

  // Inner hooded face shadow recess (makes the robed figure read unmistakably at a glance!).
  float dFace = length((q - vec2(0.0, 0.37)) * vec2(1.18, 0.85)) - 0.145;
  float faceCov = fillw(dFace * sc, EDGE < 0.2 ? 0.12 : 0.26) * bodyCov;

  // Woven cumulus cloud bloom: spreads from the shoulders downward over the cloak as gather goes 0 -> 1.
  float cloudMask = fillw(dCloudShoulders * sc, EDGE < 0.2 ? 0.14 : 0.34) * bodyCov;
  float upperWeave = smoothstep(-0.55, 0.28, q.y) * (0.35 + 0.65 * g);
  float weaveAmt = clamp(max(cloudMask * (0.55 + 0.45 * g), upperWeave * 0.62), 0.0, 1.0);

  // Pleated cloak shadow folds down the lower robe.
  float pleat = 0.5 + 0.5 * cos(q.x * 14.5 + sin(q.y * 3.5) * 0.5);
  vec3 robeCol = c1 * (EDGE > 0.2 ? (0.74 + 0.26 * pleat) : (0.85 + 0.15 * step(0.46, pleat)));
  vec3 cloudCol = mix(c1, c0, clamp(0.48 + 0.50 * g, 0.0, 1.0));
  vec3 col = mix(robeCol, cloudCol, weaveAmt);

  // Bold silver-lining mantle trim along the hood crest, draped shoulders & outer cloak + woven collar shawl in c2!
  float rimW = max(0.068 * sc, PIXEL * 1.65);
  float dRim = abs(dBody + rimW * 0.48) - rimW * 0.48;
  float rimMask = smoothstep(-0.68, 0.18, q.y);
  float rimCov = fillw(dRim, EDGE < 0.2 ? 0.12 : 0.26) * bodyCov * (0.58 + 0.42 * rimMask);

  // Woven shoulder shawl band + glowing right-shoulder clasp knot (where the first vapour thread lifts!).
  float dClasp = length((q - vec2(0.24, 0.18)) * vec2(1.0, 1.0)) - (0.085 + 0.025 * g);
  float dCollar = ccSeg(q, vec2(-0.34, 0.12), vec2(0.34, 0.12)) - 0.052;
  float claspCov = fillw(min(dClasp, dCollar) * sc, EDGE < 0.2 ? 0.12 : 0.24) * bodyCov;

  col = mix(col, c2, clamp(max(rimCov * 0.96, claspCov * 0.96), 0.0, 1.0));
  // Deepen the inner hood shadow recess slightly using darkened c1 (still fully responds to recolour!).
  col = mix(col, c1 * 0.36, faceCov * 0.82);

  float borderGuard = 1.0 - smoothstep(0.84, 0.96, max(abs(uv.x), abs(uv.y)));
  if (EDGE > 0.2) {
    float aura = EDGE * 0.40 * (0.45 + 0.55 * g) * halo(max(dBody, 0.0), 0.10 * sc);
    float a = max(bodyCov * (0.82 + 0.16 * max(cloudMask, rimCov)), aura) * borderGuard;
    return vec4(col, clamp(a, 0.0, 0.98));
  }
  return vec4(inked(col, dBody), bodyCov * borderGuard);
}`,
});

export const skyAnchorCrown = defineShape({
  name: 'sky-anchor-crown',
  about:
    'A wide billowing high-altitude nimbus cloud canopy overhead where rising vapour threads anchor into the sky: ' +
    'luminous cumulus tops in c0, soft storm-cloud underside in c1, silver-lit tether rim in c2.',
  params: {
    /** Thread pull tension (0..1): brightens the cloud canopy underside as threads snap taut. */
    tension: 0.8,
    /** Cumulus puff fullness, 0.4..1.8. */
    loft: 1,
    /** Overall open/close scale, 0..1. */
    scale: 1,
  },
  thin: '',
  glsl: `${CLOUD_HELPERS}
vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  float minSc = EDGE < 0.2 ? 0.16 : 0.02;
  if (sc < minSc) return vec4(0.0);

  float ten = clamp(p_tension, 0.0, 1.0);
  float lf = clamp(p_loft, 0.35, 1.9);
  float puff = 0.84 + 0.18 * min(lf, 1.6);
  vec2 q = uv / max(sc, 0.05);
  float drift = 0.018 * sin(q.x * 4.0 + U * 3.2 + PLAY * 6.2831853);

  // Lush 5-pillow cumulus cloud bank stretching across the upper sky with plump rounded domes and a soft tether belly.
  float c0d = length((q - vec2(-0.48, -0.06 + drift)) * vec2(0.95, 1.08)) - 0.23 * puff;
  float c1d = length((q - vec2(-0.22, 0.14 - drift)) * vec2(0.90, 1.02)) - 0.30 * puff;
  float c2d = length((q - vec2(0.04, 0.24 + drift)) * vec2(0.88, 0.98)) - 0.34 * puff;
  float c3d = length((q - vec2(0.30, 0.10 - drift)) * vec2(0.92, 1.04)) - 0.28 * puff;
  float c4d = length((q - vec2(0.52, -0.08 + drift)) * vec2(0.96, 1.10)) - 0.22 * puff;
  float dLobes = ccSmin(ccSmin(c0d, c1d, 0.11), ccSmin(c2d, ccSmin(c3d, c4d, 0.11), 0.11), 0.12);
  float dCloud = dLobes * sc;
  float cloudCov = fillw(dCloud, EDGE < 0.2 ? 0.12 : 0.32);

  // Upper sunlit cloud domes (c0) over shaded cloud core (c1), with luminous silver-lit tether belly & rim (c2).
  float topLight = smoothstep(-0.22, 0.30, q.y);
  float bellyRim = (1.0 - smoothstep(-0.22, 0.08, q.y)) * cloudCov;
  float rimW = max(0.056 * sc, PIXEL * 1.45);
  float outerRim = fillw(abs(dCloud + rimW * 0.45) - rimW * 0.45, EDGE < 0.2 ? 0.12 : 0.26) * cloudCov;

  vec3 col = mix(c1, c0, clamp(0.28 + 0.68 * topLight * (0.45 + 0.55 * ten), 0.0, 0.96));
  col = mix(col, c2, clamp(max(bellyRim * (0.68 + 0.28 * ten), outerRim * 0.85), 0.0, 0.96));

  float borderGuard = 1.0 - smoothstep(0.84, 0.96, max(abs(uv.x), abs(uv.y)));
  if (EDGE > 0.2) {
    float aura = EDGE * 0.40 * (0.4 + 0.6 * ten) * halo(max(dCloud, 0.0), 0.11 * sc);
    float a = max(cloudCov * (0.76 + 0.20 * max(topLight, bellyRim)), aura) * borderGuard;
    return vec4(col, clamp(a, 0.0, 0.96));
  }
  return vec4(inked(col, dCloud), cloudCov * borderGuard);
}`,
});
