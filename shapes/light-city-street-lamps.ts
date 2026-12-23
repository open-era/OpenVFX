// Shapes for light.city-street-lamps: an urban gooseneck street lamp post with cobra-head luminaire,
// a wide downward volumetric streetlight cone that dims and warms, a unified row of under-hood luminaire
// halos, and a unified row of cast sidewalk light pools. All four shapes are WGSL-portable.
import { defineShape } from '../core/define.ts';

/**
 * A city street lamp post with stepped plinth base, tapered metal shaft, sweeping gooseneck arm,
 * brace strut, urban cobra-head luminaire hood, and glowing underside glass diffuser lens.
 * Quad has fixed aspect ratio poleHalfW / poleHalfH = 0.62 so metric coordinates (uv.x * 0.62, uv.y)
 * are isotropic for every lamp height.
 * c0 = secondary (steel pole & hood), c1 = primary (warm rim light & dimmed diffuser), c2 = core (bright lens).
 */
export const streetLampPole = defineShape({
  name: 'street-lamp-pole',
  about: 'An urban gooseneck city street lamp post with a cobra-head luminaire whose glass diffuser dims and warms.',
  params: {
    /** Current luminaire brightness 0.1..1.0. */
    level: 0.85,
    /** Warm dimming shift 0..1 (higher shifts diffuser and rim glow toward rich warm tones). */
    warm: 0.5,
    /** Uniform shrink factor 0..1 toward the sidewalk plinth base on stop(). */
    stand: 1,
  },
  thin: '',
  glsl: `float slBox(vec2 p, vec2 c, vec2 b) {
  vec2 q = abs(p - c) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

float slSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float softOn = smoothstep(0.15, 0.35, EDGE);
  float lv = clamp(p_level, 0.05, 1.15);
  float wm = clamp(p_warm, 0.0, 1.0);
  float st = clamp(p_stand, 0.0, 1.0);
  float vis = step(0.12, st);
  float minW = max(0.0, PIXEL * 0.62);

  // Isotropic metric coordinates: y in [-1, 1], x in [-0.62, 0.62].
  // Ground y = 0 sits at p.y = -0.90; luminaire diffuser sits at (0.255, 0.765).
  // During stop() (st < 1), shrink uniformly toward the sidewalk base (-0.34, -0.90) without squashing.
  vec2 baseOrigin = vec2(-0.34, -0.90);
  vec2 p = (vec2(uv.x * 0.62, uv.y) - baseOrigin) / max(st, 0.001) + baseOrigin;

  // Grounded stepped sidewalk plinth and decorative collar.
  float dFoot = slBox(p, vec2(-0.34, -0.855), vec2(0.13, 0.045)) - 0.012;
  float dPlinth = slBox(p, vec2(-0.34, -0.73), vec2(0.082, 0.095)) - 0.014;
  float dCollar = slBox(p, vec2(-0.34, -0.60), vec2(0.078, 0.022)) - 0.008;

  // Bold tapered vertical streetlamp post rising from plinth to gooseneck bend.
  float postT = clamp((p.y + 0.60) / 1.14, 0.0, 1.0);
  float postR = max(mix(0.052, 0.036, postT), minW);
  float dPost = slSeg(p, vec2(-0.34, -0.60), vec2(-0.34, 0.54)) - postR;

  // Sweeping cantilevered gooseneck arm reaching out over the street + diagonal support strut.
  float armR = max(0.032, minW);
  float dArm1 = slSeg(p, vec2(-0.34, 0.54), vec2(-0.26, 0.76)) - armR;
  float dArm2 = slSeg(p, vec2(-0.26, 0.76), vec2(-0.04, 0.87)) - armR;
  float dArm3 = slSeg(p, vec2(-0.04, 0.87), vec2(0.18, 0.84)) - armR;
  float dStrut = slSeg(p, vec2(-0.34, 0.40), vec2(-0.10, 0.74)) - max(0.018, minW * 0.75);

  // Prominent urban cobra-head luminaire hood and glowing glass diffuser lens tucked underneath.
  float dHood = slBox(p, vec2(0.24, 0.835), vec2(0.175, 0.044)) - 0.022;
  float dCap = slBox(p, vec2(0.22, 0.875), vec2(0.11, 0.020)) - 0.012;
  float dLens = slBox(p, vec2(0.255, 0.765), vec2(0.125, 0.032)) - 0.014;

  float dMetal = min(
    min(min(dFoot, dPlinth), min(dCollar, dPost)),
    min(min(dArm1, dArm2), min(min(dArm3, dStrut), min(dHood, dCap)))
  );
  float dAll = min(dMetal, dLens);
  float bodyA = fill(dAll) * vis;

  // Metal pole in c0 (secondary) catching warm c1 (primary) rim light along the street-facing edge and gooseneck.
  float litSide = smoothstep(-0.40, -0.18, p.x) * smoothstep(-0.82, 0.85, p.y);
  float underArm = smoothstep(0.30, 0.86, p.y) * smoothstep(-0.28, 0.36, p.x);
  float rimAmt = clamp(0.24 + (0.22 + 0.46 * lv) * litSide + (0.22 + 0.28 * wm) * underArm, 0.18, 0.84);
  vec3 metalCol = mix(c0, c1, rimAmt);

  // Glass diffuser shifts from glowing warm c1 when dimmed to bright c2 core when warmed up.
  float lensMask = fillw(dLens, 0.14);
  float coreMix = clamp(smoothstep(0.24, 0.92, lv) * (1.0 - 0.36 * wm), 0.0, 0.96);
  vec3 lensCol = mix(c1, c2, coreMix);
  vec3 col = mix(metalCol, lensCol, lensMask);

  // Crisp readable silhouette + soft diffuser rim glow in soft themes so the urban pole reads cleanly on dark & light.
  float dBulb = length(vec2((p.x - 0.255) * 0.85, (p.y - 0.75) * 1.3));
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float postOutline = softOn * 0.26 * halo(max(dMetal, 0.0), 0.045);
  float bulbHalo = softOn * (0.28 + 0.58 * lv) * halo(max(dBulb - 0.08, 0.0), 0.20 + 0.10 * lv) * (1.0 - smoothstep(0.75, 0.87, p.y));
  float haloA = max(postOutline, bulbHalo) * edgeFade * vis;
  float alpha = max(bodyA, haloA);
  vec3 haloCol = mix(metalCol, mix(c1, c2, coreMix * 0.65), clamp(bulbHalo / max(haloA, 1e-4), 0.0, 1.0));
  vec3 rgb = mix(haloCol, inked(col, dAll), clamp(bodyA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});

/**
 * Wide downward volumetric city streetlight cone spanning from the luminaire lens (uv.y = +0.84)
 * down to the sidewalk (uv.y = -0.84).
 * As the lamp dims and warms, the cone narrows slightly and shifts from bright c2/c0 into rich warm c1.
 * c0 = primary, c1 = accent (warm glow), c2 = core (bright inner shaft).
 */
export const streetLampCone = defineShape({
  name: 'street-lamp-cone',
  about: 'A wide downward city streetlight beam cone that contracts and shifts into warm accent light as it dims.',
  params: {
    /** Current brightness 0.1..1.0. */
    level: 0.85,
    /** Warm colour-shift strength 0..1. */
    warm: 0.5,
    /** Vertical reach 0..1 for clean retraction toward the luminaire on stop(). */
    reach: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float softOn = smoothstep(0.15, 0.35, EDGE);
  float lv = clamp(p_level, 0.05, 1.15);
  float wm = clamp(p_warm, 0.0, 1.0);
  float rc = clamp(p_reach, 0.0, 1.0);
  float vis = step(0.12, rc);

  // t = 0 at luminaire lens (+0.84), 1 at sidewalk (-0.84).
  float t = clamp((0.84 - uv.y) / 1.68, 0.0, 1.0);

  // Genuine flared triangular streetlight cone: narrow at the hood, sweeping wide across the sidewalk.
  float widthScale = mix(0.62, 1.0, smoothstep(0.08, 0.96, lv)) * mix(0.35, 1.0, rc);
  float halfW = mix(0.10, 0.86, pow(t, 0.82)) * widthScale * vis;
  float dx = abs(uv.x);
  float xNorm = clamp(dx / max(halfW, 0.01), 0.0, 1.0);

  float dSide = dx - halfW;
  float dTop = uv.y - 0.84;
  float curveLift = 0.09 * xNorm * xNorm;
  float dBot = (0.84 - 1.68 * rc + curveLift) - uv.y;
  float dCone = max(dSide, max(dTop, dBot));

  // Soft themes: atmospheric angled streetlight haze strongest near the lamp and softening toward the curb.
  float vertFade = smoothstep(0.0, 0.06, t)
    * mix(1.0 - 0.62 * t, 1.0 - 0.28 * t, smoothstep(0.12, 0.88, lv))
    * smoothstep(rc + 0.02, max(rc - 0.20, 0.0), t);
  float softBeam = pow(1.0 - xNorm, 1.55) * vertFade * (0.28 + 0.50 * lv);

  // Flat themes: crisp solid cel-shaded streetlight wedge with zero semi-transparent mud.
  float flatBeam = fill(dCone) * vis;
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float alpha = mix(flatBeam, clamp(softBeam, 0.0, 0.84), softOn) * edgeFade;

  // Colour temperature shift: dimming pulls the cone richly toward c1 (accent warm glow);
  // brightening restores c0 (primary) and a glowing c2 (core) inner shaft descending from the bulb.
  float dimWarm = clamp(wm * (1.0 - 0.72 * smoothstep(0.15, 0.95, lv)), 0.0, 1.0);
  float warmShare = clamp(0.24 + 0.72 * dimWarm + 0.18 * t * wm, 0.14, 0.96);
  float midBand = mix(step(xNorm, 0.64), (1.0 - smoothstep(0.20, 0.88, xNorm)), softOn);
  float coreBand = mix(step(xNorm, 0.16 + 0.24 * lv) * step(t, 0.34 + 0.44 * lv), pow(1.0 - xNorm, 2.5) * (1.0 - 0.50 * t), softOn);
  vec3 outerCol = mix(c0, c1, warmShare);
  vec3 midCol = mix(c1, c0, clamp(midBand * (0.22 + 0.78 * lv) * (1.0 - 0.55 * dimWarm), 0.0, 1.0));
  vec3 col = mix(outerCol, midCol, midBand);
  float coreAmt = clamp(coreBand * smoothstep(0.34, 0.96, lv) * (1.0 - 0.48 * dimWarm) * 0.88, 0.0, 1.0);
  col = mix(col, c2, coreAmt);

  float inkD = dCone * 2.2;
  vec3 rgb = mix(inked(col, inkD), col, softOn);
  return vec4(rgb, alpha);
}`,
});

/**
 * Unified row of 2 to 5 under-hood luminaire halos drawn in one pass.
 * Each lamp breathes, dims and warms on the exact same periodic phase as its pole and cone.
 * c0 = primary, c1 = accent (warm evening haze), c2 = core (bright central bulb).
 */
export const streetLampHalos = defineShape({
  name: 'street-lamp-halos',
  about: 'A row of 2 to 5 under-hood streetlight bulb halos that dim, warm and pulse in sync with each lamp.',
  params: {
    /** Number of lamps in the row (2..5). */
    count: 3,
    /** Distance between adjacent lamp centres in quad uv.x units. */
    step: 0.7,
    /** Ratio of quadHalfW / haloRadius so local lamp coordinates stay isotropic. */
    invRx: 3.0,
    /** Full cycles per loop period (1 or 2). */
    pulses: 1,
    /** Signed phase offset step between adjacent lamps. */
    lag: 0.16,
    /** Starting phase offset of lamp 0. */
    phase0: 0,
    /** Dimming depth 0.3..0.95. */
    dim: 0.78,
    /** Warmth strength 0.15..1.0. */
    warmth: 0.78,
    /** 1 in reduced motion, 0 otherwise. */
    calm: 0,
    /** Local close scale 0..1 so each halo contracts in place around its own lamp on stop(). */
    scale: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float softOn = smoothstep(0.15, 0.35, EDGE);
  float sc = clamp(p_scale, 0.0, 1.0);
  float vis = step(0.12, sc);
  float cnt = clamp(floor(p_count + 0.5), 2.0, 5.0);
  float minLv = max(0.14, 1.0 - p_dim);
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));

  float bestSoftA = 0.0;
  vec3 softRgbSum = vec3(0.0);
  float softWeightSum = 0.0;

  float dMin = 10.0;
  vec3 flatCol = c0;

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float cx = (fi - (cnt - 1.0) * 0.5) * p_step;
      vec2 loc = vec2((uv.x - cx) * p_invRx, uv.y) / max(sc, 0.001);

      float ph = p_phase0 + fi * p_lag;
      float theta = 6.2831853 * (U * p_pulses - ph);
      float shaped = pow(0.5 + 0.5 * cos(theta), 1.2);
      float lv = mix(minLv + (1.0 - minLv) * shaped, 0.64 + 0.14 * shaped, p_calm);
      float wm = clamp(p_warmth * mix(0.28 + 0.72 * (1.0 - shaped), 0.55 + 0.15 * (1.0 - shaped), p_calm), 0.0, 1.0);

      vec2 q = vec2(loc.x, (loc.y + 0.06) * 1.08);
      float r = length(q);
      float outerR = mix(0.50, 0.84, smoothstep(0.08, 1.0, lv)) * (0.90 + 0.14 * wm);
      float innerR = outerR * mix(0.36, 0.54, lv);
      float hoodCut = mix(step(loc.y, 0.28), (1.0 - smoothstep(0.04, 0.52, loc.y)), softOn);
      float dOuter = max(r - outerR, loc.y - 0.28);

      float ax = min(abs(loc.x), abs(loc.y + 0.04));
      float glint = exp(-ax * 14.0) * smoothstep(outerR * 1.12, 0.04, r) * smoothstep(0.30, 1.0, lv);

      float softCore = smoothstep(innerR * 1.12, 0.0, r) * (0.62 + 0.38 * lv);
      float softAura = halo(max(r - innerR * 0.44, 0.0), outerR * 0.76) * (0.42 + 0.54 * lv) * (0.58 + 0.42 * hoodCut);
      float locSoftA = clamp(max(softCore, max(softAura, glint * 0.62)), 0.0, 0.96);

      float dimWarm = clamp(wm * (1.0 - 0.70 * smoothstep(0.15, 0.95, lv)), 0.0, 1.0);
      float rNorm = clamp(r / max(outerR, 0.01), 0.0, 1.0);
      float midRing = mix(step(rNorm, 0.62), (1.0 - smoothstep(0.22, 0.92, rNorm)), softOn);
      float hotSpot = mix(step(rNorm, 0.24 + 0.16 * lv), (1.0 - smoothstep(0.04, 0.48, rNorm)), softOn);
      vec3 col = mix(c1, c0, midRing * (1.0 - 0.58 * dimWarm));
      float coreAmt = clamp(hotSpot * (0.26 + 0.70 * smoothstep(0.26, 0.96, lv)) * (1.0 - 0.40 * dimWarm) + glint * 0.42 * softOn, 0.0, 1.0);
      col = mix(col, c2, coreAmt);

      bestSoftA = max(bestSoftA, locSoftA);
      softRgbSum += col * locSoftA;
      softWeightSum += locSoftA;

      if (dOuter < dMin) {
        dMin = dOuter;
        flatCol = col;
      }
    }
  }

  float flatA = fill(dMin) * vis;
  float softA = bestSoftA * vis;
  float alpha = mix(flatA, softA, softOn) * edgeFade;
  vec3 softRgb = softRgbSum / max(softWeightSum, 1e-4);
  vec3 rgb = mix(inked(flatCol, dMin), softRgb, softOn);
  return vec4(rgb, alpha);
}`,
});

/**
 * Unified row of 2 to 5 elliptical sidewalk streetlight pools (space: 'ground') drawn in one pass.
 * Contracts and deepens into warm accent/secondary dusk light when dimmed, and blooms wide when warmed up.
 * c0 = accent (warm sidewalk pool), c1 = secondary (outer dusk penumbra), c2 = core (bright centre spot).
 */
export const streetLampPools = defineShape({
  name: 'street-lamp-pools',
  about: 'A row of 2 to 5 wide sidewalk streetlight pools that contract and deepen in warmth as each lamp dims.',
  params: {
    /** Number of lamps in the row (2..5). */
    count: 3,
    /** Distance between adjacent pool centres in quad uv.x units. */
    step: 0.7,
    /** Ratio of quadHalfW / poolHalfW so each pool stays a clean ellipse. */
    invRx: 2.5,
    /** Full cycles per loop period (1 or 2). */
    pulses: 1,
    /** Signed phase offset step between adjacent lamps. */
    lag: 0.16,
    /** Starting phase offset of lamp 0. */
    phase0: 0,
    /** Dimming depth 0.3..0.95. */
    dim: 0.78,
    /** Warmth strength 0.15..1.0. */
    warmth: 0.78,
    /** 1 in reduced motion, 0 otherwise. */
    calm: 0,
    /** Local close scale 0..1 so each pool shrinks cleanly in place on stop(). */
    scale: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float softOn = smoothstep(0.15, 0.35, EDGE);
  float sc = clamp(p_scale, 0.0, 1.0);
  float vis = step(0.12, sc);
  float cnt = clamp(floor(p_count + 0.5), 2.0, 5.0);
  float minLv = max(0.14, 1.0 - p_dim);
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));

  float bestSoftA = 0.0;
  vec3 softRgbSum = vec3(0.0);
  float softWeightSum = 0.0;

  float dMin = 10.0;
  vec3 flatCol = c0;

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float cx = (fi - (cnt - 1.0) * 0.5) * p_step;
      vec2 loc = vec2((uv.x - cx) * p_invRx, uv.y) / max(sc, 0.001);

      float ph = p_phase0 + fi * p_lag;
      float theta = 6.2831853 * (U * p_pulses - ph);
      float shaped = pow(0.5 + 0.5 * cos(theta), 1.2);
      float lv = mix(minLv + (1.0 - minLv) * shaped, 0.64 + 0.14 * shaped, p_calm);
      float wm = clamp(p_warmth * mix(0.28 + 0.72 * (1.0 - shaped), 0.55 + 0.15 * (1.0 - shaped), p_calm), 0.0, 1.0);

      float r = length(loc);
      float poolR = mix(0.50, 0.88, smoothstep(0.08, 0.98, lv));
      float dPool = r - poolR;

      float rimN = clamp((poolR - r) / max(poolR, 0.01), 0.0, 1.0);
      float locSoftA = clamp((0.28 + 0.56 * lv) * pow(rimN, 1.1) + 0.24 * halo(max(dPool, 0.0), 0.22) * (0.36 + 0.64 * lv), 0.0, 0.88);

      float poolMix = mix(step(0.28, rimN), smoothstep(0.04, 0.58, rimN), softOn);
      vec3 col = mix(c1, c0, poolMix * (0.50 + 0.50 * max(lv, wm)));
      float hotSpot = mix(step(0.68, rimN * (0.45 + 0.65 * lv)), smoothstep(0.42, 0.98, rimN) * smoothstep(0.32, 0.98, lv), softOn);
      col = mix(col, c2, clamp(hotSpot * (0.64 - 0.26 * wm), 0.0, 1.0));

      bestSoftA = max(bestSoftA, locSoftA);
      softRgbSum += col * locSoftA;
      softWeightSum += locSoftA;

      if (dPool < dMin) {
        dMin = dPool;
        flatCol = col;
      }
    }
  }

  float flatA = fill(dMin) * vis;
  float softA = bestSoftA * vis;
  float alpha = mix(flatA, softA, softOn) * edgeFade;
  vec3 softRgb = softRgbSum / max(softWeightSum, 1e-4);
  vec3 rgb = mix(inked(flatCol, dMin), softRgb, softOn);
  return vec4(rgb, alpha);
}`,
});
