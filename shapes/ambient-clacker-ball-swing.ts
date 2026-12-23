// Custom shapes for ambient.clacker-ball-swing: a beveled walnut wooden base with pre-drilled
// dowel holes, and two to four turned walnut dowels + horizontal top bar that slide into place
// with staggered soft taps before a line of light runs once along the locked top bar.
import { defineShape } from '../core/define.ts';

/**
 * Beveled walnut wooden base with subtle wood grain and pre-drilled dowel sockets:
 * - c0 (`primary`): satin top wooden bevel face and warm highlight grain
 * - c1 (`secondary`): deep walnut wood grain, front chamfer face and recessed drill sockets
 * - c2 (`accent`): soft rim catch-light and brass/varnish corner glint
 */
export const clackerWoodenBase = defineShape({
  name: 'clacker-wooden-base',
  about:
    'A beveled wooden workbench base with wood grain and pre-drilled dowel sockets: c0 satin top face, c1 walnut front & holes, c2 rim highlight.',
  params: { open: 1, count: 4, glow: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.02) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.85, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.85, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);
  float nDowels = clamp(floor(p_count + 0.5), 2.0, 4.0);

  float sc = 0.35 + 0.65 * op;
  // Perspective trapezoidal wooden plank top (+0.26 to -0.06) + beveled front fascia (-0.06 to -0.34).
  float topY = 0.26 * sc;
  float midY = -0.06 * sc;
  float botY = -0.34 * sc;
  float topHalfW = 0.72 * sc;
  float frontHalfW = 0.82 * sc;

  float yTopFrac = clamp((uv.y - midY) / max(topY - midY, 0.04), 0.0, 1.0);
  float topEdgeW = mix(frontHalfW, topHalfW, yTopFrac);
  float dTop = max(abs(uv.x) - topEdgeW, max(midY - uv.y, uv.y - topY));
  float dFront = max(abs(uv.x) - frontHalfW, max(botY - uv.y, uv.y - midY));
  float dBase = min(dTop, dFront);

  float topMask = fillw(dTop, 0.24);
  float frontMask = fillw(dFront, 0.24);
  float solidA = max(topMask, frontMask);

  // Subtle horizontal walnut wood-grain streaks across top and front faces.
  float grain = 0.5 + 0.5 * sin(uv.y * 42.0 + sin(uv.x * 6.5) * 1.4);
  float grainStep = mix(grain, step(0.48, grain), flatMode);
  vec3 topRgb = mix(c0 * 0.90, c1 * 1.05, grainStep * 0.34);
  vec3 frontRgb = mix(c1 * 0.72, c1 * 0.90, grainStep * 0.40);

  // Crisp satin bevel line separating the top deck from the front fascia.
  float bevelLine = (1.0 - smoothstep(0.005, 0.032, abs(uv.y - midY))) * solidA;
  topRgb = mix(topRgb, c2 * (1.02 + 0.20 * p_glow), bevelLine * 0.65);

  // Pre-drilled circular/oval dowel sockets recessed cleanly into the wooden top deck!
  float holeMask = 0.0;
  float holeRim = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < nDowels) {
      float slot = (nDowels <= 1.0) ? 0.0 : (fi / (nDowels - 1.0) * 2.0 - 1.0);
      float hx = slot * 0.54 * sc;
      float hy = (0.10 + ((mod(fi, 2.0) < 0.5) ? -0.03 : 0.03)) * sc;
      vec2 hq = vec2((uv.x - hx) / max(0.088 * sc, 0.01), (uv.y - hy) / max(0.042 * sc, 0.01));
      float hr = length(hq);
      holeMask = max(holeMask, (1.0 - smoothstep(0.80, 1.05, hr)));
      holeRim = max(holeRim, (1.0 - smoothstep(0.04, 0.24, abs(hr - 1.05))));
    }
  }

  topRgb = mix(topRgb, c1 * 0.42, holeMask * topMask * 0.92);
  topRgb = mix(topRgb, c2 * 1.06, holeRim * topMask * 0.55);

  vec3 rgb = mix(frontRgb, topRgb, topMask);
  rgb = inked(rgb, dBase);

  float rimGlow = halo(max(dBase, 0.0), 0.10) * 0.24 * p_glow * op * (1.0 - flatMode);
  if (solidA < 0.01) rgb = mix(c0, c2, 0.55);

  float a = clamp(solidA * op + rimGlow, 0.0, 1.0);
  a = mix(a, step(0.5, solidA) * step(0.18, op), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});

/**
 * 2 to 4 turned walnut upright dowels sliding into pre-drilled base holes with staggered taps,
 * capped by a horizontal top crossbar that locks square and flashes with a traveling line of light:
 * - c0 (`primary`): sunlit turned walnut dowel shafts and top crossbar face
 * - c1 (`secondary`): shaded wood cylinder sides, tenon joints and bar underside shadow
 * - c2 (`accent`): brass hook eyelets, joint tap glints and traveling top-bar light line
 */
export const clackerDowelFrame = defineShape({
  name: 'clacker-dowel-frame',
  about:
    'Two to four walnut dowels sliding into base sockets with a square top bar and traveling sheen: c0 walnut shafts, c1 shaded timber, c2 eyelets and bar light.',
  params: { open: 1, progress: 0.5, count: 4, slide: 1, barGlow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.02) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.86, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  float prog = clamp(p_progress, 0.0, 1.0);
  float nDowels = clamp(floor(p_count + 0.5), 2.0, 4.0);
  float slideDist = clamp(p_slide, 0.35, 1.8) * 0.30;
  float bGlow = clamp(p_barGlow, 0.25, 2.0);

  float sc = 0.35 + 0.65 * op;
  float baseLineY = -0.52;
  float postH = 0.76 * sc;
  float postW = 0.066 * sc;

  float minD = 10.0;
  vec3 bestRgb = c0;
  float glowAdd = 0.0;

  // Staggered timing: dowels slide into their holes one by one between u = 0.04 and u = 0.48.
  float lastSeat = 0.18 + (nDowels - 1.0) * 0.09;

  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < nDowels) {
      float slot = (nDowels <= 1.0) ? 0.0 : (fi / (nDowels - 1.0) * 2.0 - 1.0);
      float dx = slot * 0.54 * sc;
      float depthOff = ((mod(fi, 2.0) < 0.5) ? -0.025 : 0.025) * sc;
      float seatT = 0.18 + fi * 0.09;
      float startT = max(0.0, seatT - 0.15);
      float uSlide = clamp((prog - startT) / max(seatT - startT, 0.06), 0.0, 1.0);
      float easeSlide = 1.0 - pow(1.0 - uSlide, 2.6);
      // Soft tactile wood tap micro-rebound right when the dowel hits bottom!
      float sinceTap = max(0.0, prog - seatT);
      float tapBounce = exp(-sinceTap * 24.0) * sin(sinceTap * 42.0) * 0.014 * step(seatT, prog);
      float tapFlash = exp(-sinceTap * 16.0) * step(seatT, prog);

      float yBot = baseLineY + depthOff + slideDist * (1.0 - easeSlide) + tapBounce;
      float yTop = yBot + postH;

      float dPost = max(abs(uv.x - dx) - postW, max(yBot - uv.y, uv.y - yTop));
      if (dPost < minD) {
        minD = dPost;
        float xRel = clamp((uv.x - dx) / max(postW, 0.01), -1.0, 1.0);
        float cylLit = (1.0 - smoothstep(-0.55, 0.65, xRel));
        float grain = 0.5 + 0.5 * sin(uv.y * 36.0 + xRel * 4.0 + fi);
        vec3 woodCol = mix(c1 * 0.78, c0 * (0.98 + 0.10 * grain), mix(cylLit, step(0.44, cylLit), flatMode));
        // Subtle chamfered tenon ring glowing softly at the joint on tap!
        float jointBand = (1.0 - smoothstep(0.0, 0.07, abs(uv.y - (yBot + 0.03))));
        woodCol = mix(woodCol, c2 * 1.15, jointBand * (0.28 + 0.72 * tapFlash));
        bestRgb = woodCol;
      }
      glowAdd = max(glowAdd, tapFlash * exp(-length(vec2(uv.x - dx, uv.y - yBot)) * 6.5));
    }
  }

  // Horizontal wooden top crossbar sliding smoothly down onto the dowel tops and locking square!
  float barStart = max(0.24, lastSeat - 0.12);
  float barSeat = lastSeat + 0.10;
  float uBar = clamp((prog - barStart) / max(barSeat - barStart, 0.08), 0.0, 1.0);
  float barEase = 1.0 - pow(1.0 - uBar, 3.0);
  float sinceLock = max(0.0, prog - barSeat);
  float lockBounce = exp(-sinceLock * 22.0) * sin(sinceLock * 38.0) * 0.012 * step(barSeat, prog);

  float barHalfW = 0.66 * sc;
  float barHalfH = 0.064 * sc;
  float barY = baseLineY + postH + barHalfH * 0.35 + slideDist * 0.72 * (1.0 - barEase) + lockBounce;
  float dBar = max(abs(uv.x) - barHalfW, abs(uv.y - barY) - barHalfH);

  // Small brass clacker-string eye hooks under the top bar (unmistakable clacker-frame craftsmanship!).
  float dHooks = 10.0;
  for (int k = 0; k < 3; k++) {
    float fk = float(k) - 1.0;
    float hx = fk * 0.22 * sc;
    float hy = barY - barHalfH - 0.034 * sc;
    float dh = abs(length(vec2(uv.x - hx, uv.y - hy)) - 0.028 * sc) - 0.012 * sc;
    dHooks = min(dHooks, dh);
  }

  // Faint traveling line of light running ONCE left-to-right along the top bar after locking square!
  float sheenU = clamp(sinceLock / 0.28, 0.0, 1.0);
  float sheenX = mix(-barHalfW * 1.15, barHalfW * 1.15, sheenU);
  float sheenActive = step(barSeat, prog) * (1.0 - smoothstep(0.85, 1.0, sheenU));
  float sheenWave = exp(-pow(abs((uv.x - sheenX) / max(0.22 * sc, 0.04)), 2.0)) * sheenActive;
  float topEdgeLine = (1.0 - smoothstep(0.004, 0.026, abs(uv.y - (barY + barHalfH * 0.55))));

  if (dHooks < minD && uBar > 0.15) {
    minD = dHooks;
    bestRgb = c2 * (1.02 + 0.22 * bGlow);
  }

  if (dBar < minD && uBar > 0.05) {
    minD = dBar;
    float yRel = clamp((uv.y - (barY - barHalfH)) / max(barHalfH * 2.0, 0.02), 0.0, 1.0);
    float bGrain = 0.5 + 0.5 * sin(uv.x * 24.0 + yRel * 5.0);
    vec3 barCol = mix(c1 * 0.80, c0 * (0.98 + 0.10 * bGrain), mix(yRel, step(0.42, yRel), flatMode));
    // Traveling line of light running cleanly across the top bar once locked square!
    float lineAmt = clamp((topEdgeLine * 0.45 + sheenWave * (0.65 + 0.55 * topEdgeLine)) * bGlow, 0.0, 1.0);
    barCol = mix(barCol, c2 * (1.12 + 0.25 * bGlow), mix(lineAmt, step(0.45, lineAmt) * 0.88, flatMode));
    bestRgb = barCol;
  }

  glowAdd = max(glowAdd, sheenWave * topEdgeLine * 0.65 * bGlow);

  float mask = fillw(minD, 0.24);
  vec3 rgb = inked(bestRgb, minD * 1.45);

  float softGlow = (halo(max(minD, 0.0), 0.10) * 0.26 + glowAdd * 0.55) * op * (1.0 - flatMode);
  if (mask < 0.01) rgb = mix(c0, c2, 0.65);

  float a = clamp(mask * op + softGlow, 0.0, 1.0);
  a = mix(a, step(0.5, mask) * step(0.16, op), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});
