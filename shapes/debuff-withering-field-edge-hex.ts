// Shapes for debuff.withering-field-edge-hex: a standing row of bearded wheat stalks bowing and losing
// their living sheen from the outer field edges inward, plus the tilled furrow earth rim beneath them.
// Every shape colours strictly from c0, c1, c2, avoids breaks/while loops, and converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * Standing band of bearded wheat stalks rooted along a field edge. A creeping blight front marches inward
 * from both outer hedge edges (|x| -> 0), causing each stalk to flash with the hex edge, bow downward, and
 * shift from vibrant living grain (c1 + c2 sheen) to parched blighted straw (c0).
 * c0 is secondary blighted straw, c1 is primary living wheat, c2 is accent sunlit grain sheen & hex blight edge.
 */
export const wheatRow = defineShape({
  name: 'wheat-row',
  about: 'A row of bearded wheat stalks that brown, lose sheen, and droop from the outer hedge edges inward.',
  params: {
    stalks: 7,
    march: 0.5,
    edgeW: 1.0,
    sheenLoss: 1.0,
    droop: 1.0,
    fade: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.08, 0.3, EDGE);
  float quadFade = (1.0 - smoothstep(0.84, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.96, abs(uv.y)));
  if (quadFade <= 0.001 || p_fade <= 0.001) return vec4(c0, 0.0);

  float nStalks = clamp(floor(p_stalks + 0.5), 3.0, 7.0);
  int nInt = int(nStalks);
  float front = clamp(p_march, 0.0, 1.25);
  float bandW = clamp(0.14 * p_edgeW, 0.06, 0.34);

  float bestCov = 0.0;
  float bestHalo = 0.0;
  vec3 bestCol = c1;
  float bestD = 1.0;

  for (int i = 0; i < 7; i++) {
    if (i < nInt) {
      float fi = float(i);
      float frac = (fi + 0.5) / nStalks;
      float baseX = -0.74 + frac * 1.48;
      float edgeDist = 1.0 - abs(frac * 2.0 - 1.0); // 0 at outer hedge edges, 1 at center

      // Stepwise stalk-by-stalk browning front creeping inward from both outer edges.
      float wither = smoothstep(edgeDist - bandW * 0.52, edgeDist + bandW * 0.62, front);
      float hexRim = exp(-pow(abs((front - edgeDist) / max(bandW * 0.44, 0.045)), 2.0)) * smoothstep(0.02, 0.12, front);

      // Gentle breeze sway before blight; heavy graceful bow outward & downward once withered.
      float sway = sin(U * 5.0 + fi * 1.3 + PLAY * 6.283) * 0.028 * (1.0 - wither * 0.7);
      float droopDir = (frac < 0.5) ? -1.0 : 1.0;
      float dClamped = min(p_droop, 1.65);
      float bowX = sway + droopDir * wither * (0.14 + 0.16 * dClamped);
      float stalkH = (1.02 + 0.11 * sin(fi * 2.1 + 0.5)) * (1.0 - 0.18 * wither * dClamped);
      float tipY = max(stalkH - wither * 0.16 * dClamped, 0.36);

      // Local coordinates relative to stalk root (baseX, -0.68).
      vec2 p = uv - vec2(baseX, -0.68);
      // Exact perpendicular SDF to the curved stem x(y) = bowX * (y / tipY)^2 from y = 0 to y = tipY.
      float t = clamp(p.y / tipY, 0.0, 1.0);
      float stemX = bowX * t * t;
      float slopeX = (2.0 * bowX * t / tipY) * ASPECT;
      float perpDx = abs(p.x - stemX) * ASPECT / sqrt(1.0 + slopeX * slopeX);
      float yCap = max(-p.y, p.y - tipY);
      float stemW = max(0.025 * (1.0 - 0.22 * t), PIXEL * 0.95);
      float dStem = length(vec2(max(perpDx - stemW, 0.0), max(yCap, 0.0))) + min(max(perpDx - stemW, yCap), 0.0);

      // Place the bearded wheat ear directly on the exact stem tip (bowX, tipY) tangent to the bowing stem!
      float earAng = atan(2.0 * bowX * ASPECT, tipY) * (1.0 + 0.18 * wither);
      float ca = cos(earAng);
      float sa = sin(earAng);
      float earH = 0.25;
      float earR = 0.084 * (1.0 - 0.14 * wither * min(p_sheenLoss, 1.5));
      vec2 earAnchor = vec2(bowX, tipY);
      vec2 epRaw = (p - earAnchor) * vec2(ASPECT, 1.0);
      vec2 ep = vec2(epRaw.x * ca - epRaw.y * sa, epRaw.x * sa + epRaw.y * ca) - vec2(0.0, earH * 0.62);

      // Kernel scallop modulation along the wheat head so it reads unmistakably as braided grain.
      float kRib = 0.015 * cos(ep.y * 52.0);
      vec2 earNorm = vec2(ep.x / max(earR + kRib, 0.024), ep.y / earH);
      float dEar = (length(earNorm) - 1.0) * earR;

      // Crisp wheat beard / whisker awns sprouting from the ear tip.
      vec2 awnP = ep - vec2(0.0, earH * 0.90);
      float dAwn = max(abs(awnP.x) - 0.016, max(-awnP.y, awnP.y - 0.115));

      // Sweeping side leaf blade arching gracefully off the lower stem.
      float leafSide = mod(fi, 2.0) * 2.0 - 1.0;
      float lx = p.x - bowX * 0.09;
      float lt = clamp((lx * leafSide) / 0.21, 0.0, 1.0);
      float leafY = 0.22 + 0.18 * lt - 0.17 * lt * lt - wither * 0.08 * lt;
      float dLeaf = abs(p.y - leafY) - 0.025 * (1.0 - 0.62 * lt);
      float inLeaf = step(0.0, lx * leafSide) * step(lx * leafSide, 0.22);
      dLeaf = mix(1.0, dLeaf, inLeaf);

      float dStalk = min(min(dStem, dEar), min(dAwn, dLeaf));
      float covHere = fillw(dStalk, max(PIXEL * 1.3, 0.032));
      float haloHere = isSoft * (0.24 + 0.56 * hexRim) * halo(max(dStalk, 0.0), 0.05 + 0.045 * hexRim * p_edgeW);

      // Crisp 3-role colour choreography: vivid primary living grain (+ sunlit c2 sheen) -> blazing c2 hex front -> parched c0 straw.
      float grainRidge = smoothstep(0.35, 1.0, 0.5 + 0.5 * sin(ep.y * 52.0)) * step(dEar, 0.02);
      float sheenKeep = clamp(1.0 - wither * clamp(0.45 + 0.5 * p_sheenLoss, 0.35, 1.0), 0.0, 1.0);
      vec3 liveCol = mix(c1, c2, sheenKeep * (0.14 + 0.42 * grainRidge));
      vec3 dryCol = c0 * (0.92 - 0.24 * clamp(p_sheenLoss * 0.5, 0.0, 0.8));
      vec3 stalkCol = mix(liveCol, dryCol, wither);
      stalkCol = mix(stalkCol, c2, clamp(hexRim * 0.9, 0.0, 0.95));

      float take = step(bestCov, covHere);
      bestCol = mix(bestCol, stalkCol, take);
      bestD = mix(bestD, dStalk, take);
      bestCov = max(bestCov, covHere);
      bestHalo = max(bestHalo, haloHere);
    }
  }

  float a = max(bestCov, bestHalo) * quadFade * p_fade;
  if (a <= 0.001) return vec4(c0, 0.0);
  vec3 inkedCol = inked(bestCol, bestD * 1.4);
  vec3 finalCol = mix(c2, inkedCol, clamp(bestCov / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Tilled field-edge furrow earth mound beneath the standing wheat row. A glowing blight front creeps inward
 * from the outer hedge edges toward the centre, parching the soil and marking the edge of the curse.
 * c0 is secondary parched earth, c1 is primary living fertile soil, c2 is accent creeping hex edge line.
 */
export const furrowBed = defineShape({
  name: 'furrow-bed',
  about: 'A tilled field-edge furrow mound whose outer edges parch and glow as the blight creeps inward.',
  params: {
    march: 0.5,
    edgeW: 1.0,
    fade: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.08, 0.3, EDGE);
  float quadFade = (1.0 - smoothstep(0.84, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.95, abs(uv.y)));
  if (quadFade <= 0.001 || p_fade <= 0.001) return vec4(c0, 0.0);

  // Organic curved headland soil mound (elongated earth ridge rather than a hard brick).
  float arch = 0.08 * cos(uv.x * 2.0);
  vec2 moundUv = vec2(uv.x / 0.80, (uv.y - arch) / 0.44);
  float dBed = (length(moundUv) - 1.0) * 0.44;
  float cov = fillw(dBed, max(PIXEL * 1.4, 0.045));
  float bedHalo = isSoft * 0.25 * halo(max(dBed, 0.0), 0.07);

  // Edge-inward march coordinate: 0 at outer left/right hedge borders, 1 at center.
  float edgeDist = clamp(1.0 - abs(uv.x) / 0.78, 0.0, 1.0);
  float front = clamp(p_march, 0.0, 1.25);
  float bandW = clamp(0.14 * p_edgeW, 0.06, 0.34);

  float parched = smoothstep(edgeDist - bandW * 0.4, edgeDist + bandW * 0.5, front);
  float hexLine = exp(-pow(abs((front - edgeDist) / max(bandW * 0.36, 0.04)), 2.0)) * smoothstep(0.02, 0.12, front);

  // Curved plough furrow ridges running across the headland mound + parched drought cracks.
  float furrows = 0.5 + 0.5 * sin((uv.y - arch) * 26.0 + sin(uv.x * 6.0) * 0.4);
  float crack = step(0.84, abs(sin((uv.x * 16.0 + uv.y * 12.0)) * cos(uv.x * 11.0 - uv.y * 15.0))) * parched;

  vec3 livingSoil = mix(c1 * 0.68, c1, furrows * 0.48);
  vec3 drySoil = mix(c0 * 0.60, c0, furrows * 0.44);
  vec3 col = mix(livingSoil, drySoil, parched);
  col = mix(col, c0 * 0.36, crack * 0.55);
  // Bright glowing blight rim marching inward across the soil.
  col = mix(col, c2, clamp(hexLine * 0.92, 0.0, 0.95));
  col = inked(col, dBed * 1.4);

  float a = max(cov, bedHalo) * quadFade * p_fade;
  if (a <= 0.001) return vec4(c0, 0.0);
  vec3 finalCol = mix(c2, col, clamp(cov / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});
