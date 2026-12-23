// Shapes for screen.film-scratch-lines: a subtle dim cinema frame vignette and vertical silver scratch rails
// that drop from the top edge to the bottom in staggered beats, hold their metallic glint, and fade cleanly.
// Every shape colours strictly from c0, c1, c2, avoids breaks/while loops, and converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * Whole-screen dim vintage cinema frame vignette and subtle celluloid gate sheen.
 * c0 is secondary dim frame border, c1 is primary subtle edge tint, c2 is accent gate rim highlight.
 */
export const filmFrame = defineShape({
  name: 'film-frame',
  about: 'A subtle dim cinema frame vignette with faint celluloid grain around the screen edges.',
  params: {
    strength: 0.75,
    grain: 0.18,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Smooth radial + rectangular cinema gate vignette strongest at corners and edges.
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float r = length(q * vec2(0.74, 0.84));
  float rect = max(abs(uv.x), abs(uv.y));
  float vig = smoothstep(0.32, 1.22, r) * 0.68 + smoothstep(0.66, 1.0, rect) * 0.45;
  // Subtle organic celluloid emulsion grain, softly drifting with U (integer wrap for seamless loop).
  float phase = sin(U * 6.2831853);
  float n = vnoise(uv * 16.0 + vec2(PLAY * 23.0 + phase * 0.4, PLAY * 11.0));
  float edgeSheen = smoothstep(0.84, 0.99, rect) * (0.5 + 0.5 * n);
  float a = clamp(vig * (0.36 + 0.16 * n * p_grain) * p_strength, 0.0, 0.7);
  vec3 col = mix(c0, c1, smoothstep(0.55, 0.98, rect) * 0.42 + n * 0.16);
  col = mix(col, c2, edgeSheen * 0.24);
  return vec4(col, a);
}`,
});

/**
 * Vertical silver film scratch rails dropping straight from the top edge (uv.y = +1) to the bottom (uv.y = -1).
 * Rail 0 drops first in c0 (primary), companion rail 1 follows a few beats later beside it in c2 (accent),
 * both carrying a bright c1 (core) metallic centreline and travelling glint.
 * Uses p_seed passed from the effect so companion ribbons lock onto the exact same x positions.
 */
export const scratchRails = defineShape({
  name: 'scratch-rails',
  about: 'Staggered vertical silver scratch lines dropping from the top edge to the bottom of a film frame.',
  params: {
    count: 4,
    width: 0.014,
    fadeSpeed: 1,
    drift: 0.6,
    glint: 1,
    seed: 0.25,
  },
  glsl: `vec4 shape(vec2 uv) {
  float nCount = clamp(floor(p_count + 0.5), 1.0, 8.0);
  int nInt = int(nCount);
  float ph = p_seed * 6.2831853;
  // Smooth fade to zero cleanly inside the quad border so lines never clip on the quad edge.
  float edgeY = (1.0 - smoothstep(0.86, 0.96, abs(uv.y)));
  float edgeX = (1.0 - smoothstep(0.88, 0.96, abs(uv.x)));
  float bounds = edgeY * edgeX;
  if (bounds <= 0.001) return vec4(c0, 0.0);

  float isSoft = smoothstep(0.08, 0.3, EDGE);
  float bestA = 0.0;
  vec3 bestCol = c0;

  for (int i = 0; i < 8; i++) {
    if (i < nInt) {
      float fi = float(i);
      float leadShift = 0.14 * sin(ph);
      float baseX = -0.18 + leadShift;
      if (i == 1) baseX = -0.05 + leadShift;
      if (i >= 2) {
        float h = fract(sin(fi * 17.31 + p_seed * 29.7) * 43.17);
        baseX = h * 1.54 - 0.77;
      }

      // Staggered drop phase wrapping seamlessly over U in [0, 1).
      // Rail 0 starts at 0.76 so it is vividly visible across loop boundaries; rail 1 follows shortly after beside it.
      float startOffset = 0.76;
      if (i == 1) startOffset = 0.04;
      if (i >= 2) startOffset = fract(0.26 + fi * 0.21);
      float localU = fract(U - startOffset);

      // Authentic film-gate horizontal weave: lines stay nearly laser-straight vertically while gently weaving laterally.
      float weave = p_drift * 0.024 * sin(U * 6.2831853 * 2.0 + fi * 1.7 + ph)
                  + p_drift * 0.0012 * sin(uv.y * 10.0 + fi * 3.1 + ph);
      float xPos = baseX + weave;

      // Scratch drops straight down from top (+1.0) to bottom (-1.0) over the first 24% of its cycle.
      float dropProgress = clamp(localU / 0.24, 0.0, 1.0);
      float dropTip = 1.0 - 2.08 * (1.0 - pow(1.0 - dropProgress, 2.0));
      float belowTip = mix(step(dropTip, uv.y), smoothstep(dropTip - 0.06, dropTip + 0.04, uv.y), isSoft);

      // Hold bright glint, then fade cleanly at p_fadeSpeed before the next drop.
      float holdEnd = clamp(0.92 - 0.17 * (p_fadeSpeed - 0.4), 0.56, 0.92);
      float lifeEnv = smoothstep(0.0, 0.04, localU) * (1.0 - smoothstep(holdEnd * 0.56, holdEnd, localU));

      // On flat/pixel themes, thin away cleanly and snap off below 0.28 instead of producing dithered checkerboards.
      float flatActive = step(0.28, lifeEnv);
      float chatter = 0.74 + 0.26 * sin(uv.y * 20.0 - localU * 12.56637 + fi * 4.3 + ph);
      float wBase = p_width * (i < 2 ? 1.18 : (0.76 + 0.34 * fract(fi * 0.618 + p_seed)));
      float softHalfW = wBase * (0.45 + 0.55 * lifeEnv);
      float flatHalfW = max(wBase * lifeEnv, PIXEL * 0.72) * flatActive;
      float halfW = mix(flatHalfW, softHalfW, isSoft);

      float dx = abs(uv.x - xPos);
      float dLine = dx - halfW;
      float flatLineA = fillw(dLine, max(PIXEL * 1.2, 0.012)) * belowTip * flatActive;
      float softLineA = max(
        fillw(dLine, max(halfW * 2.4, 0.015)),
        EDGE * 0.44 * halo(max(dLine, 0.0), halfW * 3.4 + 0.02)
      ) * belowTip * lifeEnv * chatter;
      float railA = mix(flatLineA, softLineA, isSoft);

      // Alternate main (c0) and companion (c2) tones so both primary and accent colours shine across the frame.
      float isAccentRail = mod(fi, 2.0);
      float glintY = 1.0 - 2.0 * clamp(localU / max(holdEnd, 0.2), 0.0, 1.0);
      float bead = exp(-pow(abs((uv.y - glintY) / 0.2), 2.0)) * p_glint;
      float tipFlash = exp(-pow(abs((uv.y - dropTip) / 0.1), 2.0)) * step(localU, 0.3) * p_glint;
      float coreLine = fillw(dx - halfW * 0.45, max(halfW * 1.4, 0.01));
      float hotMix = clamp(coreLine * (0.42 + 0.48 * clamp(bead + tipFlash, 0.0, 1.0)), 0.0, 0.92);

      vec3 railTone = mix(c0, c2, clamp(isAccentRail * 0.85 + bead * 0.35, 0.0, 1.0));
      vec3 railCol = mix(railTone, c1, hotMix);

      float take = step(bestA, railA);
      bestCol = mix(bestCol, railCol, take);
      bestA = max(bestA, railA);
    }
  }

  float a = clamp(bestA * mix(step(0.2, bounds), bounds, isSoft), 0.0, 1.0);
  return vec4(bestCol, a);
}`,
});
