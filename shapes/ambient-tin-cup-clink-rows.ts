// Custom shapes for ambient.tin-cup-clink-rows: a wooden market-cart hanging rail with brass
// hook pins, and a row of dented tin dipper cups that swing and flash brass rim glints one by
// one as a vendor's stick taps down the line in a seamless loop.
import { defineShape } from '../core/define.ts';

/**
 * Wooden market-cart hanging rail with side support posts and brass hanging pins:
 * - c0 (`primary`): sunlit upper bevel of the wooden rail and warm timber highlights
 * - c1 (`secondary`): weathered cart wood grain, underside shadow and side posts
 * - c2 (`accent`): gleaming brass hook pins and corner bolt heads
 */
export const cartWoodenRail = defineShape({
  name: 'cart-wooden-rail',
  about:
    'A wooden water-cart hanging rail with side brackets and brass hook pins: c0 sunlit rail, c1 aged timber, c2 brass pins.',
  params: { open: 1, count: 5, glow: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.02) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.85, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.85, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);
  float nCups = clamp(floor(p_count + 0.5), 3.0, 6.0);

  float sc = 0.35 + 0.65 * op;
  // Horizontal top rail beam spanning [-0.84, +0.84] at y = +0.06, with clean outer bracket posts clearing the outer cups.
  float barHalfW = 0.86 * sc;
  float barHalfH = 0.11 * sc;
  float barY = 0.06;
  float dBar = max(abs(uv.x) - barHalfW, abs(uv.y - barY) - barHalfH);

  // Side wooden cart mounting brackets hanging cleanly outside the outermost hanging cups.
  float postX = barHalfW - 0.055 * sc;
  float dPostL = max(abs(uv.x + postX) - 0.062 * sc, max((barY - 0.42 * sc) - uv.y, uv.y - (barY + barHalfH * 1.15)));
  float dPostR = max(abs(uv.x - postX) - 0.062 * sc, max((barY - 0.42 * sc) - uv.y, uv.y - (barY + barHalfH * 1.15)));
  float dWood = min(dBar, min(dPostL, dPostR));

  // Brass hanging hook pins mounted evenly beneath the rail for each tin cup!
  float dPins = 10.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < nCups) {
      float slot = (nCups <= 1.0) ? 0.0 : (fi / (nCups - 1.0) * 2.0 - 1.0);
      float px = slot * 0.61 * sc;
      float py = barY - barHalfH - 0.032 * sc;
      float dp = length(vec2(uv.x - px, uv.y - py)) - 0.038 * sc;
      dPins = min(dPins, dp);
    }
  }

  // Corner brass carriage bolt heads on the left and right rail brackets.
  float dBolt = min(
    length(vec2(uv.x + postX, uv.y - barY)) - 0.040 * sc,
    length(vec2(uv.x - postX, uv.y - barY)) - 0.040 * sc
  );
  dPins = min(dPins, dBolt);

  float dAll = min(dWood, dPins);
  float mask = fillw(dAll, 0.24);

  // Warm weathered wood grain across the horizontal rail & brackets.
  float yRel = clamp((uv.y - (barY - barHalfH)) / max(barHalfH * 2.0, 0.02), 0.0, 1.0);
  float grain = 0.5 + 0.5 * sin(uv.x * 22.0 + sin(uv.y * 18.0) * 0.8);
  float grainStep = mix(grain, step(0.46, grain), flatMode);
  vec3 woodRgb = mix(c1 * 0.72, c0 * (0.94 + 0.12 * grainStep), mix(yRel * 0.75 + 0.15, step(0.42, yRel) * 0.75 + 0.12, flatMode));
  // Subtle dawn specular highlight along the top bevel of the rail.
  float topHi = (1.0 - smoothstep(0.0, 0.04, abs(uv.y - (barY + barHalfH)))) * step(dBar, 0.01);
  woodRgb = mix(woodRgb, c2 * 1.08, topHi * 0.55);

  float isPin = step(dPins, dWood + 0.004);
  vec3 rgb = mix(woodRgb, c2 * (1.06 + 0.24 * p_glow), isPin);
  rgb = inked(rgb, dAll * 1.25);

  float softGlow = halo(max(dAll, 0.0), 0.09) * 0.22 * p_glow * op * (1.0 - flatMode);
  if (mask < 0.01) rgb = mix(c0, c2, 0.5);

  float a = clamp(mask * op + softGlow, 0.0, 1.0);
  a = mix(a, step(0.5, mask) * step(0.18, op), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});

/**
 * Row of 3 to 6 hanging dented tin dipper cups swinging and flashing brass rim glints one cup
 * at a time as a vendor's stick taps down the line in a seamless periodic loop:
 * - c0 (`primary`): dawn-lit hammered tin cup face and metallic vertical sheen
 * - c1 (`secondary`): shaded pewter flank, hammered side dents and cup interior shadow
 * - c2 (`accent`): rolled brass rim flash, hanging handle catch-light and strike shimmer
 */
export const hangingTinCups = defineShape({
  name: 'hanging-tin-cups',
  about:
    'Three to six dented tin cups hanging on a rail, swinging and flashing brass rim glints in a seamless tap cascade: c0 tin sheen, c1 dents & shade, c2 rim flash.',
  params: { open: 1, phase: 0, count: 5, taps: 1, sway: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.02) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.86, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  float nCups = clamp(floor(p_count + 0.5), 3.0, 6.0);
  float taps = clamp(floor(p_taps + 0.5), 1.0, 3.0);
  float swayAmt = clamp(p_sway, 0.25, 2.0);
  float ph = fract(p_phase); // exact 0..1 loop phase

  float sc = 0.35 + 0.65 * op;
  // Hook pivot line anchored cleanly at y = +0.28 so cup wire hooks stay locked onto the rail brass pins even on close!
  float pivotY = 0.28;
  float cupScale = mix(1.08, 0.76, clamp((nCups - 3.0) / 3.0, 0.0, 1.0)) * sc;

  float minD = 10.0;
  vec3 bestRgb = c0;
  float glowAdd = 0.0;

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < nCups) {
      float slot = (nCups <= 1.0) ? 0.0 : (fi / (nCups - 1.0) * 2.0 - 1.0);
      float px = slot * 0.61 * sc;

      // Exact periodic knock timing: cup i is struck at u = fi / nCups within each pass (seamless 2s loop!).
      float hitOffset = (fi + 0.35) / nCups;
      float sinceHit = fract(ph * taps - hitOffset);
      // Damped pendulum swing + sharp metallic strike shimmer (decays completely before next pass -> zero seam!).
      float decay = exp(-sinceHit * 5.8) * (1.0 - smoothstep(0.86, 0.99, sinceHit));
      float ang = sin(sinceHit * 20.0) * 0.26 * swayAmt * decay;
      float hitFlash = exp(-sinceHit * 13.0) * (1.0 - smoothstep(0.75, 0.96, sinceHit));

      // Rotate fragment around the cup's hanging hook pivot (px, pivotY)!
      vec2 rel = uv - vec2(px, pivotY);
      float ca = cos(-ang);
      float sa = sin(-ang);
      vec2 q = vec2(ca * rel.x - sa * rel.y, sa * rel.x + ca * rel.y);

      // 1. Curved wire dipper hook loop hanging from pivot (0, 0) down to the cup rim (-0.12 * cupScale).
      vec2 hq = q - vec2(0.0, -0.06 * cupScale);
      float dHandle = abs(length(vec2(hq.x * 1.35, hq.y)) - 0.062 * cupScale) - 0.015 * cupScale;

      // 2. Tapered dented tin cup body hanging from rimY (-0.11) down to baseY (-0.42).
      float rimY = -0.11 * cupScale;
      float baseY = -0.43 * cupScale;
      float yCup = clamp((q.y - baseY) / max(rimY - baseY, 0.04), 0.0, 1.0);
      // Subtle organic dent on the side of each tin cup (unique per cup index!).
      float dentSide = (mod(fi, 2.0) < 0.5) ? 1.0 : -1.0;
      float dentH = 0.38 + 0.24 * fract(fi * 0.43 + 0.2);
      float dentProfile = exp(-pow(abs((yCup - dentH) * 5.5), 2.0)) * 0.016 * cupScale;
      float halfW = mix(0.092, 0.126, yCup) * cupScale - dentProfile * step(0.0, q.x * dentSide);
      float dBody = max(abs(q.x) - halfW, max(baseY - q.y, q.y - rimY));

      // 3. Rolled metal drinking rim lip capping the top of the cup.
      float dRim = max(abs(q.x) - (0.136 * cupScale), abs(q.y - rimY) - 0.024 * cupScale);
      // Small side finger-loop handle on the right/left flank of the dipper cup.
      vec2 sideH = q - vec2(dentSide * 0.125 * cupScale, mix(baseY, rimY, 0.56));
      float dLoop = abs(length(vec2(sideH.x * 1.15, sideH.y * 0.85)) - 0.055 * cupScale) - 0.014 * cupScale;

      float dCup = min(min(dBody, dRim), min(dHandle, dLoop));
      if (dCup < minD) {
        minD = dCup;
        float isRim = step(dRim, dBody + 0.005);
        float isLoop = step(min(dHandle, dLoop), min(dBody, dRim));

        float xRel = clamp(q.x / max(halfW, 0.02), -1.0, 1.0);
        // Dawn-lit cylindrical tin reflection: bright c0 metallic band on left-front, deep c1 pewter right!
        float cylSpec = (1.0 - smoothstep(-0.50, 0.55, xRel)) * 0.65 + exp(-pow(abs((xRel + 0.32) * 3.8), 2.0)) * 0.55;
        float flatSpec = mix(cylSpec, 0.25 + 0.75 * step(0.45, cylSpec), flatMode);
        // Hammered dent dimple shadow + warm brass specular catch on the dent ridge!
        float dentSpot = exp(-pow(abs((q.x - dentSide * halfW * 0.55) / max(0.048 * cupScale, 0.01)), 2.0) - pow(abs((yCup - dentH) * 5.2), 2.0));

        vec3 tinCol = mix(c1 * 0.74, c0 * 1.05, clamp(flatSpec, 0.0, 1.0));
        tinCol = mix(tinCol, c1 * 0.56, dentSpot * 0.62);
        // Horizontal tin bead groove near lower third of cup.
        float bead = (1.0 - smoothstep(0.01, 0.05, abs(yCup - 0.28)));
        tinCol = mix(tinCol, c1 * 0.68, bead * 0.45);
        // Warm brass glint flashing across the hammered dents & rim when tapped!
        tinCol = mix(tinCol, c2 * (1.12 + 0.35 * hitFlash), clamp(dentSpot * 0.55 * hitFlash + 0.35 * hitFlash * yCup, 0.0, 0.9));

        vec3 rimCol = mix(c0 * 0.96, c2 * (1.10 + 0.40 * hitFlash), 0.55 + 0.45 * hitFlash);
        vec3 handleCol = mix(c1 * 0.85, c2 * 1.05, 0.48 + 0.35 * hitFlash);

        vec3 finalCol = tinCol;
        finalCol = mix(finalCol, rimCol, isRim);
        finalCol = mix(finalCol, handleCol, isLoop);
        bestRgb = finalCol;
      }

      glowAdd = max(glowAdd, hitFlash * exp(-length(q - vec2(0.0, rimY)) * 6.0));
    }
  }

  float mask = fillw(minD, 0.24);
  vec3 rgb = inked(bestRgb, minD * 1.35);

  float softGlow = (halo(max(minD, 0.0), 0.09) * 0.26 + glowAdd * 0.65) * op * (1.0 - flatMode);
  if (mask < 0.01) rgb = mix(c0, c2, 0.65);

  float a = clamp(mask * op + softGlow, 0.0, 1.0);
  a = mix(a, step(0.5, mask) * step(0.16, op), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});
