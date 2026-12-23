// Shapes for ambient.tissue-box-flutter: a pastel cardboard tissue box with top dispenser slot,
// a soft top tissue sheet resting in the slot with dynamic cast shadow, and a hinged cardboard
// flap pivoting cleanly upward on its left crease and easing back down.
import { defineShape } from '../core/define.ts';

/**
 * Pastel cardboard tissue box in clean elevated 3/4 view: front wall with decorative stripe,
 * angled top lid deck with an oval dispenser opening, and a dynamic cast shadow thrown across
 * the lid by the lifting hinged flap.
 * c0: main pastel cardboard (primary), c1: shaded front face & cast shadow (secondary), c2: decorative band & slot trim (accent).
 */
export const tissueBox = defineShape({
  name: 'ambient-tissue-box-body',
  about: 'A pastel cardboard tissue box with an angled top lid, oval dispenser slot and dynamic flap shadow.',
  params: { shadow: 0.75, shadowReach: 0.6, bloom: 0.45 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // 26% inner padding so box corners and soft glow never touch the quad border.
  vec2 q = vec2(uv.x * ASPECT, uv.y) * 1.26;

  float frontHalfW = ASPECT * 0.80;
  float deckTopW = ASPECT * 0.68;
  float splitY = 0.06;
  float botY = -0.68;
  float topY = 0.58;

  // Perspective taper across the top deck.
  float deckT = clamp((q.y - splitY) / max(topY - splitY, 0.05), 0.0, 1.0);
  float curW = mix(frontHalfW, deckTopW, deckT);
  float midY = 0.5 * (botY + topY);
  float halfH = 0.5 * (topY - botY);

  vec2 bD = abs(vec2(q.x, q.y - midY)) - vec2(curW, halfH) + vec2(0.08);
  float d = length(max(bD, 0.0)) + min(max(bD.x, bD.y), 0.0) - 0.08;

  // Front cardboard wall shading with subtle vertical panel fold and pastel stripe in c2.
  float isTop = smoothstep(splitY - 0.035, splitY + 0.035, q.y);
  float frontGrad = smoothstep(botY, splitY, q.y);
  vec3 frontCol = mix(c1, c0, 0.34 + 0.48 * frontGrad);

  float stripe = 1.0 - smoothstep(0.065, 0.115, abs(q.y - (-0.30)));
  float cornerAccent = smoothstep(frontHalfW * 0.70, frontHalfW * 0.80, abs(q.x));
  frontCol = mix(frontCol, c2, clamp(stripe * 0.80 + cornerAccent * 0.30, 0.0, 1.0));

  // Top lid deck with crisp front fold line and oval dispenser opening.
  float lidEdge = 1.0 - smoothstep(0.02, 0.075, abs(q.y - splitY));
  vec3 topCol = mix(c0, c2, 0.18 + lidEdge * 0.44);

  vec2 slotP = vec2(q.x / max(ASPECT * 0.46, 0.1), (q.y - 0.31) / 0.16);
  float slotR = length(slotP);
  float slotRim = (1.0 - smoothstep(0.86, 1.08, slotR)) * smoothstep(0.68, 0.88, slotR);
  float slotInside = 1.0 - smoothstep(0.76, 0.88, slotR);
  topCol = mix(topCol, c2, slotRim * 0.88);
  topCol = mix(topCol, c1 * 0.56, slotInside * 0.88);

  // Directional soft shadow cast rightward from the left hinge across the box lid (uses c1, never fixed grey).
  float shCenter = mix(-ASPECT * 0.18, ASPECT * 0.18, clamp(p_shadowReach, 0.0, 1.0));
  vec2 shP = vec2((q.x - shCenter) / max(ASPECT * (0.28 + 0.32 * p_shadowReach), 0.1), (q.y - 0.30) / 0.24);
  float shMask = (1.0 - smoothstep(0.35, 1.05, length(shP))) * isTop * clamp(p_shadow, 0.0, 1.5);
  topCol = mix(topCol, c1 * 0.40, clamp(shMask * 0.76, 0.0, 0.84));

  vec3 col = mix(frontCol, topCol, isTop);
  float baseShade = 1.0 - smoothstep(botY, botY + 0.14, q.y);
  col = mix(col, c1 * 0.65, baseShade * 0.36);

  float dUv = d / 1.26;
  float a = max(fill(dUv), EDGE * 0.32 * p_bloom * halo(max(dUv, 0.0), 0.13));
  return vec4(inked(col, dUv), a);
}`,
});

/**
 * Soft folded top paper tissue sheet resting in the oval dispenser slot, peeking gently up
 * and visibly catching the soft angled shadow cast across it as the cardboard flap rises upright.
 * c0: soft tissue paper body (accent), c1: sunlit top paper crest (core), c2: shaded fold & cast shadow (secondary).
 */
export const tissueSheet = defineShape({
  name: 'ambient-tissue-box-sheet',
  about: 'A soft folded top tissue sheet peeking from the dispenser slot with paper ripples and a cast flap shadow.',
  params: { sway: 0, flutter: 0.8, shadow: 0.75, shadowReach: 0.6, bloom: 0.55 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y) * 1.26;

  // Nested gracefully in the dispenser slot at bottom (y = -0.58) and billowing into twin soft folds above.
  float yFrac = clamp((q.y + 0.58) / 1.18, 0.0, 1.0);
  float flutterWave = sin(q.y * 5.0 + p_sway * 5.4 + fract(SEED * 8.1) * 6.28) * 0.11 * p_flutter * yFrac;
  float xShift = p_sway * 0.15 * ASPECT * yFrac * yFrac + flutterWave;

  float halfW = ASPECT * mix(0.46, 0.72, pow(yFrac, 0.75));
  float xRel = q.x - xShift;
  float xNorm = clamp(abs(xRel) / max(halfW, 0.06), 0.0, 1.0);
  float topCrest = 0.44 + 0.18 * sin(xRel * 2.8 / max(ASPECT, 0.5) - 0.35) - 0.20 * xNorm * xNorm;
  float botY = -0.58;
  float midY = 0.5 * (topCrest + botY);
  float halfH = max(0.5 * (topCrest - botY), 0.08);

  vec2 bD = abs(vec2(xRel, q.y - midY)) - vec2(halfW, halfH) + vec2(0.11);
  float d = length(max(bD, 0.0)) + min(max(bD.x, bD.y), 0.0) - 0.11;

  // Soft vertical tissue pleats catching light.
  float pleat = 0.5 + 0.5 * sin(xRel * 5.0 - yFrac * 1.6 + p_sway * 2.2);
  float grain = vnoise(q * 3.8 + vec2(fract(SEED * 6.3) * 9.0, 0.0));
  vec3 col = mix(c2, c0, clamp(0.58 + 0.30 * pleat + 0.10 * grain, 0.0, 1.0));

  // Sunlit upper paper crest highlight in c1 (core).
  float topRim = smoothstep(0.52, 0.96, yFrac) * (0.65 + 0.35 * pleat);
  col = mix(col, c1, clamp(topRim * 0.68, 0.0, 1.0));

  // Unmistakable soft shadow cast from the upright left cardboard flap across the top sheet (sweeps rightward).
  float shEdge = mix(-ASPECT * 0.55, ASPECT * 0.38, clamp(p_shadowReach, 0.0, 1.0));
  float shDiag = (xRel - shEdge) + (yFrac - 0.35) * 0.42 * ASPECT;
  float shBand = (1.0 - smoothstep(-0.22 * ASPECT, 0.24 * ASPECT, shDiag)) * (1.0 - smoothstep(0.10, 0.95, yFrac));
  float shAmt = clamp(shBand * p_shadow * 0.82, 0.0, 0.80);
  col = mix(col, c2 * 0.42, shAmt);

  float dUv = d / 1.26;
  float a = max(fill(dUv), EDGE * 0.36 * p_bloom * halo(max(dUv, 0.0), 0.14));
  return vec4(inked(col, dUv), a);
}`,
});

/**
 * Hinged oval cardboard dispenser flap pivoting cleanly around its left crease from flat (angle = 0)
 * to standing upright (angle ~ 1.55 rad) and easing back down flat across the slot.
 * c0: shaded underside & cardboard bevel (secondary), c1: printed lilac outer face (primary), c2: perforated trim edge (accent).
 */
export const cardboardFlap = defineShape({
  name: 'ambient-tissue-box-flap',
  about: 'A side-hinged oval cardboard tissue-box flap that pivots smoothly upright from flat and eases back down.',
  params: { angle: 0.6, curl: 0.18, bloom: 0.50 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // Square padded quad (28% margin): pivot hinge sits at (-0.34, -0.44), flap swings CCW from +x up to +y.
  vec2 q = vec2(uv.x * ASPECT, uv.y) * 1.28;
  vec2 pivot = vec2(-0.34, -0.44);
  vec2 v = q - pivot;

  float ang = clamp(p_angle, 0.0, 1.72);
  // GLSL mat2 is column-major so rot2(+ang) rotates world vectors CW into flap-local space,
  // making the flap swing CCW UPWARD (+y) from the left hinge into the air.
  vec2 r = rot2(ang) * v;

  float flapLen = 0.94;
  float xFrac = clamp(r.x / flapLen, 0.0, 1.0);
  // Slight gentle paper flex curl toward the free tip while moving.
  float bend = sin(xFrac * 3.14159) * p_curl * 0.09;
  float yLocal = r.y - bend;

  // Perspective foreshortened flap half-width: broader rounded cardboard tab visible as it lifts upright.
  float tabHalfT = mix(0.11, 0.21, sin(ang * 0.92)) * (0.76 + 0.24 * sin(xFrac * 3.14159));
  vec2 bD = abs(vec2(r.x - flapLen * 0.5, yLocal)) - vec2(flapLen * 0.5, tabHalfT) + vec2(0.06);
  float d = length(max(bD, 0.0)) + min(max(bD.x, bD.y), 0.0) - 0.06;

  // Top printed face (c1) vs shaded cardboard underside (c0) as flap stands upright.
  float topSide = smoothstep(-tabHalfT * 0.5, tabHalfT * 0.7, yLocal);
  float upright = smoothstep(0.20, 1.30, ang);
  vec3 faceCol = mix(c0, c1, clamp(0.32 + topSide * 0.52 - upright * 0.14, 0.0, 1.0));

  // Crisp perforated cardboard rim & tip highlight in c2 (accent).
  float rim = 1.0 - smoothstep(0.0, 0.07, abs(d));
  float perf = 0.58 + 0.42 * sin(r.x * 22.0);
  float tipLit = smoothstep(0.72, 1.0, xFrac);
  vec3 col = mix(faceCol, c2, clamp(max(rim * perf * 0.80, tipLit * 0.52), 0.0, 1.0));

  float dUv = d / 1.28;
  float a = max(fill(dUv), EDGE * 0.34 * p_bloom * halo(max(dUv, 0.0), 0.12));
  return vec4(inked(col, dUv), a);
}`,
});
