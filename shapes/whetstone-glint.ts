// A whetstone slab, a honing blade and a travelling glint star for the whetstone sharpening effect.
import { defineShape } from '../core/define.ts';

/**
 * A long rounded whetstone seen from a low angle: a gritty dark front face and a glossy wet top face.
 * `wet` (0..1) sets how bright and glossy the wet top looks. `c0` is the stone body, `c1` its wet highlight and
 * grit specks, `c2` the wet top face.
 */
export const whetstone = defineShape({
  name: 'whetstone-slab',
  about: 'A low rounded sharpening stone with a gritty front face and a glossy wet top.',
  params: { wet: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  // Rounded slab silhouette inside the quad.
  vec2 r = abs(q) - vec2(0.93, 0.86) + 0.07;
  float d = length(max(r, 0.0)) + min(max(r.x, r.y), 0.0) - 0.07;
  float topMask = smoothstep(0.07, 0.1, q.y);
  float grit = vnoise(q * vec2(58.0, 42.0) + vec2(3.7, PLAY * 29.0));
  float fine = vnoise(q * vec2(118.0, 84.0) + vec2(11.0, PLAY * 7.0));
  // Front face: dark stone with soft bands and grit, a little lighter below the top edge.
  float band = 0.5 + 0.5 * sin(q.x * 8.6 + 2.0 * sin(q.y * 22.0 + PLAY * 6.0));
  vec3 front = mix(c0 * 0.48, c0 * 0.86, smoothstep(-0.86, 0.08, q.y));
  front *= 0.88 + 0.17 * grit + 0.07 * band;
  front = mix(front, c1 * 0.68, 0.16 * (1.0 - smoothstep(-0.7, -0.2, q.y)));
  // Wet top face: glossy wave bands plus bright grit specks.
  float w = clamp(p_wet, 0.0, 1.0);
  float wave = 0.5 + 0.5 * sin(q.x * 7.4 + q.y * 15.0 + 1.5 * sin(q.x * 3.1 + PLAY * 5.0) + PLAY * 9.0);
  vec3 wetTop = mix(c2 * 0.64, c2 * 1.0, wave);
  wetTop = mix(wetTop, c1, w * (0.12 + 0.26 * smoothstep(0.52, 1.0, wave)));
  wetTop *= 0.92 + 0.16 * grit;
  float glitter = smoothstep(0.84, 0.95, fine) * w;
  wetTop = mix(wetTop, c1, 0.72 * glitter);
  // The chamfer seam between the wet top face and the front.
  float seam = (1.0 - smoothstep(0.0, 0.036, abs(q.y - 0.085))) * (1.0 - smoothstep(0.84, 0.92, abs(q.x)));
  vec3 col = mix(front, wetTop, topMask);
  col = mix(col, c1, 0.62 * seam * (0.35 + 0.65 * w));
  col *= 1.0 - 0.22 * smoothstep(-0.06, 0.0, d);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A honing blade in side view with a handle, bolster, bright cutting bevel and a reflection band sliding along the
 * steel. `sheen` is where the bright band is along the blade in the quad's own uv x (-1 left to 1 right).
 * `c0` is the steel, `c1` the bevel and sliding sheen, `c2` the handle.
 */
export const honeBlade = defineShape({
  name: 'whetstone-blade',
  about: 'A honing blade in side view with a cutting bevel, handle and sliding reflection band.',
  params: { sheen: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Drawn inset from the quad's border so the outline and handle never touch the edge of the quad.
  vec2 q = uv * 1.15;
  // The blade: heel at x -0.50, sharp point at x 0.95, flat cutting edge along the lower side.
  float t = clamp((q.x + 0.50) / 1.45, 0.0, 1.0);
  float spine = 0.60 - 0.16 * t - 0.10 * t * t;
  float belly = -0.86 + 1.20 * pow(smoothstep(0.35, 1.0, t), 1.7);
  float dBlade = max(max(belly - q.y, q.y - spine), max(-0.50 - q.x, q.x - 0.95));
  // Rounded handle behind the heel.
  vec2 hp = q - vec2(-0.735, 0.18);
  vec2 hr = abs(hp) - (vec2(0.25, 0.30) - 0.07);
  float dHandle = length(max(hr, 0.0)) + min(max(hr.x, hr.y), 0.0) - 0.07;
  // Bolster joining the handle to the heel.
  vec2 br = abs(q - vec2(-0.50, 0.17));
  float dBolster = max(max(br.x - 0.045, br.y - 0.34), 0.0) - 0.02;
  float d = min(dBlade, min(dHandle, dBolster));
  float onBlade = fillw(dBlade, 0.22);
  float onHandle = fillw(dHandle, 0.22);
  float onBolster = fillw(dBolster, 0.1);
  // Position across the blade: 0 at the cutting edge, 1 at the spine.
  float h = clamp((q.y - belly) / max(spine - belly, 0.01), 0.0, 1.0);
  float band = 1.0 - smoothstep(0.0, 0.30, abs(q.x - p_sheen));
  vec3 steel = mix(c0 * 0.98, c0 * 0.52, 0.65 * h);
  steel = mix(steel, c1, 0.7 * band * (1.0 - smoothstep(0.7, 0.98, h)));
  steel = mix(steel, c1, (1.0 - smoothstep(0.02, 0.17, h)));
  steel *= 1.0 - 0.25 * smoothstep(0.84, 1.0, h);
  steel *= 0.93 + 0.12 * vnoise(q * vec2(30.0, 12.0) + PLAY * 17.0);
  // Handle in the accent colour with a little grain and two rivet pins.
  vec3 wood = mix(c2 * 0.55, c2 * 1.05, smoothstep(-0.25, 0.5, hp.y));
  wood *= 0.86 + 0.24 * vnoise(q * vec2(22.0, 78.0) + PLAY * 9.0);
  float pin = length(vec2(abs(hp.x) - 0.11, hp.y)) - 0.03;
  wood = mix(wood, c0 * 0.86, 0.8 * fillw(pin, 0.08));
  vec3 bolster = mix(c0 * 0.72, c1, 0.35 + 0.3 * smoothstep(-0.35, 0.55, q.y));
  vec3 col = steel;
  col = mix(col, wood, onHandle);
  col = mix(col, bolster, onBolster);
  return vec4(inked(col, d), fillw(d, 0.16));
}`,
});

/**
 * A four-point concave sparkle with a thin horizontal lens streak: the travelling glint on the steel.
 * `stretch` lengthens the horizontal rays, `sharp` under 1 pinches the rays concave, `streak` sets the lens width.
 * `c0` is the hot centre, `c1` the rays, `c2` a cool edge tint on the vertical tips.
 */
export const glintStar = defineShape({
  name: 'whetstone-glint-star',
  about: 'A four-point concave sparkle with a long horizontal lens streak for a travelling glint.',
  params: { stretch: 1.35, sharp: 0.55, streak: 0.9, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  // Keep every ray and the lens streak inside the quad so the quad's border stays empty.
  vec2 reach = vec2(0.92, 0.92 / max(p_stretch, 0.5));
  vec2 q = uv / reach;
  float n = max(p_sharp, 0.2);
  float val = pow(pow(abs(q.x), n) + pow(abs(q.y), n), 1.0 / n);
  float dStar = (val - 1.0) * 0.26;
  float lensHalf = max(0.045 * p_streak * (1.0 - smoothstep(0.3, 1.05, abs(q.x))) + 0.012, 0.5 * PIXEL);
  float dLens = max(abs(uv.y) - lensHalf, abs(uv.x) - 0.93);
  float d = min(dStar, dLens);
  float cov = max(fillw(d, 0.35), EDGE * 0.65 * p_bloom * halo(length(uv), 1.0));
  vec3 col = mix(c0, c1, smoothstep(0.06, 0.95, val));
  col = mix(col, c2, 0.55 * smoothstep(0.5, 1.0, abs(q.y)) * (1.0 - smoothstep(0.12, 0.5, abs(q.x))));
  return vec4(col, cov);
}`,
});

export interface WhetstoneCustomSolid {
  readonly kind: 'custom';
  readonly positions: readonly number[];
  readonly indices: readonly number[];
}

type P3 = readonly [number, number, number];

function meshBuilder() {
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (p: P3): number => {
    const idx = positions.length / 3;
    positions.push(p[0], p[1], p[2]);
    return idx;
  };
  const tri = (ia: number, ib: number, ic: number, ref: P3): void => {
    const ax = positions[ia * 3] ?? 0, ay = positions[ia * 3 + 1] ?? 0, az = positions[ia * 3 + 2] ?? 0;
    const ux = (positions[ib * 3] ?? 0) - ax, uy = (positions[ib * 3 + 1] ?? 0) - ay, uz = (positions[ib * 3 + 2] ?? 0) - az;
    const vx = (positions[ic * 3] ?? 0) - ax, vy = (positions[ic * 3 + 1] ?? 0) - ay, vz = (positions[ic * 3 + 2] ?? 0) - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * ref[0] + ny * ref[1] + nz * ref[2] >= 0) indices.push(ia, ib, ic);
    else indices.push(ia, ic, ib);
  };
  const quad = (a: number, b: number, c: number, d: number, ref: P3): void => {
    tri(a, b, c, ref);
    tri(a, c, d, ref);
  };
  return { add, tri, quad, build: (): WhetstoneCustomSolid => ({ kind: 'custom', positions, indices }) };
}

/** Chamfered 3D sharpening waterstone block extending backward along +away from the painted front face. */
export function buildWhetstoneSolid(halfW = 1.4, halfH = 0.31, depth = 0.88): WhetstoneCustomSolid {
  const m = meshBuilder();
  const c = 0.06;
  const f = 0.0;
  const b = depth;
  const ring = (y: number, inset: number, zTop: number, zBot: number): readonly [number, number, number, number] => {
    const x = halfW - inset;
    return [
      m.add([-x, y, zBot]),
      m.add([x, y, zBot]),
      m.add([x, y, zTop]),
      m.add([-x, y, zTop]),
    ];
  };
  const r0 = ring(f, c, halfH - c, -halfH + c * 0.5);
  const r1 = ring(f + c, 0, halfH, -halfH);
  const r2 = ring(b - c, 0, halfH, -halfH);
  const r3 = ring(b, c, halfH - c, -halfH + c * 0.5);
  const rings = [r0, r1, r2, r3];
  const normals: readonly P3[] = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
  for (let s = 0; s < 3; s++) {
    const a = rings[s]!, d = rings[s + 1]!;
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4;
      m.quad(a[i]!, a[k]!, d[k]!, d[i]!, normals[i]!);
    }
  }
  m.quad(r0[0], r0[3], r0[2], r0[1], [0, -1, 0]);
  m.quad(r3[0], r3[1], r3[2], r3[3], [0, 1, 0]);
  return m.build();
}

/** Watertight 3D wedge-ground blade, bolster collar and rounded handle matching honeBlade's local frame. */
export function buildBladeSolid(halfW = 0.98, halfH = 0.36): WhetstoneCustomSolid {
  const m = meshBuilder();
  const s = 1 / 1.15;
  const xOf = (qx: number): number => qx * s * halfW;
  const zOf = (qz: number): number => qz * s * halfH;
  const pushBox = (x0: number, x1: number, z0: number, z1: number, yTop: number, yBot: number): void => {
    const f0 = m.add([x0, -yBot, z0]), f1 = m.add([x1, -yBot, z0]), f2 = m.add([x1, -yTop, z1]), f3 = m.add([x0, -yTop, z1]);
    const b0 = m.add([x0, yBot, z0]), b1 = m.add([x1, yBot, z0]), b2 = m.add([x1, yTop, z1]), b3 = m.add([x0, yTop, z1]);
    m.quad(f0, f1, f2, f3, [0, -1, 0]);
    m.quad(b0, b3, b2, b1, [0, 1, 0]);
    m.quad(f0, f3, b3, b0, [-1, 0, 0]);
    m.quad(f1, b1, b2, f2, [1, 0, 0]);
    m.quad(f0, b0, b1, f1, [0, 0, -1]);
    m.quad(f3, f2, b2, b3, [0, 0, 1]);
  };
  // Tapered wedge blade in 4 stations from heel (-0.48) to tip (0.76).
  const segs = 4;
  const xs: number[] = [];
  const spines: number[] = [];
  const bellies: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const t = f * 0.87;
    const qx = -0.48 + 1.24 * f;
    const spine = 0.54 - 0.15 * t - 0.1 * t * t;
    const st = Math.max(0, Math.min(1, (t - 0.35) / 0.65));
    const sm = st * st * (3 - 2 * st);
    const belly = -0.78 + 1.08 * Math.pow(sm, 1.7);
    xs.push(xOf(qx));
    spines.push(zOf(spine));
    bellies.push(zOf(belly));
  }
  const fBot: number[] = [], fTop: number[] = [], bBot: number[] = [], bTop: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const taper = i === segs ? 0.35 : 1 - 0.45 * (i / segs);
    const yEdge = 0.014 * taper;
    const ySpine = 0.056 * taper;
    fBot.push(m.add([xs[i]!, -yEdge, bellies[i]!]));
    bBot.push(m.add([xs[i]!, yEdge, bellies[i]!]));
    fTop.push(m.add([xs[i]!, -ySpine, spines[i]!]));
    bTop.push(m.add([xs[i]!, ySpine, spines[i]!]));
  }
  for (let i = 0; i < segs; i++) {
    m.quad(fBot[i]!, fBot[i + 1]!, fTop[i + 1]!, fTop[i]!, [0, -1, 0]);
    m.quad(bBot[i]!, bTop[i]!, bTop[i + 1]!, bBot[i + 1]!, [0, 1, 0]);
    m.quad(fBot[i]!, bBot[i]!, bBot[i + 1]!, fBot[i + 1]!, [0, 0, -1]);
    m.quad(fTop[i]!, fTop[i + 1]!, bTop[i + 1]!, bTop[i]!, [0, 0, 1]);
  }
  m.quad(fBot[0]!, fTop[0]!, bTop[0]!, bBot[0]!, [-1, 0, 0]);
  m.quad(fBot[segs]!, bBot[segs]!, bTop[segs]!, fTop[segs]!, [1, 0, 0]);
  // Bolster collar and chunky handle.
  pushBox(xOf(-0.54), xOf(-0.45), zOf(-0.12), zOf(0.46), 0.072, 0.072);
  pushBox(xOf(-0.92), xOf(-0.53), zOf(-0.08), zOf(0.42), 0.095, 0.095);
  return m.build();
}
