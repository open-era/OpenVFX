// Shapes for debuff.stitch-popping-quilt-hex: a puckering patchwork quilt hem whose intact blanket
// stitches part from bottom to top, plus sequential snap-star flares at each popping stitch.
// Every shape colours strictly from c0, c1, c2, avoids breaks/while loops, and converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * Two stitched patchwork quilt panels meeting along a central vertical hem seam. As U advances past each
 * stitch's pop time from bottom to top, intact blanket stitches vanish and the puckered inner hem pulls
 * open while the outer patchwork borders stay grounded.
 * c0 is secondary cloth & right binding, c1 is primary cloth squares, c2 is accent squares, binding & stitches.
 */
export const quiltHem = defineShape({
  name: 'quilt-hem',
  about: 'Two patchwork quilt cloth panels puckering and parting as blanket stitches pop up the seam.',
  params: {
    stitches: 5,
    start: 0.04,
    step: 0.07,
    gap: 0.18,
    thread: 1.0,
    pucker: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.08, 0.3, EDGE);
  float quadFade = (1.0 - smoothstep(0.82, 0.95, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.95, abs(uv.y)));
  if (quadFade <= 0.001) return vec4(c0, 0.0);

  // Clean fade-in and fade-out inside the once beat; flat themes snap sharply with zero dither haze.
  float inEnv = mix(step(0.005, U), smoothstep(0.0, 0.04, U), isSoft);
  float outEnv = mix(1.0 - step(0.88, U), 1.0 - smoothstep(0.78, 0.90, U), isSoft);
  float env = inEnv * outEnv;
  if (env <= 0.001) return vec4(c0, 0.0);

  float nStitches = clamp(floor(p_stitches + 0.5), 3.0, 7.0);
  int nInt = int(nStitches);
  float lastPop = p_start + (nStitches - 1.0) * p_step;
  float unzipProg = clamp((U - p_start + p_step * 0.28) / max(lastPop - p_start + p_step * 0.9, 0.08), 0.0, 1.0);
  float unzipY = -0.82 + 1.64 * unzipProg;

  // Inner hem puckers and pulls apart below the climbing unzip point; outer quilt border stays grounded.
  float openAmt = smoothstep(unzipY + 0.14, unzipY - 0.14, uv.y);
  float puckerWave = p_pucker * 0.026 * sin(uv.y * 16.0 - U * 11.0 + PLAY * 6.283) * (0.25 + 0.75 * openAmt);
  float innerX = 0.014 + p_gap * openAmt + puckerWave;
  float outerX = 0.50 + p_gap * 0.62 * openAmt;
  float halfH = 0.72;

  float absX = abs(uv.x);
  float cx = 0.5 * (innerX + outerX);
  float halfW = max(0.08, 0.5 * (outerX - innerX));
  vec2 dBox = abs(vec2(absX - cx, uv.y)) - vec2(halfW - 0.03, halfH - 0.03);
  float dPanel = length(max(dBox, 0.0)) + min(max(dBox.x, dBox.y), 0.0) - 0.03;

  float panelCov = fillw(dPanel, max(PIXEL * 1.4, 0.045));
  float panelHalo = isSoft * 0.22 * halo(max(dPanel, 0.0), 0.07);

  // Patchwork quilt squares (2 columns x 4 rows per side), stitched binding frame & diagonal quilting lines.
  float lx = clamp((absX - innerX) / max(outerX - innerX, 0.08), 0.0, 1.0);
  float ly = clamp((uv.y + halfH) / (2.0 * halfH), 0.0, 1.0);
  float isRight = step(0.0, uv.x);

  float colIdx = floor(lx * 2.0);
  float rowIdx = floor(ly * 4.0);
  float chk = mod(colIdx + rowIdx + isRight, 2.0);

  // Left half alternates secondary (c0) & primary (c1); right half alternates primary (c1) & accent (c2).
  vec3 leftPatch = mix(c0, c1, chk);
  vec3 rightPatch = mix(c1, c2, chk);
  vec3 patchCol = mix(leftPatch, rightPatch, isRight);

  // Crisp quilt binding trim along the inner hem lip and outer blanket border.
  float borderMask = max(
    max(step(lx, 0.11), step(0.89, lx)),
    max(step(ly, 0.05), step(0.95, ly))
  );
  vec3 bindCol = mix(c2, c0, isRight);
  patchCol = mix(patchCol, bindCol, borderMask * 0.88);

  // Distinct block seam seams and fine dashed diamond quilting stitches inside each patchwork square.
  float gridX = abs(fract(lx * 2.0) - 0.5);
  float gridY = abs(fract(ly * 4.0) - 0.5);
  float patchSeam = max(step(0.45, gridX), step(0.45, gridY)) * (1.0 - borderMask);
  float diagA = abs(fract(lx * 2.0 + ly * 4.0) - 0.5);
  float diagB = abs(fract(lx * 2.0 - ly * 4.0) - 0.5);
  float dash = step(0.38, fract((lx * 2.0 + ly * 4.0) * 3.5));
  float quiltStitch = step(min(diagA, diagB), 0.048) * dash * (1.0 - borderMask);
  vec3 stitchTint = mix(c2, c0, isRight);
  patchCol = mix(patchCol, stitchTint, max(patchSeam * 0.62, quiltStitch * 0.78));

  // Subtle pucker fold highlight near the unpicked inner edge.
  float ridge = 0.5 + 0.5 * cos(uv.y * 16.0 - U * 11.0 + PLAY * 6.283);
  patchCol = mix(patchCol, c1, ridge * 0.14 * openAmt * (1.0 - lx));
  vec3 inkedPatch = inked(patchCol, dPanel * 1.4);

  // Soft enchanted cleft glow pulsing inside the parted seam gap.
  float inCleft = (1.0 - smoothstep(innerX * 0.55, innerX * 1.12 + 0.02, absX))
    * smoothstep(halfH + 0.03, halfH - 0.08, abs(uv.y))
    * openAmt;
  float cleftA = isSoft * inCleft * 0.36 * (0.7 + 0.3 * sin(U * 14.0 - uv.y * 6.0));

  // Intact blanket stitches still pinching the tight seam ABOVE the climbing pop front.
  float stitchCov = 0.0;
  float stitchVoice = 0.0;
  float tw = max(0.017 * p_thread, PIXEL * 0.9);
  for (int i = 0; i < 7; i++) {
    if (i < nInt) {
      float fi = float(i);
      float sy = -halfH + (fi + 0.5) / nStitches * (2.0 * halfH);
      float tPop = p_start + fi * p_step;
      float intact = 1.0 - step(tPop, U);
      float strain = smoothstep(tPop - p_step * 0.85, tPop, U) * intact;
      float jitterY = sin(U * 85.0 + fi * 3.1) * 0.009 * strain * p_pucker;
      vec2 sp = vec2(absX, uv.y - (sy + jitterY));
      // Main horizontal blanket-stitch bar bridging the hem.
      vec2 dBarV = abs(sp) - vec2(0.125, tw);
      float dBar = length(max(dBarV, 0.0)) + min(max(dBarV.x, dBarV.y), 0.0);
      // Vertical blanket-stitch lock bite along the hem lip.
      vec2 dBiteV = abs(sp - vec2(0.115, 0.0)) - vec2(tw * 0.85, 0.044);
      float dBite = length(max(dBiteV, 0.0)) + min(max(dBiteV.x, dBiteV.y), 0.0);
      float dSt = min(dBar, dBite);
      float covHere = fillw(dSt, max(tw * 2.0, 0.03)) * intact;
      float take = step(stitchCov, covHere);
      stitchVoice = mix(stitchVoice, mod(fi, 2.0), take);
      stitchCov = max(stitchCov, covHere);
    }
  }

  float baseA = max(max(panelCov, panelHalo), cleftA);
  float a = max(baseA, stitchCov) * quadFade * env;
  if (a <= 0.001) return vec4(c0, 0.0);

  vec3 col = mix(c2, inkedPatch, clamp(panelCov / max(baseA, 1e-4), 0.0, 1.0));
  vec3 stCol = mix(c2, c1, stitchVoice * 0.5);
  col = mix(col, stCol, clamp(stitchCov, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Sequential bright snap stars and tiny expanding thread-knot rings flashing up the seam at the exact
 * moment each blanket stitch pops free.
 * c0 is core bright snap centre, c1 is accent snap ring & star rays, c2 is primary outer glint.
 */
export const stitchSnapFlares = defineShape({
  name: 'stitch-snap-flares',
  about: 'Bright four-point snap glints and tiny pop rings climbing the seam as each blanket stitch lets go.',
  params: {
    stitches: 5,
    start: 0.04,
    step: 0.07,
    flashLen: 0.22,
    scale: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.08, 0.3, EDGE);
  float quadFade = (1.0 - smoothstep(0.78, 0.94, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.94, abs(uv.y)));
  if (quadFade <= 0.001) return vec4(c0, 0.0);

  float nStitches = clamp(floor(p_stitches + 0.5), 3.0, 7.0);
  int nInt = int(nStitches);
  float halfH = 0.72;

  float bestA = 0.0;
  float bestCore = 0.0;
  float bestRing = 0.0;

  for (int i = 0; i < 7; i++) {
    if (i < nInt) {
      float fi = float(i);
      float sy = -halfH + (fi + 0.5) / nStitches * (2.0 * halfH);
      float tPop = p_start + fi * p_step;
      float age = (U - tPop) / max(p_flashLen, 0.06);
      float alive = step(0.0, age) * step(age, 1.0);
      float life = sin(clamp(age, 0.0, 1.0) * 3.14159265) * alive;

      // Aspect-corrected coordinates so every snap star and pop-ring stays crisp and circular.
      vec2 p = (uv - vec2(0.0, sy)) * vec2(ASPECT, 1.0);
      float r = length(p);
      vec2 q = abs(p);

      // Sharp four-point snap glint star.
      float starR = max(0.095 * p_scale * (0.4 + 0.85 * life), PIXEL * 0.9);
      float dDiag = (q.x + q.y) * 0.7071 - starR * 0.72;
      float dCross = min(max(q.x - starR * 0.22, q.y - starR * 1.15), max(q.y - starR * 0.22, q.x - starR * 1.15));
      float dStar = min(dDiag, dCross);

      float sCov = fillw(dStar, max(starR * 1.8, 0.04)) * alive * (1.0 - smoothstep(0.72, 1.0, age));
      float sHalo = isSoft * 0.62 * halo(max(dStar, 0.0), starR * 1.6 + 0.03) * life;

      // Expanding crisp popped-loop micro-ring.
      float ringR = (0.045 + 0.165 * clamp(age, 0.0, 1.0)) * p_scale;
      float ringW = max(0.018 * p_scale * (1.0 - 0.55 * clamp(age, 0.0, 1.0)), PIXEL * 0.8);
      float dRing = abs(r - ringR) - ringW * 0.5;
      float rCov = fillw(dRing, max(ringW * 2.0, 0.03)) * life;

      float aHere = max(max(sCov, sHalo), rCov * 0.9);
      float cHere = fillw(r - starR * 0.35, max(starR * 1.2, 0.03)) * life;

      bestCore = max(bestCore, cHere);
      bestRing = max(bestRing, rCov);
      bestA = max(bestA, aHere);
    }
  }

  float a = bestA * quadFade;
  if (a <= 0.001) return vec4(c0, 0.0);
  vec3 col = mix(c2, c1, clamp(bestRing * 0.85 + 0.35, 0.0, 1.0));
  col = mix(col, c0, clamp(bestCore * 0.92, 0.0, 0.96));
  return vec4(col, a);
}`,
});
