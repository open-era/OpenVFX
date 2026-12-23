import { defineShape } from '../core/define.ts';

/**
 * A sculpted round-bellied apothecary glass bottle glowing warmly from within with amber liquid and a narrow open neck.
 * Kept inside [-0.80, +0.80] in UV so soft halos never touch the quad border.
 * c0: glowing amber liquid & inner radiance (gold), c1: tinted glass walls & silhouette (secondary), c2: glass specular sheen & glowing rim (accent).
 */
export const amberGlassBottle = defineShape({
  name: 'amber-glass-bottle',
  about: 'A round-bellied glass bottle filled with glowing amber liquid, with a clear tapered shoulder, slender neck, flared lip and glass highlights.',
  params: {
    fill: 0.58,
    pulse: 0.5,
    glow: 0.85,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  float y = uv.y;

  // Classic apothecary bottle silhouette along y in [-0.72, +0.74]:
  // flat base (-0.72..-0.60), wide round belly (-0.60..+0.02), crisp curved shoulder (+0.02..+0.25),
  // slender straight neck (+0.25..+0.59), rolled flared glass lip (+0.59..+0.74).
  float halfW = 0.0;
  if (y < -0.58) {
    float bt = clamp((y + 0.72) / 0.14, 0.0, 1.0);
    halfW = mix(0.36, 0.56, sqrt(bt));
  } else if (y < 0.0) {
    float bellyT = (y + 0.58) / 0.58;
    halfW = 0.56 + 0.055 * sin(bellyT * 3.14159265);
  } else if (y < 0.25) {
    float shT = (y - 0.0) / 0.25;
    float s = shT * shT * (3.0 - 2.0 * shT);
    halfW = mix(0.56, 0.15, s);
  } else if (y < 0.59) {
    halfW = 0.15;
  } else {
    float lipT = clamp((y - 0.59) / 0.15, 0.0, 1.0);
    halfW = 0.15 + 0.095 * sin(lipT * 3.14159265);
  }

  float dX = ax - halfW;
  float dY = max(-0.72 - y, y - 0.74);
  float dBottle = length(max(vec2(dX, dY), vec2(0.0))) + min(max(dX, dY), 0.0) - 0.016;

  // Thick glass wall inset so the bottle reads unmistakably as hollow glass containing glowing amber light.
  float wall = mix(0.072, 0.046, smoothstep(0.12, 0.34, y));
  float dInner = dBottle + wall;

  // Glowing amber liquid filling the lower belly with a gentle breathing meniscus.
  float wave = 0.022 * sin(uv.x * 6.5 + p_phase * 6.2831853);
  float liqY = mix(-0.42, 0.02, clamp(p_fill, 0.15, 0.95)) + wave;
  float dLiquid = max(dInner, y - liqY);

  // Warm luminous heart inside the amber liquid + rising amber column funnelling up through the glass neck.
  vec2 heartPos = vec2(0.0, liqY - 0.22);
  float heartGlow = smoothstep(0.48 + 0.10 * p_pulse, 0.04, length((uv - heartPos) * vec2(0.88, 1.1)));
  float neckStream = (1.0 - smoothstep(0.02, 0.13, ax)) * smoothstep(-0.08, 0.72, y);
  float mouthGlow = (1.0 - smoothstep(0.02, 0.24, length((uv - vec2(0.0, 0.70)) * vec2(1.0, 1.45))));

  // Tiny rising internal light bubbles inside the amber liquid.
  float b1y = -0.50 + fract(p_phase + 0.18) * 0.44;
  float b2y = -0.52 + fract(p_phase + 0.64) * 0.46;
  float dBub1 = length(uv - vec2(-0.14 + 0.04 * sin(p_phase * 6.2831853), b1y)) - 0.042;
  float dBub2 = length(uv - vec2(0.16 - 0.03 * cos(p_phase * 6.2831853), b2y)) - 0.036;
  float bubMask = max(fillw(dBub1, 0.16), fillw(dBub2, 0.16)) * fillw(dLiquid + 0.02, 0.18);

  // Crisp curved glass specular gleam on the left belly/shoulder + neck sheen + flared lip collar.
  float hlX = -halfW * 0.66;
  float dSpec = length(vec2((uv.x - hlX) * 2.1, (y + 0.16) * 0.56)) - 0.07;
  float specMask = fillw(dSpec, 0.15) * step(-0.52, y) * step(y, 0.18);
  float dSpecNeck = length(vec2((uv.x + 0.075) * 2.6, (y - 0.42) * 0.85)) - 0.048;
  float neckSpec = fillw(dSpecNeck, 0.15) * step(0.26, y) * step(y, 0.58);
  float dLip = abs(y - 0.665) - 0.032;
  float lipMask = fillw(max(dLip, dBottle + 0.005), 0.15);
  float dMeniscus = abs(y - liqY) - 0.026;
  float meniscusMask = fillw(max(dMeniscus, dInner), 0.15);
  float dBaseRim = abs(y + 0.66) - 0.03;
  float baseMask = fillw(max(dBaseRim, dBottle + 0.01), 0.16);

  float liqMask = fillw(dLiquid, 0.18);
  float chamberMask = fillw(dInner, 0.18);
  float glassWall = clamp(1.0 - chamberMask, 0.0, 1.0);

  // Upper hollow glass chamber shows dark-tinted glass (c1) lit from within by the rising amber shaft (c0).
  vec3 upperGlass = mix(c1, c0, clamp(0.16 + 0.66 * neckStream + 0.24 * heartGlow, 0.0, 0.88));
  // Lower liquid stays rich glowing amber (c0) with bright sunlit highlight (c2).
  vec3 liquidCol = mix(c0, c2, clamp(0.10 + 0.28 * heartGlow + 0.14 * p_pulse, 0.0, 0.56));
  vec3 col = mix(upperGlass, liquidCol, liqMask);
  // Crisp glass walls & heavy bottom base stay distinctly shaded in c1 for clear bottle readability.
  col = mix(col, c1, clamp(glassWall * 0.76 + baseMask * 0.34, 0.0, 0.86));
  // Specular highlights, rising liquid bubbles, meniscus and open mouth rim in c2.
  float hi = max(max(specMask * 0.9, neckSpec * 0.85), max(max(meniscusMask * 0.88, bubMask * 0.84), max(lipMask * 0.78, mouthGlow * 0.58)));
  col = mix(col, c2, clamp(hi, 0.0, 0.92));
  col = inked(col, dBottle);

  float aBody = fillw(dBottle, 0.22);
  float softHalo = EDGE * 0.44 * p_glow * (0.55 + 0.45 * p_pulse) * halo(max(dBottle, 0.0), 0.16);
  float a = max(aBody, softHalo);
  vec3 finalCol = mix(c0, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Multi-ray rising shafts of luminous amber light radiating straight upward out of the bottle mouth.
 * Straight diverging light rays keep flat themes reading unmistakably as shafts of light rather than petals.
 * c0: main amber light rays (gold), c1: subtle warm outer edge (secondary), c2: bright hot inner core (core / gold).
 */
export const bottleLightColumn = defineShape({
  name: 'bottle-light-column',
  about: 'Straight fanning shafts of rising amber light radiating upward from a bottle mouth with scrolling luminous currents.',
  params: {
    rise: 1.0,
    width: 1.0,
    flare: 1.0,
    pulse: 0.5,
    scroll: 0.0,
    sway: 0.4,
    glow: 0.9,
  },
  glsl: `vec4 shape(vec2 uv) {
  float span = max(0.08, 1.66 * clamp(p_rise, 0.0, 1.0));
  float y0 = -0.84;
  float t = clamp((uv.y - y0) / max(span, 0.001), 0.0, 1.0);
  float inY = step(y0 - 0.04, uv.y) * step(uv.y, y0 + span + 0.04);

  // Subtle shimmer drift as light rises.
  float swayX = sin(t * 3.8 - p_scroll * 6.2831853 + SEED * 6.2831853) * 0.028 * t * p_sway;
  float qx = uv.x - swayX;
  float ax = abs(qx);

  float wScale = max(p_width, 0.001);
  float breath = 1.0 + 0.09 * (p_pulse - 0.5);
  float fl = clamp(p_flare, 0.45, 1.55);

  // 1. Tall central light shaft: narrow at bottle neck, gently flaring, tapering cleanly to a soft sharp point.
  float mainHalfW = mix(0.115, 0.22 * fl, t * 0.72) * (1.0 - smoothstep(0.54, 1.0, t) * 0.96) * wScale * breath;
  float dMainX = ax - max(mainHalfW, 0.001);
  float dMainY = max(y0 - uv.y, uv.y - (y0 + span));
  float dMain = length(max(vec2(dMainX, dMainY), vec2(0.0))) + min(max(dMainX, dMainY), 0.0);

  // 2. Straight diagonal flanking sunbeam rays radiating cleanly from the bottle mouth.
  float sideSpan = span * 0.86;
  float st = clamp((uv.y - y0) / max(sideSpan, 0.001), 0.0, 1.0);
  float sideCenter = (0.04 + 0.34 * fl * st) * wScale;
  float sideHalfW = mix(0.048, 0.092 * fl, st) * (1.0 - smoothstep(0.62, 1.0, st) * 0.96) * wScale * breath;
  float dSideX = abs(ax - sideCenter) - max(sideHalfW, 0.001);
  float dSideY = max(y0 - uv.y, uv.y - (y0 + sideSpan));
  float dSide = length(max(vec2(dSideX, dSideY), vec2(0.0))) + min(max(dSideX, dSideY), 0.0);

  // 3. Outer subtle diagonal light rays fanning wider in soft themes.
  float farSpan = span * 0.68;
  float ft = clamp((uv.y - y0) / max(farSpan, 0.001), 0.0, 1.0);
  float farCenter = (0.06 + 0.56 * fl * ft) * wScale;
  float farHalfW = mix(0.028, 0.068 * fl, ft) * (1.0 - smoothstep(0.55, 1.0, ft)) * wScale;
  float dFarX = abs(ax - farCenter) - max(farHalfW, 0.001);
  float dFarY = max(y0 - uv.y, uv.y - (y0 + farSpan));
  float dFar = length(max(vec2(dFarX, dFarY), vec2(0.0))) + min(max(dFarX, dFarY), 0.0);

  // Upward-scrolling luminous energy pulses rising continuously along the shafts.
  float waveUp = 0.5 + 0.5 * sin(t * 12.0 - p_scroll * 12.5663706);
  float coreMask = smoothstep(max(mainHalfW * 0.68, 0.018), 0.006, ax) * (1.0 - 0.55 * t);
  float sideCore = smoothstep(max(sideHalfW * 0.72, 0.012), 0.004, abs(ax - sideCenter)) * (1.0 - 0.65 * st);
  float brightPulse = clamp(coreMask * (0.58 + 0.34 * waveUp) + sideCore * 0.25 * waveUp, 0.0, 0.85);

  float softMode = smoothstep(0.15, 0.35, EDGE);
  float vertFadeMain = smoothstep(0.0, 0.07, t) * pow(clamp(1.0 - t * 0.90, 0.0, 1.0), 0.78);
  float vertFadeSide = smoothstep(0.0, 0.09, st) * pow(clamp(1.0 - st * 0.92, 0.0, 1.0), 0.86);
  float vertFadeFar = smoothstep(0.0, 0.11, ft) * pow(clamp(1.0 - ft * 0.95, 0.0, 1.0), 0.95);

  float aMain = fillw(dMain, 0.20) * mix(1.0, 0.82 * vertFadeMain + 0.14 * (1.0 - t), softMode);
  float aSide = fillw(dSide, 0.20) * mix(0.95, 0.58 * vertFadeSide, softMode);
  float aFar = fillw(dFar, 0.20) * mix(0.0, 0.38 * vertFadeFar, softMode);

  float dUnion = min(dMain, dSide);
  float aRays = max(aMain, max(aSide, aFar));

  // Pure rich amber (c0) as dominant shaft colour, gentle secondary tint (c1) on outer rays, crisp hot core (c2) down centre.
  float outerMix = clamp((aSide * 0.42 + aFar * 0.75) * (1.0 - aMain * 0.82), 0.0, 0.62);
  vec3 col = mix(c0, c1, outerMix * 0.65);
  col = mix(col, c2, clamp(brightPulse * (0.48 + 0.24 * p_pulse), 0.0, 0.68));

  float softHalo = EDGE * 0.46 * p_glow * (0.55 + 0.45 * p_pulse) * vertFadeMain * halo(max(dUnion, 0.0), 0.24);
  float a = max(aRays, softHalo) * inY * step(0.02, p_width);
  vec3 finalCol = mix(c0, col, clamp(aRays / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Warm refracted pool of amber light on the ground beneath the bottle base.
 * c0: outer shaded light pool (secondary), c1: inner warm amber pool (gold), c2: bright glass refraction ring (accent).
 */
export const bottleGroundPool = defineShape({
  name: 'bottle-ground-pool',
  about: 'A glowing pool of refracted amber light with a subtle caustic ring beneath a bottle.',
  params: {
    spread: 0.85,
    pulse: 0.5,
    phase: 0.0,
    glow: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = clamp(0.46 + 0.18 * p_spread + 0.04 * p_pulse, 0.34, 0.74);
  float dPool = r - rad;

  // Gently expanding glass-refraction caustic ring inside the ground pool.
  float ringR = rad * (0.60 + 0.12 * sin(p_phase * 6.2831853));
  float ang = atan(uv.y, uv.x);
  float ripple = 0.022 * sin(ang * 6.0 + p_phase * 6.2831853);
  float dCaustic = abs(r - (ringR + ripple)) - 0.042;
  float causticMask = fillw(dCaustic, 0.18);

  float innerT = smoothstep(rad, 0.06, r);
  vec3 col = mix(c0, c1, clamp(0.28 + 0.72 * innerT, 0.0, 1.0));
  col = mix(col, c2, causticMask * 0.85);

  float softMode = smoothstep(0.15, 0.35, EDGE);
  col = mix(inked(col, dPool), col, softMode);
  float aPool = fillw(dPool, 0.28) * mix(1.0, 0.54 * innerT + 0.12, softMode);
  float aBody = max(aPool, causticMask * mix(0.90, 0.65, softMode));
  float softHalo = EDGE * 0.36 * p_glow * halo(max(dPool, 0.0), 0.20);
  float a = max(aBody, softHalo);
  vec3 finalCol = mix(c1, col, clamp(aBody / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});
