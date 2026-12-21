import { defineShape } from '../core/index.ts';
import type { Vec2 } from '../core/types.ts';

// Coordinates are shared across the sky, the masonry and the walkers. The
// camera can iris in and out without moving a boot relative to its tread.

/** Depth of the extruded stair flight across the scene, in quad units before the layer's size scales it. */
export const ASCENT_MASONRY_DEPTH = 0.36;

/** Height of the play's origin above the floor for the grounded solid, in effect units: the foot of the flight rests on the floor. */
export const ASCENT_FLOOR_LIFT = 2.36;

/**
 * Solid outline of the stair flight for the 3D masonry, in the same quad coordinates as the stone shader's uv: the
 * stepped profile from the foot of the wall up the treads. `shift` is the vertical offset in quad units that the
 * cos-30 squash of a solid's cutout adds in flat hosts, so the drawn slabs cover the solid in both views. The
 * outline stays a little inside the drawn slabs at every point.
 */
export function ascentMasonry(rise: number, depth: number, wear: number): { outline: Vec2[]; shift: number } {
  const run = 0.16;
  const SQ = Math.sqrt(0.75);
  const left = -0.86;
  const right = 0.86;
  const stepX = (x: number) => (x + 0.88) / run;
  const stepOf = (x: number) => Math.min(10, Math.max(0, Math.floor(stepX(x) + 1e-6)));
  const topAt = (x: number) => (stepOf(x) - 5) * rise - 0.15;
  const baseAt = (x: number) => {
    const sx = stepX(x);
    return (sx - 5.5) * rise - 0.15 - depth + 0.092 * Math.max(0, 1 - sx * 0.5);
  };
  const xs: number[] = [];
  for (let x = left; x <= right + 1e-9; x += 0.01) xs.push(x);
  // Choose the flat-host vertical offset that leaves the solid the thickest band inside the drawn slabs.
  const sweep = (aa: number) => {
    let bestG = 0;
    let bestW = -Infinity;
    for (let g = -0.16; g <= 0.08; g += 0.001) {
      let w = Infinity;
      for (const x of xs) {
        const L = baseAt(x) + 0.026 * wear + aa;
        const U = topAt(x) - 0.018 * wear - aa;
        const lo = Math.max(L, (L - g) / SQ);
        const hi = Math.min(U, (U - g) / SQ);
        w = Math.min(w, hi - lo);
      }
      if (w > bestW) { bestW = w; bestG = g; }
    }
    return { g: bestG, w: bestW };
  };
  let aa = 0.03;
  let fit = sweep(aa);
  for (let k = 0; k < 5; k += 1) {
    if (fit.w <= 0.002) { aa *= 0.5; fit = sweep(aa); }
  }
  const g = fit.g;
  const low = (x: number) => baseAt(x) + 0.026 * wear + aa;
  const high = (x: number) => topAt(x) - 0.018 * wear - aa;
  const lo = (x: number) => Math.max(low(x), (low(x) - g) / SQ);
  const hi = (x: number) => Math.min(high(x), (high(x) - g) / SQ);
  // Shift every riser a hair right of the drawn step edge, so its anti-aliasing falls over the higher
  // step's drawn face rather than past the lower step's top.
  const riser = 0.02;
  const edgeAt = (i: number): number => (i <= 0 ? left : i >= 11 ? right : Math.min(right, -0.88 + run * i + riser));
  // A small chamfer at each tread's right end: the stone shader's soft edge widens in the pixel columns that
  // straddle a step change, so the solid stays a little lower right at the riser.
  const chamfer = (i: number): number => Math.max(edgeAt(i) + 0.01, -0.88 + run * (i + 1) - 0.022);
  const zTop: number[] = [];
  const zFloor: number[] = [];
  for (let i = 0; i < 11; i += 1) {
    const xa = edgeAt(i);
    const xb = edgeAt(i + 1);
    const cols = xs.filter((x) => x >= xa - 1e-9 && x <= xb + 1e-9);
    cols.push(xa, xb);
    let lm = -Infinity;
    let hm = Infinity;
    for (const x of cols) { lm = Math.max(lm, lo(x)); hm = Math.min(hm, hi(x)); }
    if (hm - lm < 0.004) {
      const mid = (hm + lm) / 2;
      zTop.push(mid + 0.002);
      zFloor.push(mid - 0.002);
    } else {
      zTop.push(hm);
      zFloor.push(lm);
    }
  }
  const notch: number[] = zTop.map((zt, i) => (i >= 10 ? 0 : Math.min(0.05, 0.8 * (zt - zFloor[i]!))));
  const dipAt = (i: number): number => zTop[i]! - notch[i]!;
  const stepTopAt = (x: number): number => {
    let best = Infinity;
    for (let i = 0; i < 11; i += 1) {
      if (x >= edgeAt(i) - 1e-9 && x <= edgeAt(i + 1) + 1e-9) {
        const t = i < 10 && x >= chamfer(i) - 1e-9 ? dipAt(i) : zTop[i]!;
        best = Math.min(best, t);
      }
    }
    return best === Infinity ? zTop[10]! : best;
  };
  // Sample the bottom edge where it kinks (the base kink, the squash switch and every riser) and keep it
  // strictly below the stone above it, rising left to right.
  const bottomX = [left, -0.56, right];
  const switchAt = g / (1 - SQ);
  if (low(left) < switchAt && switchAt < low(right)) {
    let a = left;
    let b = right;
    for (let k = 0; k < 40; k += 1) {
      const m = (a + b) / 2;
      if (low(m) < switchAt) a = m; else b = m;
    }
    bottomX.push((a + b) / 2);
  }
  for (let i = 1; i <= 10; i += 1) bottomX.push(edgeAt(i));
  const sorted = bottomX.sort((a, b) => a - b);
  const uniq: number[] = [];
  for (const x of sorted) if (uniq.length === 0 || x - uniq[uniq.length - 1]! > 1e-6) uniq.push(x);
  let prev = -Infinity;
  const pts: Vec2[] = uniq.map((x): Vec2 => {
    const z = Math.min(lo(x), stepTopAt(x) - 0.002);
    const v = Math.max(z, prev);
    prev = v;
    return [x, v];
  });
  for (let i = 10; i >= 0; i -= 1) {
    const xa = edgeAt(i);
    const xb = edgeAt(i + 1);
    if (i === 10) {
      pts.push([xb, zTop[10]!], [xa, zTop[10]!]);
    } else {
      const ch = chamfer(i);
      const dip = dipAt(i);
      pts.push([xb, dip], [ch, dip], [ch, zTop[i]!], [xa, zTop[i]!]);
    }
  }
  // Drop vertices that sit on a straight stretch (collinear samples would triangulate to zero-area ears).
  let outline: Vec2[] = pts;
  for (let pass = 0; pass < 4; pass += 1) {
    const n = outline.length;
    const next: Vec2[] = [];
    for (let i = 0; i < n; i += 1) {
      const a = outline[(i + n - 1) % n]!;
      const b = outline[i]!;
      const c = outline[(i + 1) % n]!;
      const turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(turn) > 1e-9) next.push(b);
    }
    outline = next;
  }
  return { outline, shift: g };
}

export const ascentSky = defineShape({
  name: 'ascent-sky',
  about: 'A low sun with narrow horizontal banks of mist cut through its rim.',
  params: { radius: 0.72, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv - vec2(0.025, 0.075);
    float d = length(q) - p_radius;
    float band = floor((q.y + 0.8) * 12.0);
    float bank = hash21(vec2(band, PLAY));
    float h = abs(fract((q.y + 0.8) * 12.0) - 0.5) / 12.0;
    float shore = abs(q.x + 0.044 * sin(p_drift + band)) - p_radius * (0.70 + bank * 0.32);
    d = max(d, -max(h - 0.003 - bank * 0.007, -shore));
    vec3 sky = mix(c1, c0, smoothstep(-0.38, 0.24, q.y));
    sky = mix(sky, c2, smoothstep(0.14, 0.76, q.y) * 0.77);
    return vec4(inked(sky, d), fillw(d, 0.13));
  }`,
});

export const ascentStone = defineShape({
  name: 'ascent-stone',
  about: 'A flight of chipped stone slabs with bright nosings and staggered bed joints.',
  params: { rise: 0.082, depth: 0.26, wear: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
    float run = 0.16;
    float stepX = (uv.x + 0.88) / run;
    float i = clamp(floor(stepX), 0.0, 10.0);
    float top = (i - 5.0) * p_rise - 0.15;
    float y = top - uv.y;
    float x = (stepX - i) * run;
    float chip = hash21(vec2(i, PLAY));
    float nick = max(0.0, 0.018 - abs(x - 0.035 - 0.09 * chip)) * p_wear;
    float edge = max(abs(uv.x) - 0.88, -y + nick);
    float base = (stepX - 5.5) * p_rise - 0.15 - p_depth + 0.092 * max(0.0, 1.0 - stepX * 0.5);
    float row = floor((uv.y + 0.15) / p_rise);
    float joint = (uv.x + 0.12 * mod(row, 2.0)) / 0.265;
    float block = hash21(vec2(floor(joint) + 7.0 * PLAY, row));
    edge = max(edge, base - uv.y + (block - 0.5) * 0.052 * p_wear);
    float gap = min(fract(joint), 1.0 - fract(joint)) * 0.265;
    float bed = fract(y / p_rise) * p_rise;
    float cut = min(gap, min(bed, p_rise - bed)) - 0.004;
    float ledge = min(x, run - x);
    float crack = abs(x - 0.05 - chip * 0.07 - 0.48 * abs(y - 0.043)) - 0.004 * p_wear;
    float split = max(crack, y - chip * 0.09);
    float seam = y < p_rise ? min(ledge - 0.004, split) : cut;
    float face = 0.42 + 0.35 * block - 0.32 * smoothstep(0.04, p_depth, y);
    vec3 rock = mix(c1, c0, face) * (0.58 + 0.36 * block);
    if (y < p_rise) rock = mix(c1, c0, 0.18 + 0.3 * chip);
    rock = mix(rock * 0.34, rock, smoothstep(-0.002, 0.003, seam));
    if (y < 0.021 + nick && ledge > 0.004) rock = c2;
    else if (y < 0.032 + nick) rock *= 0.5;
    return vec4(inked(rock, edge * 2.6), fillw(edge, 0.08));
  }`,
});

export const ascentWalker = defineShape({
  name: 'ascent-walker',
  about: 'A side-on hiker with bent knees, planted boots, a pack and a loose scarf.',
  params: { rise: 0.082, stride: 0, height: 1, scarf: 0.15, lean: 0.05 },
  glsl: `float ascentLimb(vec2 q, vec2 a, vec2 b, float r, float endR) {
    vec2 v = b - a;
    float t = clamp(dot(q - a, v) / max(dot(v, v), 0.00001), 0.0, 1.0);
    return length(q - a - t * v) - mix(r, endR, t);
  }
  float ascentLeg(vec2 q, vec2 hip, vec2 boot, float size) {
    vec2 ankle = boot + vec2(-0.012, 0.033) * size;
    vec2 span = ankle - hip;
    float bend = sqrt(max(0.0002, 0.0169 * size * size - 0.25 * dot(span, span)));
    vec2 knee = hip + 0.5 * span + normalize(vec2(-span.y, span.x)) * bend;
    float thigh = ascentLimb(q, hip, knee, 0.038 * size, 0.025 * size);
    float shin = ascentLimb(q, knee, ankle, 0.025 * size, 0.018 * size);
    float shoe = ascentLimb(q, ankle - vec2(0.0, 0.011) * size, boot + vec2(0.035, 0.016) * size, 0.022 * size, 0.016 * size);
    return min(shoe, min(shin, thigh));
  }
  vec4 shape(vec2 uv) {
    float t = fract(p_stride);
    float n = floor(p_stride);
    vec2 stair = vec2(0.16, p_rise);
    vec2 q = uv - vec2(0.0, -0.15) - (n - 5.0) * stair;
    float s = p_height;
    vec2 hip = (t - 0.5) * stair + vec2(-0.018, (0.204 + 0.012 * sin(3.14159 * t)) * s);
    if (abs(q.x - hip.x) > 0.41 || abs(q.y - hip.y) > 0.37) return vec4(0.0);
    vec2 freeFoot = vec2(0.16 * (2.0 * smoothstep(0.14, 0.87, t) - 1.0),
      p_rise * (2.0 * smoothstep(0.0, 0.61, t) - 1.0) + 0.065 * s * sin(3.14159 * t));
    float legs = min(ascentLeg(q, hip, vec2(0.0), s), ascentLeg(q, hip, freeFoot, s));
    vec2 shoulder = hip + vec2(p_lean, 0.143) * s;
    vec2 head = shoulder + vec2(0.026, 0.073) * s;
    float skull = length((q - head) * vec2(1.0, 0.88)) - 0.045 * s;
    skull = min(skull, ascentLimb(q, head, head + vec2(0.049, -0.012) * s, 0.032 * s, 0.007 * s));
    float coat = ascentLimb(q, hip - vec2(0.012, 0.009) * s, shoulder, 0.055 * s, 0.048 * s);
    coat = min(coat, ascentLimb(q, shoulder, head, 0.027 * s, 0.022 * s));
    vec2 pack = shoulder - vec2(0.071, 0.008) * s;
    coat = min(coat, ascentLimb(q, pack, pack - vec2(0.028, 0.081) * s, 0.035 * s, 0.04 * s));
    float swing = cos(3.14159 * p_stride);
    float arms = 1.0;
    for (int j = 0; j < 2; j++) {
      float a = j == 0 ? swing : -swing;
      vec2 elbow = shoulder + vec2(0.083 * a - 0.023, -0.092 + 0.031 * abs(a)) * s;
      vec2 hand = elbow + vec2(0.073 + 0.022 * a, 0.079 * a - 0.009) * s;
      arms = min(arms, min(ascentLimb(q, shoulder, elbow, 0.027 * s, 0.02 * s), ascentLimb(q, elbow, hand, 0.02 * s, 0.015 * s)));
    }
    vec2 knot = shoulder + vec2(0.005, 0.034) * s;
    vec2 fold = knot + vec2(-p_scarf * 0.57, 0.012 + 0.016 * swing) * s;
    vec2 tip = knot + vec2(-p_scarf, -0.036 + 0.031 * sin(6.28318 * p_stride)) * s;
    float cloth = min(ascentLimb(q, knot, fold, 0.018 * s, 0.014 * s), ascentLimb(q, fold, tip, 0.014 * s, 0.002 * s));
    float body = min(min(skull, coat), min(arms, legs));
    float d = min(body, cloth);
    vec3 col = mix(c0 * 0.24, c1 * 0.66, smoothstep(-0.013, -0.002, body));
    if (cloth < 0.0 && q.y > shoulder.y) col = c2;
    return vec4(inked(col, d * 5.0), fillw(d, 0.042));
  }`,
});
