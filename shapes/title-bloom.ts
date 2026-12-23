// Golden blooming title shapes: a luminous elliptical bloom aura with anamorphic flare,
// fanning golden sunburst rays with a diagonal shimmer sweep, and symmetrical ornamental filigree.
import { defineShape } from '../core/define.ts';

/**
 * Luminous bloom aura and horizontal lens-flare wings behind a title.
 * Soft themes draw lush layered golden radiance with a breathing core and anamorphic streak;
 * flat themes draw crisp open-centre upper/lower halo arcs and flanking light wings so lettering reads cleanly.
 * c0 = gold (main bloom), c1 = secondary (outer aura rim), c2 = core (hot centre and flare needle).
 */
export const titleBloom = defineShape({
  name: 'title-bloom',
  about: 'A luminous bloom aura and horizontal lens flare that swells behind title lettering.',
  params: {
    /** Swell progress, 0 (closed) to 1 (full bloom). */
    open: 1,
    /** Horizontal anamorphic lens-flare reach and brightness, 0..2. */
    flare: 1,
    /** Outer secondary aura presence, 0..1.5. */
    aura: 1,
    /** Subtle luminance pulse during hold and dissolve, 0..1. */
    pulse: 0,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.02) return vec4(0.0);

  if (EDGE <= 0.2) {
    // Flat themes: open-centre arched halo crescents above & below the title + outer flanking light wings.
    // Leaves the central text corridor completely unobstructed in both toon and pixel.
    vec2 q = uv / max(op, 0.03);
    float ellip = length(vec2(q.x * 0.94, q.y * 1.15));
    float arcMask = 0.42 - abs(q.y);
    float ringW = max(0.058 + 0.024 * p_pulse, 1.5 * PIXEL);
    float dInnerArc = max(abs(ellip - 0.72) - ringW * 0.5, arcMask);
    float dOuterArc = max(abs(ellip - 0.84) - max(0.036, 1.4 * PIXEL), arcMask - 0.05);

    // Tapered horizontal flare wings strictly outside the outer letters (abs(x) in 0.62..0.94).
    float wingSpan = 0.92 * clamp(0.76 + 0.18 * p_flare, 0.65, 1.0);
    float wingTaper = clamp((wingSpan - abs(q.x)) / max(wingSpan - 0.58, 0.1), 0.0, 1.0);
    float wingH = max(0.068 * wingTaper, 1.4 * PIXEL);
    float dWing = max(max(abs(q.x) - wingSpan, 0.62 - abs(q.x)), abs(q.y) - wingH);

    float aIn = fillw(dInnerArc, 0.16);
    float aOut = fillw(dOuterArc, 0.16);
    float aWing = fillw(dWing, 0.14) * step(0.05, p_flare);
    float cover = max(max(aIn, aOut), aWing);
    if (cover < 0.005) return vec4(0.0);

    vec3 col = mix(c1, c0, clamp(aIn + aWing * 0.7, 0.0, 1.0));
    col = mix(col, c2, aWing * smoothstep(wingSpan, 0.62, abs(q.x)) * 0.75);
    float dMin = min(min(dInnerArc, dOuterArc), dWing);
    col = inked(col, dMin * 1.55);
    return vec4(col, cover);
  }

  // Soft themes: lush, tall elliptical golden bloom with luminous core and anamorphic streak.
  float edgeMask = (1.0 - smoothstep(0.76, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.98, abs(uv.y)));
  vec2 q = uv / max(op, 0.05);
  float rOuter = length(vec2(q.x * 1.04, q.y * 1.08));
  float rMid = length(vec2(q.x * 1.14, q.y * 1.38));
  float rCore = length(vec2(q.x * 1.4, q.y * 2.15));

  float outerG = pow(clamp(1.0 - rOuter, 0.0, 1.0), 2.15) * (0.62 * clamp(p_aura, 0.2, 1.5));
  float midG = pow(clamp(1.0 - rMid, 0.0, 1.0), 2.1) * (0.88 + 0.16 * p_pulse);
  float coreG = pow(clamp(1.0 - rCore, 0.0, 1.0), 2.6) * (0.72 + 0.26 * p_pulse);

  float flareX = pow(clamp(1.0 - abs(q.x) * 1.04, 0.0, 1.0), 1.5);
  float flareY = exp(-abs(q.y) * 9.0);
  float flareG = flareX * flareY * 0.8 * clamp(p_flare, 0.0, 2.0);

  float a = clamp((outerG * 0.82 + midG + coreG * 0.52 + flareG * 0.72) * edgeMask * smoothstep(0.02, 0.18, op), 0.0, 0.94);
  if (a < 0.002) return vec4(0.0);

  float goldWeight = clamp(midG / max(outerG * 0.58 + midG, 0.001), 0.0, 1.0);
  vec3 col = mix(c1, c0, goldWeight);
  float hotMix = clamp((coreG * 0.7 + flareG * 0.85) * 0.76, 0.0, 0.86);
  col = mix(col, c2, hotMix);
  return vec4(col, a);
}`,
});

/**
 * Fanning sunburst rays radiating around the title plus a sleek diagonal shimmer sweep gliding across it.
 * c0 = gold (inner sunbeams), c1 = accent (outer sunbeam tips and shimmer gleam), c2 = core (hot sweep centre).
 */
export const titleRays = defineShape({
  name: 'title-rays',
  about: 'Radiating sunburst rays behind title text paired with a diagonal golden shimmer sweep.',
  params: {
    /** Ray reach and bloom progress, 0..1. */
    open: 1,
    /** Number of radial sunburst beams, 4..16. */
    rays: 10,
    /** Slow angular rotation in radians. */
    rot: 0,
    /** Horizontal position of the diagonal shimmer sweep, -2..2 (outside hides it). */
    sweep: -2.2,
    /** Width of the shimmer sweep band in uv units. */
    sweepW: 0.22,
    /** Overall beam opacity weight in soft themes, 0..1.5. */
    strength: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.02) return vec4(0.0);

  float rayN = max(4.0, floor(p_rays * 0.5 + 0.5) * 2.0);
  vec2 p = vec2(uv.x * 1.04, uv.y * 1.06);
  float r = length(p);
  float ang = atan(p.y, p.x) + p_rot + SEED * 6.2831853;

  // Alternating long and short golden sunbeams for an organic regal sunburst.
  float wave1 = 0.5 + 0.5 * cos(ang * rayN);
  float wave2 = 0.55 + 0.45 * cos(ang * (rayN * 0.5) + 0.8);
  float beam = pow(wave1, 3.2) * (0.58 + 0.42 * wave2);

  // Diagonal shimmer sweep clipped smoothly to the horizontal title ellipse.
  float ellip = length(vec2(uv.x * 1.15, uv.y * 2.1));
  float sDist = abs((uv.x - uv.y * 0.36) - p_sweep) - p_sweepW * 0.5;

  if (EDGE <= 0.2) {
    // Keep inner ellipse clear so sunburst spikes crown the title cleanly without overlapping letters.
    float innerEllip = length(vec2(uv.x * 1.02, uv.y * 1.55));
    float reach = (0.52 + 0.38 * beam) * op;
    float dRay = max(r - reach, 0.62 * op - innerEllip);
    float dAng = (0.45 - wave1) * (0.2 + r * 0.36);
    float dSun = max(dRay, dAng);
    float aSun = fillw(dSun, 0.16) * step(0.1, op);

    float dSw = max(sDist, ellip - 0.82 * op);
    float aSw = fillw(dSw, 0.16) * step(0.01, p_sweepW) * step(abs(p_sweep), 1.45);

    float cover = max(aSun, aSw);
    if (cover < 0.005) return vec4(0.0);
    float tipMix = smoothstep(0.5, 0.84, r / max(op, 0.05));
    vec3 rayCol = mix(c0, c1, tipMix * 0.65);
    vec3 swCol = mix(c1, c2, 0.62);
    vec3 col = mix(rayCol, swCol, aSw);
    col = inked(col, min(dSun, dSw) * 1.5);
    return vec4(col, cover);
  }

  // Smooth circular taper well inside the quad so shafts point naturally without flat top/bottom clipping.
  float radTaper = pow(clamp(1.0 - r / max(0.95 * op, 0.05), 0.0, 1.0), 1.45);
  float radFade = smoothstep(0.06, 0.24, r) * radTaper;
  float sunA = beam * radFade * 0.88 * p_strength;

  float swMask = (1.0 - smoothstep(0.34, 0.9, ellip / max(op, 0.05)));
  float swBand = exp(-max(sDist, 0.0) * 10.5) * smoothstep(p_sweepW * 1.7, 0.0, abs((uv.x - uv.y * 0.36) - p_sweep));
  float swA = swBand * swMask * 0.88 * step(0.01, p_sweepW) * step(abs(p_sweep), 1.55);

  float a = clamp(max(sunA, swA) + min(sunA, swA) * 0.32, 0.0, 0.92);
  if (a < 0.002) return vec4(0.0);
  float tipMix = smoothstep(0.18, 0.72, r / max(op, 0.05));
  vec3 rayCol = mix(c0, c1, tipMix * 0.78);
  vec3 swCol = mix(c1, c2, clamp(swBand * 0.68, 0.0, 1.0));
  vec3 col = mix(rayCol, swCol, clamp(swA / max(a, 0.001), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Symmetrical ornamental golden filigree framing the title: a tapered main underline with a central
 * four-point diamond crest, delicate flanking end-pips, and a lighter crown accent rule above.
 * c0 = gold (inner rule & end pips), c1 = secondary (upper crown & companion bar), c2 = accent (central crest).
 */
export const titleFlourish = defineShape({
  name: 'title-flourish',
  about: 'Tapered upper and lower golden filigree rules with a central diamond crest framing a title.',
  params: {
    /** Unfurl progress from centre outward, 0..1. */
    open: 1,
    /** Half-width of the lower filigree rule in uv units. */
    span: 0.82,
    /** Vertical half-gap between centre and the upper/lower rules in uv units. */
    gap: 0.62,
    /** Base thickness of the rule in uv units. */
    weight: 0.036,
    /** Scale of the central diamond crest and end-pips, 0.4..1.6. */
    crest: 1,
  },
  thin: '',
  glsl: `float diamondSdf(vec2 q, float rx, float ry) {
  vec2 a = abs(q);
  float d = (a.x / max(rx, 0.001) + a.y / max(ry, 0.001) - 1.0) * min(rx, ry) * 0.7071;
  return d;
}

float ruleSdf(vec2 uv, float yOff, float hw, float baseW) {
  float xFrac = clamp(abs(uv.x) / max(hw, 0.01), 0.0, 1.0);
  float halfW = max(baseW * (1.0 - 0.65 * xFrac * xFrac), 1.3 * PIXEL);
  vec2 b = abs(vec2(uv.x, uv.y - yOff)) - vec2(hw, halfW);
  return length(max(b, 0.0)) + min(max(b.x, b.y), 0.0);
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.025) return vec4(0.0);

  float hwBot = p_span * op;
  float hwTop = p_span * 0.68 * op;
  float w = max(p_weight, 1.4 * PIXEL);

  // Lower main filigree rule and lighter upper crown rule with clean clearance around the title letters.
  float dBot = ruleSdf(uv, -p_gap, hwBot, w * 0.9);
  float dTop = ruleSdf(uv, p_gap, hwTop, w * 0.74);
  float dSub = ruleSdf(uv, -p_gap - w * 2.5, hwBot * 0.46, w * 0.44);
  float dRules = min(min(dBot, dTop), dSub);

  // Central diamond crests on both rules and flanking diamond tips on the lower rule.
  float cs = clamp(p_crest, 0.35, 1.6) * smoothstep(0.05, 0.35, op);
  float xComp = 1.0 / max(ASPECT * 0.55, 0.65);
  float dCrestBot = diamondSdf(vec2(uv.x, uv.y + p_gap), 0.072 * cs * xComp, 0.125 * cs);
  float dCrestTop = diamondSdf(vec2(uv.x, uv.y - p_gap), 0.056 * cs * xComp, 0.098 * cs);
  float dCrest = min(dCrestBot, dCrestTop);

  float pipX = hwBot * 0.88;
  float pipR = 0.044 * cs;
  float dPip = diamondSdf(vec2(abs(uv.x) - pipX, uv.y + p_gap), pipR * xComp, pipR * 1.55);

  float dAll = min(min(dRules, dCrest), dPip);
  float aRules = fillw(dRules, 0.14);
  float aCrest = fillw(dCrest, 0.18);
  float aPip = fillw(dPip, 0.14);
  float bodyA = max(max(aRules, aCrest), aPip);

  float edgeMask = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));
  float haloA = EDGE * 0.54 * halo(max(dAll, 0.0), 0.11) * edgeMask * smoothstep(0.02, 0.18, op);

  float cover = max(bodyA, haloA);
  if (cover < 0.004) return vec4(0.0);

  // Paint main lower rule gold (c0), upper crown & companion bar secondary (c1), central crests & end pips accent (c2).
  float botShare = fillw(dBot, 0.16);
  vec3 ruleCol = mix(c1, c0, botShare);
  vec3 bodyCol = mix(ruleCol, c2, clamp(aCrest + aPip, 0.0, 1.0));
  float inkD = dAll * max(1.0, 0.12 / max(w, 0.008));
  bodyCol = inked(bodyCol, inkD);

  vec3 haloCol = mix(c0, c2, 0.55);
  vec3 outCol = mix(haloCol, bodyCol, clamp(bodyA / max(cover, 0.001), 0.0, 1.0));
  return vec4(outCol, cover);
}`,
});
