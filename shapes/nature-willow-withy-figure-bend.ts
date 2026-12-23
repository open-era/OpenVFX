// Custom shapes for nature.willow-withy-figure-bend: a cut willow coppice stool with glowing
// pith rings, and staggered supple green withy shoots that climb, thicken, bend into graceful
// arcs, and unfurl narrow willow leaves along their tips.
import { defineShape } from '../core/define.ts';

/**
 * Gnarled cut willow coppice stool stump with flared root buttresses, oval cut pith face and waking sap rim:
 * - c0 (`primary`): fresh cut heartwood pith and damp mossy root crevices
 * - c1 (`secondary`): gnarled furrowed willow bark body and flared root buttresses
 * - c2 (`accent`): glowing cambium sap rim, growth rings and root-wake highlight
 */
export const willowCoppiceStool = defineShape({
  name: 'willow-coppice-stool',
  about:
    'A gnarled cut willow coppice stump with flared roots: c1 furrowed bark body, c0 fresh cut pith, c2 waking cambium sap rim.',
  params: { open: 1, glow: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.02) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.85, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.85, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  // Low, broad, organic coppice stool with asymmetric gnarled root buttresses (-0.38 to +0.16).
  float yBot = -0.38;
  float yTop = 0.16;
  float yNorm = clamp((uv.y - yBot) / (yTop - yBot), 0.0, 1.0);
  float asym = 0.055 * sin(yNorm * 5.2 + 0.7) * (1.0 - 0.5 * yNorm);
  float sx = uv.x - asym;
  float gnarl = 0.032 * sin(uv.y * 15.0 + sx * 6.0);
  float rootButtress = 0.30 * pow(1.0 - yNorm, 1.65) * (1.0 + 0.22 * sin(sx * 11.0 + 0.6));
  float halfW = (0.46 + rootButtress + gnarl) * (0.35 + 0.65 * op);

  // Organic curved ground-hugging bottom edge (slightly arched at root toes).
  float botCurve = yBot + 0.055 * smoothstep(0.35, 0.82, abs(sx)) - 0.03 * cos(sx * 9.5 + 0.4);
  float dSide = abs(sx) - halfW;
  float dTrunk = max(dSide, max(botCurve - uv.y, uv.y - yTop));

  // Slightly tilted organic oval cut wood face on top of the coppice stool (centred at y = +0.16).
  float topY = yTop + 0.02 * sx;
  float topW = max(0.47 * (0.35 + 0.65 * op), 0.05);
  float topH = max(0.165 * (0.4 + 0.6 * op), 0.04);
  vec2 topQ = vec2(sx / topW, (uv.y - topY) / topH);
  float topR = length(topQ) + 0.035 * sin(atan(topQ.y, topQ.x) * 3.0 + 0.5);
  float dTop = (topR - 1.0) * 0.16;
  float dStump = min(dTrunk, dTop);

  float trunkMask = fillw(dTrunk, 0.34);
  float topMask = fillw(dTop, 0.30);

  // Curved organic willow bark ridges (strongly shows secondary c1 with subtle mossy c0 root clefts).
  float barkFlow = sin(sx * 16.0 + sin(uv.y * 7.0 + sx * 3.0) * 1.15);
  float barkRidge = 0.5 + 0.5 * barkFlow;
  float barkShade = mix(0.72 + 0.32 * barkRidge, 0.80 + 0.22 * step(0.48, barkRidge), flatMode);
  float cylShade = 0.78 + 0.28 * (1.0 - clamp(abs(sx) / max(halfW, 0.12), 0.0, 1.0));
  vec3 barkRgb = c1 * barkShade * cylShade;
  // Subtle damp moss/sap sheen tucked into the root base clefts.
  float rootMoss = (1.0 - smoothstep(0.0, 0.42, yNorm)) * smoothstep(0.55, 0.92, barkRidge) * 0.38;
  barkRgb = mix(barkRgb, c0 * 0.92, rootMoss);

  // Concentric wood growth rings & glowing waking cambium sap rim on the cut face (c0 + c2).
  float rings = 0.5 + 0.5 * sin(topR * 15.0 + 0.4 * sin(atan(topQ.y, topQ.x) * 2.0));
  vec3 pithRgb = mix(c0 * 0.94, c1 * 1.04, mix(rings * 0.42, step(0.55, rings) * 0.38, flatMode));
  float cambiumRim = stroke(topR - 0.85, mix(0.15, 0.16, flatMode)) * topMask;
  pithRgb = mix(pithRgb, c2 * (0.98 + 0.24 * p_glow), cambiumRim);

  // Subtle sap-waking bead veins along the upper rim under the cut lip (no artificial bottom saucer).
  float rimDrip = smoothstep(yTop - 0.18, yTop - 0.02, uv.y) * smoothstep(0.62, 0.96, barkRidge) * trunkMask * (1.0 - topMask);

  float solidA = max(trunkMask, topMask);
  vec3 rgb = barkRgb;
  rgb = mix(rgb, c2 * (0.95 + 0.22 * p_glow), rimDrip * 0.55);
  rgb = mix(rgb, pithRgb, topMask);
  rgb = inked(rgb, dStump);

  float sapGlow = halo(max(dTop, 0.0), 0.20) * p_glow * op * (1.0 - flatMode);
  if (solidA < 0.01) rgb = c2;

  float a = clamp(solidA * op + sapGlow * 0.38, 0.0, 1.0);
  a = mix(a, step(0.5, solidA) * step(0.18, op), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});

/**
 * Staggered loose ring of supple green willow withy shoots that push up one after another,
 * thicken as they climb, arch gracefully outward with organic willow sway, and unfurl
 * slender lanceolate leaves near their tips:
 * - c0 (`primary`): supple climbing green willow wands and lanceolate leaf blades
 * - c1 (`secondary`): woody lower shoot stems and shaded leaf backs
 * - c2 (`accent`): fresh glowing sap-tip buds, stem nodes and sunlit leaf tips
 */
export const willowShoots = defineShape({
  name: 'willow-shoots',
  about:
    'Staggered rising willow withy shoots arching gracefully with slender unfurling leaves: c0 green wands/leaves, c1 woody bases, c2 sap tips and nodes.',
  params: { progress: 0.55, count: 5, bend: 0.55, riseSpeed: 1, spread: 1, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.02) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.85, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.85, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  float nShoots = clamp(floor(p_count + 0.5), 3.0, 7.0);
  float prog = clamp(p_progress, 0.0, 1.0);
  float speed = clamp(p_riseSpeed, 0.45, 2.0);
  float bendAmt = clamp(p_bend, 0.05, 1.2);
  float baseSpread = clamp(p_spread, 0.55, 1.55);

  // Base line near y = -0.68 aligned with the cut coppice stool crown.
  float yBase = -0.68;
  float minD = 10.0;
  float hitType = 0.0; // 0 = stem, 1 = leaf, 2 = sap bud tip / node
  float hitShade = 0.5;
  float hitAlong = 0.0;

  // Iterate over up to 7 staggered willow shoots pushing up in a loose organic ring.
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < nShoots) {
      float frac = (nShoots <= 1.0) ? 0.5 : fi / (nShoots - 1.0);
      float slot = frac * 2.0 - 1.0; // -1..+1 across the cut stool rim
      // Organic per-shoot asymmetry so the silhouette never looks mechanically mirrored.
      float hVar = sin(fi * 2.37 + 0.65);
      float sVar = cos(fi * 1.91 + 1.10);

      // Distinct staggered rise: shoots push up one after another from inner/side outward.
      float stagger = abs(slot) * 0.16 + fract(fi * 0.41 + 0.13) * 0.10;
      float riseWindow = mix(0.52, 0.30, clamp((speed - 0.5) / 1.3, 0.0, 1.0));
      float localGrow = clamp((prog * (0.82 + 0.38 * speed) - stagger) / riseWindow, 0.0, 1.0);
      // Smooth ease-out climb, hold gracefully through crown leaf bloom, then tuck cleanly back into the stool.
      float climb = 1.0 - pow(1.0 - localGrow, 2.4);
      float retract = 1.0 - smoothstep(0.76, 0.95, prog);
      float g = climb * retract;

      if (g > 0.05) {
        // Natural arched willow dome heights: central wands climb highest, outer wands sweep gracefully wide.
        float maxH = (1.16 + 0.26 * (1.0 - abs(slot) * 0.85) + 0.09 * hVar) * g;
        float baseX = slot * 0.24 * baseSpread + 0.03 * sVar;
        float leanSign = (abs(slot) < 0.08) ? (hVar >= 0.0 ? 1.0 : -1.0) : sign(slot);
        float outerAmt = (abs(slot) < 0.18) ? (0.14 + 0.45 * abs(slot)) : (0.34 + 0.66 * abs(slot));

        float sY = uv.y - yBase;
        float t = clamp(sY / max(maxH, 0.06), 0.0, 1.0);
        // Supple S-curving willow arch: central wand rises tall with a gentle sway, outer wands sweep gracefully outward!
        float sway = sin(t * 3.8 - prog * 4.8 + fi * 1.3) * 0.038 * bendAmt * t * g;
        float archCurve = 0.78 * pow(t, 1.62) + 0.13 * sin(t * 3.14159) - 0.07 * sin(t * 6.28318) * (1.0 - t);
        float bendX = leanSign * bendAmt * outerAmt * g * archCurve + sway;
        float stemX = baseX + bendX;

        // Shoots thicken visibly as they climb with subtle willow leaf-scar nodes and taper cleanly to zero on retract.
        float nodeBump = 1.0 + 0.08 * exp(-pow(abs((t - 0.62) * 10.0), 2.0));
        float baseThick = (0.021 + 0.027 * climb) * (1.0 - 0.56 * pow(t, 1.3)) * nodeBump;
        float thick = baseThick * smoothstep(0.05, 0.22, g);
        if (PIXEL > 0.0) thick = max(thick, PIXEL * 0.55 * smoothstep(0.05, 0.18, g));

        float clampedY = clamp(uv.y, yBase, yBase + maxH);
        float dStem = length(vec2(uv.x - stemX, uv.y - clampedY)) - thick;

        if (dStem < minD) {
          minD = dStem;
          hitType = (t > 0.84) ? 2.0 : 0.0;
          hitShade = clamp(0.5 + (uv.x - stemX) / max(thick * 2.0, 0.01), 0.0, 1.0);
          hitAlong = t;
        }

        // Unfurl 2 sleek sweeping lanceolate willow leaves near the upper arch + crown tip (clean in toon & pixel!).
        float leafOpen = smoothstep(0.36, 0.84, climb) * smoothstep(0.08, 0.28, retract);
        if (leafOpen > 0.08) {
          for (int k = 0; k < 2; k++) {
            float fk = float(k);
            float anchorT = (k == 1) ? 0.96 : (0.64 + 0.06 * hVar);
            float aY = yBase + maxH * anchorT;
            float aSway = sin(anchorT * 3.8 - prog * 4.8 + fi * 1.3) * 0.036 * bendAmt * anchorT * g;
            float aArch = 0.78 * pow(anchorT, 1.62) + 0.13 * sin(anchorT * 3.14159) - 0.07 * sin(anchorT * 6.28318) * (1.0 - anchorT);
            float aX = baseX + leanSign * bendAmt * outerAmt * g * aArch + aSway;

            // Follow the supple tangent of the arching wand and droop slightly outward like real willow foliage.
            float dxDt = leanSign * bendAmt * outerAmt * g * (1.26 * pow(max(anchorT, 0.05), 0.62) + 0.40 * cos(anchorT * 3.14159));
            float stemAng = atan(maxH, dxDt);
            // Side leaf sweeps gracefully outward and slightly drooping; tip leaf continues the arch.
            float lAng = (k == 1)
              ? stemAng - leanSign * (0.34 + 0.26 * bendAmt)
              : stemAng - leanSign * (0.72 + 0.18 * bendAmt) * (mod(fi, 2.0) < 0.5 ? 1.0 : -0.78);

            vec2 lp = uv - vec2(aX, aY);
            float ca = cos(-lAng);
            float sa = sin(-lAng);
            vec2 lq = vec2(ca * lp.x - sa * lp.y, sa * lp.x + ca * lp.y);

            // Gentle natural curvature along the slender willow blade.
            float lLen = ((k == 1) ? 0.28 : 0.24) * leafOpen;
            float lu = clamp(lq.x / max(lLen, 0.025), 0.0, 1.0);
            float bladeCurve = -leanSign * 0.044 * lu * lu * leafOpen;
            // Classic lanceolate willow leaf profile: fullest at 30% length, tapering to a slender point.
            float lW = 0.054 * sin(pow(lu, 0.72) * 3.14159) * leafOpen;
            float dLeaf = max(max(-lq.x, lq.x - lLen), abs(lq.y - bladeCurve) - max(lW, 0.005));

            if (dLeaf < minD) {
              minD = dLeaf;
              hitType = 1.0;
              hitShade = clamp(0.5 + (lq.y - bladeCurve) / max(lW * 2.0, 0.01), 0.0, 1.0);
              hitAlong = lu;
            }
          }
        }
      }
    }
  }

  float mask = fillw(minD, 0.26);
  // Stems shift from woody c1 base to fresh supple green c0; leaves paint c0 blade with sunlit c2 tip/midrib.
  vec3 stemRgb = mix(c1 * 0.90, c0 * (0.94 + 0.18 * hitShade), smoothstep(0.04, 0.48, hitAlong));
  vec3 leafRgb = mix(c0 * (0.90 + 0.22 * hitShade), c2 * 1.08, smoothstep(0.42, 0.96, hitAlong) * 0.68);
  vec3 tipRgb = c2 * 1.12;

  vec3 rgb = stemRgb;
  if (hitType > 0.5 && hitType < 1.5) rgb = leafRgb;
  if (hitType >= 1.5) rgb = tipRgb;
  rgb = inked(rgb, minD);

  float softGlow = halo(max(minD, 0.0), 0.09) * 0.34 * open * (1.0 - flatMode);
  if (mask < 0.01) rgb = mix(c0, c2, 0.5);

  float a = clamp(mask * open + softGlow, 0.0, 1.0);
  a = mix(a, step(0.5, mask) * step(0.18, open), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});
