import { defineShape } from '../core/define.ts';

/**
 * Kinked steel snow-park rail with flat run-up deck, sloped kink, elevated grind bar,
 * support stanchions, park-box trim stripes, racing metallic sheen, and snow shadow.
 */
export const kinkedRail = defineShape({
  name: 'kinked-rail',
  about:
    'Kinked steel snow-park rail (c0) with park-box accent stripes (c2), racing metallic speed sheen (c1), stanchions, and rail shadow.',
  params: { kink: 0.42, sweep: 0, energy: 0.7, scale: 1 },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float sdBoxRail(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.2);
  float flatMode = 1.0 - smoothstep(0.08, 0.28, EDGE);
  float k = clamp(p_kink, 0.08, 0.85) / 1.15;
  float yBase = -0.22;
  float yTop = yBase + k;
  float ySnow = -0.58;

  // Rail control points in shape-local uv (quad centered at x=-0.16, halfSize=[2.0, 1.15])
  vec2 p0 = vec2(-0.82, yBase);
  vec2 p1 = vec2(-0.18, yBase);
  vec2 p2 = vec2(0.26, yTop);
  vec2 p3 = vec2(0.78, yTop);

  float barHalf = 0.056 * sc;
  float dRunup = sdSeg(uv, p0, p1) - max(barHalf * 0.78, 0.0005);
  float dKink = sdSeg(uv, p1, p2) - max(barHalf, 0.0005);
  float dTop = sdSeg(uv, p2, p3) - max(barHalf, 0.0005);
  float dRail = min(dRunup, min(dKink, dTop));

  // Support stanchion posts anchoring the kinked rail into the snow
  float postHalf = 0.032 * sc;
  float dPost1 = sdSeg(uv, vec2(-0.18, yBase - 0.03), vec2(-0.18, ySnow)) - max(postHalf, 0.0005);
  float dPost2 = sdSeg(uv, vec2(0.26, yTop - 0.03), vec2(0.26, ySnow)) - max(postHalf, 0.0005);
  float dPost3 = sdSeg(uv, vec2(0.73, yTop - 0.03), vec2(0.73, ySnow)) - max(postHalf, 0.0005);
  float dPosts = min(dPost1, min(dPost2, dPost3));

  // Flanking park-box edge bumper strips at run-up entry & exit
  float dBoxL = sdBoxRail(uv - vec2(-0.74, yBase - 0.14), vec2(0.11 * sc, 0.075 * sc));
  float dBoxR = sdBoxRail(uv - vec2(0.71, ySnow + 0.06), vec2(0.12 * sc, 0.065 * sc));
  float dBoxes = min(dBoxL, dBoxR);

  // Subtle snow ground shadow bar running below the rail
  float dShadow = sdSeg(uv, vec2(-0.84, ySnow - 0.04), vec2(0.80, ySnow - 0.04)) - max(0.038 * sc, 0.0005);

  float dAll = min(min(dRail, dPosts), dBoxes);

  // Racing metallic sheen sweeping along the steel bar (seamless over p_sweep 0..1)
  float along = clamp((uv.x - p0.x) / (p3.x - p0.x), 0.0, 1.0);
  float wave = fract(along - p_sweep);
  float sheenA = exp(-pow(min(wave, 1.0 - wave) * 7.5, 2.0));
  float sheenB = exp(-pow(min(fract(wave + 0.5), 1.0 - fract(wave + 0.5)) * 8.5, 2.0)) * 0.45;
  float metalGlint = (sheenA + sheenB) * (0.42 + 0.35 * clamp(p_energy, 0.0, 1.0));

  // Crisp rail-top highlight strip right along the upper edge of the steel bar
  float topEdge = (1.0 - smoothstep(0.0, 0.038, abs(dRail + barHalf * 0.42))) * step(p1.x - 0.05, uv.x);
  // Park-box diagonal accent trim on the boxes & kink shoulder
  float kinkAccent = (1.0 - smoothstep(0.0, 0.15, length(uv - p2))) * 0.72;
  float boxStripe = step(0.0, sin((uv.x + uv.y) * 34.0)) * step(dBoxes, 0.01);

  float edgeMask = (1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y))));

  // Soft-theme rendering (keep rich saturated steel colour, avoid clipping to white)
  float sRail = smoothstep(0.022 + px, -0.008, dRail);
  float sRailGlow = exp(-max(dRail, 0.0) * 16.0) * (0.30 + 0.25 * p_energy) * sc;
  float sPosts = smoothstep(0.02 + px, -0.006, dPosts);
  float sBoxes = smoothstep(0.022 + px, -0.006, dBoxes);
  float sShadow = (1.0 - smoothstep(-0.01, 0.06, dShadow)) * 0.42 * sc;

  vec3 steelBase = mix(c0, c1, clamp(topEdge * 0.38 + metalGlint * 0.48, 0.0, 0.75));
  vec3 boxBase = mix(c2, c1, boxStripe * 0.32);
  vec3 postBase = c0 * 0.72;

  vec3 softCol = postBase * sPosts
    + boxBase * sBoxes
    + steelBase * sRail
    + mix(c0, c2, 0.55) * sRailGlow * 0.65
    + c2 * kinkAccent * sRail * 0.45
    + (c0 * 0.36) * sShadow;
  float softA = clamp(max(max(sRail, max(sPosts, sBoxes)), max(sRailGlow * 0.55, sShadow)), 0.0, 1.0);
  softCol = softCol / max(softA, 0.08) * min(softA, 1.0);
  softA *= smoothstep(0.0, 0.16, sc) * edgeMask;

  // Flat / toon / pixel rendering
  float alive = step(0.06, sc) * step(0.65 * px, barHalf);
  float fRail = fill(dRail);
  float fPosts = fill(dPosts) * step(0.65 * px, postHalf);
  float fBoxes = fill(dBoxes);
  float fShadow = fill(dShadow) * step(0.65 * px, 0.038 * sc);
  float fSolid = max(max(fRail, fPosts), fBoxes);

  vec3 flatCol = postBase;
  flatCol = mix(flatCol, c0 * 0.42, fShadow * (1.0 - fSolid));
  flatCol = mix(flatCol, boxBase, fBoxes);
  flatCol = mix(flatCol, steelBase, fRail);
  flatCol = mix(flatCol, c2, step(0.50, kinkAccent) * fRail * 0.65);
  float inkD = dAll * max(1.0, 0.11 / max(barHalf, 0.01));
  flatCol = inked(flatCol, inkD);
  float flatA = max(fSolid, fShadow) * alive;

  vec3 col = mix(softCol, flatCol, flatMode);
  float a = mix(softA, flatA, flatMode);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Angled snowboard twin-tip base sliding on the steel rail with glowing edge bevel
 * and compact white-hot contact grind flare.
 */
export const boardGrindEdge = defineShape({
  name: 'board-grind-edge',
  about:
    'Grinding snowboard twin-tip deck (c0), glowing bevel edge (c2), and pulsing white-hot rail contact flare (c1).',
  params: { flare: 1, pulse: 0.5, scale: 1 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float sc = clamp(p_scale, 0.0, 1.5);
  float fl = clamp(p_flare, 0.25, 2.0);
  float pul = clamp(p_pulse, 0.0, 1.0);
  float flatMode = 1.0 - smoothstep(0.08, 0.28, EDGE);
  vec2 p = uv / max(sc, 0.001);

  // Tilted twin-tip snowboard silhouette angled across the steel rail
  float ca = 0.945;
  float sa = 0.326;
  vec2 bp = vec2(p.x * ca + (p.y - 0.15) * sa, -(p.x) * sa + (p.y - 0.15) * ca);
  float dDeck = sdRoundBox(bp, vec2(0.58, 0.145), 0.12);
  // Racing centre stripe & twin binding pads on the board deck
  float dStripe = sdRoundBox(bp, vec2(0.46, 0.044), 0.03);
  float dBind = sdRoundBox(vec2(abs(bp.x) - 0.22, bp.y), vec2(0.075, 0.085), 0.025);

  // Compact hot steel rail contact flare right under the board centre (0, -0.05)
  vec2 fp = p - vec2(0.0, -0.05);
  float flareRad = (0.11 + 0.06 * pul) * (0.65 + 0.35 * fl);
  float dCore = length(vec2(fp.x * 0.85, fp.y * 1.55)) - flareRad;
  // Crisp directional steel-scrape glint rays along the contact edge
  float dRayH = length(vec2(fp.x * 0.28, fp.y * 5.2)) - (0.14 + 0.09 * pul) * (0.6 + 0.4 * fl);
  float dRayV = length(vec2(fp.x * 4.2, fp.y * 0.75)) - (0.09 + 0.06 * pul) * (0.6 + 0.4 * fl);
  float dFlare = min(dCore, min(dRayH, dRayV));

  float edgeMask = (1.0 - smoothstep(0.78, 0.99, max(abs(uv.x), abs(uv.y))));

  // Soft-theme rendering (distinct saturated deck + crisp focused contact star)
  float sDeck = smoothstep(0.022 + px, -0.01, dDeck);
  float sStripe = smoothstep(0.016 + px, -0.008, dStripe);
  float sBind = smoothstep(0.016 + px, -0.008, dBind);
  float sEdgeGlow = exp(-max(abs(dDeck), 0.0) * 20.0) * 0.55;
  float sCore = smoothstep(0.025 + px, -0.01, dCore);
  float sFlareBloom = exp(-max(dFlare, 0.0) * 9.5) * (0.50 + 0.38 * pul) * fl;

  vec3 deckCol = mix(c0, c2, clamp(sStripe * 0.82 + sEdgeGlow * 0.35, 0.0, 1.0));
  deckCol = mix(deckCol, c1, sBind * 0.38);
  vec3 softCol = deckCol * sDeck
    + c2 * (sEdgeGlow * 0.42 + sFlareBloom * 0.48)
    + c1 * (sCore * 0.92 + sFlareBloom * 0.62);
  float softA = clamp(max(sDeck, max(sCore, sFlareBloom * 0.72)), 0.0, 1.0);
  softCol = softCol / max(softA, 0.08) * min(softA, 1.0);
  softA *= smoothstep(0.0, 0.14, sc) * edgeMask;

  // Flat / toon / pixel rendering
  float alive = step(0.05, sc);
  float fDeck = fill(dDeck);
  float fStripe = fill(dStripe) * fDeck;
  float fBind = fill(dBind) * fDeck;
  float fFlare = fill(dFlare);
  float fAll = max(fDeck, fFlare);
  float dUnion = min(dDeck, dFlare);

  vec3 flatCol = c0;
  flatCol = mix(flatCol, c2, fStripe);
  flatCol = mix(flatCol, c1, fBind * 0.55);
  flatCol = mix(flatCol, mix(c2, c1, 0.72), fFlare);
  flatCol = inked(flatCol, dUnion * max(1.0, 0.45 / max(sc, 0.1)));
  float flatA = fAll * alive;

  vec3 col = mix(softCol, flatCol, flatMode);
  float a = mix(softA, flatA, flatMode);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
