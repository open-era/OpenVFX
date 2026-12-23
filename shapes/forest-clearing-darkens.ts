import { defineShape } from '../core/define.ts';

// Shared rim and front helpers so every layer of the clearing agrees on its ragged outline and creeping shadow edge.
const rim = `
float rimRadius(vec2 uv, float seed, float ragged) {
  float r = length(uv);
  vec2 dir = uv / max(r, 1e-4);
  float n1 = vnoise(dir * 2.1 + seed * 0.37) - 0.5;
  float n2 = vnoise(dir * 4.9 - seed * 0.71) - 0.5;
  float n3 = vnoise(uv * 5.3 + seed) - 0.5;
  return 0.91 + ragged * (0.15 * n1 + 0.08 * n2 + 0.05 * n3);
}
float creepEdge(vec2 uv, float seed) {
  return 0.085 * (vnoise(uv * 3.4 + seed * 2.1) - 0.5) + 0.045 * (vnoise(uv * 8.1 - seed) - 0.5);
}
`;

export const clearingFloor = defineShape({
  name: 'clearing-floor',
  about: 'A ragged patch of forest floor: moss, fallen leaves, exposed soil and gnarled roots around a sunlit middle.',
  params: { seed: 1, ragged: 0.7, lush: 0.6, litter: 0.55, roots: 0.7, warm: 1 },
  glsl: rim + `
vec4 shape(vec2 uv) {
  float r = length(uv);
  float edgeR = rimRadius(uv, p_seed, p_ragged);
  float d = r - edgeR;
  float rr = r / edgeR;
  float n1 = fbm(uv * 2.9 + p_seed * 1.3);
  float n2 = fbm(uv * 6.7 - p_seed * 0.8);
  float grain = vnoise(uv * 15.0 + p_seed * 4.0);
  float fleck = hash21(mod(floor(uv * 17.0 + p_seed), 97.0));
  // Exposed soil and moss carpet
  float mossMask = smoothstep(0.48, 0.66, n1 * 0.68 + n2 * 0.32 + 0.06 + 0.14 * (p_lush - 0.5));
  vec3 soil = mix(c1, c2, 0.12 + 0.28 * n2) * (0.84 + 0.22 * grain);
  vec3 moss = mix(c0 * 0.78, c2 * 0.95, 0.34 + 0.42 * n2) * (0.78 + 0.42 * n1);
  vec3 col = mix(soil, moss, mossMask);
  col *= 0.94 + 0.10 * (fleck - 0.5);
  // Two staggered fields of small pointed fallen leaves
  for (int i = 0; i < 2; i++) {
    vec2 st = uv * (5.8 + float(i) * 2.0) + vec2(0.41, 0.67) * float(i) + p_seed;
    vec2 cell = floor(st);
    float h = hash21(cell + float(i) * 13.0);
    float keep = step(0.78 - 0.45 * p_litter, h);
    vec2 q = rot2(6.2831 * h) * (fract(st) - 0.5);
    float blade = abs(q.y + 0.05 * sin(q.x * 7.0)) + 0.30 * pow(abs(q.x) / 0.5, 1.5) - 0.26;
    vec3 leaf = mix(c1 * 1.08, c2 * 0.94, 0.42 + 0.42 * hash21(cell + 3.1));
    leaf *= 0.78 + 0.30 * step(0.0, q.y + 0.05 * sin(q.x * 7.0));
    float cover = fillw(blade * 0.17, 0.075) * keep * (1.0 - smoothstep(0.84, 1.03, rr));
    col = mix(col, leaf, 0.8 * cover);
  }
  // Gnarled roots and trunk feet just inside the rim
  float ang = atan(uv.y, uv.x);
  float spoke = 0.5 + 0.5 * sin(ang * 8.0 + p_seed + 2.6 * n1);
  float rootBand = smoothstep(0.58, 0.82, rr) * (1.0 - smoothstep(0.94, 1.0, rr));
  float root = rootBand * smoothstep(0.50, 0.86, spoke) * p_roots;
  vec3 bark = mix(c1 * 0.40, c0 * 0.32, 0.36 + 0.52 * n2);
  bark *= 0.72 + 0.52 * vnoise(vec2(ang * 14.0, rr * 9.0) + p_seed);
  col = mix(col, bark, 0.86 * root);
  // A pool of daylight over the open middle
  float open = 1.0 - smoothstep(0.18, 0.64, rr);
  col *= 1.0 + (0.20 * p_warm) * open;
  col = mix(col, col + c2 * (0.12 * p_warm), open * 0.6);
  // Ragged leaf edge
  float lip = smoothstep(-0.13, 0.0, d);
  col = mix(col, c1 * 0.5, 0.5 * lip);
  return vec4(inked(col, d * 2.3), fillw(d, 0.28));
}`,
});

export const clearingShade = defineShape({
  name: 'clearing-shade',
  about: 'A creeping curtain of dusk shadow that advances over the floor from the ragged rim to the open middle.',
  params: { seed: 1, ragged: 0.7, front: 0, soft: 0.09, depth: 0.92 },
  glsl: rim + `
vec4 shape(vec2 uv) {
  float r = length(uv);
  float edgeR = rimRadius(uv, p_seed, p_ragged);
  float d = r - edgeR;
  float rr = r / edgeR;
  float deep = clamp(1.0 - rr, 0.0, 1.0);
  float e = deep + creepEdge(uv, p_seed) - p_front;
  float soft = max(p_soft, 0.02);
  float amt = (1.0 - smoothstep(-soft, soft, e)) * p_depth;
  float n = vnoise(uv * 5.1 + p_seed);
  float rn = vnoise(uv * 15.0 - p_seed * 1.7);
  vec3 base = mix(c0, c1, 0.2 + 0.36 * n);
  base = mix(base, c2, 0.1 + 0.1 * n);
  vec3 shade = base * (0.46 + 0.1 * rn);
  // A faint cold edge along the advancing front
  float fringe = exp(-(e * e) / (soft * soft * 1.8));
  shade = mix(shade, mix(c1, c2, 0.5) * 0.66, 0.3 * fringe);
  float inside = fillw(d, 0.3);
  if (EDGE < 0.2) {
    float cov = fillw(e, 0.06) * inside;
    return vec4(inked(shade, d * 2.3), cov);
  }
  return vec4(shade, clamp(amt, 0.0, 1.0) * inside);
}`,
});

export const clearingDapple = defineShape({
  name: 'clearing-dapple',
  about: 'Warm flecks of daylight on the open floor, swallowed one by one as the shadow front reaches them.',
  params: { seed: 1, ragged: 0.7, front: 0, soft: 0.09, flecks: 7, warm: 1 },
  glsl: rim + `
vec4 shape(vec2 uv) {
  float r = length(uv);
  float edgeR = rimRadius(uv, p_seed, p_ragged);
  float d = r - edgeR;
  float rr = r / edgeR;
  float deep = clamp(1.0 - rr, 0.0, 1.0);
  float e = deep + creepEdge(uv, p_seed) - p_front;
  float lit = EDGE < 0.2 ? step(0.05, e) : smoothstep(0.02, 0.15, e);
  // Irregular sun flecks from two scales of noise; more flecks lowers the threshold
  float field = vnoise(uv * 3.1 + p_seed * 1.7) * 0.62 + vnoise(uv * 6.6 - p_seed) * 0.38;
  float cut = 0.8 - 0.02 * p_flecks;
  float blot = cut - field;
  float cov = fillw(blot, 0.09) * lit * (1.0 - smoothstep(0.88, 1.02, rr));
  if (cov <= 0.002) return vec4(0.0);
  vec3 col = mix(c1, c0, 0.22 + 0.5 * smoothstep(cut, cut + 0.16, field));
  col *= p_warm;
  return vec4(inked(col, blot * 1.6), cov);
}`,
});

export const clearingMist = defineShape({
  name: 'clearing-mist',
  about: 'A low bank of wispy ground mist that creeps across the floor with the advancing shade.',
  params: { seed: 1, wisp: 3.4, drift: 0, density: 0.8 },
  glsl: `
vec4 shape(vec2 uv) {
  // Noise is stretched in uv.y because the fallback quad is a short, wide ground-mist bank
  vec2 p = vec2((uv.x + p_drift) * p_wisp + p_seed, uv.y * (p_wisp * 0.2) + p_seed * 1.9);
  float n1 = vnoise(p) * 0.68 + vnoise(p * 2.4 + 4.1) * 0.32;
  float n2 = vnoise(p * 4.6 - 1.7);
  float body = 1.0 - length(uv * vec2(0.92, 1.02));
  float bias = 0.18 * (p_density - 0.8);
  // Ragged wisps: density scales how much of the low bank is covered
  float cov = smoothstep(0.0, 0.28, body) * smoothstep(0.44, 0.64, n1 - bias);
  cov = clamp(cov * p_density * 1.15, 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.3 + 0.42 * smoothstep(0.42, 0.76, n1));
  col = mix(col, c2, 0.12 + 0.2 * n2);
  if (EDGE < 0.2) {
    // Flat themes: rounded wisps of mist, no see-through paint
    float lank = vnoise(vec2((uv.x + p_drift) * 4.0 + p_seed, uv.y * 0.55 + p_seed * 1.7))
               * 0.7 + vnoise(vec2((uv.x + p_drift) * 8.2 - p_seed, uv.y * 1.1 + p_seed)) * 0.3;
    float blot = (0.64 - bias) - lank;
    float flatCov = fillw(blot, 0.16) * fillw(-body - 0.08, 0.26) * step(0.15, p_density);
    vec3 flatCol = mix(c0, c1, 0.62 + 0.26 * lank);
    flatCol = mix(flatCol, c2, 0.2);
    return vec4(inked(flatCol, blot * 1.8), flatCov);
  }
  return vec4(col, clamp(cov * 0.52, 0.0, 1.0));
}`,
});
