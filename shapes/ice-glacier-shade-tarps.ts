// Custom shape for ice.glacier-shade-tarps: glacier shade-tarp steel anchor poles driven into a
// continuous glacier snowbank ridge with angled taut shade-tarp sheets that ripple and sink a
// finger's width deeper on each staggered mallet strike.
import { defineShape } from '../core/define.ts';

/**
 * 1 to 3 glacier shade-tarp steel anchor poles driven into a snow ridge by staggered mallet blows:
 * - c0 (`primary`): sunlit glacier snowbank, frost-rimed pole highlight and taut shade-tarp sheet
 * - c1 (`secondary`): shaded steel pole shaft, snow-ridge shadow and tarp tension folds
 * - c2 (`accent`): flared struck steel cap, metallic strike flash, guy-collar and crisp frost rim
 */
export const glacierAnchorPoles = defineShape({
  name: 'glacier-anchor-poles',
  about:
    'One to three steel glacier-tarp poles with angled stretched tarp sheets sinking into snow on impact: c0 snow & tarp, c1 steel shaft & folds, c2 struck cap & frost rim.',
  params: { open: 1, count: 1, progress: 0.5, force: 1, flutter: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.02) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.86, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  float nPoles = clamp(floor(p_count + 0.5), 1.0, 3.0);
  float prog = clamp(p_progress, 0.0, 1.0);
  float force = clamp(p_force, 0.4, 2.0);
  float flutt = clamp(p_flutter, 0.2, 2.0);

  // Aspect correction when quad widens for 2 or 3 crew poles so poles keep crisp upright proportions.
  float quadStretch = 1.0 + 0.38 * (nPoles - 1.0);
  vec2 p = vec2(uv.x * quadStretch, uv.y);

  // Continuous glacier snowbank ridge spanning cleanly under all driven poles (y = -0.58), well inside quad bounds.
  float snowY = -0.58;
  float ridgeHalfW = (0.64 + 0.34 * (nPoles - 1.0)) * (0.35 + 0.65 * op);
  float rxn = clamp(p.x / max(ridgeHalfW, 0.06), -1.0, 1.0);
  float rEnv = max(0.0, 1.0 - rxn * rxn);
  float ridgeTop = snowY + (0.16 + 0.03 * cos(p.x * 5.0)) * pow(rEnv, 1.15) * op;
  float ridgeBot = snowY - 0.14 * pow(rEnv, 0.72) * op;
  float rMid = 0.5 * (ridgeTop + ridgeBot);
  float rHalf = max(0.5 * (ridgeTop - ridgeBot), 0.002);
  float dRidge = max(abs(p.y - rMid) - rHalf, abs(p.x) - ridgeHalfW);
  float dRidgeOut = length(vec2(max(abs(p.x) - ridgeHalfW * 0.96, 0.0), max(abs(p.y - rMid) - rHalf, 0.0)));
  dRidge = (dRidge > 0.0) ? dRidgeOut : dRidge;

  float minD = 10.0;
  vec3 bestRgb = c0;
  float glowAdd = 0.0;
  float maxHitGlow = 0.0;

  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    if (fi < nPoles) {
      float slot = (nPoles <= 1.0) ? 0.0 : (fi / (nPoles - 1.0) * 2.0 - 1.0);
      float xShift = (nPoles > 1.5) ? -0.10 : -0.06;
      float cx = slot * (0.42 + 0.08 * (nPoles - 1.0)) + xShift;

      // Staggered mallet strike time for each crew member's pole (pole 0 at 0.16, pole 1 at 0.30, pole 2 at 0.44).
      float hitT = 0.16 + fi * 0.14;
      float sinceHit = max(0.0, prog - hitT);
      // Crisp downward drive step ("drives the pole a finger's width deeper") + damped metallic ring vibration!
      float drive = 1.0 - exp(-sinceHit * 24.0);
      float dropAmt = (0.16 + 0.12 * force) * drive;
      float vibe = sin(sinceHit * 58.0) * exp(-sinceHit * 14.0) * 0.018 * force;
      float hitGlow = exp(-sinceHit * 14.0) * step(hitT, prog);
      maxHitGlow = max(maxHitGlow, hitGlow);

      float px = p.x - cx - vibe;
      float poleBot = snowY - 0.04;
      float poleTop = (0.58 - dropAmt) * (0.32 + 0.68 * op);
      float shaftW = 0.078 * (0.45 + 0.55 * op);

      // 1. Angled taut glacier shade-tarp canopy sheet streaming cleanly downwind (+x) from each pole's grommet collar!
      float tx = p.x - (cx + shaftW * 0.8);
      float spanMul = (nPoles > 2.5) ? 0.72 : ((nPoles > 1.5) ? 0.86 : 1.0);
      float tarpLen = (0.46 + 0.12 * flutt) * spanMul * (0.35 + 0.65 * op);
      float uTarp = clamp(tx / max(tarpLen, 0.05), 0.0, 1.0);
      float collarY = poleTop - 0.14;
      // Shockwave ripple racing down the taut tarp sheet right after the mallet blow!
      float waveY = sin(uTarp * 7.0 - sinceHit * 26.0) * 0.036 * flutt * sin(uTarp * 3.14159) * (0.30 + 0.70 * exp(-sinceHit * 5.0));
      // Sloping stretched canopy profile: anchored high at the pole collar, sweeping down toward the glacier snow.
      float tarpUpper = mix(collarY, snowY + 0.18, pow(uTarp, 1.15)) + waveY;
      float tarpThickness = mix(0.28 + 0.06 * flutt, 0.06, uTarp) * (0.35 + 0.65 * op);
      float tarpLower = max(snowY + 0.02, tarpUpper - tarpThickness) + waveY * 0.65;
      float dTarp = max(max(-tx, tx - tarpLen), max(tarpLower - p.y, p.y - tarpUpper));

      // 2. Fluted steel anchor shaft with raised tarp-grommet ring collar.
      float dShaft = max(abs(px) - shaftW, max(poleBot - p.y, p.y - poleTop));

      // 3. Heavy flared steel anvil-cap on top of the pole where the mallet strikes.
      float capW = shaftW * 1.72;
      float capH = 0.068 * (0.5 + 0.5 * op);
      float capY = poleTop + capH * 0.45;
      float dCap = max(abs(px) - capW, abs(p.y - capY) - capH);

      // Paint shade-tarp canopy first, then steel shaft, then flared anvil cap!
      if (dTarp < minD) {
        minD = dTarp;
        float fold = 0.5 + 0.5 * sin(uTarp * 12.0 + (p.y - tarpLower) * 14.0 - sinceHit * 18.0);
        float foldStep = mix(fold, step(0.48, fold), flatMode);
        // Stretched glacier shade tarp: crisp pale c0 fabric with c1 tension creases & bright c2 upper hem!
        vec3 tarpCol = mix(c0 * 0.94, c1 * 1.04, foldStep * 0.42);
        float hemRim = (1.0 - smoothstep(0.0, 0.042, abs(p.y - tarpUpper)));
        tarpCol = mix(tarpCol, c2 * 1.14, hemRim * 0.78);
        bestRgb = tarpCol;
      }

      if (dShaft < minD) {
        minD = dShaft;
        float xRel = clamp(px / max(shaftW, 0.01), -1.0, 1.0);
        // Cylindrical metallic steel shaft: crisp c0 specular highlight on left, c1 deep steel on right, c2 collar band.
        float spec = (1.0 - smoothstep(-0.62, 0.18, xRel));
        vec3 shaftCol = mix(c1 * 0.76, c0 * 1.04, mix(spec, step(0.45, spec), flatMode));
        float collarBand = (1.0 - smoothstep(0.012, 0.052, abs(p.y - collarY)));
        shaftCol = mix(shaftCol, c2 * 1.15, collarBand * 0.85);
        bestRgb = shaftCol;
      }

      if (dCap < minD) {
        minD = dCap;
        float topRim = (1.0 - smoothstep(0.0, 0.032, abs(p.y - (capY + capH * 0.5))));
        vec3 capCol = mix(c1 * 0.86, c2 * (1.12 + 0.38 * hitGlow), 0.55 + 0.45 * topRim);
        bestRgb = capCol;
      }

      glowAdd = max(glowAdd, hitGlow * exp(-length(vec2(px, p.y - capY)) * 4.5));
    }
  }

  // Paint continuous glacier snowbank ridge cleanly in front of the pole bases.
  if (dRidge < minD) {
    minD = dRidge;
    float ySnow = clamp((p.y - ridgeBot) / max(ridgeTop - ridgeBot, 0.03), 0.0, 1.0);
    float drift = 0.5 + 0.5 * sin(p.x * 10.0 + p.y * 16.0);
    vec3 snowCol = mix(c1 * 0.86, c0 * 1.04, mix(ySnow * 0.85 + drift * 0.15, step(0.42, ySnow), flatMode));
    float crustRim = (1.0 - smoothstep(0.0, 0.052, abs(p.y - ridgeTop)));
    snowCol = mix(snowCol, c2 * 1.14, crustRim * (0.50 + 0.42 * maxHitGlow));
    bestRgb = snowCol;
  }

  float mask = fillw(minD, 0.24);
  vec3 rgb = inked(bestRgb, minD);

  float softGlow = (halo(max(minD, 0.0), 0.10) * 0.30 + glowAdd * 0.58) * op * (1.0 - flatMode);
  if (mask < 0.01) rgb = mix(c0, c2, 0.65);

  float a = clamp(mask * op + softGlow, 0.0, 1.0);
  a = mix(a, step(0.5, mask) * step(0.16, op), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});
