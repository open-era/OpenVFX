import { defineShape } from '../core/index.ts';

// Shape parameters shared by the sheet, the weave, the sliding light and its glints, so every layer reads the same
// cloth and the same band position.
const params = {
  cords: 9, folds: 2.4, weave: 8, band: 0.42, slant: 0.32, fray: 0.25, sweep: 0, sparkle: 0.55, phase: 0, off: 0,
};

// The hanging sheet silhouette (with a frayed or torn hem), its fold shading, the plain weave grid and the
// travelling sunlight band, shared by every layer.
const cloth = `
  float W = 0.74;
  float hemWave = 0.03 * cos(uv.x * (1.6 + p_folds) * 2.1 + 0.6);
  float ragA = vnoise(vec2(uv.x * 6.5 + 1.3, 1.7));
  float ragB = vnoise(vec2(uv.x * 19.0 + 2.9, 4.7));
  float ragC = vnoise(vec2(uv.x * 43.0 + 0.4, 8.2));
  float tearUp = smoothstep(0.56, 0.82, vnoise(vec2(uv.x * 3.4 + 2.1, 7.3)));
  float tatter = smoothstep(0.55, 0.80, vnoise(vec2(uv.x * 2.6 + 5.3, 3.8)));
  float bottom = -0.74 + hemWave
    + p_fray * (0.13 * (ragA - 0.5) + 0.07 * (ragB - 0.5) + 0.03 * (ragC - 0.5) + 0.18 * tearUp - 0.12 * tatter);
  float sideWave = 0.02 * cos(uv.y * 2.4 + 0.5) * min(1.0, p_folds * 0.35);
  float sideL = p_fray * (0.085 * vnoise(vec2(uv.y * 5.7 + 1.7, 2.4)) + 0.045 * vnoise(vec2(uv.y * 16.0 + 3.1, 8.1)) - 0.04);
  float sideR = p_fray * (0.085 * vnoise(vec2(uv.y * 5.7 + 6.4, 5.2)) + 0.045 * vnoise(vec2(uv.y * 16.0 + 7.7, 1.9)) - 0.04);
  float left = -W + sideWave + sideL;
  float right = W - sideWave - sideR;
  float d = max(max(uv.x - right, left - uv.x), max(uv.y - 0.88, bottom - uv.y));
  float holeAmt = smoothstep(0.5, 0.95, p_fray);
  float holeN = 0.62 * vnoise(vec2(uv.x * 4.2 + 3.3, uv.y * 4.2 + 1.9))
    + 0.38 * vnoise(vec2(uv.x * 11.0 + 7.0, uv.y * 11.0 + 4.0));
  float hd = (holeN - 0.70) * 2.4 * holeAmt - (1.0 - holeAmt) * 1.5;
  d = max(d, hd);
  float inside = -d;
  float hasWeave = step(0.5, p_cords);

  float foldArg = uv.x * p_folds * 3.0 + 0.35 * sin(uv.y * 2.2 + 0.7) + p_phase;
  float fold = 0.5 + 0.5 * cos(foldArg);
  float foldCrest = smoothstep(0.82, 0.98, fold);
  float foldValley = 1.0 - smoothstep(0.05, 0.32, fold);

  float cordsN = max(2.0, floor(max(p_cords, 2.0) + 0.5));
  float rowsN = max(2.0, floor(p_weave + 0.5));
  float swayAmt = 0.075 * clamp(p_folds / 4.0, 0.15, 1.0);
  float sway = swayAmt * sin(uv.y * (2.0 + p_folds * 1.1) + p_phase);
  float ux = (uv.x + sway + W) / (2.0 * W) * cordsN + p_off;
  float ci = floor(ux);
  float cf = ux - ci;
  float wy = (uv.y + 0.76) / 1.60 * rowsN + p_off * 2.7;
  float wr = floor(wy);
  float rf = wy - wr;
  float gx = (uv.x + W) / (2.0 * W) * 9.0 + p_off;
  float gy = (uv.y + 0.76) / 1.60 * 8.0 + p_off * 2.7;
  float warpTop = step(0.5, mod(ci + wr, 2.0));
  float hWarp = sin(cf * 3.14159);
  float hWeft = sin(rf * 3.14159);
  float weftBand = 1.0 - smoothstep(0.24, 0.36, abs(rf - 0.5));
  float isWeft = warpTop * weftBand;
  float underBand = (1.0 - warpTop) * weftBand;
  float surfH = mix(hWarp, hWeft, isWeft) * (1.0 - 0.25 * underBand);

  float bc = uv.x + p_slant * (uv.y - 0.02) - p_sweep;
  float bd = abs(bc) / max(p_band, 0.02);
`;

export const hangingSheet = defineShape({
  name: 'sunlit-hanging-sheet',
  about: 'A hanging sheet or sheet of torn paper, shaded in soft folds and creases.',
  params,
  glsl: `vec4 shape(vec2 uv) {
  ${cloth}
  float cov = fillw(d, 0.14);
  if (cov <= 0.0) return vec4(c0, 0.0);
  vec3 col = mix(c0, c1, fold * 0.85 + 0.08);
  col = mix(col, c2, 0.55 * foldCrest);
  col = mix(col, c0 * 0.78, 0.55 * foldValley);
  if (EDGE < 0.2) {
    col = mix(c0, c1, step(0.55, fold));
    col = mix(col, c2, step(0.88, fold) * step(0.10, inside));
    col = mix(col, c0 * 0.72, step(fold, 0.24));
  } else {
    col *= 0.88 + 0.12 * smoothstep(0.0, 0.12, inside);
  }
  return vec4(inked(col, d), cov);
}`,
});

export const wovenCords = defineShape({
  name: 'sunlit-woven-cords',
  about: 'Raised warp cords and weft threads woven over the hanging sheet.',
  params,
  glsl: `vec4 shape(vec2 uv) {
  ${cloth}
  if (hasWeave < 0.5) return vec4(c0, 0.0);
  float sil = fillw(d, 0.14);
  if (sil <= 0.0) return vec4(c0, 0.0);
  if (EDGE < 0.2) {
    float cov = step(0.40, surfH) * sil;
    if (cov <= 0.0) return vec4(c0, 0.0);
    vec3 col = mix(c1, c0, step(0.55, hWarp));
    col = mix(col, c2, step(0.5, isWeft));
    col *= 0.76 + 0.24 * step(0.45, fold);
    return vec4(inked(col, d), cov);
  }
  float cov = smoothstep(0.16, 0.58, surfH);
  vec3 warpCol = mix(c1, c0, smoothstep(0.10, 0.95, hWarp));
  vec3 weftCol = mix(c1, c2, smoothstep(0.15, 0.92, hWeft));
  vec3 col = mix(warpCol, weftCol, isWeft);
  col = mix(col, c0, 0.30 * smoothstep(0.86, 1.0, hWarp) * (1.0 - isWeft));
  col *= 0.74 + 0.26 * fold;
  return vec4(col, sil * cov);
}`,
});

export const sunSweep = defineShape({
  name: 'sunlit-sweep',
  about: 'A diagonal band of sunlight sliding across the sheet and lighting its raised threads.',
  params,
  glsl: `vec4 shape(vec2 uv) {
  ${cloth}
  float sil = fillw(d, 0.14);
  if (sil <= 0.0) return vec4(c0, 0.0);
  float plain = 1.0 - hasWeave;
  float foldSurf = 0.5 + 0.5 * fold;
  float surfUse = mix(surfH, foldSurf, plain);
  if (EDGE < 0.2) {
    float inBand = 1.0 - step(0.86, bd);
    if (inBand <= 0.0) return vec4(c0, 0.0);
    float coreBand = 1.0 - step(0.46, bd);
    float crest = step(0.66, surfUse);
    float groove = 1.0 - step(0.34, surfUse);
    vec3 plainCol = mix(c0, c1, step(0.5, fold));
    vec3 weaveCol = mix(c0, c0 * 0.62, groove);
    weaveCol = mix(weaveCol, mix(c1, c2, coreBand), crest * mix(0.5, 1.0, coreBand));
    vec3 col = mix(weaveCol, plainCol, plain);
    col = mix(col, c2, plain * coreBand * step(0.70, surfUse));
    col *= 0.82 + 0.18 * step(0.45, fold);
    return vec4(col, sil * inBand);
  }
  float bandA = 1.0 - smoothstep(0.32, 1.0, bd);
  if (bandA <= 0.0) return vec4(c0, 0.0);
  float coreA = 1.0 - smoothstep(0.0, 0.62, bd);
  float sheen = mix(0.32, 1.0, smoothstep(0.12, 0.78, surfUse));
  vec3 warpCol = mix(c0 * 0.72, c0, smoothstep(0.10, 0.95, hWarp));
  vec3 weftCol = mix(c0 * 0.86, c1, smoothstep(0.15, 0.92, hWeft));
  vec3 weaveCol = mix(warpCol, weftCol, isWeft);
  vec3 plainCol = mix(c0 * 0.78, c1, smoothstep(0.2, 0.95, fold));
  vec3 col = mix(weaveCol, plainCol, plain);
  col *= 0.82 + 0.18 * fold;
  col = mix(col, c2, 0.55 * coreA * smoothstep(0.74, 1.0, surfUse));
  return vec4(col, sil * bandA * sheen);
}`,
});

export const sunGlints = defineShape({
  name: 'sunlit-glints',
  about: 'Small star glints at weave crossings caught inside the sliding sunlight band.',
  params,
  glsl: `vec4 shape(vec2 uv) {
  ${cloth}
  float sil = fillw(d, 0.14);
  if (sil <= 0.0) return vec4(c0, 0.0);
  float gpx = mix(gx, ux, hasWeave);
  float gpy = mix(gy, wy, hasWeave);
  float gc = floor(gpx), gcf = gpx - gc;
  float gr = floor(gpy), grf = gpy - gr;
  vec2 cc = vec2(gcf - 0.5, grf - 0.5);
  float cellH = hash21(vec2(gc + 1.3, gr + 4.7));
  float cellH2 = hash21(vec2(gc + 8.1, gr + 2.3));
  float pick = step(1.0 - p_sparkle, cellH2);
  float rad = (0.13 + 0.11 * cellH) * pick;
  float ray = min(rad * 2.0, 0.44);
  float dia = fillw(abs(cc.x) + abs(cc.y) - rad, 0.20);
  float rayA = fillw(abs(cc.x) - 0.046, 0.16) * fillw(abs(cc.y) - ray, 0.32);
  float rayB = fillw(abs(cc.y) - 0.046, 0.16) * fillw(abs(cc.x) - ray, 0.32);
  float spark = max(dia, max(rayA, rayB)) * pick;
  if (spark <= 0.0) return vec4(c0, 0.0);
  if (EDGE < 0.2) {
    float inBand = 1.0 - step(0.92, bd);
    float cov = step(0.5, spark) * inBand;
    if (cov <= 0.0) return vec4(c0, 0.0);
    float hot = step(length(cc), rad * 0.55);
    vec3 col = mix(c1, c0, hot);
    return vec4(col, sil * cov);
  }
  float bandA = 1.0 - smoothstep(0.34, 1.0, bd);
  if (bandA <= 0.0) return vec4(c0, 0.0);
  float tw = 0.66 + 0.34 * sin(U * 19.0 + cellH * 6.2832 + p_phase);
  float cov = spark * bandA * tw;
  vec3 col = mix(c1, c0, clamp(spark, 0.0, 1.0));
  col = mix(col, c2, 0.22 * (1.0 - smoothstep(0.0, max(rad, 0.01), length(cc))));
  return vec4(col, sil * cov);
}`,
});

export const sunRim = defineShape({
  name: 'sunlit-rim',
  about: 'The bright edge of the sheet or its torn hem where the sliding sun catches it.',
  params,
  glsl: `vec4 shape(vec2 uv) {
  ${cloth}
  if (inside <= 0.0) return vec4(c0, 0.0);
  float sil = fillw(d, 0.14);
  if (EDGE < 0.2) {
    float inBand = 1.0 - step(0.94, bd);
    float cov = (1.0 - step(0.052, inside)) * inBand;
    if (cov <= 0.0) return vec4(c0, 0.0);
    float core = 1.0 - step(0.50, bd);
    vec3 col = mix(c0, c1, core);
    return vec4(col, sil * cov);
  }
  float bandA = 1.0 - smoothstep(0.30, 1.0, bd);
  if (bandA <= 0.0) return vec4(c0, 0.0);
  float coreA = 1.0 - smoothstep(0.0, 0.60, bd);
  float rim = 1.0 - smoothstep(0.0, 0.075, inside);
  vec3 col = mix(c0, c1, 0.85 * coreA);
  return vec4(col, sil * rim * bandA);
}`,
});
