// Shapes for weather.storm-glass-flasks: a sealed maritime FitzRoy storm glass flask and branching camphor crystal fern fronds.
import { defineShape } from '../core/define.ts';

/**
 * A sealed maritime storm glass flask with a slender neck, tapered cork & wax collar,
 * stepped brass pedestal base, clear tinted weather liquid meniscus, and curved window highlight.
 * Colours: c0 = liquid tint, cork & base body (secondary), c1 = glass vessel rim & collar (primary), c2 = curved window specular highlight (core).
 */
export const stormFlask = defineShape({
  name: 'storm-flask',
  about:
    'A sealed maritime storm glass flask with a cork stopper, brass base, liquid meniscus and curved glass reflection.',
  params: {
    /** Height of the tinted weather liquid inside the bulb, 0.35..0.85. */
    liquid: 0.62,
    /** Specular window-light gleam along the curved glass wall, 0.3..1.8. */
    glow: 1,
    /** Overall reveal/close scale 0..1 so flat/pixel themes grow in and shut cleanly. */
    open: 1,
  },
  glsl: `vec4 flaskOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
vec4 shape(vec2 uv) {
  float openS = clamp(p_open, 0.0, 1.0);
  if (openS < (EDGE < 0.2 ? 0.30 : 0.04)) return vec4(0.0);

  vec2 p = uv / max(openS, 0.05);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float isFlat = step(EDGE, 0.2);
  float edgeMask = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));

  // Graceful maritime storm glass vessel: rounded lower bulb tapering smoothly into a slender neck.
  float dBulb = sdCapsule(p, vec2(0.0, -0.36), vec2(0.0, -0.02), 0.43);
  float dNeck = sdCapsule(p, vec2(0.0, 0.14), vec2(0.0, 0.56), 0.13);
  float kBlend = 0.22;
  float hBlend = clamp(0.5 + 0.5 * (dNeck - dBulb) / kBlend, 0.0, 1.0);
  float dGlass = mix(dNeck, dBulb, hBlend) - kBlend * hBlend * (1.0 - hBlend);

  // Flared glass lip ring, tapered wax-sealed cork stopper, and stepped brass pedestal stand.
  float dLip = sdBox(p - vec2(0.0, 0.57), vec2(0.175, 0.032)) - 0.018;
  float dCork = sdBox(p - vec2(0.0, 0.67), vec2(0.115 - 0.014 * p.y, 0.082)) - 0.02;
  float dBase = sdBox(p - vec2(0.0, -0.76), vec2(0.36, 0.052)) - 0.02;
  float dCollar = sdBox(p - vec2(0.0, -0.69), vec2(0.27, 0.034)) - 0.015;
  float dStand = min(dBase, dCollar);

  // Soft outer barometric aura around the glass in soft themes.
  float glint = clamp(p_glow, 0.3, 1.8);
  float bloom = EDGE * (0.22 + 0.28 * glint) * halo(max(dGlass, 0.0), 0.14) * edgeMask;
  vec4 outCol = vec4(mix(c1, c2, 0.35), bloom);

  // 1. Tinted weather liquid inside the lower chamber up to meniscus height (100% opaque in flat themes so zero alpha ghosts!).
  float liqTop = mix(-0.44, 0.28, clamp(p_liquid, 0.35, 0.85));
  float dInner = dGlass + 0.044;
  float dLiquid = max(dInner, p.y - liqTop);
  float aLiqFill = fillw(dLiquid, 0.16 * openS);
  float liqDepth = clamp((liqTop - p.y) / max(liqTop + 0.78, 0.2), 0.0, 1.0);
  float meniscus = exp(-pow(abs((p.y - liqTop) / 0.032), 2.0)) * (1.0 - smoothstep(-0.04, 0.02, dInner));
  vec3 colLiq = mix(c0, c1, 0.18 + 0.18 * (1.0 - liqDepth));
  colLiq = mix(colLiq, c2, clamp(meniscus * 0.78 * glint, 0.0, 1.0));
  float softLiqA = 0.34 + 0.20 * liqDepth;
  float liqAlpha = aLiqFill * mix(softLiqA, 1.0, isFlat);
  outCol = flaskOver(vec4(colLiq, liqAlpha), outCol);

  // 2. Subtle empty upper glass tint in soft themes only (0 alpha in flat themes so toon/pixel have zero ghosts or dither!).
  float aChamber = fillw(dInner, 0.14 * openS) * (1.0 - aLiqFill);
  vec3 colAir = mix(c1, c2, 0.35);
  outCol = flaskOver(vec4(colAir, aChamber * 0.14 * (1.0 - isFlat)), outCol);

  // 3. Stepped brass pedestal stand & tapered cork stopper (c0 secondary with subtle core glint).
  float aStand = fillw(dStand, 0.12 * openS);
  float standSpec = exp(-pow(abs((p.x + 0.10) / 0.12), 2.0));
  vec3 colStand = inked(mix(c0, c2, 0.36 * standSpec * glint), dStand * 1.15);
  outCol = flaskOver(vec4(colStand, aStand), outCol);

  float aCork = fillw(dCork, 0.11 * openS);
  float corkSpec = exp(-pow(abs((p.x + 0.04) / 0.06), 2.0));
  vec3 colCork = inked(mix(c0, c2, 0.30 * corkSpec), dCork * 1.2);
  outCol = flaskOver(vec4(colCork, aCork), outCol);

  // 4. Crisp outer glass vessel wall & flared lip ring (clipped at the mouth so the cork rises cleanly out of the lip!).
  float wallW = max(0.034, 1.05 * px / max(openS, 0.1));
  float dWall = max(abs(dGlass) - wallW, p.y - 0.56);
  float dRim = min(dWall, dLip);
  float aRim = fillw(dRim, wallW * 2.2 * openS);
  float winSpec = exp(-pow(abs((p.x + 0.25) / 0.11), 2.0)) * smoothstep(-0.62, 0.42, p.y);
  vec3 colRim = inked(mix(c1, c2, clamp(winSpec * 0.78 * glint, 0.0, 1.0)), dRim * max(1.0, 0.095 / max(wallW, 1e-4)));
  outCol = flaskOver(vec4(colRim, aRim), outCol);

  // 5. Curved specular window-reflection arc hugging the inner left glass contour (c2 core; crisp opaque in flat themes).
  float dSpecArc = max(abs(dGlass + 0.078) - 0.015, max(p.x + 0.14, max(-0.34 - p.y, p.y - 0.06)));
  float aSpec = fillw(dSpecArc, 0.05 * openS);
  float specA = mix(0.52 * clamp(0.45 + 0.35 * glint, 0.0, 1.0), 1.0, isFlat);
  outCol = flaskOver(vec4(c2, aSpec * specA), outCol);

  return outCol;
}`,
});

/**
 * A crystalline camphor fern frond that unfurls branch by branch from its settled base speck.
 * Four paired lateral crystal pinnae unfold sequentially as `grow` climbs from 0 to 1.
 * Colours: c0 = frosty fern crystal body (primary), c1 = translucent crystal accent veins (accent), c2 = bright window-lit tips & central spine (core).
 */
export const camphorFrond = defineShape({
  name: 'camphor-frond',
  about:
    'A lacy crystalline camphor fern frond with four paired branches that unfurl sequentially upward from a base speck.',
  params: {
    /** Growth progress 0..1 controlling how far up the stem and branches have unfolded. */
    grow: 1,
    /** Lateral branch spread multiplier, 0.45..1.55. */
    spread: 1,
    /** Half-thickness of the crystal stem and pinnae in uv units. */
    thick: 0.048,
    /** Specular tip glow intensity, 0.3..1.8. */
    glow: 1,
    /** Overall reveal/close scale 0..1. */
    open: 1,
  },
  thin: 'thick',
  glsl: `float sdSegF(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float openS = clamp(p_open, 0.0, 1.0);
  float grow = clamp(p_grow, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minT = EDGE < 0.2 ? 0.018 : 0.008;
  if (openS < (EDGE < 0.2 ? 0.30 : 0.04) || grow < 0.05 || p_thick * openS < minT) return vec4(0.0);

  vec2 p = uv / max(openS, 0.05);
  float wStem = max(p_thick, px * 0.72);
  float yBot = -0.74;
  float yTop = mix(yBot + 0.08, 0.70, grow);

  // Central tapered crystal rachis stem growing upward from yBot to yTop.
  float tStem = clamp((p.y - yBot) / max(yTop - yBot, 0.05), 0.0, 1.0);
  float dStem = sdSegF(p, vec2(0.0, yBot), vec2(0.0, yTop)) - wStem * (1.08 - 0.42 * tStem);
  float d = dStem;
  float tipMask = exp(-pow(length(p - vec2(0.0, yTop)) / max(wStem * 2.5, 0.06), 2.0));

  // Four symmetric pairs of lateral fern crystal pinnae unfurling sequentially branch-by-branch!
  vec2 sp = vec2(abs(p.x), p.y);
  float spread = clamp(p_spread, 0.45, 1.55);
  float branchHit = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float nodeFrac = 0.16 + fi * 0.21;
    float localGrow = clamp((grow - nodeFrac * 0.72) / 0.34, 0.0, 1.0);
    float ny = mix(yBot, 0.62, nodeFrac);
    float taper = 1.0 - 0.17 * fi;
    float reachX = (0.36 * spread * taper) * localGrow;
    float riseY = (0.21 + 0.05 * spread) * taper * localGrow;
    vec2 bA = vec2(0.0, ny);
    vec2 bB = vec2(reachX, ny + riseY);
    float bw = max(wStem * (0.85 - 0.10 * fi), px * 0.58);
    float dB = sdSegF(sp, bA, bB) - bw;
    float activeB = step(0.05, localGrow);
    dB = mix(10.0, dB, activeB);
    branchHit = max(branchHit, smoothstep(bw * 1.4, -bw * 0.2, dB) * activeB);
    d = min(d, dB);
    tipMask = max(tipMask, exp(-pow(length(sp - bB) / max(wStem * 2.3, 0.06), 2.0)) * activeB);
  }

  float glint = clamp(p_glow, 0.3, 1.8);
  // Crisp frosted crystal fronds: bold c0 main colour + c1 secondary facet veins + luminous c2 core spine & tips.
  float ridge = smoothstep(wStem * 0.1, -wStem * 0.72, dStem);
  float accentMix = clamp(branchHit * 0.45 + (1.0 - tStem) * 0.18, 0.0, 1.0);
  float accentBand = mix(smoothstep(0.40, 0.65, accentMix), accentMix, EDGE);
  vec3 col = mix(c0, c1, accentBand * 0.48);
  float coreRaw = clamp((tipMask * 0.78 + ridge * 0.46) * clamp(glint, 0.3, 1.35), 0.0, 1.0);
  float coreBand = mix(smoothstep(0.44, 0.68, coreRaw), coreRaw, EDGE);
  col = mix(col, c2, coreBand * 0.78);

  float inkScale = max(1.0, 0.095 / max(wStem, 1e-4));
  float aFill = fillw(d, wStem * 1.55 * openS);
  float edgeMask = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * (0.14 + 0.24 * coreRaw) * halo(max(d, 0.0), wStem * 1.65 + 0.04) * edgeMask;
  float cover = clamp(max(aFill, bloom), 0.0, 1.0);

  vec3 fillCol = inked(col, d * inkScale);
  vec3 finalRgb = mix(mix(c0, c2, 0.50 * coreRaw), fillCol, clamp(aFill / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
