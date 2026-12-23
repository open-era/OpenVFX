// Shapes for ambient.bellhop-brass-cart: grand-hotel birdcage brass luggage cart and beveled marble doorstep threshold.
import { defineShape } from '../core/define.ts';

/** Iconic side-view grand-hotel brass birdcage luggage cart with arched tubular rails, stacked trunk, plush deck and wheels. */
export const bellhopCart = defineShape({
  name: 'bellhop-cart',
  about: 'A side-view brass birdcage luggage cart with a stacked trunk: c0 brass rails, c1 tires and trunk body, c2 plush deck and clasps.',
  params: { roll: 0, sheen: 0.5, bounce: 0 },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  // Keep whole cart strictly inside [-0.74..0.74] so halos never clip the quad borders.
  vec2 p = uv;
  float tubeR = max(0.056, 1.05 * PIXEL);

  // Plush upholstered luggage platform deck (rounded slab near bottom)
  vec2 deckP = p - vec2(0.0, -0.26);
  vec2 deckQ = abs(deckP) - vec2(0.49, 0.078);
  float dDeck = length(max(deckQ, vec2(0.0))) + min(max(deckQ.x, deckQ.y), 0.0) - 0.032;

  // Classic vintage leather suitcase resting neatly on the carpeted platform inside the brass arch
  vec2 trunkP = p - vec2(-0.04, -0.04);
  vec2 trunkQ = abs(trunkP) - vec2(0.24, 0.145);
  float dTrunk = length(max(trunkQ, vec2(0.0))) + min(max(trunkQ.x, trunkQ.y), 0.0) - 0.035;
  // Twin vertical brass luggage straps across the suitcase
  float trunkStrap = (1.0 - smoothstep(0.025, 0.045, abs(abs(trunkP.x) - 0.13)));

  // Twin vertical brass side posts rising from deck ends
  float dPostL = sdSeg(p, vec2(-0.44, -0.22), vec2(-0.44, 0.15)) - tubeR;
  float dPostR = sdSeg(p, vec2(0.44, -0.22), vec2(0.44, 0.15)) - tubeR;

  // Iconic grand-hotel semicircular birdcage brass arch connecting the posts
  vec2 archP = p - vec2(0.0, 0.15);
  float archR = 0.44;
  float dArchFull = abs(length(archP) - archR) - tubeR;
  float dArch = archP.y >= 0.0 ? dArchFull : min(length(archP - vec2(-archR, 0.0)), length(archP - vec2(archR, 0.0))) - tubeR;

  // Horizontal upper garment hanging bar & decorative brass top finial ball
  float dCross = sdSeg(p, vec2(-0.36, 0.38), vec2(0.36, 0.38)) - tubeR * 0.78;
  float dFinial = length(p - vec2(0.0, 0.65)) - 0.074;

  // Brass luggage guard rail along top of deck
  float dRail = sdSeg(p, vec2(-0.46, -0.17), vec2(0.46, -0.17)) - tubeR * 0.62;
  float dBrass = min(min(min(dPostL, dPostR), dArch), min(min(dCross, dFinial), dRail));

  // Two caster wheels tucked beneath left and right ends of the deck
  vec2 wL = p - vec2(-0.32, -0.46);
  vec2 wR = p - vec2(0.32, -0.46);
  float rL = length(wL);
  float rR = length(wR);
  float wheelR = 0.132;
  float dWheel = min(rL, rR) - wheelR;
  float isHub = max(1.0 - smoothstep(0.048, 0.072, rL), 1.0 - smoothstep(0.048, 0.072, rR));
  // Rotating spoke glint inside each caster wheel
  vec2 wNear = rL < rR ? wL : wR;
  float spokeAng = atan(wNear.y, wNear.x) + p_roll;
  float spoke = pow(abs(cos(spokeAng * 2.0)), 5.0) * smoothstep(0.04, 0.11, min(rL, rR));

  float dBody = min(dDeck, dTrunk);
  float d = min(min(dBrass, dBody), dWheel);

  // Colour zones: c0 gleaming brass rails & trunk straps, c1 wheel rims & suitcase body, c2 plush deck & accents
  float isDeck = step(dDeck, min(min(dBrass, dWheel), dTrunk));
  float isTrunk = step(dTrunk, min(min(dBrass, dWheel), dDeck));
  float isWheel = step(dWheel, min(dBrass, dBody));

  // Diagonal sliding brass polish highlight sweeping along the arched birdcage tubes
  float sweep = exp(-pow(abs((p.x * 0.8 + p.y * 0.6) - (p_sheen * 1.4 - 0.7)), 2.0) * 8.0);
  vec3 brassCol = c0 * (0.92 + 0.35 * sweep + 0.18 * p_bounce);
  vec3 wheelCol = mix(c1, c0, clamp(isHub + spoke * 0.58, 0.0, 1.0));
  vec3 trunkCol = mix(c1, c0, trunkStrap * 0.78);
  vec3 deckCol = mix(c2, c0, smoothstep(-0.22, -0.17, p.y) * 0.25);

  vec3 col = mix(brassCol, deckCol, isDeck);
  col = mix(col, trunkCol, isTrunk);
  col = mix(col, wheelCol, isWheel);

  float a = max(fillw(d, 0.095), EDGE * (0.28 + 0.24 * sweep) * halo(max(d, 0.0), 0.12));
  // Scale ink distance cleanly so narrow brass rails keep vivid gold colour inside toon ink outlines.
  float inkD = d * 1.75;
  return vec4(inked(col, inkD), a);
}`,
});

/** Beveled marble doorstep threshold slab with a raised step lip transitioning to hotel carpet beyond. */
export const marbleThreshold = defineShape({
  name: 'marble-threshold',
  about: 'A marble doorstep lip and carpet strip: c0 marble slab, c1 raised carpet trim, c2 stone sheen highlight.',
  params: { w: 0.78, h: 0.16, lip: 0.07, flash: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Lower marble approach on left (x < 0), raised doorstep + carpet edge on right (x >= 0)
  float stepLift = smoothstep(-0.04, 0.04, uv.x) * p_lip;
  vec2 q = abs(uv - vec2(0.0, stepLift * 0.5)) - vec2(p_w, p_h + stepLift * 0.5);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.025;

  // Marble stone slab on left, plush carpet runner trim on right, crisp brass bevel edge right at x = 0
  float isCarpet = smoothstep(-0.02, 0.06, uv.x);
  float isLip = exp(-pow(abs(uv.x / 0.055), 2.0));
  float topSheen = smoothstep(-0.02, p_h + stepLift, uv.y);

  vec3 col = mix(c0, c1, isCarpet);
  col = mix(col, c2, clamp(isLip * (0.55 + 0.45 * p_flash) + topSheen * 0.28, 0.0, 1.0));

  float a = max(fillw(d, max(p_h, 0.1)), EDGE * 0.25 * (0.4 + p_flash) * halo(max(d, 0.0), 0.11));
  return vec4(inked(col, d * 1.25), a);
}`,
});
