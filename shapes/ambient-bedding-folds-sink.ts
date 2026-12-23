// Shapes for ambient.bedding-folds-sink: a draped, folded duvet/bedsheet with a turned-back top cuff whose layered
// cloth folds slowly sag and sink downward into a deep central hollow, paired with catenary fold-ridge highlights
// and inward-settling depression contours.
import { defineShape } from '../core/define.ts';

/**
 * A plush quilted duvet/bedsheet with a classic turned-back upper sheet cuff and layered catenary cloth folds that
 * visibly sag downward in the centre as unseen weight slowly sinks into the mattress.
 * Shaded from a smooth cloth-drape heightfield into c0 (primary), c1 (core highlights) and c2 (secondary valleys).
 */
export const beddingSheet = defineShape({
  name: 'bedding-sheet',
  about:
    'A draped duvet with a folded top cuff and soft catenary cloth folds whose centre visibly sags and sinks downward over time.',
  params: {
    /** Progress of the slow sinking motion 0..1. */
    sink: 0.5,
    /** Depth of the central sag and fold troughs (0.35..1.8). */
    depth: 1.0,
    /** Number of draped cloth folds gathering across the sinking hollow (3..10). */
    wrinkles: 6.0,
    /** Contrast multiplier for lit fold crests and shadowed crease valleys (0.35..1.85). */
    shading: 1.0,
    /** Per-play phase offset for asymmetric natural fabric drape (0..1). */
    phase: 0.0,
    /** Slight per-play horizontal offset of the sinking hollow (-0.15..0.15). */
    offsetX: 0.0,
    /** Horizontal envelope scale 0..1.1. */
    scaleX: 1.0,
    /** Vertical envelope scale 0..1.1 (collapses smoothly as folds settle flat). */
    scaleY: 1.0,
    /** 1 for flat themes (fx.look.solid > 0), 0 for soft-light themes. */
    solid: 0,
    /** 1 on light soft backdrops so dark core stays crisp and cloth stays rich. */
    onLight: 0,
  },
  glsl: `float sdRoundRectBed(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

float bedClothHeight(vec2 q, float sink, float depth, float freq, float ph, float ox) {
  // Asymmetric slight offset so the bedding folds feel naturally lived-in, not mechanical.
  vec2 c = vec2(q.x - ox, (q.y + 0.07 * sink) * 1.48);
  float r2 = dot(c, c);
  float r = sqrt(r2 + 0.0004);

  // 1. Deep, plush central weight bowl sinking slowly downward into the mattress.
  float bowl = -sink * depth * 0.86 * exp(-r2 * 2.45);

  // 2. Soft displaced duvet rim swelling gently up on the left, right, and upper edges.
  float rimD = r - 0.62;
  float rim = sink * depth * 0.16 * exp(-rimD * rimD * 10.0);

  // 3. Flowing horizontal catenary cloth folds that bow downward into the sinking centre!
  float catenary = q.y + 0.24 * sink * depth * exp(-q.x * q.x * 2.6);
  float waveFreq = 7.5 + freq * 1.65;
  float catFolds = sin(catenary * waveFreq + 0.65 * sin(q.x * 3.4 + ph) - sink * 1.8) * (0.06 + 0.14 * sink * depth);

  // 4. Soft diagonal gather pleats pulling lazily from the upper-left and upper-right corners toward the hollow.
  float diagA = (q.x * 0.72 + q.y * 0.68);
  float diagB = (-q.x * 0.72 + q.y * 0.68);
  float cornerEnv = smoothstep(0.14, 0.45, r) * (1.0 - smoothstep(0.68, 1.05, r));
  float cornerGather = (sin(diagA * (5.0 + freq * 0.9) + ph) + sin(diagB * (4.5 + freq * 0.8) - ph * 0.7)) * 0.075 * sink * depth * cornerEnv;

  return bowl + rim + catFolds + cornerGather;
}

vec4 shape(vec2 uv) {
  float sx = clamp(p_scaleX, 0.0, 1.15);
  float sy = clamp(p_scaleY, 0.0, 1.15);
  if (sx < 0.01 || sy < 0.01) return vec4(0.0);
  vec2 p = vec2(uv.x / sx, uv.y / sy);

  float sink = clamp(p_sink, 0.0, 1.0);
  float depth = clamp(p_depth, 0.35, 1.8);
  float freq = clamp(floor(p_wrinkles + 0.5), 3.0, 10.0);
  float shade = clamp(p_shading, 0.35, 1.85);
  float ph = p_phase * 6.2831853;

  // Real physical fabric sag: the upper & middle silhouette visibly dips downward in a catenary curve as it sinks,
  // while the left/right edges draw softly inward!
  float ox = clamp(p_offsetX, -0.18, 0.18);
  float dx = p.x - ox;
  float centerWeight = exp(-dx * dx * 2.75);
  float sagDip = sink * depth * 0.22 * centerWeight * smoothstep(-0.55, 0.38, p.y);
  float sidePull = 1.0 + sink * depth * 0.07 * smoothstep(-0.4, 0.35, p.y);
  vec2 q = vec2(p.x * sidePull, p.y + sagDip);

  // Softly pleated lower overhang hem along the bottom of the duvet.
  float hemRipple = cos(q.x * (4.0 + freq * 0.85) + ph * 0.5) * 0.022 * (0.45 + 0.55 * sink);
  vec2 qBody = vec2(q.x, q.y - 0.02 + hemRipple * (1.0 - smoothstep(-0.45, 0.15, q.y)));

  float dDuvet = sdRoundRectBed(qBody, vec2(0.80, 0.46), 0.14);
  // Soft mattress/blanket overhang drape tucked along the lower edge.
  float dDrape = sdRoundRectBed(qBody - vec2(0.0, -0.10), vec2(0.78, 0.40), 0.15);
  float dBody = min(dDuvet, dDrape);
  float cov = fillw(dBody, 0.28);

  // Turned-back top duvet cuff: a classic folded sheet lip curving across the top that dips with the sinking centre!
  float cuffLine = q.y - (0.24 - 0.05 * cos(q.x * 3.1 + ph * 0.3) - 0.045 * sink * centerWeight);
  float inCuff = smoothstep(-0.02, 0.025, cuffLine) * step(dDuvet, 0.0);
  float cuffShadow = (1.0 - smoothstep(0.0, 0.10, abs(cuffLine + 0.035))) * step(cuffLine, 0.0) * step(dDuvet, 0.0);

  // Cloth drape heightfield and slope shading.
  float eps = 0.024;
  float h0 = bedClothHeight(qBody, sink, depth, freq, ph, ox);
  float hx = bedClothHeight(qBody + vec2(eps, 0.0), sink, depth, freq, ph, ox) - h0;
  float hy = bedClothHeight(qBody + vec2(0.0, eps), sink, depth, freq, ph, ox) - h0;
  vec3 nrm = normalize(vec3(-hx * 3.6, -hy * 4.0, 0.24));
  vec3 lightDir = normalize(vec3(-0.32, 0.78, 0.54));
  float ndl = dot(nrm, lightDir);

  float weave = 0.94 + 0.06 * vnoise(qBody * 18.0);
  float inDrape = step(0.0, dDuvet) * step(dDrape, 0.0);

  // Deep bowl darkness + fold valley troughs vs sunlit upper fold crests.
  float bowlDip = clamp(-h0 * 1.35, 0.0, 1.0);
  float valley = clamp((bowlDip * 0.85 + max(0.0, 0.56 - ndl) * 1.25 + cuffShadow * 0.45) * (0.62 + 0.38 * shade), 0.0, 1.0);
  float ridge = clamp((max(0.0, ndl - 0.62) * 2.1 + max(0.0, h0) * 1.1) * (0.58 + 0.42 * shade), 0.0, 1.0);

  if (p_solid > 0.5) {
    if (cov < 0.002) return vec4(0.0);
    // Clean, bold 3-tone anime/pixel cloth shading: rich fold bands with zero messy noise.
    float deepBand = step(0.42, valley);
    float hiBand = step(0.32, ridge) * (1.0 - deepBand);
    vec3 col = mix(c0, c2, clamp(deepBand * 0.82 + inDrape * 0.65, 0.0, 0.92));
    // Turned-back top sheet cuff reads slightly brighter so the bedding silhouette is unmistakable.
    col = mix(col, c1, clamp(hiBand * 0.58 + inCuff * 0.36, 0.0, 0.82));
    float dCuffEdge = abs(cuffLine) + step(0.0, dDuvet);
    float dDrapeEdge = abs(dDuvet);
    float dInk = min(dBody, min(dCuffEdge + 0.008, dDrapeEdge + 0.012));
    return vec4(inked(col, dInk), cov);
  }

  float quadGuard = (1.0 - smoothstep(0.84, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));
  float aura = EDGE * 0.22 * halo(max(dBody, 0.0), 0.13) * quadGuard;
  float alpha = clamp(max(cov * 0.95, aura), 0.0, 1.0);

  vec3 cloth = mix(c0, c2, clamp(valley * 0.88 + inDrape * 0.58, 0.0, 0.95)) * weave;
  float hiWeight = mix(0.74, 0.34, step(0.5, p_onLight));
  cloth = mix(cloth, c1, clamp(ridge * hiWeight + inCuff * 0.28 * hiWeight, 0.0, 0.86));
  vec3 col = mix(mix(c0, c2, 0.48), cloth, clamp(cov / max(alpha, 0.001), 0.0, 1.0));
  return vec4(col, alpha);
}`,
});

/**
 * Flowing catenary cloth-fold highlights, tucked cuff trim, and deepening hollow crease arcs that bow downward as
 * the bedding sinks. Painted in c0 (accent), c1 (core), c2 (secondary) so accent holds a rich share and the sinking
 * folds read clearly even when the bedding object itself is switched off.
 */
export const beddingCreases = defineShape({
  name: 'bedding-creases',
  about:
    'Flowing catenary cloth-fold highlights, deepening depression crease arcs and folded cuff piping bowing downward as bedding sinks.',
  params: {
    /** Progress of the slow sinking motion 0..1. */
    sink: 0.5,
    /** Depth of the sinking hollow (0.35..1.8). */
    depth: 1.0,
    /** Number of draped fold ridges across the blanket (3..10). */
    wrinkles: 6.0,
    /** Width multiplier for the fold highlight ribbons (0.45..1.75). */
    width: 1.0,
    /** Contrast / brightness multiplier (0.35..1.85). */
    shading: 1.0,
    /** Per-play phase offset synced to beddingSheet (0..1). */
    phase: 0.0,
    /** Horizontal hollow offset synced to beddingSheet (-0.15..0.15). */
    offsetX: 0.0,
    /** Horizontal envelope scale 0..1.1. */
    scaleX: 1.0,
    /** Vertical envelope scale 0..1.1. */
    scaleY: 1.0,
    /** 1 for flat themes, 0 for soft-light themes. */
    solid: 0,
    /** 1 on light soft backdrops so dark core stays crisp. */
    onLight: 0,
  },
  glsl: `float sdRoundRectCrease(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float sx = clamp(p_scaleX, 0.0, 1.15);
  float sy = clamp(p_scaleY, 0.0, 1.15);
  if (sx < 0.01 || sy < 0.01) return vec4(0.0);
  vec2 p = vec2(uv.x / sx, uv.y / sy);

  float sink = clamp(p_sink, 0.0, 1.0);
  float depth = clamp(p_depth, 0.35, 1.8);
  float freq = clamp(floor(p_wrinkles + 0.5), 3.0, 10.0);
  float wMul = clamp(p_width, 0.45, 1.75);
  float shade = clamp(p_shading, 0.35, 1.85);
  float ph = p_phase * 6.2831853;

  float ox = clamp(p_offsetX, -0.18, 0.18);
  float dx = p.x - ox;
  float centerWeight = exp(-dx * dx * 2.75);
  float sagDip = sink * depth * 0.22 * centerWeight * smoothstep(-0.55, 0.38, p.y);
  float sidePull = 1.0 + sink * depth * 0.07 * smoothstep(-0.4, 0.35, p.y);
  vec2 q = vec2(p.x * sidePull, p.y + sagDip);

  float dClip = sdRoundRectCrease(vec2(q.x, q.y - 0.02), vec2(0.76, 0.43), 0.13);

  // 1. Turned-back upper duvet cuff accent piping curving gracefully downward into the sinking dip.
  float cuffY = q.y - (0.24 - 0.05 * cos(q.x * 3.1 + ph * 0.3) - 0.045 * sink * centerWeight);
  float cuffW = max(0.036 * (0.7 + 0.3 * wMul), 0.9 * PIXEL);
  float dCuff = max(abs(cuffY) - cuffW, dClip + 0.02);

  // 2. Layered catenary cloth-fold arcs bowing downward across the duvet body as the centre sinks.
  float qdx = q.x - ox;
  float bow = 0.27 * sink * depth * exp(-qdx * qdx * 2.45);
  float foldY = q.y + bow + 0.035 * sin(q.x * 3.4 + ph);
  float bandSpacing = mix(0.24, 0.13, clamp((freq - 3.0) / 7.0, 0.0, 1.0));
  float foldPhase = (foldY + 0.16 - 0.07 * sink) / bandSpacing;
  float foldDist = abs(fract(foldPhase) - 0.5) * bandSpacing;
  float foldW = max((0.024 + 0.018 * sink) * wMul, 0.85 * PIXEL);
  // Keep catenary folds gracefully framed inside the lower duvet area (below the cuff).
  float belowCuff = cuffY + 0.065;
  float xFade = abs(q.x) - (0.64 - 0.06 * sink);
  float dFolds = max(max(foldDist - foldW, max(belowCuff, xFade)), dClip + 0.03);

  // 3. Soft recessed hollow crescent curving beneath the deepest central depression.
  vec2 hc = vec2((q.x - ox) * 1.15, (q.y + 0.09 * sink + 0.05) * 1.65);
  float hr = length(hc);
  float hollowR = mix(0.46, 0.31, sink);
  float hollowW = max((0.044 + 0.034 * depth * sink) * wMul, 0.95 * PIXEL);
  // Lower crescent lip of the sinking bowl (catches light where fabric folds inward).
  float dHollow = max(max(abs(hr - hollowR) - hollowW, hc.y - 0.06), dClip + 0.02);

  float dAll = min(min(dCuff, dFolds), dHollow);

  if (p_solid > 0.5) {
    float cov = fillw(dAll, 0.24);
    if (cov < 0.002) return vec4(0.0);
    float inCuff = fillw(dCuff, 0.22);
    float inHollow = fillw(dHollow, 0.22);
    vec3 col = mix(c0, c2, clamp(inHollow * 0.48, 0.0, 0.6));
    col = mix(col, c1, clamp(inCuff * 0.42 + (1.0 - inHollow) * 0.2 * clamp(shade * 0.7, 0.3, 1.0), 0.0, 0.75));
    float inkD = dAll * max(1.0, 0.095 / max(cuffW, 0.015));
    return vec4(inked(col, inkD), cov);
  }

  float quadGuard = (1.0 - smoothstep(0.84, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));
  float cuffCov = max(fillw(dCuff, 0.2), EDGE * 0.5 * halo(max(dCuff, 0.0), 0.06)) * 0.92;
  float foldCov = max(fillw(dFolds, 0.22), EDGE * 0.55 * halo(max(dFolds, 0.0), 0.07)) * (0.48 + 0.52 * sink);
  float hollowCov = max(fillw(dHollow, 0.2), EDGE * 0.68 * halo(max(dHollow, 0.0), 0.1)) * (0.5 + 0.5 * sink);

  float alpha = clamp(max(max(cuffCov, foldCov), hollowCov) * clamp(0.68 + 0.28 * shade, 0.5, 1.0) * quadGuard, 0.0, 1.0);
  vec3 col = mix(c0, c2, clamp(hollowCov * 0.46, 0.0, 0.55));
  float coreW = mix(clamp((cuffCov * 0.48 + foldCov * 0.4) * clamp(shade * 0.75, 0.4, 1.0), 0.0, 0.78), clamp(cuffCov * 0.26, 0.0, 0.34), step(0.5, p_onLight));
  col = mix(col, c1, coreW);
  return vec4(col, alpha);
}`,
});

/**
 * A soft open U-shaped cloth-depression crescent wave staying strictly inside the mattress footprint as it settles
 * slowly inward and downward into the deepening hollow (never a harsh closed mechanical oval).
 */
export const sinkHollow = defineShape({
  name: 'sink-hollow',
  about: 'A soft U-shaped cloth-depression crescent wave slowly settling inward inside the sinking bedding hollow.',
  params: {
    /** Current elliptical radius of the contracting wave (0.12..0.64, staying inside the duvet). */
    radius: 0.45,
    /** Band thickness (0..0.16; reaches 0 cleanly so flat themes leave zero ghost). */
    width: 0.085,
    /** Number of gentle fabric scallops around the depression contour (3..10). */
    wrinkles: 6.0,
    /** Scallop amplitude driven by sink depth (0.35..1.8). */
    depth: 1.0,
    /** Per-wave phase offset (0..1). */
    phase: 0.0,
    /** 1 for flat themes, 0 for soft-light themes. */
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float w = max(p_width, 0.0);
  if (w < 0.002) return vec4(0.0);

  // Match the duvet's 3/4 elliptical mattress footprint and cup the lower U-shaped depression bowl.
  vec2 q = vec2(uv.x, uv.y * 1.58);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float freq = clamp(floor(p_wrinkles + 0.5), 3.0, 10.0);
  float scallop = cos(ang * freq + p_phase * 6.2831853) * 0.02 * clamp(p_depth, 0.35, 1.8) * smoothstep(0.08, 0.42, p_radius);
  float ringR = max(0.06, p_radius + scallop);

  // Open U-shaped depression crescent: fullest along the curving lower lip of the hollow, smoothly tapering open on top.
  float lowerArc = (1.0 - smoothstep(-0.35, 0.26, sin(ang)));
  float localW = w * (0.15 + 0.85 * lowerArc);
  float dRing = abs(r - ringR) - localW * 0.5;
  float dArcCut = q.y - ringR * 0.28;
  float d = max(dRing, dArcCut);

  if (p_solid > 0.5) {
    float cov = fillw(d, 0.22);
    if (cov < 0.002) return vec4(0.0);
    float bandT = clamp((r - ringR) / max(localW, 0.006) + 0.5, 0.0, 1.0);
    vec3 col = mix(c1, c0, bandT);
    // Keep the outline light relative to band width so toon shows rich coloured fold shading, not a thin dark wire.
    float inkD = d * max(1.0, 0.055 / max(localW, 0.008));
    return vec4(inked(col, inkD), cov);
  }

  float quadGuard = (1.0 - smoothstep(0.84, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));
  float cov = fillw(d, 0.22);
  float glowA = EDGE * 0.52 * halo(max(d, 0.0), localW * 1.45 + 0.04);
  float alpha = clamp(max(cov * 0.84, glowA) * quadGuard, 0.0, 1.0);
  float bandT = clamp((r - ringR) / max(localW, 0.006) + 0.5, 0.0, 1.0);
  vec3 col = mix(mix(c1, c2, 0.32), c0, bandT);
  return vec4(col, alpha);
}`,
});
