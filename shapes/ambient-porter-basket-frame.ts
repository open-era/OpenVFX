// Shapes for ambient.porter-basket-frame: packed-earth shadow, settled cloth bundle, and woven split-cane backframe.
import { defineShape } from '../core/define.ts';

/**
 * Ground shadow cast beneath the rising porter basket on packed earth. Shortens and tightens as the load lifts.
 */
export const porterEarthShadow = defineShape({
  name: 'porter-earth-shadow',
  about: 'An elliptical packed-earth shadow that shortens and tightens as a porter basket lifts above it.',
  params: { rx: 0.76, ry: 0.34, depth: 1, shrink: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(0.0);
  vec2 q = uv / p_shrink;

  float rx = clamp(p_rx, 0.18, 0.82);
  float ry = clamp(p_ry, 0.1, 0.52);
  float r = length(vec2(q.x / rx, q.y / ry));
  float d = (r - 1.0) * min(rx, ry) * p_shrink;
  float body = fillw(d, 0.55);

  // Inner dense contact umbra + subtle packed-earth rim ring in c1 (accent)
  float umbra = (1.0 - smoothstep(0.25, 0.95, r)) * clamp(0.45 + 0.45 * p_depth, 0.25, 1.0);
  float rim = stroke((r - 0.92) * min(rx, ry) * p_shrink, 0.032 * p_shrink) * body;

  vec3 col = mix(c0 * 0.72, c0 * 0.44, umbra);
  col = mix(col, c1, rim * 0.55);

  if (EDGE < 0.2) {
    vec3 fc = mix(c0 * 0.82, c0 * 0.58, step(0.55, umbra));
    fc = mix(fc, c1, rim * 0.65);
    return vec4(inked(fc, d * max(1.2, 0.34 / max(p_shrink, 0.25))), body);
  }

  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float softDisc = (1.0 - smoothstep(0.22, 1.12, r)) * clamp(0.55 + 0.35 * p_depth, 0.3, 0.95) * edgeFade;
  float cover = max(body * 0.78, softDisc);
  return vec4(col, cover);
}`,
});

/**
 * A plump cloth-wrapped market bundle with cinched top knot and soft fabric folds settling into the cane frame.
 */
export const porterWrappedBundle = defineShape({
  name: 'porter-wrapped-bundle',
  about: 'A plump cloth-wrapped bundle with cinched top ears settling inside a woven backframe.',
  params: { fill: 1, squash: 0, shrink: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(0.0);
  vec2 q = uv / p_shrink;

  // Weighty cushion squash as the bundle settles into the frame
  float sq = clamp(p_squash, -0.15, 0.22);
  vec2 bq = vec2(q.x / (1.0 + 0.14 * sq), (q.y + 0.06) / (1.0 - 0.12 * sq));

  float rScale = clamp(0.46 + 0.14 * p_fill, 0.42, 0.68);
  // Plump rounded sack body (wider in middle, nestled into tapered basket below)
  float sackR = rScale * (1.0 + 0.12 * bq.y);
  float dSack = (length(vec2(bq.x * 1.02, bq.y * 1.12)) - sackR) * p_shrink;

  // Cinched cloth knot ears at the crown of the bundle
  vec2 e1 = rot2(-0.48) * (bq - vec2(-0.14, sackR * 0.84));
  vec2 e2 = rot2(0.48) * (bq - vec2(0.14, sackR * 0.84));
  float dEar1 = (length(vec2(e1.x * 1.35, e1.y * 0.85)) - 0.13) * p_shrink;
  float dEar2 = (length(vec2(e2.x * 1.35, e2.y * 0.85)) - 0.13) * p_shrink;
  float dKnot = min(dEar1, dEar2);

  float dAll = min(dSack, dKnot);
  float body = fillw(dAll, 0.45);

  // Subtle gathered fabric folds radiating from the top cinch
  float foldAng = atan(bq.y - sackR * 0.72, bq.x);
  float folds = sin(foldAng * 6.0) * 0.5 + 0.5;
  float shade = 0.76 + 0.24 * smoothstep(-0.5, 0.45, bq.y - bq.x * 0.4);
  // Tied cord collar around the bundle neck in secondary (c2)
  float dCord = (abs(bq.y - sackR * 0.7) - 0.036) * p_shrink;
  float cord = fillw(dCord, 0.25) * body * step(abs(bq.x), 0.22);

  vec3 cloth = mix(c0 * (0.82 + 0.18 * folds), c1, smoothstep(0.68, 0.96, shade) * 0.45) * shade;
  cloth = mix(cloth, c2, cord * 0.88);

  vec3 filledRgb = inked(cloth, dAll * max(1.2, 0.34 / max(p_shrink, 0.25)));

  if (EDGE < 0.2) {
    return vec4(filledRgb, body);
  }
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * 0.28 * halo(max(dAll, 0.0), 0.14) * edgeFade;
  float cover = max(body, bloom);
  vec3 rgb = mix(c0, filledRgb, clamp(body / max(cover, 0.001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * A tapered woven split-cane porter's backframe basket: flared vertical split-cane staves interlaced with
 * horizontal woven rings that tighten sequentially from base to rim as the tension wave rises.
 */
export const porterCaneFrame = defineShape({
  name: 'porter-cane-frame',
  about: 'A tapered woven split-cane backframe with vertical staves and tightening horizontal cane rings.',
  params: { gap: 0.24, staves: 6, wave: 0, tighten: 0, shrink: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  if (p_shrink <= 0.04) return vec4(0.0);
  vec2 q = uv / p_shrink;

  // Tapered trapezoid basket silhouette: narrow base (-0.66) flaring to wider top rim (+0.52)
  float yMin = -0.66;
  float yMax = 0.52;
  float yn = clamp((q.y - yMin) / (yMax - yMin), 0.0, 1.0);

  // Each horizontal ring tightens slightly inward as the rising tension wave passes yn
  float wavePass = smoothstep(yn - 0.14, yn + 0.06, p_wave);
  float ringFlash = exp(-pow(abs((yn - p_wave) / 0.12), 2.0)) * step(0.04, p_wave) * step(p_wave, 1.15);
  float cinch = 1.0 - 0.09 * p_tighten * wavePass;

  float halfW = mix(0.34, 0.6, yn) * cinch;
  float dSide = abs(q.x) - halfW;
  float dVert = max(yMin - q.y, q.y - yMax);
  float dTrap = max(dSide, dVert) * p_shrink;
  float inFrame = fillw(dTrap, 0.35);

  // Outer curved split-cane rim rail and sturdy base rail
  float dTopRim = max(abs(q.y - yMax) - 0.048, abs(q.x) - (halfW + 0.04)) * p_shrink;
  float dBotRim = max(abs(q.y - yMin) - 0.044, abs(q.x) - (halfW + 0.02)) * p_shrink;
  float dLeftEdge = max(abs(q.x + halfW) - 0.042, dVert) * p_shrink;
  float dRightEdge = max(abs(q.x - halfW) - 0.042, dVert) * p_shrink;
  float dBorder = min(min(dTopRim, dBotRim), min(dLeftEdge, dRightEdge));

  // Horizontal woven split-cane hoop rings spaced by p_gap
  float gap = clamp(p_gap, 0.12, 0.42);
  float ringCoord = (q.y - yMin) / gap;
  float ringId = floor(ringCoord + 0.5);
  float ringDist = (abs(fract(ringCoord + 0.5) - 0.5) * gap - 0.046) * p_shrink;
  float dRings = max(ringDist, dTrap);

  // Vertical fanning split-cane staves across the tapered width
  float nStaves = max(p_staves, 3.0);
  float xn = (q.x / max(halfW, 0.1)) * 0.5 + 0.5;
  float staveCoord = xn * nStaves;
  float staveId = floor(staveCoord + 0.5);
  float staveDist = (abs(fract(staveCoord + 0.5) - 0.5) * (2.0 * halfW / nStaves) - 0.034) * p_shrink;
  float dStaves = max(staveDist, dTrap);

  // Small arched carry-handle cane loops on left & right shoulders near top rim
  vec2 hq = vec2(abs(q.x) - (halfW + 0.03), q.y - (yMax - 0.16));
  float dHandle = (abs(length(vec2(hq.x * 1.1, hq.y * 0.82)) - 0.14) - 0.034) * p_shrink;
  dHandle = max(dHandle, -hq.x);

  float dWeave = min(min(dRings, dStaves), min(dBorder, dHandle));
  float body = fillw(dWeave, 0.36);

  // Over-under woven split-cane checker shading + tension flash along each tightening ring
  float parity = mod(ringId + staveId, 2.0);
  float isRing = 1.0 - smoothstep(-0.01, 0.01, dRings - dStaves);
  float isBorder = 1.0 - smoothstep(-0.01, 0.01, dBorder - min(dRings, dStaves));
  float cylShade = 0.78 + 0.24 * cos((xn * 2.0 - 1.0) * 1.3);

  vec3 ringRgb = c0 * (0.88 + 0.18 * parity) * cylShade;
  vec3 staveRgb = mix(c0 * 0.74, c2, 0.36) * (0.94 - 0.14 * parity) * cylShade;
  vec3 col = mix(staveRgb, ringRgb, isRing);
  // Rim lashings & corner bindings in secondary (c2)
  col = mix(col, mix(c0, c2, 0.52), isBorder * 0.85);
  // Crisp highlight pulse as each woven ring tightens in turn
  col = mix(col, c1, clamp(ringFlash * 0.86 * isRing + isBorder * 0.2, 0.0, 0.92));

  vec3 filledRgb = inked(col, dWeave * max(1.3, 0.4 / max(p_shrink, 0.25)));

  if (EDGE < 0.2) {
    return vec4(filledRgb, body);
  }
  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * (0.24 + 0.26 * ringFlash) * halo(max(dWeave, 0.0), 0.14) * edgeFade;
  float cover = max(body, bloom);
  vec3 haloRgb = mix(c0, c1, ringFlash * 0.5);
  vec3 rgb = mix(haloRgb, filledRgb, clamp(body / max(cover, 0.001), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
