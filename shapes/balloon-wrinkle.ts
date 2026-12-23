// A tied latex balloon seen close: a rounded bulb, a small knotted neck and a web of wrinkles that fan from the
// knot and bunch around the lower bulb. All four passes share one crease field, its height gradient and one
// swinging light, so the skin, the moving shade inside each crease, the ridge glints and the glossy sheen always
// lie on the same surface.
import { defineShape } from '../core/define.ts';

const TAU = Math.PI * 2;
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * The tied neck and collar below the bulb: a closed lathe profile [radius, height], turned with its height scaled
 * by 1/0.866 so the flat 2D projection lands back on the drawn knot outline.
 */
const KNOT_RAW: readonly (readonly [number, number])[] = [
  [0, -0.938], [0.040, -0.927], [0.060, -0.908], [0.070, -0.884], [0.072, -0.850],
  [0.072, -0.735], [0.078, -0.725], [0.088, -0.716], [0.095, -0.706], [0.097, -0.698],
  [0.094, -0.688], [0.084, -0.679], [0.072, -0.672], [0.064, -0.665], [0.045, -0.650],
  [0.025, -0.636], [0, -0.626],
];
export const balloonKnotSolid = {
  kind: 'lathe' as const,
  segments: 8,
  profile: KNOT_RAW.map(([r, z]): [number, number] => [r, z / Math.sqrt(0.75)]),
};

/**
 * The latex bulb as a closed folded solid plus a lower shade shell: coordinates are right, depth and up in the
 * drawing's own units, scaled in height about the bulb centre so the flat 2D projection (0.866) still matches the
 * drawn ellipse. The crease field follows the shader's families: long folds fan from the tied neck, cross crinkles
 * ring the lower bulb, a soft wave rides above.
 */
function wrinkleField(p: { folds: number; crinkles: number; depth: number; bend: number; salt: number }) {
  const DEPTH = 1.25, RIDE = 0.995, AMP = 0.11, VERT = 1.15;
  const folds = Math.max(1, p.folds), crinkles = Math.max(1, p.crinkles);
  const ridges = Math.max(3, Math.min(9, Math.round(folds * 1.2)));
  const bands = Math.max(2, Math.min(4, Math.round(crinkles * 0.6)));
  const gain = 0.55 + 0.45 * p.depth;
  const surface = (t: number, th: number): [number, number, number] => {
    const z = 0.09 - VERT * 0.84 * Math.cos(Math.PI * t);
    const base = 0.81 * Math.sin(Math.PI * t) * RIDE;
    if (base <= 0) return [0, 0, z];
    // Fold ridges fan out from the neck; they fade near the top of the bulb.
    const ph1 = ridges * (th + 0.24 * p.bend * Math.sin(2.6 * Math.PI * t + p.salt) + 0.05 * Math.sin(3 * th + p.salt));
    const v1 = Math.abs(Math.sin(ph1 * 0.5));
    const e1 = smooth(0, 0.24, t) * (1 - 0.68 * smooth(0.64, 1, t));
    // Cross crinkles bunch around the lower bulb.
    const ph2 = Math.PI * bands * (0.7 + 1.4 * t) + 0.6 * p.bend * Math.sin(3 * th + p.salt) + p.salt * 0.9;
    const v2 = Math.abs(Math.sin(ph2));
    const e2 = smooth(0, 0.14, t) * (1 - smooth(0.16, 0.58, t));
    // Broad soft undulation over the upper bulb.
    const ph3 = (th * 0.5 + t) * folds * 1.6 + 0.8 * p.bend * Math.sin(2.5 * Math.PI * t - p.salt);
    const v3 = Math.abs(Math.sin(ph3 * 0.5));
    const e3 = 0.22 + 0.55 * smooth(0.3, 0.9, t);
    const w = Math.min(1, (0.62 * e1 * Math.pow(v1, 0.76) + 0.34 * e2 * v2 + 0.18 * e3 * v3) * gain * 1.35);
    const r = base * (1 - AMP + AMP * w);
    return [r * Math.cos(th), r * DEPTH * Math.sin(th), z];
  };
  const normalAt = (t: number, th: number): [number, number, number] => {
    const [x, y, z] = surface(t, th);
    const q = 1e-4;
    const [xt, yt, zt] = surface(Math.min(1, t + q), th);
    const [xb, yb, zb] = surface(Math.max(0, t - q), th);
    const [xa, ya, za] = surface(t, th + q);
    const [xc, yc, zc] = surface(t, th - q);
    const dtx = xt - xb, dty = yt - yb, dtz = zt - zb;
    const dax = xa - xc, day = ya - yc, daz = za - zc;
    let nx = dty * daz - dtz * day, ny = dtz * dax - dtx * daz, nz = dtx * day - dty * dax;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    if (nx * x + ny * y < 0) { nx = -nx; ny = -ny; nz = -nz; }
    return [nx, ny, nz];
  };
  return { surface, normalAt };
}

export function balloonWrinkleSolid(p: { folds: number; crinkles: number; depth: number; bend: number; salt: number }) {
  const { surface, normalAt } = wrinkleField(p);
  const N = 40, M = 13;
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  const push = (x: number, y: number, z: number, n: readonly [number, number, number]): number => {
    const i = positions.length / 3;
    positions.push(x, y, z); normals.push(n[0], n[1], n[2]);
    return i;
  };
  // Bottom and top poles on the axis, in the same height scale as the rings.
  const z0 = 0.09 - 1.15 * 0.84, z1 = 0.09 + 1.15 * 0.84;
  const bottom = push(0, 0, z0, [0, 0, -1]);
  const top = push(0, 0, z1, [0, 0, 1]);
  const rings: number[][] = [];
  for (let i = 1; i < M; i++) {
    const t = i / M, ring: number[] = [];
    for (let j = 0; j < N; j++) {
      const th = TAU * j / N;
      const [x, y, z] = surface(t, th);
      ring.push(push(x, y, z, normalAt(t, th)));
    }
    rings.push(ring);
  }
  for (let j = 0; j < N; j++) {
    const k = (j + 1) % N;
    indices.push(bottom, rings[0]![k]!, rings[0]![j]!);
    indices.push(top, rings[rings.length - 1]![j]!, rings[rings.length - 1]![k]!);
    for (let i = 0; i < rings.length - 1; i++) {
      const a = rings[i]!, b = rings[i + 1]!;
      indices.push(a[j]!, a[k]!, b[k]!);
      indices.push(a[j]!, b[k]!, b[j]!);
    }
  }
  return { kind: 'custom' as const, positions, indices, normals };
}

/** The lower shade shell of the bulb: the same folded surface from the neck up to the waist, open at the top. */
export function balloonShadeSolid(p: { folds: number; crinkles: number; depth: number; bend: number; salt: number }) {
  const { surface, normalAt } = wrinkleField(p);
  const N = 40, M = 8, T0 = 0.02, T1 = 0.62;
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  const rings: number[][] = [];
  for (let i = 0; i < M; i++) {
    const t = T0 + (T1 - T0) * i / (M - 1), ring: number[] = [];
    for (let j = 0; j < N; j++) {
      const th = TAU * j / N;
      const [x, y, z] = surface(t, th);
      const n = normalAt(t, th);
      const k = positions.length / 3;
      positions.push(x, y, z); normals.push(n[0], n[1], n[2]);
      ring.push(k);
    }
    rings.push(ring);
  }
  for (let i = 0; i < M - 1; i++) {
    const a = rings[i]!, b = rings[i + 1]!;
    for (let j = 0; j < N; j++) {
      const k = (j + 1) % N;
      indices.push(a[j]!, a[k]!, b[k]!);
      indices.push(a[j]!, b[k]!, b[j]!);
    }
  }
  return { kind: 'custom' as const, positions, indices, normals };
}

export const balloonWrinkle = defineShape({
  name: 'balloon-wrinkle',
  about: 'A wrinkled balloon skin with crease shade that slides inside each fold, ridge glints and a glossy sheen.',
  params: {
    pass: 0, folds: 5, crinkles: 4, depth: 0.72, sway: 0, slide: 0, shift: 0, sheen: 0.65, bend: 0.5, salt: 0,
  },
  glsl: `float bwSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float bwCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
// Returns (height, valley, crest, 1). Valleys are the creases; pockets of deeper shade slide along them with p_slide.
vec4 bwField(vec2 q) {
  vec2 k = q - vec2(0.0, -0.62);
  float r = length(k);
  float a = atan(k.x, k.y);
  float wob = vnoise(vec2(q.x * 2.2 + p_salt, q.y * 2.6 - p_salt * 0.7)) - 0.5;
  float wob2 = vnoise(vec2(q.x * 3.4 - p_salt * 0.6, q.y * 3.1 + p_salt * 1.1)) - 0.5;
  // Family 1: long folds fanning out from the tied neck, strongest low on the bulb.
  float ph1 = a * p_folds * 3.4 + p_bend * (1.6 * sin(q.y * 4.2 + p_salt + 2.2 * wob) + 5.0 * wob * q.x + 1.3 * sin(r * 6.0 - p_salt + 2.0 * wob2)) + p_salt * 1.7 + p_shift;
  float v1 = abs(sin(ph1 * 0.5));
  float e1 = smoothstep(0.10, 0.34, r) * (1.0 - 0.80 * smoothstep(0.70, 1.30, r));
  // Family 2: cross crinkles bunched around the neck and lower bulb.
  float ph2 = r * p_crinkles * 7.6 + p_bend * (2.4 * sin(a * 3.2 + p_salt * 0.5 + 2.6 * wob2)) + p_salt * 2.3 - 0.62 * p_shift;
  float v2 = abs(sin(ph2 * 0.5));
  float e2 = (1.0 - smoothstep(0.12, 0.92, q.y)) * smoothstep(0.04, 0.22, r) * (1.0 - smoothstep(0.52, 0.92, r));
  // Family 3: broad, soft undulation over the upper bulb.
  float ph3 = (q.x * 0.72 + q.y * 0.68) * p_folds * 1.6 + p_bend * 1.8 * sin(q.y * 2.5 - p_salt) + p_salt * 0.7 + 0.35 * p_shift;
  float v3 = abs(sin(ph3 * 0.5));
  float e3 = 0.28 + 0.72 * smoothstep(-0.55, 0.35, q.y);
  float h = (0.62 * e1 * pow(v1 + 0.05, 0.76) + 0.34 * e2 * pow(v2 + 0.05, 0.78) + 0.18 * e3 * pow(v3 + 0.05, 0.82)) * p_depth;
  // Dark pockets travel along the folds as p_slide swings.
  float pock1 = 0.62 + 0.38 * sin(a * 4.6 - p_slide * 2.6 + r * 3.2 + p_salt);
  float pock2 = 0.60 + 0.40 * sin(ph2 * 0.35 + p_slide * 2.2 + p_salt * 1.3);
  float pock3 = 0.66 + 0.34 * sin(ph3 * 0.6 - p_slide * 1.6 + p_salt);
  float vv1 = e1 * exp(-v1 * v1 * 13.0) * pock1;
  float vv2 = 0.74 * e2 * exp(-v2 * v2 * 16.0) * pock2;
  float vv3 = 0.42 * e3 * exp(-v3 * v3 * 21.0) * pock3;
  float valley = max(max(vv1, vv2), vv3);
  float crest = max(max(e1 * pow(v1, 18.0) * (0.55 + 0.45 * pock1), 0.84 * e2 * pow(v2, 18.0) * (0.55 + 0.45 * pock2)), 0.46 * e3 * pow(v3, 12.0) * pock3);
  return vec4(h, clamp(valley, 0.0, 1.0), clamp(crest, 0.0, 1.0), 1.0);
}
vec4 shape(vec2 uv) {
  // Balloon bulb and its small tied knot at the bottom.
  vec2 b = (uv - vec2(0.0, 0.09)) / vec2(0.81, 0.84);
  float dBody = (length(b) - 1.0) * 0.82;
  float dKnot = bwCapsule(uv, vec2(0.0, -0.70), vec2(0.0, -0.87), 0.074);
  float dCollar = length(vec2(uv.x, (uv.y + 0.70) * 2.3)) - 0.102;
  float d = bwSmin(dBody, min(dKnot, dCollar), 0.06);
  float onSkin = (1.0 - smoothstep(-0.035, 0.005, dBody));

  float e = max(0.01, PIXEL * 0.8);
  vec4 f0 = bwField(uv);
  float hx = bwField(uv + vec2(e, 0.0)).x;
  float hy = bwField(uv + vec2(0.0, e)).x;
  vec2 grad = clamp(vec2(hx - f0.x, hy - f0.x) / e * 0.12, vec2(-1.7), vec2(1.7)) * onSkin;

  vec2 s = (uv - vec2(0.0, 0.09)) / vec2(0.81, 0.84);
  float r2 = min(dot(s, s), 0.97);
  vec3 bodyN = normalize(vec3(s.x * 0.80, s.y * 0.80, sqrt(1.0 - r2) + 0.12));
  vec3 L = normalize(vec3(0.80 * p_sway - 0.15, 0.64, 0.58));
  vec3 nrm = normalize(bodyN + vec3(-grad.x, -grad.y, 0.0));
  vec3 knotN = normalize(vec3(uv.x * 2.0, (uv.y + 0.78) * 1.1, 0.75));
  float lamSkin = clamp(dot(nrm, L), -0.4, 1.0);
  float lamKnot = clamp(dot(knotN, L), 0.0, 1.0);
  float lam = mix(lamKnot, lamSkin, onSkin);
  float strength = 0.55 + 0.45 * p_depth;

  if (p_pass < 0.5) {
    // The balloon skin: sphere-like shading with soft occluded creases and a tinted bounce near the rim.
    vec3 base = mix(c1, c0, clamp(0.36 + 1.95 * (lam - 0.42), 0.0, 1.0));
    base = mix(base, c2, 0.14 * p_depth * f0.y * onSkin);
    base *= 1.0 - 0.36 * p_depth * f0.y * onSkin;
    float rim = smoothstep(0.60, 0.99, length(s)) * onSkin;
    base = mix(base, c2, 0.12 * rim * (0.5 - 0.5 * lamSkin));
    base *= 1.0 - 0.16 * (1.0 - onSkin);
    return vec4(inked(base, d * 0.9), fillw(d, 0.16));
  }
  if (p_pass < 1.5) {
    // Moving shade: deep in the creases and on the flank turned away from the swinging light.
    float flank = (1.0 - smoothstep(-0.30, 0.14, lamSkin));
    float crease = f0.y * (0.52 + 0.48 * clamp(0.5 - lamSkin * 0.9, 0.0, 1.0));
    float shade = clamp(onSkin * (crease + 0.46 * flank) * strength, 0.0, 1.0);
    vec3 col = mix(c1, c0, smoothstep(0.05, 0.55, shade));
    float mask = EDGE < 0.2 ? step(0.24, shade) : smoothstep(0.12, 0.58, shade);
    return vec4(col, mask * fillw(d, 0.12));
  }
  if (p_pass < 2.5) {
    // Thin ridge glints and a small hot specular that slides as the light swings.
    float lit = smoothstep(0.50, 0.90, lamSkin);
    float spec = pow(clamp(dot(nrm, normalize(L + vec3(0.0, 0.0, 1.2))), 0.0, 1.0), 28.0);
    float hi = clamp(onSkin * (1.15 * f0.z * lit + 0.62 * spec) * (0.55 + 0.45 * p_sheen), 0.0, 1.0);
    float mask = EDGE < 0.2 ? step(0.34, hi) : smoothstep(0.10, 0.50, hi);
    vec3 col = mix(c1, c0, smoothstep(0.10, 0.50, hi));
    return vec4(col, mask * fillw(d, 0.10));
  }
  // Glossy sheen: a narrow band of light and a thin rim catch sliding over the lit side.
  float dir = (s.x * 0.74 + s.y * 0.67) * 0.5;
  float sb = (dir + 0.24 * p_sway) / 0.075;
  float band = exp(-sb * sb);
  float catchRim = smoothstep(0.68, 0.99, length(s)) * smoothstep(0.10, 0.70, lamSkin + 0.35);
  float gl = clamp(onSkin * (0.62 * band + 0.34 * catchRim) * (0.65 + 0.35 * p_sheen), 0.0, 1.0);
  float mask = EDGE < 0.2 ? step(0.40, gl) : smoothstep(0.26, 0.72, gl);
  vec3 col = mix(mix(c1, c0, smoothstep(0.22, 0.72, gl)), c2, smoothstep(0.70, 0.95, gl));
  return vec4(col, mask * fillw(d, 0.08));
}`,
});
