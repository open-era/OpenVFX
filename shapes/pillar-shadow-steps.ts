import { defineShape } from '../core/index.ts';

// A stone staircase cut in side profile (x right, height up) and extruded in depth, with a wide top landing at the
// right where the colonnade stands. Normalised by the flight height so one scalar `size` scales it in effect units.
export function stairGeometry(
  xLeft: number, xRight: number, steps: number, tread: number, rise: number, depth: number,
): { kind: 'extrude'; outline: [number, number][]; depth: number; bevel: number } {
  const H = steps * rise;
  const pts: [number, number][] = [[xLeft, 0], [xRight, 0], [xRight, H]];
  for (let k = steps - 1; k >= 0; k -= 1) {
    const x = xLeft + k * tread;
    pts.push([x, (k + 1) * rise]);
    pts.push([x, k * rise]);
  }
  // Centred on the foot of the block (x = cx, height 0) so growth and shrink scale it in place on the floor.
  const cx = (xLeft + xRight) * 0.5;
  return {
    kind: 'extrude',
    outline: pts.map(([x, y]): [number, number] => [(x - cx) / H, y / H]),
    depth: depth / H,
    bevel: 0.026 / H,
  };
}

// A turned pillar: stepped plinth, slim shaft, flared capital, normalised to unit height so `size` is its height.
export function pillarGeometry(
  girth: number, shaft: number,
): { kind: 'lathe'; profile: [number, number][]; segments: number } {
  const g = girth;
  const h = shaft;
  const raw: [number, number][] = [
    [g * 1.64, 0], [g * 1.64, 0.085], [g * 1.16, 0.13], [g, 0.21],
    [g * 0.93, h - 0.2], [g * 1.2, h - 0.15], [g * 1.68, h - 0.1], [g * 1.68, h],
  ];
  return { kind: 'lathe', profile: raw.map(([r, z]): [number, number] => [r / h, z / h]), segments: 16 };
}

// The pillar shadows on the stepped face: up to four soft diagonal bands anchored at the pillar feet and sweeping
// down-left as the sun lowers, clipped to the staircase silhouette and retracting to the feet over the reveal.
export const slideShade = defineShape({
  name: 'pillar-step-shade',
  about: 'Diagonal pillars shadows sliding down the stepped face of a stone staircase, clipped to its silhouette.',
  params: {
    steps: 5, tread: 0.54, rise: 0.3, xL: -2.05, xR: 2.22,
    a0: 0.6, a1: 1.16, a2: 1.73, a3: 0,
    pillars: 3, shade: 0.34, slant: 1.34, soft: 0.08, reveal: 1, pad: 1.14,
  },
  glsl: `vec4 shape(vec2 uv) {
  if (p_reveal <= 0.001) return vec4(c0, 0.0);
  float H = max(p_steps * p_rise, 0.05);
  float halfW = 0.5 * (p_xR - p_xL);
  float cx = 0.5 * (p_xL + p_xR);
  vec2 q = vec2(cx + uv.x * halfW * p_pad, H * 0.5 + uv.y * H * 0.5 * p_pad);
  float xt = p_xL + (p_steps - 1.0) * p_tread;
  float top = H;
  if (q.x < xt) {
    float i = clamp(floor((q.x - p_xL) / max(p_tread, 0.01)), 0.0, p_steps - 2.0);
    top = (i + 1.0) * p_rise;
  }
  float dStair = max(max(p_xL - q.x, q.x - p_xR), max(-q.y, q.y - top));
  float slope = (p_rise / max(p_tread, 0.01)) * max(p_slant, 0.05);
  float sec = sqrt(1.0 + slope * slope);
  float dBand = 1e4;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float ax = mix(mix(mix(p_a0, p_a1, step(0.5, fi)), p_a2, step(1.5, fi)), p_a3, step(2.5, fi));
    float on = step(fi, p_pillars - 0.5);
    float ny = q.y - H + slope * (ax - q.x);
    float dk = abs(ny) / sec - 0.5 * p_shade;
    dk = max(dk, q.x - ax);
    float dist = length(vec2(ax - q.x, H - q.y));
    float diag = length(vec2(ax - p_xL, H));
    dk = max(dk, dist - p_reveal * diag);
    dBand = min(dBand, mix(1e4, dk, on));
  }
  float d = max(dStair, dBand);
  float cov;
  if (EDGE > 0.2) {
    float s = max(p_soft, 0.008);
    cov = 1.0 - smoothstep(-s, s * 0.35, d);
  } else {
    cov = fillw(d, 0.45);
  }
  return vec4(c0 * 0.55, cov);
}`,
});

// Soft contact shadow pooled on the floor at the foot of the staircase.
export const stepContact = defineShape({
  name: 'pillar-step-contact',
  about: 'A soft elliptical contact shadow for the base of a stone staircase.',
  params: { soft: 0.18, fill: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - p_fill;
  float cov;
  if (EDGE > 0.2) {
    float s = max(p_soft, 0.02);
    cov = 1.0 - smoothstep(-s, s * 0.4, d);
  } else {
    cov = fillw(d, 0.5);
  }
  return vec4(c0 * 0.6, cov);
}`,
});
