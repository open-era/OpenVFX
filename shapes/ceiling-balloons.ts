// Ceiling balloons: the turned solid of one party balloon, the flat silhouette and ceiling board the flat hosts
// draw in place of the solids, and the soft contact pool that rests on the ceiling underside where a balloon presses.
import { defineShape } from '../core/define.ts';

/** Half-height of the turned balloon profile; its bulb is ~0.82 of that wide. */
const SEGMENTS = 14;

/**
 * The party balloon as a closed solid, stood upright in view space: local x is right, y is up and z toward the
 * viewer. A small knotted neck at the bottom opens into a plump bulb that sits a little heavy at the top.
 * Profile pairs are [radius, height], bottom to top; only the two ends reach radius zero.
 */
const PROFILE: readonly (readonly [number, number])[] = [
  [0.00, -1.00], [0.085, -0.935], [0.055, -0.86], [0.075, -0.785], [0.19, -0.66],
  [0.35, -0.50], [0.52, -0.32], [0.67, -0.12], [0.78, 0.09], [0.82, 0.31],
  [0.78, 0.53], [0.66, 0.73], [0.46, 0.89], [0.24, 0.975], [0.00, 1.00],
];

export const balloonSolid = (() => {
  const positions: number[] = [];
  const indices: number[] = [];
  const last = PROFILE.length - 1;
  // Outward surface normals from the profile slope: the tangent climbs from p[j-1] to p[j], and the outward
  // normal in the (radial, height) plane is (dh, -dr).
  const slopes = PROFILE.map((_, j) => {
    if (j === 0) return [0, -1] as const;
    if (j === last) return [0, 1] as const;
    const [r0, h0] = PROFILE[j - 1]!;
    const [r1, h1] = PROFILE[j]!;
    const dr = r1 - r0;
    const dh = h1 - h0;
    const len = Math.hypot(dr, dh) || 1;
    return [dh / len, -dr / len] as const;
  });
  const rings: number[][] = [];
  for (let j = 0; j <= last; j += 1) {
    const [r, h] = PROFILE[j]!;
    const [nr, nh] = slopes[j]!;
    const ring: number[] = [];
    if (r === 0) {
      ring.push(positions.length / 3);
      positions.push(0, h, 0);
      // A pole vertex belongs to one segment's cap triangle; each segment gets its own copy.
      for (let i = 0; i < SEGMENTS - 1; i += 1) {
        ring.push(positions.length / 3);
        positions.push(0, h, 0);
      }
    } else {
      for (let i = 0; i < SEGMENTS; i += 1) {
        const a = (i / SEGMENTS) * Math.PI * 2;
        const cx = Math.cos(a), sz = Math.sin(a);
        ring.push(positions.length / 3);
        positions.push(r * cx, h, r * sz);
      }
    }
    rings.push(ring);
  }
  for (let i = 0; i < SEGMENTS; i += 1) {
    const k = (i + 1) % SEGMENTS;
    for (let j = 0; j < last; j += 1) {
      const r0 = PROFILE[j]![0], r1 = PROFILE[j + 1]![0];
      const a = j, b = j + 1;
      if (r0 === 0) {
        // Bottom pole cap: fan from the pole to the first ring, wound counterclockwise seen from outside.
        indices.push(rings[a]![i]!, rings[b]![i]!, rings[b]![k]!);
      } else if (r1 === 0) {
        indices.push(rings[a]![i]!, rings[b]![i]!, rings[a]![k]!);
      } else {
        indices.push(rings[a]![i]!, rings[b]![i]!, rings[b]![k]!);
        indices.push(rings[a]![i]!, rings[b]![k]!, rings[a]![k]!);
      }
    }
  }
  // Normals are derived from the position (the ring index tells the angle); store them parallel to positions.
  const normals: number[] = new Array(positions.length).fill(0);
  let v = 0;
  for (let j = 0; j <= last; j += 1) {
    const r = PROFILE[j]![0];
    const [nr, nh] = slopes[j]!;
    if (r === 0) {
      for (let i = 0; i < SEGMENTS; i += 1) {
        normals[v * 3] = nr;
        normals[v * 3 + 1] = nh;
        normals[v * 3 + 2] = 0;
        v += 1;
      }
    } else {
      for (let i = 0; i < SEGMENTS; i += 1) {
        const a = (i / SEGMENTS) * Math.PI * 2;
        normals[v * 3] = nr * Math.cos(a);
        normals[v * 3 + 1] = nh;
        normals[v * 3 + 2] = nr * Math.sin(a);
        v += 1;
      }
    }
  }
  return { kind: 'custom' as const, positions, indices, normals };
})();

/**
 * Flat-host silhouette of the same balloon: plump bulb, tied knot below, lit skin with a highlight window and a
 * darker underside. Drawn in a quad close to the balloon so its ink outline stays slim.
 */
export const balloonSkin = defineShape({
  name: 'ceiling-balloon-skin',
  about: 'A round party balloon with a tied knot, lit skin, a darker underside and a bright highlight window.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  // Body: an oval centred a little above the middle, softly tapered toward the knot.
  float h = (uv.y - 0.12) / 0.70;
  float taper = 1.0 - 0.26 * pow(clamp(-h, 0.0, 1.0), 1.8);
  vec2 q = vec2(uv.x / (0.60 * taper), h);
  float body = (length(q) - 1.0) * 0.60;
  // Knot: a short tied neck widening toward its lip.
  float t = clamp((-uv.y - 0.56) / 0.28, 0.0, 1.0);
  float kx = mix(0.095, 0.045, t) + 0.03 * sin(t * 3.14159265);
  float knot = max(abs(uv.x) - kx, abs(uv.y + 0.70) - 0.14);
  float d = min(body, knot);
  // Skin shading: lit upper-left, deeper toward the rim, a broad bright window and a small bounce low right.
  float lit = smoothstep(1.15, 0.05, length(q - vec2(-0.34, 0.34)));
  vec3 col = mix(c1, c0, lit);
  col = mix(col, c1, smoothstep(0.72, 1.0, length(q)) * 0.5);
  float win = length(q - vec2(-0.40, 0.42));
  col = mix(col, c2, 0.9 * smoothstep(0.26, 0.07, win));
  float bounce = length(q - vec2(0.42, -0.36));
  col = mix(col, c2, 0.32 * smoothstep(0.14, 0.03, bounce));
  // A glossy rim light round the edge, matching the solid's accent rim in 3D.
  col = mix(col, c2, 0.62 * smoothstep(0.84, 1.0, length(q)));
  float knotness = smoothstep(0.0, 0.04, body - knot);
  col = mix(col, mix(c1, c2, 0.22), knotness);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * Flat-host picture of the ceiling slab: a wide band with a lit top face, a shaded lower lip and a thin seam
 * highlight along the lip. Drawn inside a wide thin quad that matches the solid slab.
 */
export const ceilingBoard = defineShape({
  name: 'ceiling-board',
  about: 'A ceiling panel seen from below: a lit upper face, a deeper shaded lip and a slim bright seam.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float d = max(abs(uv.y) - 0.78, abs(uv.x) - 0.96);
  float face = smoothstep(-0.58, 0.58, uv.y);
  vec3 col = mix(c1, c0, face);
  float seam = 1.0 - smoothstep(0.0, 0.09, abs(uv.y + 0.30));
  col = mix(col, c2, seam * 0.45);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * The soft contact pool on the ceiling underside where a balloon presses, with a pressure ring that spreads from
 * the touch. Soft styles show a glowing pool and ring; flat styles turn them into a crisp lit disc and ring.
 */
export const ceilingContact = defineShape({
  name: 'ceiling-contact',
  about: 'A soft lit pool on the ceiling where a balloon touches, with a spreading pressure ring.',
  params: { pool: 0.7, ring: 0.45, rings: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float plain = step(EDGE, 0.2);
  float poolR = mix(0.31 + 0.15 * p_pool, 0.24 + 0.12 * p_pool, plain);
  float d = r - poolR;
  float soft = halo(max(d, 0.0), 0.34) * (0.32 + 0.42 * p_pool);
  float pool = mix(soft, fill(d), plain);
  vec3 col = mix(c1, c0, clamp(1.0 - r / max(poolR, 0.05), 0.0, 1.0));
  float rd = abs(r - p_ring) - 0.045;
  float ringA = mix(p_rings, step(0.38, p_rings), plain);
  float ring = ringA * mix(halo(max(rd, 0.0), 0.05), fill(rd), plain);
  col = mix(col, c2, clamp(ring, 0.0, 1.0));
  float a = clamp(max(pool, ring), 0.0, 1.0);
  return vec4(inked(col, min(d, rd)), a);
}`,
});
