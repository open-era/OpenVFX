// Bespoke two-handled gilt race cup and plush felt polishing pad shapes for reward.trophy-polishing-bench.
import { defineShape } from '../core/define.ts';

/**
 * Classic two-handled gilt race cup trophy silhouette (flared U-bowl, twin C-handles, tapered stem, stepped plinth)
 * with animated cylindrical metallic sheen and an orbital polish-sweep highlight synchronized to the circling felt pad.
 * All geometry stays inside uv [-0.82, 0.82] so soft glow halos never clip on quad borders.
 */
export const trophyCup = defineShape({
  name: 'trophy-cup',
  about: 'A two-handled gilt race cup trophy with metallic cylindrical shading and a sweeping polish sheen.',
  params: {
    sheen: 1,
    sweep: 0,
    even: 0,
    bloom: 0.85,
  },
  glsl: `float sdBox2(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // 1. Flared chalice bowl spanning y in [-0.14, +0.54].
  float bt = clamp((uv.y + 0.14) / 0.68, 0.0, 1.0);
  float bowlHalfW = 0.22 + 0.24 * pow(bt, 0.55) + 0.04 * smoothstep(0.84, 1.0, bt);
  float dBowlX = abs(uv.x) - bowlHalfW;
  float dBowlY = max(uv.y - 0.54, -0.14 - uv.y);
  float dBowl = length(max(vec2(dBowlX, dBowlY), 0.0)) + min(max(dBowlX, dBowlY), 0.0) - 0.03;

  // Lip collar rim along top of the bowl.
  float dLip = sdBox2(uv - vec2(0.0, 0.53), vec2(0.51, 0.042), 0.025);

  // 2. Twin curved C-shaped ear handles flanking the bowl.
  vec2 hp = vec2(abs(uv.x) - 0.44, (uv.y - 0.25) * 1.05);
  float dHandleRing = abs(length(hp) - 0.19) - 0.036;
  float dHandles = max(dHandleRing, -hp.x + 0.01);

  // 3. Tapered stem & decorative waist knob (y in [-0.48, -0.12]).
  float st = clamp((uv.y + 0.48) / 0.36, 0.0, 1.0);
  float stemW = mix(0.14, 0.09, sin(st * 3.14159265)) + 0.045 * exp(-pow(abs((st - 0.55) * 6.0), 2.0));
  float dStem = max(abs(uv.x) - stemW, max(uv.y + 0.12, -0.48 - uv.y));

  // 4. Stepped pedestal base (y in [-0.74, -0.48]).
  float dBaseTop = sdBox2(uv - vec2(0.0, -0.53), vec2(0.28, 0.065), 0.025);
  float dBaseBot = sdBox2(uv - vec2(0.0, -0.66), vec2(0.38, 0.08), 0.025);
  float dBase = min(dBaseTop, dBaseBot);

  float dMetal = min(min(dBowl, dLip), min(dHandles, dStem));
  float dAll = min(dMetal, dBase);

  float a = fill(dAll);
  if (EDGE > 0.2) {
    a = max(a, EDGE * 0.38 * p_bloom * clamp(p_sheen, 0.3, 1.3) * halo(max(dAll, 0.0), 0.11));
  }

  // Cylindrical metallic reflection across the rounded gilt bowl.
  float cylX = uv.x / max(bowlHalfW, 0.08);
  float glintBand = exp(-pow(abs((cylX + 0.32) * 2.5), 2.0));
  float backRim = exp(-pow(abs((cylX - 0.65) * 3.5), 2.0)) * 0.45;

  // Orbital polish sheen sweeping across the bowl face in sync with the felt pad, widening to even glow on release.
  vec2 sweepPos = vec2(cos(p_sweep) * 0.22, 0.22 + sin(p_sweep) * 0.14);
  float dSweep = length(uv - sweepPos);
  float spotSheen = exp(-dSweep * dSweep / mix(0.09, 0.38, clamp(p_even, 0.0, 1.0))) * smoothstep(-0.18, 0.12, uv.y);
  float evenGlow = clamp(p_even, 0.0, 1.0) * smoothstep(-0.2, 0.35, uv.y) * 0.45;
  float sheenCap = mix(0.54, 0.74, smoothstep(0.1, 0.35, EDGE));
  float totalSheen = clamp((glintBand * 0.65 + backRim + spotSheen * 0.8 + evenGlow) * p_sheen * sheenCap, 0.0, 0.88);

  // Darker pedestal plinth (c1) contrasted against gleaming gilt bowl (c0 -> c2).
  float onBase = step(dBase, dMetal);
  float baseShade = 0.52 + 0.28 * clamp(1.0 - abs(uv.x) * 1.4, 0.0, 1.0);
  vec3 baseCol = c1 * baseShade;
  vec3 cupCol = mix(mix(c1, c0, 0.42 + 0.58 * clamp(1.0 - abs(cylX) * 0.7, 0.0, 1.0)), c2, totalSheen);
  vec3 col = mix(cupCol, baseCol, onBase);

  float inkD = dAll * max(1.0, 0.09 / 0.04);
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * Plush round felt polishing pad with a quilted outer buffing stitch rim and warm contact sheen underneath.
 * Stays inside uv [-0.76, 0.76] so soft halos never clip on quad edges.
 */
export const feltPad = defineShape({
  name: 'felt-pad',
  about: 'A soft round felt polishing pad with a stitched outer rim and gentle buffing sheen.',
  params: {
    radius: 0.62,
    bloom: 0.75,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float a = fill(d);
  if (EDGE > 0.2) {
    a = max(a, EDGE * 0.4 * p_bloom * halo(max(d, 0.0), 0.14));
  }

  float rNorm = clamp(r / max(p_radius, 0.01), 0.0, 1.0);
  float dome = sqrt(max(0.0, 1.0 - rNorm * rNorm));
  float stitchRing = stroke(r - p_radius * 0.74, 0.055);
  vec3 padBody = mix(c0 * 0.78, c0, 0.45 + 0.55 * dome);
  vec3 padRim = mix(padBody, c1, 0.8 * stitchRing);
  vec3 col = mix(padRim, c2, 0.35 * pow(dome, 2.2));
  return vec4(inked(col, d), a);
}`,
});

const BASE_OFFSET = -0.74;
const shiftY = (pts: readonly (readonly [number, number])[]): readonly (readonly [number, number])[] =>
  pts.map(([x, y]) => [x, Number((y + BASE_OFFSET).toFixed(4))] as const);

/** Stepped pedestal plinth centred on the trophy origin (16 segments, 224 triangles). */
export const trophyPlinthGeometry = {
  kind: 'lathe' as const,
  profile: shiftY([
    [0.38, 0.0], [0.40, 0.03], [0.40, 0.14], [0.37, 0.16],
    [0.29, 0.16], [0.30, 0.24], [0.27, 0.27],
  ]),
  segments: 16,
};

/** Tapered stem, decorative waist knob, flared chalice bowl and rolled rim lip (16 segments, 384 triangles). */
export const trophyCupGeometry = {
  kind: 'lathe' as const,
  profile: shiftY([
    [0.14, 0.26], [0.11, 0.36], [0.145, 0.44], [0.10, 0.52],
    [0.22, 0.60], [0.33, 0.74], [0.41, 0.92], [0.46, 1.10],
    [0.50, 1.22], [0.53, 1.25], [0.53, 1.30], [0.47, 1.315],
  ]),
  segments: 16,
};

const handlePts: readonly (readonly [number, number])[] = shiftY([
  [0.31, 0.75], [0.57, 0.74], [0.66, 0.90], [0.66, 1.09], [0.59, 1.25], [0.44, 1.25],
  [0.44, 1.17], [0.53, 1.17], [0.58, 1.07], [0.58, 0.94], [0.52, 0.83], [0.31, 0.83],
]);

/** Right beveled C-shaped trophy ear handle (extrude outline, exact silhouette in 2D). */
export const trophyHandleRightGeometry = {
  kind: 'extrude' as const,
  outline: handlePts,
  depth: 0.08,
  bevel: 0.015,
};

/** Left beveled C-shaped trophy ear handle (mirrored outline, exact silhouette in 2D). */
export const trophyHandleLeftGeometry = {
  kind: 'extrude' as const,
  outline: handlePts.map(([x, y]) => [-x, y] as const).reverse(),
  depth: 0.08,
  bevel: 0.015,
};
