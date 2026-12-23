// Shapes for light.frustum-culling-fade: sleek left frustum window border & frosted fade band,
// hanging ribbed paper lanterns that dim smoothly across the edge band, and seamless lantern light halos.
import { defineShape } from '../core/define.ts';

/** Left frustum window border with a sleek frosted-pane cull band (soft mist in soft themes; crisp architectural frame in flat themes). */
export const frustumWindowEdge = defineShape({
  name: 'frustum-window-edge',
  about: 'A sleek vertical viewport window border on the left with a soft frustum cull fade band.',
  params: {
    edgeX: -1.1,
    fadeW: 0.9,
    halfH: 0.72,
    softness: 1,
    glowAmt: 1,
    slide: 0,
  },
  glsl: `float sdWinBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float ratio = SIZE.x / max(SIZE.y, 1e-4);
  vec2 q = vec2(uv.x * ratio, uv.y);

  float edgeX = p_edgeX;
  float fadeW = max(p_fadeW, 0.12);
  float halfH = max(p_halfH, 0.15);

  // Sleek architectural window jamb along the left frustum edge (bolder in flat themes so ink outlines never swallow it).
  float jambW = max(EDGE > 0.2 ? 0.024 : 0.046, PIXEL * 0.75);
  float dJamb = sdWinBox(q - vec2(edgeX, 0.0), vec2(jambW, halfH), jambW * 0.4);

  // Subtle top & bottom viewport sill caps extending cleanly along the top/bottom of the fade band.
  float capLen = min(fadeW * 0.62, 0.72);
  float capH = max(EDGE > 0.2 ? 0.018 : 0.032, PIXEL * 0.6);
  float dTopCap = sdWinBox(q - vec2(edgeX + capLen * 0.5, halfH), vec2(capLen * 0.5, capH), capH * 0.4);
  float dBotCap = sdWinBox(q - vec2(edgeX + capLen * 0.5, -halfH), vec2(capLen * 0.5, capH), capH * 0.4);
  float dFrame = min(dJamb, min(dTopCap, dBotCap));

  // Crisp accent cull-limit corner ticks marking the right edge of the fade band (never crossing over lanterns).
  float bandRight = edgeX + fadeW;
  float tickH = halfH * 0.18;
  float tickW = max(0.022, PIXEL * 0.58);
  float dTickT = sdWinBox(q - vec2(bandRight, halfH - tickH * 0.8), vec2(tickW, tickH), tickW * 0.35);
  float dTickB = sdWinBox(q - vec2(bandRight, -halfH + tickH * 0.8), vec2(tickW, tickH), tickW * 0.35);
  float dBead = length(q - vec2(edgeX, 0.0)) - jambW * 1.35;
  float dTicks = min(min(dTickT, dTickB), dBead);

  float frameCov = fillw(dFrame, 0.20);
  float tickCov = fillw(dTicks, 0.18);

  float edgeGuard = (1.0 - smoothstep(0.78, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.78, 1.0, abs(uv.y)));
  float bandT = clamp((q.x - edgeX) / fadeW, 0.0, 1.0);
  float inBandY = 1.0 - smoothstep(halfH * 0.82, halfH * 1.02, abs(q.y));
  float inBandX = smoothstep(-0.06 * p_softness, 0.04, q.x - edgeX) * (1.0 - smoothstep(0.45, 1.02, bandT));

  if (EDGE > 0.2) {
    // Soft frosted-window veil across the fade band + delicate diagonal window-glass sheen.
    float veilFalloff = pow(max(0.0, 1.0 - bandT), 0.75 + 0.8 / max(p_softness, 0.2));
    float glassSheen = 0.85 + 0.15 * sin(q.x * 4.0 + q.y * 2.5 - p_slide * 2.0);
    float veilA = veilFalloff * inBandX * inBandY * glassSheen * (0.28 + 0.14 * clamp(p_glowAmt, 0.0, 2.0)) * edgeGuard;
    float rimGlow = EDGE * 0.28 * halo(max(dFrame, 0.0), 0.10 + 0.08 * p_softness) * edgeGuard;

    vec3 frameCol = mix(c0, c1, 0.20);
    vec3 veilCol = mix(c0, c2, 0.25 * (1.0 - bandT));
    vec3 col = veilCol;
    col = mix(col, frameCol, clamp(frameCov, 0.0, 1.0));
    col = mix(col, c2, clamp(tickCov, 0.0, 1.0));

    float outA = max(max(frameCov, tickCov), max(veilA, rimGlow));
    return vec4(col, clamp(outA, 0.0, 1.0));
  }

  // Flat themes (toon / pixel): clean unobstructed architectural window jamb + top/bottom sill dashes.
  float dashW = max(fadeW * 0.14, PIXEL * 0.7);
  float dashX1 = edgeX + fadeW * 0.72;
  float dashX2 = edgeX + fadeW * 0.90;
  float dDashT = min(
    sdWinBox(q - vec2(dashX1, halfH), vec2(dashW * 0.42, capH * 0.82), capH * 0.3),
    sdWinBox(q - vec2(dashX2, halfH), vec2(dashW * 0.32, capH * 0.82), capH * 0.3)
  );
  float dDashB = min(
    sdWinBox(q - vec2(dashX1, -halfH), vec2(dashW * 0.42, capH * 0.82), capH * 0.3),
    sdWinBox(q - vec2(dashX2, -halfH), vec2(dashW * 0.32, capH * 0.82), capH * 0.3)
  );
  float dDashes = min(dDashT, dDashB);
  float dashCov = fillw(dDashes, 0.18);

  float dAll = min(dFrame, min(dTicks, dDashes));
  vec3 col = c0;
  if (tickCov > 0.5 || dashCov > 0.5) {
    col = c2;
  }
  float inkD = dAll * max(1.0, 0.14 / max(jambW, 1e-4));
  float outA = max(max(frameCov, tickCov), dashCov);
  return vec4(inked(col, inkD), clamp(outA, 0.0, 1.0));
}`,
});

/** Row of hanging ribbed paper lanterns whose light and silhouette soften and dim across the left frustum edge. */
export const paperLanternRow = defineShape({
  name: 'paper-lantern-row',
  about: 'A row of hanging ribbed paper lanterns that sway gently and fade across a left frustum cull band.',
  params: {
    count: 5,
    slot: 0.52,
    lW: 0.19,
    spanHalf: 1.3,
    edgeX: -1.1,
    fadeW: 0.9,
    softness: 1,
    glowAmt: 1,
    slide: 0,
    phase: 0,
    sway: 1,
    lightBg: 0,
  },
  glsl: `float sdLanBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float ratio = SIZE.x / max(SIZE.y, 1e-4);
  vec2 q = vec2(uv.x * ratio, uv.y);
  float isPix = step(0.001, PIXEL);

  float slot = max(p_slot, 0.10);
  float spanHalf = max(p_spanHalf, 0.25);
  float fadeW = max(p_fadeW, 0.12);
  float soft = max(p_softness, 0.2);
  float edgeGuard = (1.0 - smoothstep(0.78, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.76, 1.0, abs(uv.y)));

  float shiftedX = q.x - p_slide;
  float rawIdx = floor((shiftedX + spanHalf) / slot);
  float idx = clamp(rawIdx, 0.0, max(p_count - 1.0, 0.0));
  float baseCx = -spanHalf + (idx + 0.5) * slot;
  float worldCx = baseCx + p_slide;

  // Graceful sagging catenary curve along the hanging row.
  float normX = baseCx / max(spanHalf, 1e-4);
  float sagY = 0.36 - 0.16 * (1.0 - normX * normX);

  float swayPhase = p_phase * 6.2831853 + idx * 1.37;
  float swayX = sin(swayPhase) * 0.032 * p_sway;
  float lanternY = sagY - 0.26;

  float edgeT = clamp((worldCx - p_edgeX) / fadeW, 0.0, 1.0);
  float pxEdgeT = clamp((q.x - p_edgeX) / fadeW, 0.0, 1.0);
  float visRaw = mix(edgeT, pxEdgeT, 0.45);
  float vis = smoothstep(0.0, 1.0, pow(clamp(visRaw, 0.0, 1.0), 0.70 / soft + 0.30));

  // Seamless 3-neighbour soft halo so adjacent lantern glows never show a vertical cell seam.
  float softHalo = 0.0;
  if (EDGE > 0.2) {
    float baseIdx = clamp(rawIdx, 0.0, max(p_count - 1.0, 0.0));
    float haloR = p_lW * (0.85 + 0.65 * clamp(p_glowAmt, 0.0, 2.2));
    for (int o = -1; o <= 1; o++) {
      float nIdx = baseIdx + float(o);
      if (nIdx >= 0.0 && nIdx <= p_count - 0.5) {
        float nBaseCx = -spanHalf + (nIdx + 0.5) * slot;
        float nWorldCx = nBaseCx + p_slide;
        float nNormX = nBaseCx / max(spanHalf, 1e-4);
        float nSagY = 0.36 - 0.16 * (1.0 - nNormX * nNormX);
        float nPhase = p_phase * 6.2831853 + nIdx * 1.37;
        float nSwayX = sin(nPhase) * 0.032 * p_sway;
        float nLanY = nSagY - 0.26;
        float nEdgeT = clamp((nWorldCx - p_edgeX) / fadeW, 0.0, 1.0);
        float nVis = smoothstep(0.0, 1.0, pow(clamp(mix(nEdgeT, pxEdgeT, 0.5), 0.0, 1.0), 0.70 / soft + 0.30));
        float nFlick = 0.88 + 0.12 * sin(p_phase * 12.56637 + nIdx * 2.41);
        vec2 nLp = q - vec2(nWorldCx + nSwayX, nLanY);
        float nD = sdLanBox(nLp, vec2(p_lW, p_lW * 1.36), p_lW * 0.74);
        float nH = EDGE * 0.48 * clamp(p_glowAmt, 0.0, 2.2) * nVis * nFlick * halo(max(nD, 0.0), max(haloR, 0.08));
        softHalo = max(softHalo, nH);
      }
    }
    softHalo *= edgeGuard;
  }

  float solidCov = 0.0;
  vec3 inkedCol = c0;
  float fadeAlpha = EDGE > 0.2 ? vis : 1.0;

  if (vis >= 0.02 && (EDGE > 0.2 || edgeT >= 0.12)) {
    float flatShrink = EDGE <= 0.2 ? mix(0.28, 1.0, smoothstep(0.08, 0.92, edgeT)) : 1.0;
    vec2 lp = q - vec2(worldCx + swayX, lanternY);
    float lW = p_lW * flatShrink;
    float lH = lW * 1.36;

    // Short hanger thread up to the catenary cord.
    float stringTop = sagY - lanternY;
    float stringW = max(lW * 0.10, PIXEL * 0.48);
    float dString = sdLanBox(lp - vec2(0.0, 0.5 * (lH + stringTop)), vec2(stringW, max(0.02, 0.5 * (stringTop - lH))), stringW * 0.4);

    // Bold top & bottom lacquer wooden caps (secondary colour c1).
    float capW = lW * 0.78;
    float capH = max(lH * 0.20, PIXEL * 0.56);
    float dTopCap = sdLanBox(lp - vec2(0.0, lH + capH * 0.38), vec2(capW, capH), capH * 0.35);
    float dBotCap = sdLanBox(lp - vec2(0.0, -lH - capH * 0.38), vec2(capW, capH), capH * 0.35);
    float dCaps = min(dTopCap, dBotCap);

    // Plump ribbed paper lantern body (classic gently pinched lantern oval).
    float pinch = 1.0 - 0.12 * pow(clamp(abs(lp.y) / max(lH, 1e-4), 0.0, 1.0), 2.0);
    float dBody = sdLanBox(vec2(lp.x / max(pinch, 0.75), lp.y), vec2(lW, lH), lW * 0.74);

    // Graceful hanging silk tassel + knot bead below the bottom cap (accent colour c2).
    float tasselSway = sin(swayPhase - 0.55) * 0.025 * p_sway;
    float beadY = -lH - capH * 1.15;
    float dBead = length(lp - vec2(tasselSway * 0.4, beadY)) - max(lW * 0.22, PIXEL * 0.55);
    float tasselH = lH * 0.62;
    float tasselW = max(lW * 0.24, PIXEL * 0.58);
    vec2 tp = lp - vec2(tasselSway, beadY - tasselH * 0.55);
    float flare = 1.0 + 0.24 * clamp(-tp.y / max(tasselH, 1e-4), 0.0, 1.0);
    float dTasselBody = sdLanBox(tp, vec2(tasselW * flare, tasselH * 0.5), tasselW * 0.38);
    float dTassel = min(dBead, dTasselBody);

    float cullBlur = EDGE > 0.2 ? (1.0 - vis) * 0.15 * soft : 0.0;
    float bodyCov = fillw(dBody, max(lW * 0.85, 0.15) + cullBlur);
    float capCov = fillw(dCaps, 0.18 + cullBlur * 0.5);
    float strCov = fillw(dString, 0.12);
    float tasCov = fillw(dTassel, 0.18 + cullBlur * 0.5);

    float flicker = 0.88 + 0.12 * sin(p_phase * 12.56637 + idx * 2.41);
    float coreDist = length(lp * vec2(1.05, 0.72)) / max(lW, 1e-4);
    float coreGlow = clamp(1.0 - coreDist * 0.90, 0.0, 1.0);
    coreGlow = coreGlow * coreGlow * flicker;

    // Horizontal bamboo ribs + luminous centre waist glow in c2 (accent).
    float ribFreq = 3.0;
    float ribWave = abs(sin((lp.y / max(lH, 1e-4)) * 3.14159 * ribFreq));
    float ribLine = (1.0 - smoothstep(0.0, 0.22, ribWave)) * (1.0 - isPix * 0.5);
    float waistBand = 1.0 - smoothstep(lH * 0.24, lH * 0.54, abs(lp.y));

    // Paper body colour: c0 (primary) main body, c2 (accent) warm glowing heart, c1 (secondary) rich shaded edges & ribs.
    vec3 hiInner = mix(c2, vec3(1.0), 0.28 * (1.0 - p_lightBg) * vis);
    float sideShade = clamp(abs(lp.x / max(lW, 1e-4)), 0.0, 1.0);
    vec3 paperCol = mix(c0, c1, sideShade * sideShade * 0.62);
    paperCol = mix(paperCol, mix(c0, c2, 0.55), waistBand * 0.45 * vis);
    paperCol = mix(paperCol, hiInner, coreGlow * (0.72 + 0.18 * clamp(p_glowAmt, 0.0, 2.0)) * vis);
    paperCol = mix(paperCol, c1, ribLine * 0.48);

    // Dim the lit paper gently toward secondary shadow as it slips past the border.
    paperCol = mix(c1 * 0.80, paperCol, 0.30 + 0.70 * vis);

    vec3 col = c1;
    col = mix(col, c2, tasCov);
    col = mix(col, paperCol, bodyCov);
    col = mix(col, c1, capCov);

    solidCov = max(max(bodyCov, capCov), max(strCov, tasCov));
    float dSolid = min(min(dBody, dCaps), min(dString, dTassel));
    float inkD = dSolid * max(1.0, 0.14 / max(lW, 1e-4));
    inkedCol = inked(col, inkD);
  }

  vec3 finalCol = mix(mix(c0, c2, 0.38), inkedCol, clamp(solidCov, 0.0, 1.0));
  float outA = max(solidCov * fadeAlpha, softHalo);
  if (outA < 0.002) return vec4(0.0);
  return vec4(finalCol, clamp(outA, 0.0, 1.0));
}`,
});

/** Seamless overlapping lantern light pool behind the row that dissolves across the frustum band (clean crown arcs in flat themes). */
export const lanternHaloBand = defineShape({
  name: 'lantern-halo-band',
  about: 'Seamless overlapping lantern light halos that soften to nothing across the left frustum edge band.',
  params: {
    count: 5,
    slot: 0.52,
    lW: 0.19,
    spanHalf: 1.3,
    edgeX: -1.1,
    fadeW: 0.9,
    softness: 1,
    glowAmt: 1,
    slide: 0,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ratio = SIZE.x / max(SIZE.y, 1e-4);
  vec2 q = vec2(uv.x * ratio, uv.y);
  float isPix = step(0.001, PIXEL);

  float slot = max(p_slot, 0.10);
  float spanHalf = max(p_spanHalf, 0.25);
  float fadeW = max(p_fadeW, 0.12);
  float soft = max(p_softness, 0.2);
  float shiftedX = q.x - p_slide;
  float rawIdx = floor((shiftedX + spanHalf) / slot);
  float baseIdx = clamp(rawIdx, 0.0, max(p_count - 1.0, 0.0));
  float pxEdgeT = clamp((q.x - p_edgeX) / fadeW, 0.0, 1.0);
  float edgeGuard = (1.0 - smoothstep(0.76, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.74, 1.0, abs(uv.y)));

  if (EDGE > 0.2) {
    // Seamless 3-neighbour halo accumulation: zero vertical cell seams even at max lanternGlow.
    float radius = p_lW * (1.85 + 1.15 * clamp(p_glowAmt, 0.0, 2.2));
    float accA = 0.0;
    float accCore = 0.0;
    for (int o = -1; o <= 1; o++) {
      float nIdx = baseIdx + float(o);
      if (nIdx >= 0.0 && nIdx <= p_count - 0.5) {
        float nBaseCx = -spanHalf + (nIdx + 0.5) * slot;
        float nWorldCx = nBaseCx + p_slide;
        float nNormX = nBaseCx / max(spanHalf, 1e-4);
        float nSagY = 0.36 - 0.16 * (1.0 - nNormX * nNormX) - 0.26;
        float nEdgeT = clamp((nWorldCx - p_edgeX) / fadeW, 0.0, 1.0);
        float nVis = smoothstep(0.0, 1.0, pow(clamp(mix(nEdgeT, pxEdgeT, 0.62), 0.0, 1.0), 0.7 / soft + 0.3));
        float nFlick = 0.90 + 0.10 * sin(p_phase * 12.56637 + nIdx * 2.41);
        float nDist = length((q - vec2(nWorldCx, nSagY)) * vec2(0.95, 0.85));
        float pool = halo(nDist, max(radius, 0.14));
        float contrib = pool * nVis * nFlick;
        accA = max(accA, contrib);
        accCore = max(accCore, pool * pool * nVis);
      }
    }
    float strength = (0.38 + 0.24 * clamp(p_glowAmt, 0.0, 2.2)) * edgeGuard;
    float a = accA * strength;
    if (a < 0.002) return vec4(0.0);
    vec3 col = mix(c1, mix(c0, c2, 0.52 * accCore), clamp(accA * 1.15, 0.0, 1.0));
    return vec4(col, clamp(a, 0.0, 0.88));
  }

  // Flat themes (toon / pixel): crisp solid overhead crown-arc halo above each unculled lantern.
  float baseCx = -spanHalf + (baseIdx + 0.5) * slot;
  float worldCx = baseCx + p_slide;
  float normX = baseCx / max(spanHalf, 1e-4);
  float sagY = 0.36 - 0.16 * (1.0 - normX * normX) - 0.26;
  float centerEdgeT = clamp((worldCx - p_edgeX) / fadeW, 0.0, 1.0);
  if (centerEdgeT < 0.26) return vec4(0.0);

  vec2 lp = q - vec2(worldCx, sagY);
  float dist = length(lp * vec2(0.95, 0.85));
  float shrink = smoothstep(0.22, 0.92, centerEdgeT);
  float ringR = p_lW * (1.42 + 0.30 * clamp(p_glowAmt, 0.0, 2.0)) * shrink;
  float ringW = max(0.028 * (0.75 + 0.35 * clamp(p_glowAmt, 0.0, 2.0)), PIXEL * 0.6);
  float dRing = max(abs(dist - ringR) - ringW * 0.5, -lp.y - ringR * 0.38);
  float cov = fillw(dRing, 0.18) * step(0.18, shrink - isPix * 0.12);
  vec3 flatCol = mix(c2, c1, 0.30);
  float inkD = dRing * max(1.0, 0.12 / max(ringW, 1e-4));
  return vec4(inked(flatCol, inkD), cov);
}`,
});
