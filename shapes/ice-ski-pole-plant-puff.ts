// Custom shapes for ice.ski-pole-plant-puff: packed-snow basket bite crater with radial spoke impressions
// and raised snow lip, plus the angled lower ski pole shaft, spoked snow basket and steel tip.
// All colours derive strictly from c0, c1, c2.
import { defineShape } from '../core/define.ts';

/**
 * Packed snow dent pressed by a ski pole basket: central ferrule puncture, round depressed snow bowl
 * with six subtle radial basket-spoke marks, and a raised sunlit snow lip settling back into the drift.
 * c0: sunlit compressed snow lip & drift (primary), c1: deep shadowed crater bowl & puncture (secondary),
 * c2: crisp frost rim & spoke ridge glints (accent).
 */
export const snowBasketCrater = defineShape({
  name: 'ski-basket-crater',
  about: 'A round snow dent with radial basket-spoke marks and a raised snow ridge lip.',
  params: {
    depth: 1,
    settle: 0,
    seed: 0.2,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float dep = clamp(p_depth, 0.25, 2.0);
  float setl = clamp(p_settle, 0.0, 1.0);
  float relief = (1.0 - 0.55 * setl) * clamp(0.55 + 0.55 * dep, 0.3, 1.5);

  // Subtle organic snow-drift unevenness around the pressed circular rim.
  vec2 dirU = vec2(cos(a), sin(a));
  float driftN = (vnoise(dirU * 4.5 + p_seed * 9.1) - 0.5) * 0.065;
  float outerR = 0.78 + driftN;
  float bowlR = (0.50 + 0.045 * dep) + driftN * 0.55;
  float tipR = 0.14;

  float dPatch = r - outerR;
  float dBowl = r - bowlR;
  float dTip = r - tipR;

  // Six radial plastic-basket spoke impressions inside the round dent.
  float spokeWave = abs(sin((a + p_seed * 6.283) * 3.0));
  float spokeLine = (1.0 - smoothstep(0.06, 0.2, spokeWave))
    * smoothstep(tipR + 0.03, tipR + 0.09, r) * (1.0 - smoothstep(bowlR - 0.06, bowlR + 0.02, r));

  // Raised compressed snow ridge hugging the outer lip of the circular dent.
  float lip = exp(-pow(abs((r - (bowlR + 0.065)) / 0.085), 2.0));
  // Directional alpine sunlight coming from upper-left casts shadow on the upper-left inner wall
  // and highlights the lower-right inner wall and outer lip.
  float sunDot = dot(dirU, normalize(vec2(-0.68, 0.73)));
  float bowlShade = smoothstep(bowlR, tipR, r) * (0.58 + 0.42 * sunDot);
  float snowGrain = 0.92 + 0.16 * vnoise(uv * 16.0 + p_seed * 5.3);

  // All colours derived strictly from c0, c1, c2 so recolouring reaches 100% of the snow dent.
  // Keep sunlit snow lip pure c0 and crisp spoke/inner-rim marks distinct c2 (avoids yellow+cyan green mud in toon).
  vec3 snowBright = c0 * snowGrain;
  vec3 bowlShadow = mix(c1 * 0.85, mix(vec3(dot(c1, VFX_LUMA)), c1, 0.65) * 0.44, clamp(0.35 + 0.55 * bowlShade * relief, 0.0, 1.0));
  vec3 tipHole = mix(vec3(dot(c1, VFX_LUMA)), c1, 0.62) * 0.26;
  float innerRimRing = exp(-pow(abs((r - bowlR) / 0.042), 2.0));

  // Blend outer packed drift -> sunlit raised lip -> shadowed bowl -> crisp c2 rim & spoke indents -> centre tip puncture.
  vec3 rgb = mix(snowBright * 0.88, snowBright * 1.12, lip * clamp(0.5 + 0.45 * relief, 0.0, 1.0));
  rgb = mix(rgb, bowlShadow, fillw(dBowl, 0.45));
  rgb = mix(rgb, c2 * 1.04, clamp(spokeLine * 0.72 + innerRimRing * 0.68, 0.0, 0.95) * clamp(0.55 + 0.45 * relief, 0.3, 1.0));
  rgb = mix(rgb, tipHole, fillw(dTip, 0.25));
  rgb = inked(rgb, dPatch);

  float patchFill = fillw(dPatch, 0.55);
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, r);
  float softRim = EDGE * 0.28 * halo(max(dPatch, 0.0), 0.16) * edgeFade;
  float alpha = max(patchFill * mix(1.0, 0.92, EDGE), softRim);
  vec3 outRgb = mix(c0, rgb, clamp(patchFill / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});

/**
 * Angled lower ski pole shaft, spoked plastic snow basket and sharp steel ferrule tip.
 * c0: spoked plastic snow basket (primary), c1: tapered ski pole shaft (secondary),
 * c2: racing band, basket hub & steel tip glint (accent).
 */
export const skiPolePlant = defineShape({
  name: 'ski-pole-shaft',
  about: 'The lower shaft, spoked plastic basket and steel tip of a ski pole planting into snow.',
  params: {
    depth: 1,
    tilt: 0.24,
  },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  // Tilt the pole slightly so it reads as an active skier pole plant rather than a rigid vertical stick.
  vec2 p = rot2(-p_tilt) * (uv - vec2(0.0, -0.78));
  // In pole-local coords: tip sits at (0, 0), basket at y = 0.25, shaft climbs to y = 1.62.
  float shaftW = mix(0.052, 0.078, clamp(p.y / 1.62, 0.0, 1.0));
  float dShaft = sdSeg(p, vec2(0.0, 0.16), vec2(0.0, 1.62)) - shaftW;
  // Tapered sharp steel ferrule tip below the basket.
  float tipW = 0.048 * clamp(p.y / 0.18, 0.18, 1.0);
  float dTip = sdSeg(p, vec2(0.0, 0.02), vec2(0.0, 0.18)) - tipW;

  // Chunkier foreshortened circular plastic snow basket ring + hub around y = 0.25 so it pops in neon, toon and pixel.
  vec2 bp = vec2(p.x, (p.y - 0.25) * 1.85);
  float bR = length(bp);
  float dBasketRim = abs(bR - 0.28) - 0.088;
  float dBasketHub = bR - 0.115;
  // Radial spokes inside the basket disc.
  float bAng = atan(bp.y, bp.x);
  float dSpoke = abs(sin(bAng * 3.0)) * bR - 0.032;
  float dBasketSpokes = max(dSpoke, bR - 0.28);
  float dBasket = min(min(dBasketRim, dBasketHub), dBasketSpokes) * 0.78;

  float dAll = min(min(dShaft, dTip), dBasket);

  // Racing stripe accent bands along the lower pole shaft.
  float stripe = smoothstep(0.6, 0.64, p.y) * (1.0 - smoothstep(0.86, 0.9, p.y))
    + smoothstep(1.06, 1.1, p.y) * (1.0 - smoothstep(1.2, 1.24, p.y));
  float cylLit = 0.72 + 0.28 * cos(clamp(p.x / max(shaftW, 0.01), -1.0, 1.0) * 1.4);

  vec3 shaftCol = mix(mix(vec3(dot(c1, VFX_LUMA)), c1, 0.65) * 0.58, c1 * 1.04, cylLit);
  shaftCol = mix(shaftCol, c2 * 1.1, clamp(stripe, 0.0, 1.0));
  vec3 tipCol = c2 * 1.12;
  vec3 basketCol = mix(c0 * 1.05, c2, step(bR, 0.105) * 0.65);

  float tipMask = fillw(dTip, 0.22);
  float basketMask = fillw(dBasket, 0.34);
  vec3 rgb = mix(shaftCol, tipCol, tipMask);
  rgb = mix(rgb, basketCol, basketMask);
  // Keep ink outline crisp and thin on the slender pole/basket so bright colour fills read boldly in toon.
  rgb = inked(rgb, dAll * 1.45);

  float body = fillw(dAll, 0.22);
  float edgeFade = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  return vec4(rgb, body * edgeFade);
}`,
});
