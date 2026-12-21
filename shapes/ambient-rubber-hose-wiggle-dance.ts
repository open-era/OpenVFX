import { defineShape } from '../core/define.ts';

/**
 * Vintage cartoon flared sleeve cuff facing +x where the rubber-hose arm shoots out.
 * c0: main sleeve cloth, c1: deeper cuff shadow, c2: crisp cuff trim band.
 */
export const hoseSleeve = defineShape({
  name: 'hose-sleeve',
  about: 'A flared cartoon sleeve cuff facing +x for rubber-hose arm launches.',
  thin: '',
  params: {
    flare: 0.25,
    bloom: 1,
  },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(r0, r1, h);
}

vec4 shape(vec2 uv) {
  // Flared cartoon sleeve body tapering from closed shoulder (-x) to open cuff mouth (+x).
  float rBack = 0.22;
  float rFront = 0.30 + 0.12 * p_flare;
  float body = sdSeg(uv, vec2(-0.34, 0.0), vec2(0.16, 0.0), rBack, rFront);
  // Crisp cuff lip ring at the mouth (+x).
  float lip = sdSeg(uv, vec2(0.18, -rFront * 0.72), vec2(0.18, rFront * 0.72), 0.11, 0.11);
  float d = min(body, lip);

  float cov = fillw(d, 0.48);
  float glowA = EDGE * 0.34 * p_bloom * halo(max(d, 0.0), 0.13);
  float a = max(cov, glowA);

  float stripe = smoothstep(0.04, 0.12, uv.x) * (1.0 - smoothstep(0.24, 0.32, uv.x));
  float shade = clamp(0.45 - uv.y * 0.65 - uv.x * 0.3, 0.0, 1.0);
  vec3 col = mix(c0, c1, shade);
  col = mix(col, c2, stripe);
  vec3 haloCol = mix(c0, c2, 0.35);

  return vec4(mix(haloCol, inked(col, d), cov), a);
}`,
});

/**
 * Plump cartoon rubber-hose glove facing +x, with fanned fingers, raised thumb and cuff band.
 * c0: glove main colour, c1: lower palm shading, c2: wrist cuff band and knuckle trim.
 */
export const hoseGlove = defineShape({
  name: 'hose-glove',
  about: 'A puffy vintage cartoon glove facing +x with fanned fingers and a wrist cuff.',
  thin: '',
  params: {
    spread: 0.45,
    bloom: 1,
  },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(r0, r1, h);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  float sp = 0.05 + 0.11 * p_spread;
  // Plump rounded palm.
  float palm = sdSeg(uv, vec2(-0.18, 0.0), vec2(0.08, 0.0), 0.22, 0.24);
  // Three chunky fanned cartoon fingers pointing along +x.
  float fTop = sdSeg(uv, vec2(0.10, 0.12), vec2(0.45, 0.18 + sp), 0.095, 0.085);
  float fMid = sdSeg(uv, vec2(0.12, 0.0), vec2(0.51, 0.0), 0.10, 0.088);
  float fBot = sdSeg(uv, vec2(0.10, -0.12), vec2(0.43, -0.17 - sp), 0.092, 0.082);
  // Raised thumb on top-back.
  float thumb = sdSeg(uv, vec2(-0.04, 0.16), vec2(0.08, 0.43 + sp * 0.35), 0.095, 0.08);
  // Rounded wrist cuff at -x.
  float cuff = sdSeg(uv, vec2(-0.34, -0.18), vec2(-0.34, 0.18), 0.11, 0.11);

  float d = smin(palm, fTop, 0.07);
  d = smin(d, fMid, 0.07);
  d = smin(d, fBot, 0.07);
  d = smin(d, thumb, 0.08);
  d = min(d, cuff);

  float cov = fillw(d, 0.46);
  float glowA = EDGE * 0.34 * p_bloom * halo(max(d, 0.0), 0.13);
  float a = max(cov, glowA);

  float cuffMask = 1.0 - smoothstep(-0.24, -0.18, uv.x);
  float shade = clamp(0.42 - uv.y * 0.55 - uv.x * 0.25, 0.0, 1.0);
  vec3 col = mix(c0, c1, shade);
  col = mix(col, c2, cuffMask);
  vec3 haloCol = mix(c0, c2, 0.3);

  return vec4(mix(haloCol, inked(col, d), cov), a);
}`,
});

/**
 * Jaunty cartoon bowler hat target prop with rounded crown, curved brim and ribbon band.
 * c0: crown colour, c1: brim shade, c2: hatband ribbon.
 */
export const hoseHat = defineShape({
  name: 'hose-hat',
  about: 'A jaunty cartoon bowler hat with rounded crown, swept brim and bold ribbon band.',
  thin: '',
  params: {
    squash: 0,
    bloom: 1,
  },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(r0, r1, h);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  // Subtle comic squash-and-stretch on tap.
  float sx = 1.0 + 0.16 * p_squash;
  float sy = 1.0 - 0.14 * p_squash;
  vec2 p = vec2(uv.x / sx, uv.y / sy);

  // Rounded bowler dome crown.
  float crown = sdSeg(p, vec2(0.0, -0.04), vec2(0.0, 0.20), 0.35, 0.31);
  // Swept-up curved brim at the base.
  vec2 pb = vec2(p.x, p.y - 0.14 * p.x * p.x);
  float brim = sdSeg(pb, vec2(-0.54, -0.18), vec2(0.54, -0.18), 0.09, 0.09);

  float d = smin(crown, brim, 0.07);
  float cov = fillw(d, 0.46);
  float glowA = EDGE * 0.34 * p_bloom * halo(max(d, 0.0), 0.13);
  float a = max(cov, glowA);

  // Ribbon band sitting just above the brim.
  float band = smoothstep(-0.14, -0.09, p.y) * (1.0 - smoothstep(0.02, 0.07, p.y)) * step(abs(p.x), 0.37);
  float brimMask = 1.0 - smoothstep(-0.16, -0.08, p.y);
  vec3 col = mix(c0, c1, clamp(brimMask * 0.85 + 0.25 * (0.3 - p.y), 0.0, 1.0));
  col = mix(col, c2, band);
  vec3 haloCol = mix(c0, c2, 0.35);

  return vec4(mix(haloCol, inked(col, d), cov), a);
}`,
});

/**
 * Vintage cartoon hatstand post with curved pegs and tripod base underneath the bowler hat.
 * c0: stand post, c1: base/shadow, c2: top finial peg.
 */
export const hoseStand = defineShape({
  name: 'hose-stand',
  about: 'A jaunty vintage cartoon hatstand post with side pegs and rounded base.',
  thin: '',
  params: {
    sway: 0,
    bloom: 1,
  },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b, float r0, float r1) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(r0, r1, h);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

vec4 shape(vec2 uv) {
  // Gentle cartoon bend/sway from bottom toward the top finial.
  float bendX = p_sway * (uv.y + 0.6) * (uv.y + 0.6) * 0.25;
  vec2 p = vec2(uv.x - bendX, uv.y);

  // Upright stand pole.
  float pole = sdSeg(p, vec2(0.0, -0.58), vec2(0.0, 0.42), 0.09, 0.075);
  // Top rounded finial ball where the hat perches.
  float finial = length(p - vec2(0.0, 0.48)) - 0.125;
  // Twin curved coat pegs.
  float pegL = sdSeg(p, vec2(-0.04, 0.18), vec2(-0.28, 0.32), 0.065, 0.055);
  float pegR = sdSeg(p, vec2(0.04, 0.18), vec2(0.28, 0.32), 0.065, 0.055);
  // Wide stable tripod foot at the bottom.
  float foot = sdSeg(p, vec2(-0.34, -0.58), vec2(0.34, -0.58), 0.085, 0.085);

  float d = smin(pole, finial, 0.05);
  d = smin(d, pegL, 0.05);
  d = smin(d, pegR, 0.05);
  d = smin(d, foot, 0.06);

  float cov = fillw(d, 0.48);
  float glowA = EDGE * 0.3 * p_bloom * halo(max(d, 0.0), 0.12);
  float a = max(cov, glowA);

  float topMask = smoothstep(0.32, 0.44, p.y);
  float shade = clamp(0.45 - p.y * 0.45 - p.x * 0.3, 0.0, 1.0);
  vec3 col = mix(c0, c1, shade);
  col = mix(col, c2, topMask);
  vec3 haloCol = mix(c0, c2, 0.3);

  return vec4(mix(haloCol, inked(col, d), cov), a);
}`,
});

// Flat hosts foreshorten ground solids vertically by cos 30: geometry heights are stretched by 1 / cos 30
// so the flat view shows the drawing's own silhouette while the depth view stands on the floor.
const TALL = 1.1547005383792515;

/**
 * Solid bowler hat: a turned body around the up axis in the drawing's own coordinates (1 is the shape
 * quad half-size): rounded dome crown over a swept brim. Profiles are [radius, height], bottom to top.
 */
export const hoseHatSolid = {
  kind: 'lathe',
  profile: ([
    [0, -0.27], [0.47, -0.27], [0.59, -0.24], [0.63, -0.19], [0.63, -0.12], [0.52, -0.10],
    [0.37, -0.07], [0.355, 0.02], [0.335, 0.12], [0.305, 0.25], [0.26, 0.36], [0.20, 0.44],
    [0.10, 0.495], [0, 0.51],
  ] as readonly (readonly [number, number])[]).map(([r, z]) => [r, Number((z * TALL).toFixed(4))] as const),
  segments: 16,
} as const;

/**
 * Solid hatstand: a bevelled extrusion of the drawing's own stand outline (round foot, tapered post,
 * ball finial and two pegs), its height stretched by 1 / cos 30 with the foot at the origin so the
 * flat view shows the drawing's silhouette and a small tilt sways the post from its foot. Outline is
 * [right, up] in drawing units; depth is the stand's thickness.
 */
export const hoseStandSolid = {
  kind: 'extrude',
  outline: ([
    [-0.34, -0.665], [0.34, -0.665], [0.40, -0.62], [0.425, -0.58], [0.40, -0.54], [0.34, -0.495],
    [0.09, -0.495], [0.088, -0.30], [0.084, -0.05], [0.080, 0.08], [0.072, 0.124],
    [0.291, 0.265], [0.310, 0.284], [0.317, 0.31], [0.310, 0.336], [0.291, 0.355], [0.265, 0.362],
    [0.239, 0.355], [0.077, 0.272], [0.075, 0.38], [0.117, 0.437], [0.117, 0.523], [0.062, 0.588],
    [0, 0.605], [-0.062, 0.588], [-0.117, 0.523], [-0.117, 0.437], [-0.075, 0.38],
    [-0.077, 0.272], [-0.239, 0.355], [-0.265, 0.362], [-0.291, 0.355], [-0.310, 0.336],
    [-0.317, 0.31], [-0.310, 0.284], [-0.291, 0.265], [-0.072, 0.124],
    [-0.080, 0.08], [-0.084, -0.05], [-0.088, -0.30], [-0.09, -0.495], [-0.34, -0.495],
    [-0.40, -0.54], [-0.425, -0.58], [-0.40, -0.62],
  ] as readonly (readonly [number, number])[]).map(([x, y]) => [x, Number(((y + 0.665) * TALL).toFixed(4))] as const),
  depth: 0.32,
  bevel: 0.04,
} as const;
