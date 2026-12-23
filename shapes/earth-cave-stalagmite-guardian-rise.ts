// Custom shapes for earth.cave-stalagmite-guardian-rise:
// 1) caveCalciteFloor: foreshortened limestone sanctuary floor with glowing radial mineral seams.
// 2) stalagmiteSpire: fluted tapered cave stalagmite with an inner glowing calcite core that rises & sinks.
// 3) guardianHeartSeal: stirring central calcite floor rune & mineral pool pulsing with the hum.
// All colours derive strictly from c0, c1, c2 so recolouring reaches 100% of every shape.
import { defineShape } from '../core/define.ts';

/**
 * Foreshortened circular limestone cave floor slab with radial glowing calcite cracks and damp pool rim.
 * c0: secondary (carved cave limestone slab),
 * c1: primary (warm glowing mineral cracks radiating from center),
 * c2: accent (wet mineral pool halo along the inner ring).
 */
export const caveCalciteFloor = defineShape({
  name: 'cave-calcite-floor',
  about: 'A foreshortened limestone cave floor with radial glowing calcite seams.',
  params: {
    pulse: 0.5,
    depth: 1,
    seed: 0.3,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Foreshortened cave floor ellipse (vertical squash ~2.25) comfortably inside |uv| <= 0.86.
  vec2 ep = vec2(uv.x, uv.y * 2.25);
  float r = length(ep);
  float a = atan(ep.y, ep.x);
  float dep = clamp(p_depth, 0.3, 2.0);
  float pul = clamp(p_pulse, 0.0, 1.0);

  vec2 dirU = vec2(cos(a), sin(a));
  float rockEdge = (vnoise(dirU * 5.0 + p_seed * 7.3) - 0.5) * 0.06;
  float slabR = 0.82 + rockEdge;
  float gradLen = length(vec2(ep.x, ep.y * 2.25)) / max(r, 0.0001);
  float dSlab = (r - slabR) / max(gradLen, 0.5);

  // Subtle concentric limestone strata and seven radial calcite fault fissures.
  float stoneGrain = 0.88 + 0.24 * vnoise(ep * 10.5 + p_seed * 4.1);
  float crackAng = abs(sin((a + p_seed * 3.14) * 3.5 + 0.28 * sin(r * 7.0)));
  float cracks = (1.0 - smoothstep(0.04, 0.14, crackAng)) * smoothstep(0.12, 0.26, r) * (1.0 - smoothstep(0.68, 0.8, r));
  float poolRing = exp(-pow(abs((r - 0.58) / 0.055), 2.0));

  vec3 c0Dark = mix(vec3(dot(c0, VFX_LUMA)), c0, 0.72) * 0.46;
  vec3 c0Mid = mix(c0Dark, c0 * 0.92, 0.4 + 0.5 * (1.0 - smoothstep(0.15, 0.82, r)));
  vec3 rgb = c0Mid * stoneGrain;

  float seamBoost = clamp((0.35 + 0.65 * pul) * (0.55 + 0.45 * dep), 0.25, 1.35);
  rgb = mix(rgb, c1 * 1.12, clamp(cracks * 0.82 * seamBoost, 0.0, 0.95));
  rgb = mix(rgb, c2 * 1.06, clamp(poolRing * (0.42 + 0.38 * pul), 0.0, 0.88));
  rgb = inked(rgb, dSlab * 1.25);

  float body = fillw(dSlab, 0.35);
  float softRim = EDGE * 0.28 * halo(max(dSlab, 0.0), 0.16);
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float alpha = clamp(max(body, softRim), 0.0, 1.0) * edgeFade;
  vec3 outRgb = mix(c2 * 0.85, rgb, clamp(body / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});

/**
 * Perspective arc of fluted cave stalagmite columns standing along the cave floor ring (back half or front half).
 * Draws up to 7 tapered spires in a single draw item with back-to-front painter's order and a travelling rising/sinking
 * internal calcite mineral pulse.
 * c0: secondary (layered limestone rock body),
 * c1: primary (warm inner calcite mineral glow rising up each column),
 * c2: core (hot glowing heart at the crest of each rising inner pulse).
 */
export const stalagmiteRingArc = defineShape({
  name: 'stalagmite-ring-arc',
  about: 'A back or front arc of fluted cave stalagmites lit from within by a travelling mineral hum.',
  params: {
    count: 11,
    half: -1,
    phase: 0,
    cycles: 2,
    depth: 1,
    open: 1,
    rx: 0.78,
    ry: 0.24,
    baseY: -0.44,
    spireH: 0.9,
    calm: 0,
    seed: 0.2,
  },
  glsl: `float hash11(float p) {
  return fract(sin(p * 127.1 + 311.7) * 43758.5453);
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.08);
  if (op < 0.04) return vec4(0.0);

  float nTotal = clamp(floor(p_count + 0.5), 5.0, 13.0);
  float isFront = step(0.0, p_half);
  float nBack = ceil(nTotal * 0.5);
  float nFront = nTotal - nBack;
  float nArc = mix(nBack, nFront, isFront);
  float dep = clamp(p_depth, 0.3, 2.0);
  float cyc = clamp(floor(p_cycles + 0.5), 1.0, 4.0);
  float calmAmt = clamp(p_calm, 0.0, 1.0);
  float widthScale = 0.56 + 0.44 * smoothstep(0.0, 0.5, op);

  vec3 bestRgb = vec3(0.0);
  float bestBody = 0.0;
  float bestDepthY = 10.0;
  float accumGlow = 0.0;

  // At most 7 stalagmites per half-arc (WGSL-portable bounded loop).
  for (int k = 0; k < 7; k++) {
    float fk = float(k);
    if (fk < nArc) {
      // Back arc spans angles in (0, PI); front arc spans angles in (PI, TAU).
      float uArc = (fk + 0.5) / max(nArc, 1.0);
      float ang = mix(0.10, 3.04159, uArc) + isFront * 3.14159265;
      float colFrac = ang / 6.2831853;
      float spSeed = hash11(fk * 13.7 + isFront * 53.1 + p_seed * 19.3);
      float spSeed2 = hash11(fk * 29.3 + isFront * 17.9 + p_seed * 41.7);

      float bx = cos(ang) * p_rx;
      float by = p_baseY + sin(ang) * p_ry;
      float perspH = 0.80 + 0.28 * ((sin(ang) + 1.0) * 0.5);
      float varH = 0.80 + 0.34 * spSeed;
      float sh = p_spireH * perspH * varH * min(op, 1.04);
      float sw = (0.115 + 0.032 * spSeed2) * (0.72 + 0.28 * p_spireH) * widthScale;

      vec2 lp = uv - vec2(bx, by);
      float h = clamp(lp.y / max(sh, 0.04), 0.0, 1.0);

      // Fluted tapered stalagmite silhouette anchored cleanly at lp.y = 0.
      float ledge = 0.011 * sin(h * 18.0 + spSeed * 6.283) * (1.0 - h);
      float asym = 0.014 * (spSeed2 - 0.5) * sin(h * 3.14159);
      float halfW = (sw * pow(max(1.0 - h, 0.0001), 0.68) + 0.012) + ledge;
      float xShift = lp.x - asym;
      float dSides = abs(xShift) - max(halfW, 0.006);
      float dVert = max(-lp.y, lp.y - sh);
      float dRock = max(dSides, dVert);

      // Travelling inner mineral glow wave rising and sinking inside each column in time with humPitch.
      float riseNorm = 0.5 + 0.5 * sin((p_phase * cyc - colFrac) * 6.2831853);
      float riseCalm = 0.46 + 0.34 * sin((p_phase - colFrac) * 6.2831853);
      float rise = mix(riseNorm, riseCalm, calmAmt);

      float body = fillw(dRock * 3.2, 0.28);
      float softGlow = EDGE * 0.42 * halo(max(dRock, 0.0), 0.065) * clamp(0.28 + 0.72 * rise, 0.15, 1.0) * clamp(dep * 0.65, 0.3, 1.15);
      accumGlow = max(accumGlow, softGlow);

      // Front-most column (smallest by) paints on top of any behind it.
      if (body > 0.01 && by <= bestDepthY) {
        float cylX = clamp(xShift / max(halfW, 0.012), -1.0, 1.0);
        float lightSide = 0.50 + 0.50 * cos((cylX + 0.28) * 1.45);
        float flutes = 0.88 + 0.16 * cos(cylX * 8.0 + spSeed * 4.0);
        float strata = 0.90 + 0.18 * vnoise(vec2(xShift * 26.0, h * 14.0 + spSeed * 7.0));

        vec3 c0Shadow = mix(vec3(dot(c0, VFX_LUMA)), c0, 0.72) * 0.36;
        vec3 rockCol = mix(c0Shadow, c0 * (0.86 + 0.22 * rise), lightSide * 0.86) * flutes * strata;

        float peakH = 0.22 + 0.72 * rise;
        float veinMask = smoothstep(-0.02, 0.10, h) * (1.0 - smoothstep(peakH - 0.15, peakH + 0.08, h));
        float veinWave = 0.018 * sin(h * 11.0 + spSeed * 6.283);
        float coreDist = abs(xShift - veinWave) / max(halfW * (0.46 + 0.18 * clamp(dep * 0.5, 0.0, 1.0)), 0.008);
        float innerVein = exp(-pow(coreDist, 2.0)) * veinMask;
        float crestHot = exp(-pow(abs((h - (peakH - 0.05)) / 0.16), 2.0)) * exp(-pow(coreDist * 1.15, 2.0));

        float glowGain = clamp((0.38 + 0.62 * dep) * (0.34 + 0.66 * rise), 0.18, 1.55);
        vec3 col = mix(rockCol, c1 * 1.16, clamp(innerVein * 0.92 * glowGain, 0.0, 0.97));
        col = mix(col, c2 * 1.2, clamp(crestHot * 0.95 * glowGain, 0.0, 0.98));
        col = inked(col, dRock * 3.8);

        bestRgb = mix(bestRgb, col, body);
        bestBody = max(bestBody, body);
        bestDepthY = by;
      }
    }
  }

  float edgeFade = 1.0 - smoothstep(0.90, 0.99, max(abs(uv.x), abs(uv.y)));
  float alpha = clamp(max(bestBody, accumGlow), 0.0, 1.0) * edgeFade;
  vec3 outRgb = mix(c1, bestRgb, clamp(bestBody / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});

/**
 * Central subterranean guardian heart seal on the cave floor: concentric calcite ring & waking core.
 * c0: accent (glowing calcite rune circle),
 * c1: core (pulsing central waking heart),
 * c2: primary (radiating inner harmonic spokes).
 */
export const guardianHeartSeal = defineShape({
  name: 'guardian-heart-seal',
  about: 'A foreshortened central calcite seal pulsing on the cave floor inside the stalagmite ring.',
  params: {
    pulse: 0.5,
    depth: 1,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 ep = vec2(uv.x, uv.y * 2.25);
  float r = length(ep);
  float a = atan(ep.y, ep.x);
  float pul = clamp(p_pulse, 0.0, 1.0);
  float dep = clamp(p_depth, 0.3, 2.0);
  float gradLen = length(vec2(ep.x, ep.y * 2.25)) / max(r, 0.0001);

  // Outer carved calcite rune ring & pulsing central guardian heart diamond (chunkier strokes so accent pops boldly).
  float ringR = 0.64 + 0.05 * pul;
  float dRing = (abs(r - ringR) - (0.095 + 0.03 * pul)) / max(gradLen, 0.5);
  float heartR = 0.28 + 0.075 * pul;
  float dHeart = (r - heartR) / max(gradLen, 0.5);

  // Six subtle harmonic notches locking the central seal to the stalagmite ring.
  float notch = pow(max(abs(cos((a - p_phase * 3.14159265) * 3.0)), 0.0001), 8.0);
  float dAll = min(dRing, dHeart);

  float heartMask = fillw(dHeart, 0.3);
  vec3 ringCol = mix(c0 * 1.04, c2 * 1.12, notch * 0.65);
  vec3 heartCol = mix(c0 * 1.05, c1 * 1.18, clamp(0.45 + 0.55 * pul, 0.0, 1.0));
  vec3 rgb = mix(ringCol, heartCol, heartMask);
  rgb = inked(rgb, dAll * 1.3);

  float body = fillw(dAll, 0.32);
  float softHalo = EDGE * 0.52 * halo(max(dAll, 0.0), 0.22) * clamp((0.45 + 0.55 * pul) * (0.6 + 0.4 * dep), 0.3, 1.2);
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float alpha = clamp(max(body, softHalo), 0.0, 1.0) * edgeFade;
  vec3 outRgb = mix(c0, rgb, clamp(body / max(alpha, 0.0001), 0.0, 1.0));
  return vec4(outRgb, alpha);
}`,
});
