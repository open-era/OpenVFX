// Custom shapes for smoke.sulphur-yellow-haze-hex: flanking hollow hills, thick brimming sulphur haze pool, and hovering hex runes.
import { defineShape } from '../core/define.ts';

/**
 * Two asymmetric dark craggy hills flanking a broad sunken hollow valley with a terraced front spill slope.
 * c0 = dark hills body (secondary), c1 = mist-lit inner hollow slope (primary), c2 = ridge crest rim & ward stones (accent).
 */
export const hollowBasin = defineShape({
  name: 'hollow-basin',
  about:
    'Two dark asymmetric craggy hills framing a broad sunken valley hollow with a notched front spill slope.',
  params: {
    /** Height scale of the two flanking hills (0.4..1.45). */
    hills: 1,
    /** Inner mist reflection strength on the hollow slopes (0.3..1.8). */
    tint: 1,
    /** Soft outer glow on soft themes (0..1). */
    bloom: 0.4,
  },
  glsl: `float sdHillRidge(vec2 uv, float hS) {
  // Asymmetric twin-hill skyline profile: taller craggy peak on left, broader ridged bluff on right, deep hollow between.
  // Both hills taper naturally all the way down to the marsh floor with zero sliced edges.
  float leftPeak = exp(-pow(abs((uv.x + 0.48) / 0.20), 2.0)) * (0.44 + 0.22 * hS);
  float leftShoulder = exp(-pow(abs((uv.x + 0.66) / 0.14), 2.0)) * (0.16 + 0.07 * hS);
  float rightPeak = exp(-pow(abs((uv.x - 0.46) / 0.22), 2.0)) * (0.38 + 0.19 * hS);
  float rightSpur = exp(-pow(abs((uv.x - 0.67) / 0.14), 2.0)) * (0.14 + 0.06 * hS);
  float crag = (vnoise(vec2(uv.x * 8.0 + 1.4, 2.3)) - 0.5) * 0.055 * (1.0 - smoothstep(0.65, 0.90, abs(uv.x)));
  float valleyDip = -0.22 - 0.06 * exp(-pow(abs(uv.x / 0.22), 2.0));
  float ridgeY = valleyDip + leftPeak + leftShoulder + rightPeak + rightSpur + crag;
  return uv.y - ridgeY;
}

vec4 shape(vec2 uv) {
  float hS = clamp(p_hills, 0.35, 1.5);
  float tS = clamp(p_tint, 0.25, 1.85);

  // Smooth rolling hill skyline meeting a gentle curved ground base (no chopped trapezoid corners!).
  float dSky = sdHillRidge(uv, hS);
  float footArch = -0.44 + 0.36 * pow(clamp(abs(uv.x) / 0.88, 0.0, 1.0), 2.2);
  float dFoot = footArch - uv.y;
  float d = max(dSky, dFoot);

  float cover = fillw(d, max(0.14, PIXEL * 1.35));

  // Inner valley slope illumination where the brimming sulphur mist lights up the facing hillsides.
  float innerSlope = (1.0 - smoothstep(0.16, 0.62, abs(uv.x))) * smoothstep(-0.42, 0.14, uv.y);
  // Crisp rim highlight tracing the twin hill ridge lines.
  float ridgeRim = smoothstep(-0.075, -0.008, dSky) * smoothstep(-0.22, 0.18, uv.y);
  // Layered dark rock strata along the slopes.
  float strata = 0.5 + 0.5 * sin(uv.y * 26.0 + sin(uv.x * 5.0) * 1.5);
  float strataBand = smoothstep(0.60, 0.94, strata) * smoothstep(0.20, 0.55, abs(uv.x));

  // Darken secondary hill tone so the bright pooling mist pops dramatically against the dark hills in every theme.
  vec3 hillDark = c0 * 0.64;
  vec3 col = mix(hillDark, c0 * 0.86, strataBand * 0.55);
  col = mix(col, c1, clamp(innerSlope * (0.34 + 0.22 * tS), 0.0, 0.72));
  col = mix(col, c2, clamp(ridgeRim * (0.58 + 0.24 * tS), 0.0, 0.90));

  vec3 inkedCol = inked(col, d);
  float haloA = EDGE * p_bloom * 0.18 * halo(max(d, 0.0), 0.12) * (1.0 - smoothstep(0.84, 1.0, length(uv)));
  float a = max(cover, haloA);
  vec3 outRgb = mix(c0 * 0.7, inkedCol, clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});

/**
 * Thick, flat-topped luminous pool of sulphur curse-mist filling the sunken hollow between the hills
 * and brimming over the front valley lip.
 * c0 = thick mist body (primary), c1 = flat glowing meniscus & mist strata (accent), c2 = deep swirling curse eddies (secondary).
 */
export const sulphurPool = defineShape({
  name: 'sulphur-pool',
  about:
    'A thick flat-topped pool of luminous curse-mist filling a sunken valley hollow, with slow submerged swirls and a glowing surface meniscus.',
  params: {
    /** Fill depth of the mist inside the hollow (0.25..1.75). */
    depth: 1,
    /** Luminous tint & swirl contrast (0.3..1.8). */
    tint: 1,
    /** Slow loop phase in radians (0..TAU). */
    phase: 0,
    /** Soft outer glow on soft themes (0..1). */
    bloom: 0.9,
  },
  glsl: `vec4 shape(vec2 uv) {
  float dep = clamp(p_depth, 0.2, 1.8);
  float tS = clamp(p_tint, 0.25, 1.85);

  // Broad, glass-still horizontal surface lying flat between the two flanking hills.
  float topY = -0.14 + dep * 0.21;
  float ripple = sin(uv.x * 8.0 + p_phase) * 0.008 + cos(uv.x * 15.0 - p_phase) * 0.004;
  float surfaceY = topY + ripple;

  // Wide valley lake footprint nestled snugly inside the hollow between the two rolling hills.
  float halfW = 0.40 + dep * 0.16;
  float botY = -0.32;
  float dLake = (length(vec2(uv.x / max(halfW, 0.22), (uv.y - (botY + 0.22)) / max(0.25 + dep * 0.11, 0.18))) - 1.0) * 0.35;

  // Flat top clip creates the unmistakable still pooled-liquid surface.
  float dTop = uv.y - surfaceY;
  float edgeWisp = (vnoise(vec2(uv.x * 6.0 + cos(p_phase) * 0.4, uv.y * 6.0)) - 0.5) * 0.028;
  float d = max(dLake + edgeWisp * 0.5, dTop);

  // Overflowing mist tongue brimming over the front lip at the centre of the hollow.
  float spill = smoothstep(0.4, 1.35, dep) * 0.14;
  float dLip = length((uv - vec2(0.0, botY + 0.04)) * vec2(2.3, 1.5)) - (0.12 + spill);
  d = min(d, max(dLip, dTop + 0.04));

  float cover = fillw(d, max(0.14, PIXEL * 1.35));

  // Lazy stratified curse-mist swirls drifting beneath the flat surface.
  float sw1 = vnoise(vec2(uv.x * 4.5 + cos(p_phase) * 0.6, uv.y * 7.0 - sin(p_phase) * 0.3));
  float sw2 = vnoise(vec2(uv.x * 8.2 - sin(p_phase) * 0.5, uv.y * 9.5 + cos(p_phase) * 0.35));
  float eddy = smoothstep(0.30, 0.72, sw1 * 0.65 + sw2 * 0.35);

  // Razor-clear flat glowing meniscus along the still mist surface + pale horizontal haze layers.
  float meniscus = 1.0 - smoothstep(0.0, 0.058 + 0.02 * tS, abs(uv.y - surfaceY));
  float depthFade = smoothstep(surfaceY - 0.04, botY - 0.04, uv.y);
  float bands = 0.5 + 0.5 * sin((surfaceY - uv.y) * 32.0 + sw1 * 2.8);

  vec3 col = mix(c0, c2, clamp(depthFade * 0.45 + (1.0 - eddy) * 0.30, 0.0, 0.65));
  col = mix(col, c1, clamp(meniscus * (0.72 + 0.24 * tS) + bands * 0.22 * tS * (1.0 - depthFade), 0.0, 0.96));

  vec3 inkedCol = inked(col, d);
  float haloA = EDGE * p_bloom * (0.28 + 0.16 * tS) * halo(max(d, 0.0), 0.15) * (1.0 - smoothstep(0.84, 1.0, length(uv)));
  float a = max(cover, haloA);
  vec3 outRgb = mix(mix(c1, c0, 0.45), inkedCol, clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});

/**
 * Hovering hooked marsh-witch hex sigils and mist-tide arc hanging eerily in the air above the still sulphur pool.
 * c0 = glowing hex marks (accent), c1 = mist-tide arc (primary), c2 = dark glyph shadow (secondary).
 */
export const hexGlyphRim = defineShape({
  name: 'hex-glyph-rim',
  about:
    'Hooked marsh-hex sigil marks and a drifting mist-tide arc hovering just above the still sulphur pool surface.',
  params: {
    /** Prominence and thickness of the hex marks (0.25..1.65). */
    strength: 1,
    /** Loop phase in radians (0..TAU). */
    phase: 0,
    /** Soft outer glow on soft themes (0..1). */
    bloom: 0.9,
  },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float st = clamp(p_strength, 0.2, 1.7);
  float thick = max(0.028 + 0.012 * st, PIXEL * 0.8);

  // Flattened elliptic mist-tide halo hovering above the flat pool surface.
  vec2 ep = vec2(uv.x * 1.05, (uv.y + 0.12) * 2.6);
  float er = length(ep);
  float eAng = atan(ep.y, ep.x);
  float ringBreak = smoothstep(-0.35, 0.25, sin(eAng * 3.0 + p_phase));
  float dArc = abs(er - 0.66) - thick * (0.72 + 0.45 * ringBreak);

  // Three floating hooked marsh-hex runes (centre crest + twin side wards) bobbing gently between the hills.
  float bob = sin(p_phase) * 0.032;
  vec2 cP = uv - vec2(0.0, 0.12 + bob);
  float dStem = sdSeg(cP, vec2(0.0, -0.15), vec2(0.0, 0.19)) - thick;
  float dHookL = sdSeg(cP, vec2(0.0, 0.17), vec2(-0.12, 0.04)) - thick * 0.88;
  float dHookR = sdSeg(cP, vec2(0.0, 0.17), vec2(0.12, 0.04)) - thick * 0.88;
  float dBar = sdSeg(cP, vec2(-0.09, -0.02), vec2(0.09, -0.02)) - thick * 0.84;
  float dCenter = min(min(dStem, dBar), min(dHookL, dHookR));

  // Twin mirrored side crescent-hooks flanking the centre ward.
  vec2 sP = vec2(abs(uv.x) - 0.36, uv.y - (0.04 - bob * 0.8));
  float dSideA = sdSeg(sP, vec2(0.0, -0.10), vec2(0.0, 0.11)) - thick * 0.88;
  float dSideB = sdSeg(sP, vec2(0.0, 0.10), vec2(-0.09, 0.01)) - thick * 0.82;
  float dSideC = sdSeg(sP, vec2(0.0, -0.04), vec2(0.08, -0.10)) - thick * 0.82;
  float dSide = min(dSideA, min(dSideB, dSideC));

  float dGlyph = min(dCenter, dSide);
  float dAll = min(dGlyph, dArc);

  float covGlyph = fillw(dGlyph, max(0.14, PIXEL * 1.35));
  float covArc = fillw(dArc, max(0.14, PIXEL * 1.35));
  float cover = max(covGlyph, covArc);

  float pulse = 0.72 + 0.28 * sin(p_phase + uv.x * 3.0);
  vec3 col = mix(c1, c0, clamp(covGlyph * 0.88 + pulse * 0.25, 0.0, 1.0));
  col = mix(col, c2, (1.0 - pulse) * 0.22 * covArc);

  vec3 inkedCol = inked(col, dAll);
  float haloA = EDGE * p_bloom * 0.44 * halo(max(dAll, 0.0), 0.12 + 0.04 * st) * (1.0 - smoothstep(0.84, 1.0, length(uv)));
  float a = max(cover, haloA);
  vec3 outRgb = mix(c0, inkedCol, clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(outRgb, a);
}`,
});
