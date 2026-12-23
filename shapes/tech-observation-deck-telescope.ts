// Custom shapes for tech.observation-deck-telescope: brass coin, side coin-slot chute pedestal, and hinged telescope barrel.
import { defineShape } from '../core/define.ts';

/**
 * Gleaming milled-edge brass coin that rotates/tilts in perspective as it drops and flashes under the deck lamp.
 * Uses c0 (coin body), c1 (milled inner ring & emblem) and c2 (bright specular deck-lamp flash).
 */
export const brassCoin = defineShape({
  name: 'brass-coin',
  about: 'A milled-edge brass token coin with perspective spin tilt and deck-lamp specular glint.',
  thin: '',
  params: {
    radius: 0.76,
    tilt: 0.0,
    flash: 0.0,
    bloom: 0.85,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * 1.24;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float squeeze = max(0.32, abs(cos(p_tilt)));
  vec2 ep = vec2(p.x / squeeze, p.y);
  float r = length(ep);
  float dOuter = (r - p_radius) * squeeze;
  float dRim = abs(r - p_radius * 0.72) * squeeze - 0.045;
  float dMark = max(abs(ep.x) - p_radius * 0.16, abs(ep.y) - p_radius * 0.42) * squeeze;

  // Crisp four-point deck-lamp glint crossing the coin face at peak flash.
  float glintR = p_radius * (0.4 + 0.75 * p_flash);
  float dStarH = max(abs(p.x) - glintR, abs(p.y) - 0.055 * (0.4 + 0.6 * p_flash));
  float dStarV = max(abs(p.y) - glintR, abs(p.x) - 0.055 * (0.4 + 0.6 * p_flash));
  float dFlashStar = mix(10.0, min(dStarH, dStarV), step(0.25, p_flash));

  float cut = step(1.2 * px, p_radius);
  float body = fillw(dOuter, 0.34) * cut;
  float starMask = fillw(dFlashStar, 0.16) * p_flash * cut;
  float rimMask = fillw(dRim, 0.12);
  float markMask = fillw(dMark, 0.14);

  float glintBand = 1.0 - smoothstep(0.06, 0.3, abs(ep.x * 0.75 + ep.y * 0.65 - (p_flash * 1.6 - 0.8)));
  vec3 col = mix(c0, c1, rimMask * 0.45 + markMask * 0.3);
  col = mix(col, c2, clamp(glintBand * (0.45 + 0.55 * p_flash), 0.0, 1.0));
  vec3 inkedCol = inked(col, dOuter * max(1.0, 0.12 / max(p_radius * squeeze, 0.02)));

  float solid = max(body, starMask);
  vec3 solidCol = mix(c2, inkedCol, clamp(body / max(solid, 0.0001), 0.0, 1.0));

  float borderFade = 1.0 - smoothstep(0.82, 0.96, max(abs(uv.x), abs(uv.y)));
  float dGlow = min(dOuter, dFlashStar);
  float glow = EDGE * p_bloom * (0.35 + 0.55 * p_flash) * halo(max(dGlow, 0.0), 0.17) * borderFade * cut;
  float alpha = max(solid, glow);
  vec3 glowCol = mix(c0, c2, 0.6);
  return vec4(mix(glowCol, solidCol, clamp(solid / max(alpha, 0.0001), 0.0, 1.0)), alpha);
}`,
});

/**
 * Side-mounted cast-metal coin-slot box and lower deck pedestal column with beveled vertical slot,
 * side support arm connecting to the telescope stem, and rattling metal chute channel.
 * Uses c0 (pedestal & coin box), c1 (recessed faceplate & chute groove) and c2 (brass slot lip, rivets & pulse).
 */
export const telescopePedestal = defineShape({
  name: 'telescope-pedestal',
  about: 'Observation-deck pedestal post with side-mounted brass coin-slot box and metal chute.',
  thin: '',
  params: {
    pulse: 0.0,
    shudder: 0.0,
    bloom: 0.65,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  vec2 p = uv * 1.24 - vec2(p_shudder * 0.045, -abs(p_shudder) * 0.025);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minDetail = max(px * 1.15, 0.018);

  // Sturdy central cast-iron deck column rising to meet the telescope yoke + wide bolted floor flange.
  float dPost = sdRoundBox(p - vec2(-0.24, 0.02), vec2(0.16, 0.74), 0.04);
  float dBase = sdRoundBox(p - vec2(-0.24, -0.72), vec2(0.42, 0.1), 0.035);
  // Horizontal collar bracket mounting the brass coin-slot box on the right flank.
  float dArm = sdRoundBox(p - vec2(0.06, 0.14), vec2(0.24, 0.14), 0.03);
  // Side-mounted coin-slot box + angled chute hopper below it.
  float dBox = sdRoundBox(p - vec2(0.38, 0.16), vec2(0.34, 0.34), 0.065);
  float dChute = sdRoundBox(p - vec2(0.38, -0.34), vec2(0.18, 0.24), 0.04);
  float dHousing = min(min(dPost, dBase), min(dArm, min(dBox, dChute)));

  // Recessed brass faceplate and crisp vertical coin slot on the side box.
  float dPlate = sdRoundBox(p - vec2(0.38, 0.17), vec2(0.24, 0.23), 0.035);
  float dSlot = sdRoundBox(p - vec2(0.38, 0.19), vec2(max(minDetail * 1.1, 0.038), 0.13), 0.016);
  float dSlotLip = abs(dSlot - 0.028) - 0.02;
  float dChuteWindow = sdRoundBox(p - vec2(0.38, -0.32), vec2(max(minDetail, 0.05), 0.16), 0.018);

  // Rivets on the coin faceplate and pedestal flange.
  vec2 sc = abs(p - vec2(0.38, 0.17)) - vec2(0.17, 0.15);
  float dScrews = length(sc) - max(0.032, minDetail);

  float body = fillw(dHousing, 0.42);
  float plateMask = fillw(dPlate, 0.22);
  float slotMask = fillw(dSlot, 0.1);
  float lipMask = fillw(dSlotLip, 0.1);
  float chuteMask = fillw(dChuteWindow, 0.12);
  float screwMask = fillw(dScrews, 0.1);

  vec3 col = mix(c0, c1, plateMask * 0.55);
  col = mix(col, mix(c1, c0, 0.15), slotMask * 0.85);
  col = mix(col, c2, clamp(lipMask * (0.65 + 0.35 * p_pulse) + screwMask * 0.85 + chuteMask * (0.35 + 0.65 * p_pulse), 0.0, 1.0));
  vec3 inkedCol = inked(col, dHousing);

  float borderFade = 1.0 - smoothstep(0.82, 0.96, max(abs(uv.x), abs(uv.y)));
  float glow = EDGE * p_bloom * (0.28 + 0.5 * p_pulse) * halo(max(dHousing, 0.0), 0.14) * borderFade;
  float alpha = max(body, glow);
  vec3 glowCol = mix(c0, c2, 0.45 * p_pulse);
  return vec4(mix(glowCol, inkedCol, clamp(body / max(alpha, 0.0001), 0.0, 1.0)), alpha);
}`,
});

/**
 * Iconic side-profile observation-deck viewing telescope barrel mounted on a U-yoke stem,
 * with a brass eyepiece on the left, flared front objective hood on the right, and a hinged
 * front brass lens cap that clicks crisply open to reveal gleaming objective glass!
 * Uses c0 (brass barrel & glowing objective lens), c1 (yoke & shaded housing) and c2 (brass trim, glint & lens sheen).
 */
export const telescopeLensCap = defineShape({
  name: 'telescope-lens-cap',
  about: 'Side-profile observation-deck viewing telescope barrel whose front hinged lens cap clicks open.',
  thin: '',
  params: {
    open: 0.0,
    swing: 1.0,
    sheen: 0.0,
    bloom: 0.72,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // Scale inward so wide-open hinged cap and soft bloom stay comfortably inside the quad borders.
  vec2 p = uv * 1.32;

  // 1. Sturdy U-yoke neck connecting down to the deck pedestal post.
  float dNeck = sdRoundBox(p - vec2(-0.08, -0.42), vec2(0.16, 0.34), 0.04);
  float dPivot = length(p - vec2(-0.08, -0.1)) - 0.18;

  // 2. Classic slightly upward-tilted observation-deck telescope body (eyepiece left, wide objective hood right).
  vec2 tp = rot2(-0.14) * (p - vec2(-0.06, 0.08));
  float dMainTube = sdRoundBox(tp, vec2(0.48, 0.2), 0.07);
  float dFrontHood = sdRoundBox(tp - vec2(0.42, 0.0), vec2(0.24, 0.27), 0.06);
  float dEyepiece = sdRoundBox(tp - vec2(-0.56, 0.0), vec2(0.14, 0.12), 0.04);
  float dCollar = sdRoundBox(tp - vec2(0.18, 0.0), vec2(0.06, 0.24), 0.025);
  float dBarrel = min(min(dMainTube, dFrontHood), min(dEyepiece, dCollar));

  // Exposed curved glass lens face inside the front hood (right end of the barrel).
  float dGlass = sdRoundBox(tp - vec2(0.64, 0.0), vec2(0.075, 0.21), 0.055);

  // 3. Hinged front brass lens cap flipping cleanly OUTWARD and UPWARD from the top-front hinge (0.65, +0.26)!
  float openAmt = clamp(p_open, 0.0, 1.0);
  // Positive rot2(capAngle) on capLocal swings the hanging cap (0, -0.26) cleanly clockwise/outward? Wait:
  // For (x,y)=(0,-0.26), rot2(a)*v = (0*cos - (-0.26)*sin, 0*sin + (-0.26)*cos) = (+0.26*sin(a), -0.26*cos(a)).
  // So rotating the SHAPE outward (+x, +y) requires capLocal = rot2(-a) * (tp - hinge) where a > 0 -> +x is right, +y is up!
  // Let's verify: at tp - hinge = (+0.26, 0) (swung 90 deg outward to the right), rot2(-pi/2)*(+0.26, 0) = (0, -0.26), which lands right on the cap!
  float capAngle = (1.35 + 0.55 * p_swing) * openAmt;
  vec2 hinge = vec2(0.65, 0.26);
  vec2 capLocal = rot2(-capAngle) * (tp - hinge);
  float dCap = sdRoundBox(capLocal - vec2(0.03, -0.26), vec2(0.075, 0.27), 0.03);
  float dHingePin = length(tp - hinge) - 0.062;

  // Decorative brass stripe along the barrel side.
  float dStripe = sdRoundBox(tp - vec2(-0.04, 0.08), vec2(0.42, 0.045), 0.02);

  float neckMask = fillw(min(dNeck, dPivot), 0.36);
  float barrelMask = fillw(dBarrel, 0.38);
  float glassMask = fillw(dGlass, 0.22);
  float collarMask = fillw(dCollar, 0.16);
  float stripeMask = fillw(dStripe, 0.14);
  float capMask = fillw(dCap, 0.28);
  float pinMask = fillw(dHingePin, 0.14);

  // Optical glass gleam sweeping across the revealed front lens once the cap flips up!
  float sheenBand = (1.0 - smoothstep(0.04, 0.22, abs(tp.y - (p_sheen * 0.5 - 0.25)))) * openAmt;
  vec3 glassCol = mix(c0, c2, clamp(0.45 + 0.55 * sheenBand, 0.0, 1.0));

  vec3 yokeCol = inked(mix(c1, c0, 0.3), min(dNeck, dPivot));
  vec3 tubeBase = mix(c0, c1, (1.0 - smoothstep(-0.22, 0.18, tp.y)) * 0.52);
  tubeBase = mix(tubeBase, c2, clamp(collarMask * 0.8 + stripeMask * 0.72, 0.0, 1.0));
  vec3 barrelCol = inked(tubeBase, dBarrel);
  vec3 capCol = inked(mix(c2, c0, 0.35), dCap);
  vec3 pinCol = inked(c2, dHingePin);

  // Composite: yoke behind -> glass face -> main telescope barrel -> hinged cap -> hinge pin.
  float dUnion = min(min(dNeck, dPivot), min(dBarrel, min(dGlass, min(dCap, dHingePin))));
  float solid = max(neckMask, max(barrelMask, max(glassMask, max(capMask, pinMask))));
  vec3 solidCol = yokeCol;
  solidCol = mix(solidCol, inked(glassCol, dGlass * 1.2), glassMask);
  solidCol = mix(solidCol, barrelCol, barrelMask);
  solidCol = mix(solidCol, capCol, capMask);
  solidCol = mix(solidCol, pinCol, pinMask);

  float borderFade = 1.0 - smoothstep(0.82, 0.96, max(abs(uv.x), abs(uv.y)));
  float glow = EDGE * p_bloom * (0.28 + 0.45 * openAmt) * halo(max(dUnion, 0.0), 0.14) * borderFade;
  float alpha = max(solid, glow);
  vec3 glowCol = mix(c0, c2, 0.45 + 0.35 * openAmt);
  return vec4(mix(glowCol, solidCol, clamp(solid / max(alpha, 0.0001), 0.0, 1.0)), alpha);
}`,
});
