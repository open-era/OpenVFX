// Shapes for wind.paper-edge-flutter: a left-anchored paper sheet whose free right edge and stacked layers
// flutter and curl in the breeze, plus a held-edge pinch grip that morphs into a rolling cylinder drum.
import { defineShape } from '../core/define.ts';

/**
 * Held paper sheet with a clamped left edge and vigorously fluttering, curling free right edge.
 * Supports 1..4 stacked fluttering paper layers fanning out toward the free edge.
 * c0: front paper body (primary), c1: travelling wave crest & curled lip highlight (core),
 * c2: fold troughs, curled underside, and stacked behind-page edges (accent).
 */
export const flutteringPaper = defineShape({
  name: 'fluttering-paper',
  about: 'A held paper sheet anchored on its left edge whose free right edge and stacked pages flutter and curl in the wind.',
  params: {
    phase: 0,
    amp: 0.55,
    curl: 0.48,
    layers: 2,
    freq: 2,
    scale: 1,
    calm: 0,
    solid: 0,
  },
  thin: 'scale',
  glsl: `float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Evaluate one fluttering paper layer's signed distance and local sheet coordinates (s in 0..1, ty in -1..1).
vec4 evalPage(vec2 uv, float phase, float amp, float curl, float freq, float layerIdx, float calm, out float slopeOut) {
  float halfW = 0.68;
  float halfH = 0.54;
  float leftX = -0.70;
  float rightX = leftX + halfW * 2.0;

  // Approximate normalized distance along sheet from held left edge (0) to fluttering free edge (1).
  float sRaw = clamp((uv.x - leftX) / max(rightX - leftX, 0.01), 0.0, 1.0);
  float tyRaw = clamp(uv.y / halfH, -1.35, 1.35);

  // Behind pages fan subtly outward & downward only as s increases (pinned together at held left edge s = 0).
  float fan = smoothstep(0.05, 0.92, sRaw);
  float layerShiftX = layerIdx * 0.062 * fan;
  float layerShiftY = -layerIdx * 0.052 * fan;

  float calmMul = mix(1.0, 0.35, calm);
  float ph = (phase - layerIdx * 0.24) * 6.2831853;
  float waveK = 4.8 + 1.25 * freq;

  // Quadratic envelope: zero motion at held left edge (s = 0), vigorous flutter whip at free right edge (s = 1).
  float env = sRaw * sRaw;
  float wArg = sRaw * waveK - ph + tyRaw * (0.58 + 0.16 * layerIdx);
  float waveY = sin(wArg) * (0.19 * amp * calmMul) * env;
  // Secondary higher-harmonic edge snap right near the free lip.
  float lipWhip = sin(sRaw * (waveK * 1.85) - ph * 2.0 - tyRaw * 1.05) * (0.055 * amp * curl * calmMul) * pow(sRaw, 3.0);
  // Corner flare: top and bottom free corners lift and curl briskly out of phase.
  float cornerCurl = tyRaw * (0.04 + 0.105 * curl * calmMul) * pow(max(sRaw - 0.30, 0.0) / 0.70, 2.0) * (0.35 + 0.65 * sin(ph - tyRaw * 1.55));

  float totalY = waveY + lipWhip + cornerCurl + layerShiftY;

  // S-wave horizontal flex along the free right edge so the paper lip visibly ripples & curls in 3D instead of staying straight.
  float edgeSWave = sin(tyRaw * 2.4 - ph + layerIdx * 0.9) * (0.045 + 0.075 * curl) * amp * calmMul;
  float curlBack = ((0.03 + 0.075 * curl) * (0.5 + 0.5 * cos(ph + tyRaw * 1.7 + layerIdx * 0.8)) - edgeSWave) * smoothstep(0.42, 1.0, sRaw);
  float localRight = rightX + layerShiftX - curlBack;
  float localMidX = 0.5 * (leftX + localRight);
  float localHalfW = 0.5 * (localRight - leftX);

  vec2 p = vec2(uv.x - localMidX, uv.y - totalY);
  float d = sdRoundedBox(p, vec2(localHalfW, halfH), 0.022);

  // Slope of the flutter wave along x for realistic paper crest/trough lighting.
  float slope = cos(wArg) * env * amp * calmMul * (0.95 + 0.42 * curl);
  slopeOut = slope;

  float s = clamp((uv.x - leftX) / max(localRight - leftX, 0.01), 0.0, 1.0);
  float ty = clamp((uv.y - totalY) / halfH, -1.0, 1.0);
  return vec4(d, s, ty, curlBack);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.65 * PIXEL : 0.9 * px;
  float sc = clamp(p_scale, 0.0, 1.15);
  if (sc < 0.08) return vec4(c0, 0.0);

  // Scale uv around the held left anchor so closing shrinks cleanly back toward the grip with zero pop.
  vec2 anchor = vec2(-0.70, 0.0);
  vec2 suv = (uv - anchor) / max(sc, 0.05) + anchor;

  int nLayers = int(clamp(floor(p_layers + 0.5), 1.0, 4.0));
  float softOnly = step(0.2, EDGE);
  float flatMode = step(0.5, p_solid);

  vec3 col = c0;
  float cov = 0.0;
  float minD = 10.0;

  // Composite back-to-front so front sheet (i = 0) crisply overlaps behind fluttering pages (i = 1..3).
  // No break/continue so derivatives stay valid across all pixels on Windows GPUs.
  for (int stepIdx = 0; stepIdx < 4; stepIdx++) {
    int i = 3 - stepIdx;
    float fi = float(i);
    float activeLayer = step(fi, float(nLayers) - 0.5);

    float slope = 0.0;
    vec4 res = evalPage(suv, p_phase, p_amp, p_curl, p_freq, fi, p_calm, slope);
    float d = res.x;
    float s = res.y;
    float ty = res.z;
    minD = min(minD, mix(10.0, d, activeLayer));

    float pageCov = fillw(d, 0.42) * step(cut, sc * 0.5) * activeLayer;
    if (pageCov > 0.001) {
      // Base sheet colour: front sheet is bright c0 (primary), stacked back pages alternate crisp c2/c0 contrast so every fluttering paper edge separates cleanly!
      vec3 baseCol = i == 0
        ? c0
        : (i == 1 ? mix(c2, c0, 0.28) : (i == 2 ? mix(c0, c2, 0.42) : c2));

      // Travelling wave-crest highlight (c1 core) & wave-trough shadow (c2 accent).
      float crest = smoothstep(0.06, 0.55, slope);
      float trough = (1.0 - smoothstep(-0.52, -0.04, slope));

      // Curled free-edge lip catchlight & crease band near s -> 1.
      float lipBand = smoothstep(0.76, 0.96, s);
      float creaseLine = exp(-pow(abs((s - (0.86 - 0.06 * p_curl)) * 18.0), 2.0)) * (0.45 + 0.55 * p_curl);

      vec3 pCol = mix(baseCol, c2, trough * (i == 0 ? 0.62 : 0.52));
      pCol = mix(pCol, c1, clamp(crest * (i == 0 ? 0.68 : 0.30) + creaseLine * (i == 0 ? 0.60 : 0.25), 0.0, 1.0));

      // Subtle ruled paper lines on the front sheet only so it reads unmistakably as a sheet of paper.
      if (i == 0) {
        float marginX = step(0.12, s) * step(s, 0.90);
        float marginY = step(abs(ty), 0.76);
        float lineWave = abs(fract(ty * 2.5 + 0.5) - 0.5);
        float lineW = max(0.055, px * 3.5);
        float ruleMask = (1.0 - smoothstep(lineW * 0.4, lineW, lineWave)) * marginX * marginY;
        // Subtle left-margin crease line where the paper is held.
        float holdCrease = (1.0 - smoothstep(0.015, 0.045, abs(s - 0.09))) * step(abs(ty), 0.92);
        pCol = mix(pCol, c2, clamp(ruleMask * (flatMode > 0.5 ? 0.38 : 0.32) + holdCrease * 0.48, 0.0, 0.75));
        // Bright crisp edge rim right on the fluttering lip.
        pCol = mix(pCol, c1, lipBand * smoothstep(0.88, 0.99, s) * 0.50);
      } else {
        // Crisp rim contrast on behind fluttering edges without blooming them into the front page.
        float rim = smoothstep(0.90, 0.99, s);
        pCol = mix(pCol, c1, rim * 0.42);
      }

      pCol = inked(pCol, d);

      // Premultiplied-style over compositing into straight alpha accumulator.
      float outA = pageCov + cov * (1.0 - pageCov);
      col = (pCol * pageCov + col * cov * (1.0 - pageCov)) / max(outA, 0.0001);
      cov = outA;
    }
  }

  float edgeFade = 1.0 - smoothstep(0.88, 1.0, max(abs(uv.x), abs(uv.y)));
  float haloCov = softOnly * EDGE * 0.32 * halo(max(minD, 0.0), 0.13) * edgeFade * step(0.12, sc);
  float finalCov = max(cov, haloCov);
  vec3 finalRgb = mix(c1, col, clamp(cov / max(finalCov, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, finalCov);
}`,
});

/**
 * Left-edge holder: at small `roller` values, draws a slim held-edge pinch grip / clip clamping the paper;
 * at larger `roller` values, morphs smoothly into a full 3D rolling cylinder drum with rotating wrap seams
 * and spindle hubs.
 * c0: holder/cylinder body (secondary), c1: grip ribs, rotating wrap bands & end caps (accent),
 * c2: curved cylindrical specular highlight (core).
 */
export const paperHolder = defineShape({
  name: 'paper-holder',
  about: 'A held-edge pinch clamp that expands into a spinning cylindrical paper roller with rotating wrap bands.',
  params: {
    roller: 0.16,
    spin: 0,
    spinVis: 0.25,
    height: 0.72,
    scale: 1,
    solid: 0,
  },
  thin: 'scale',
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float cut = PIXEL > 0.0 ? 0.65 * PIXEL : 0.9 * px;
  float sc = clamp(p_scale, 0.0, 1.15);
  if (sc < 0.08) return vec4(c0, 0.0);

  vec2 suv = uv / max(sc, 0.05);
  float rMode = smoothstep(0.24, 0.48, p_roller);
  float h = clamp(p_height, 0.4, 0.84);

  // Cylinder/grip body half-width inside quad: slim vertical bar in grip mode, wide drum in rolling-cylinder mode.
  float bodyW = mix(0.28, 0.62, rMode);
  float endR = mix(0.08, 0.14, rMode);
  float dBody = sdRoundBox(suv, vec2(bodyW, h), endR);

  // Grip mode: sleek tapered thumb-pinch clamp pads reaching rightward onto the paper margin.
  float gripMask = 1.0 - rMode;
  float dTab = 10.0;
  if (gripMask > 0.02) {
    vec2 tp = vec2(suv.x - (bodyW * 0.72 + 0.14 * gripMask), abs(suv.y) - h * 0.44);
    dTab = sdRoundBox(tp, vec2(0.22 * gripMask, 0.13 * gripMask + 0.028), 0.075 * gripMask);
  }

  // Rolling cylinder mode: top & bottom curved spindle hubs and rim caps.
  float dHub = 10.0;
  if (rMode > 0.02) {
    vec2 hp = vec2(suv.x, abs(suv.y) - (h + 0.08 * rMode));
    dHub = sdRoundBox(hp, vec2(bodyW * 0.34, 0.075 * rMode + 0.015), 0.03);
  }

  float dAll = min(dBody, min(dTab, dHub));
  float bodyCov = fillw(dBody, 0.44) * step(cut, bodyW * sc);
  float extraD = min(dTab, dHub);
  float extraCov = fillw(extraD, 0.36) * step(cut, 0.12 * sc);
  float solidCov = max(bodyCov, extraCov);

  // 3D cylindrical normal across x for curved specular sheen and true cylindrical rolling wraps!
  float xn = clamp(suv.x / max(bodyW, 0.05), -1.0, 1.0);
  float yn = clamp(suv.y / max(h, 0.05), -1.0, 1.0);

  // Specular highlight stripe on light-facing side of cylinder/grip.
  float spec = exp(-pow(abs((xn + 0.28) * 2.8), 2.0));
  // Far-side shading falloff.
  float shade = smoothstep(-0.05, 0.92, xn);

  // True cylindrical rolling wrap bands: angle around cylinder surface = asin(xn) / PI.
  // Two crisp staggered wrap seams roll around the curved drum surface as p_spin advances.
  float cylAngle = asin(clamp(xn, -0.995, 0.995)) / 3.14159265;
  float wrapPhase = fract(cylAngle * 1.5 - p_spin + yn * 0.18 * rMode);
  float wrapDist = abs(wrapPhase - 0.5);
  float wrapPhase2 = fract(cylAngle * 1.5 - p_spin + yn * 0.18 * rMode + 0.33);
  float wrapDist2 = abs(wrapPhase2 - 0.5);
  float bandStrength = clamp(0.22 + 0.78 * rMode, 0.0, 1.0) * clamp(p_spinVis, 0.15, 1.0);
  float wrapBand = max((1.0 - smoothstep(0.02, 0.10, wrapDist)), (1.0 - smoothstep(0.015, 0.06, wrapDist2)) * 0.6) * bandStrength;

  // Fine grip ribs when in pinch-grip mode.
  float ribDist = abs(fract(yn * 5.0 + 0.5) - 0.5);
  float gripRib = (1.0 - smoothstep(0.04, 0.18, ribDist)) * (1.0 - rMode) * step(abs(yn), 0.78) * 0.45;

  // Cylinder top/bottom end-cap rim arcs in rolling cylinder mode.
  float capRim = smoothstep(0.76, 0.93, abs(yn)) * rMode * 0.65;

  vec3 bodyCol = mix(c0, c1, clamp(wrapBand * 0.85 + gripRib + capRim + shade * 0.28, 0.0, 1.0));
  bodyCol = mix(bodyCol, c2, spec * (EDGE < 0.2 ? 0.68 : 0.88));
  bodyCol = inked(bodyCol, dBody);

  // Extra parts (pinch tabs or spindle hubs) highlighted in c1 (accent) + c2 (core) bevel.
  vec3 extraCol = mix(c1, c2, smoothstep(-0.6, 0.6, -xn) * 0.42);
  extraCol = inked(extraCol, extraD);

  float pickExtra = step(extraD, dBody) * extraCov;
  vec3 solidRgb = mix(bodyCol, extraCol, pickExtra);

  float softOnly = step(0.2, EDGE);
  float edgeFade = 1.0 - smoothstep(0.88, 1.0, max(abs(uv.x), abs(uv.y)));
  float haloCov = softOnly * EDGE * 0.34 * halo(max(dAll, 0.0), 0.13) * edgeFade * step(0.12, sc);
  float cover = max(solidCov, haloCov);
  vec3 rgb = mix(c2, solidRgb, clamp(solidCov / max(cover, 0.0001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
