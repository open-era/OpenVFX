import { defineShape } from '../core/define.ts';

const SLOPE = 0.055;
const RAIL_REACH = 0.94;
const POST_CENTER = 0.71;
const POST_HALF = 0.092;
/** Flat hosts draw ground solids from 30 degrees up, squashing height by this much; solids divide height by it. */
const SQ = Math.sqrt(0.75);

/** A solid beam cut from its [right, up] outline and swept through depth along the away axis. */
export interface ExtrudePart {
  kind: 'extrude';
  outline: readonly (readonly [number, number])[];
  depth: number;
  bevel: number;
}

/** One slice of rime on a rail: its solid, the x span it covers and the crystal roots it holds. */
export interface RimeSlice {
  part: ExtrudePart;
  /** 1 for the upper rail, 0 for the lower one. */
  row: number;
  xs: number;
  xe: number;
  first: number;
  last: number;
}

const railBase = (x: number, sign: number, spacing: number): number => sign * spacing + SLOPE * x;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
/** Height the upright fence stands at so its lowest post corner rests on the ground. */
const stand = (spacing: number): number => spacing + 0.32 + SLOPE * (POST_CENTER + POST_HALF);

/** Scale a solid so a mesh layer's own size carries its structure (`unit`) while flat hosts keep the drawn height. */
export function toSolid(part: ExtrudePart, unit: number): ExtrudePart {
  return {
    kind: 'extrude',
    outline: part.outline.map(([x, z]) => [x / unit, z / (unit * SQ)] as const),
    depth: part.depth / unit,
    bevel: part.bevel / unit,
  };
}

/** Height of the bright frost ridge running along one rail top, in the drawn (lifted) frame. */
export function ridgeHeight(spacing: number, thickness: number, sign: number, x: number): number {
  return sign * spacing + SLOPE * x + thickness + stand(spacing) + 0.032;
}

/** The two upright posts standing behind the rails, each a solid timber beam. */
export function postParts(spacing: number, thickness: number): ExtrudePart[] {
  const parts: ExtrudePart[] = [];
  const lift = stand(spacing);
  for (const side of [-1, 1]) {
    const x0 = side * POST_CENTER - POST_HALF;
    const x1 = side * POST_CENTER + POST_HALF;
    const low = (x: number): number => -spacing - 0.32 + SLOPE * x + lift;
    const high = (x: number): number => spacing + 0.20 + SLOPE * x + lift;
    parts.push({
      kind: 'extrude',
      outline: [[x0, low(x0)], [x1, low(x1)], [x1, high(x1)], [x0, high(x0)]],
      depth: 1.6 * thickness,
      bevel: 0.15 * thickness,
    });
  }
  return parts;
}

/** The two split rails running the length of the fence, each a solid timber beam. */
export function railParts(spacing: number, thickness: number): ExtrudePart[] {
  const parts: ExtrudePart[] = [];
  const lift = stand(spacing);
  for (const sign of [1, -1]) {
    const bottom = (x: number): number => railBase(x, sign, spacing) - thickness + lift;
    const top = (x: number): number => railBase(x, sign, spacing) + thickness + lift;
    parts.push({
      kind: 'extrude',
      outline: [[-RAIL_REACH, bottom(-RAIL_REACH)], [RAIL_REACH, bottom(RAIL_REACH)],
        [RAIL_REACH, top(RAIL_REACH)], [-RAIL_REACH, top(-RAIL_REACH)]],
      depth: 2 * thickness,
      bevel: 0.18 * thickness,
    });
  }
  return parts;
}

/** Rime crust slices over both rails: wavy tops and ragged lower edges, thick enough to wrap the timber. */
export function frostSlices(
  spacing: number, thickness: number, strength: number, cuts: readonly number[], rand: () => number,
): RimeSlice[] {
  const h = thickness;
  const lift = stand(spacing);
  const squeeze = Math.min(1.2, strength);
  const samples = 8;
  const edgePh = Array.from({ length: 6 }, () => rand());
  const frostPh = Array.from({ length: 6 }, () => rand());
  const edgeAt = (x: number, row: number): number => {
    const o = row ? 0 : 3;
    return clamp01(0.5 + 0.26 * Math.sin(x * 68 + edgePh[o]!) + 0.17 * Math.sin(x * 112 + edgePh[o + 1]!)
      + 0.10 * Math.sin(x * 173 + edgePh[o + 2]!));
  };
  const frostAt = (x: number, row: number): number => {
    const o = row ? 0 : 3;
    return clamp01(0.5 + 0.30 * Math.sin(x * 52 + frostPh[o]!) + 0.22 * Math.sin(x * 91 + frostPh[o + 1]!)
      + 0.14 * Math.sin(x * 147 + frostPh[o + 2]!));
  };
  const slices: RimeSlice[] = [];
  for (const sign of [1, -1]) {
    const row = sign > 0 ? 1 : 0;
    for (let j = 0; j + 1 < cuts.length; j += 1) {
      const xs = cuts[j]!;
      const xe = cuts[j + 1]!;
      const lower: [number, number][] = [];
      const upper: [number, number][] = [];
      for (let i = 0; i < samples; i += 1) {
        const x = xs + ((xe - xs) * i) / (samples - 1);
        const base = railBase(x, sign, spacing) + h + lift;
        const depth = h * (0.55 + 1.4 * frostAt(x, row)) * squeeze;
        lower.push([x, base - depth]);
        upper.push([x, base + 0.018 + 0.045 * edgeAt(x, row)]);
      }
      const outline: [number, number][] = [...lower];
      for (let i = upper.length - 1; i >= 0; i -= 1) outline.push(upper[i]!);
      slices.push({
        part: { kind: 'extrude', outline, depth: 2.24 * h, bevel: 0 },
        row, xs, xe, first: xs, last: xe,
      });
    }
  }
  return slices;
}

/** One rail's crystal slice: a thin root strip along the rail top carrying forked needle shards. */
function sprayOutline(
  sign: number, spacing: number, h: number, xs: number, xe: number,
  sprays: readonly { root: number; len: number; lean: number; half: number }[], lift: number,
): [number, number][] {
  const stripe = 0.004;
  // A barely rippled root strip: keeps the crown bases on the rail top without a run of collinear points.
  const ripple = (x: number): number => 0.0025 * Math.sin(x * 43 + (sign > 0 ? 0.4 : 1.9));
  const lowZ = (x: number): number => railBase(x, sign, spacing) + h - stripe + lift;
  const topZ = (x: number): number => railBase(x, sign, spacing) + h + stripe + lift + ripple(x);
  const pts: [number, number][] = [[xs, lowZ(xs)], [xe, lowZ(xe)], [xe, topZ(xe)]];
  const sorted = [...sprays].sort((a, b) => b.root - a.root);
  for (const s of sorted) {
    const bw = s.half * 0.8;
    const val = s.half * 0.36;
    const forkH = Math.max(0.026, s.len * 0.70);
    const valH = forkH * 0.46;
    const tipX = s.root + s.lean * s.len;
    pts.push([s.root + bw, topZ(s.root + bw)]);
    pts.push([s.root + s.half, topZ(s.root + s.half) + forkH]);
    pts.push([s.root + val, topZ(s.root + val) + valH]);
    pts.push([tipX, topZ(tipX) + s.len]);
    pts.push([s.root - val, topZ(s.root - val) + valH]);
    pts.push([s.root - s.half, topZ(s.root - s.half) + forkH]);
    pts.push([s.root - bw, topZ(s.root - bw)]);
  }
  pts.push([xs, topZ(xs)]);
  return pts;
}

/** Crystal needle clusters along both rails, cut into two slices per rail so they bloom in turn. */
export function crystalSlices(
  spacing: number, thickness: number, clusters: number, needles: number, rand: () => number,
): RimeSlice[] {
  const h = thickness;
  const lift = stand(spacing);
  const n = Math.max(2, Math.round(clusters));
  const pitch = 1.84 / n;
  const spread = Math.min(0.061, 0.47 * pitch);
  const roots: number[] = [];
  for (let i = 0; i < n; i += 1) roots.push(-0.92 + (i + 0.5) * pitch);
  const split = Math.ceil(n / 2);
  const bound = (roots[split - 1]! + roots[split]!) / 2;
  const cuts = [-0.95, bound, 0.95];
  const slices: RimeSlice[] = [];
  for (const sign of [1, -1]) {
    const row = sign > 0 ? 1 : 0;
    const cap = row === 1 ? 0.36 : spacing - h;
    const sprays = roots.map((root) => {
      const r = rand();
      const lean = (rand() - 0.5) * 0.13;
      return {
        root,
        len: Math.min(needles * (0.60 + 0.45 * r), cap),
        lean,
        half: spread * (0.88 + 0.12 * r),
      };
    });
    for (let j = 0; j < 2; j += 1) {
      const xs = cuts[j]!;
      const xe = cuts[j + 1]!;
      const from = j === 0 ? 0 : split;
      const to = j === 0 ? split : n;
      const mine = sprays.slice(from, to);
      const first = mine[0]?.root ?? roots[from] ?? 0;
      const last = mine[mine.length - 1]?.root ?? roots[to - 1] ?? first;
      slices.push({
        part: { kind: 'extrude', outline: sprayOutline(sign, spacing, h, xs, xe, mine, lift), depth: 0.10, bevel: 0 },
        row, xs, xe, first, last,
      });
    }
  }
  return slices;
}

export const railRime = defineShape({
  name: 'rail-rime',
  about: 'Paired split rails with grain, studs, a leading frost lip and forked needles.',
  params: { spacing: 0.29, thickness: 0.1, travel: 0.57, clusters: 10, needles: 0.21, strength: 1, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y - 0.055 * uv.x);
  float row = step(0.0, q.y);
  float y = q.y + (1.0 - 2.0 * row) * p_spacing;
  float h = p_thickness;
  float rail = max(abs(q.x) - 0.94, abs(y) - h);
  float postX = abs(q.x) - 0.71;
  float post = max(abs(postX) - 0.092, abs(q.y + 0.06) - p_spacing - 0.26);
  vec2 seed = vec2(PLAY * 9.0, row * 5.0);
  if (p_layer < 0.5) {
    vec2 wood = rail < 0.0 ? vec2(q.x, y) : vec2(q.y, postX);
    float grain = vnoise(wood * vec2(5.0, 68.0) + seed);
    float bevel = smoothstep(0.18, 0.5, wood.y / h);
    vec3 timber = mix(c0, c2, bevel) * (0.25 + 0.39 * grain + 0.33 * bevel);
    if (rail >= 0.0) timber = c1 * (0.2 + 0.42 * grain + 0.15 * bevel);
    float nail = length(vec2(postX, y));
    timber = mix(timber, c1 * 0.45, fillw(nail - 0.033, 0.035));
    timber = mix(timber, c2, fillw(nail - 0.016, 0.02));
    float d = min(rail, post);
    return vec4(inked(timber, d), fillw(d, 0.11));
  }
  float front = -0.98 + 2.3 * (U - 0.035 - (1.0 - row) * 0.06) / p_travel;
  float edge = vnoise(vec2(q.x * 35.0, row) + seed);
  float top = h + 0.018 + 0.045 * edge;
  if (p_layer < 1.5) {
    float frost = vnoise(q * vec2(17.0, 26.0) + seed);
    float reach = front - q.x - 0.17 * (1.0 - frost);
    float depth = h * (0.55 + 1.4 * frost) * min(1.2, p_strength);
    float d = max(max(abs(q.x) - 0.95, -reach), max(y - top, h - depth - y));
    vec3 ice = mix(c0, c1, smoothstep(-h, h, y));
    ice = mix(ice, c2, max(smoothstep(top - 0.14, top - 0.03, y), 1.0 - smoothstep(0.0, 0.12, reach)));
    return vec4(ice, fillw(d, 0.09));
  }
  float pitch = 1.84 / p_clusters;
  float i = floor((q.x + 0.92) / pitch);
  float root = (i + 0.5) * pitch - 0.92;
  float rnd = hash21(vec2(i, row) + seed);
  float grow = smoothstep(0.0, 0.25, front - root);
  float len = min(p_needles * (0.60 + 0.45 * rnd), mix(p_spacing - h, 0.36, row)) * grow;
  float t = y - h;
  float x = abs(q.x - root - t * (rnd - 0.5) * 0.13);
  float shaft = max(x - 0.028 * (1.0 - t / max(len, 0.001)), t - len);
  float fork = min(abs(t - x * 1.2 - len * 0.3), abs(t - x * 1.4 - len * 0.59));
  float forks = max(fork - 0.016, x - min(0.38 * pitch, len * 0.5 - t * 0.28));
  float d = max(-t, min(shaft, forks));
  float mask = grow * step(0.0, i) * step(i + 0.5, p_clusters);
  vec3 ice = mix(c0, c1, rnd);
  return vec4(mix(ice, c2, smoothstep(0.35 * len, len + 0.001, t)), fillw(d, 0.035) * mask);
}`,
});
