// A satchel seen from above, with a shaft of lit rooms stacked far below its mouth. Three shapes that share one mouth:
// `satchelShaft` is the inside (rings of rooms receding to a far light), `satchelRim` the leather lip round the mouth,
// and `satchelFlap` the leather flap that swings up and back. Give the three the same radius and tilt.
//
// The shaft's descent and sway read U only (never T or SEED), so a looping layer closes exactly when `shift` is a
// multiple of the pattern period (4 levels) and `t0` shifts the clock by whole periods.
import { defineShape } from '../core/define.ts';

// Solids for 3D hosts, built in the satchel's own frame: local x is right, local y is away from the viewer
// and local z is up, so the geometry matches the 2D view's right-and-up projection when the mesh is not turned.
// Their axis cf = cos(beta) = tilt and sf = sin(beta) = sqrt(1 - tilt^2): the mouth plane's normal is
// n = (0, sf, cf), leaning toward the viewer and up, and the mouth plane holds X = (1, 0, 0) and
// e2 = (0, cf, -sf), its up-away direction.

/** The satchel's height from its ground contact to the mouth plane, in mouth radii. */
export const SATCHEL_BAG_H = 1.23;

/** Bag pouch profile: [radius, height] in mouth radii, bottom to mouth plane. */
const BAG_PROFILE: readonly (readonly [number, number])[] = [
  [0, -SATCHEL_BAG_H], [0.26, -1.215], [0.58, -1.14], [0.84, -0.98], [0.99, -0.77], [1.06, -0.52],
  [1.05, -0.28], [0.99, -0.12], [0.94, -0.04], [0.98, 0],
];

/** A turned leather pouch around the tilted mouth axis, anchored at the mouth's centre. */
export function satchelBagSolid(R: number, tilt: number, mouthY: number, mouthZ: number) {
  const cb = tilt, sb = Math.sqrt(Math.max(0, 1 - tilt * tilt));
  const N = 18, P = BAG_PROFILE, last = P.length - 1, T = Math.PI * 2;
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  const profN: [number, number][] = [];
  for (let j = 0; j <= last; j += 1) {
    if (!j) {
      profN.push([0, -1]);
    } else {
      const b = P[j]!;
      const a = P[j - 1]!;
      let dr = 0, dh = 0;
      const la = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      dr += (b[0] - a[0]) / la; dh += (b[1] - a[1]) / la;
      if (j < last) {
        const c = P[j + 1]!;
        const lc = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
        dr += (c[0] - b[0]) / lc; dh += (c[1] - b[1]) / lc;
      }
      const m = Math.hypot(dr, dh) || 1;
      profN.push([dh / m, -dr / m]);
    }
  }
  // Bottom pole and top mouth centre, then a ring for each profile point above the pole.
  const put = (x: number, away: number, up: number, nx: number, naway: number, nup: number): number => {
    positions.push(x * R, away * R - mouthZ, up * R + mouthY); normals.push(nx, naway, nup);
    return positions.length / 3 - 1;
  };
  const pole = put(0, SATCHEL_BAG_H * cb, -SATCHEL_BAG_H * sb, 0, cb, -sb);
  const ring: number[] = [pole];
  for (let j = 1; j <= last; j += 1) {
    const [r, h] = P[j]!;
    const [nr, nh] = profN[j]!;
    for (let k = 0; k < N; k += 1) {
      const phi = k * T / N, c = Math.cos(phi), s = Math.sin(phi);
      ring.push(put(r * c, r * s * sb - h * cb, r * s * cb + h * sb, nr * c, nr * s * sb - nh * cb, nr * s * cb + nh * sb));
    }
  }
  const at = (j: number, k: number): number => ring[j]! + ((k % N) + N) % N;
  // Bottom fan, side quads, top cap.
  for (let k = 0; k < N; k += 1) indices.push(pole, at(1, k + 1), at(1, k));
  for (let j = 1; j < last; j += 1) {
    for (let k = 0; k < N; k += 1) {
      indices.push(at(j, k), at(j, k + 1), at(j + 1, k + 1));
      indices.push(at(j, k), at(j + 1, k + 1), at(j + 1, k));
    }
  }
  const top = put(0, 0, 0, 0, -cb, sb);
  for (let k = 0; k < N; k += 1) indices.push(top, at(last, k), at(last, k + 1));
  return { kind: 'custom' as const, positions, indices, normals };
}

/** The rolled leather lip: a torus round the mouth in the mouth plane, anchored at the mouth's centre. */
export function satchelRingSolid(tilt: number) {
  const cb = tilt, sb = Math.sqrt(Math.max(0, 1 - tilt * tilt));
  const MAJ = 0.92, TUBE = 0.08, N = 28, S = 6, T = Math.PI * 2;
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  const id = (i: number, j: number): number => ((i % N) + N) % N * S + (((j % S) + S) % S);
  for (let i = 0; i < N; i += 1) {
    const phi = i * T / N, cp = Math.cos(phi), sp = Math.sin(phi);
    for (let j = 0; j < S; j += 1) {
      const alpha = j * T / S, ca = Math.cos(alpha), sa = Math.sin(alpha);
      const Rr = MAJ + TUBE * ca;
      positions.push(cp * Rr, sp * sb * Rr - cb * TUBE * sa, sp * cb * Rr + sb * TUBE * sa);
      normals.push(ca * cp, ca * sp * sb - sa * cb, ca * sp * cb + sa * sb);
    }
  }
  for (let i = 0; i < N; i += 1) {
    for (let j = 0; j < S; j += 1) {
      const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1);
      indices.push(a, b, c, a, c, d);
    }
  }
  return { kind: 'custom' as const, positions, indices, normals };
}

/** The flap as a solid leather plate: local x is its span across the mouth, local z its height in the front view,
 * and it is already leaning back by theta radians from vertical. The hinge is at the origin, length 1. */
const FLAP_HALF = 0.022;
const FLAP_SPAN = 0.64;
const FLAP_TAPER = 0.84;
const FLAP_ROUND = 0.085;

function flapOutline(): readonly (readonly [number, number])[] {
  const w0 = FLAP_SPAN, w1 = FLAP_SPAN * FLAP_TAPER, r = FLAP_ROUND;
  const pts: [number, number][] = [[-(w0 - r), 0], [w0 - r, 0]];
  const arc = (cy: number, cz: number, a0: number, a1: number, n = 4): void => {
    for (let i = 1; i <= n; i += 1) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push([cy + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  };
  arc(w0 - r, r, -Math.PI / 2, 0);
  arc(w1 - r, 1 - r, 0, Math.PI / 2);
  pts.push([-(w1 - r), 1]);
  arc(-(w1 - r), 1 - r, Math.PI / 2, Math.PI);
  arc(-(w0 - r), r, Math.PI, 1.5 * Math.PI);
  const first = pts[0]!, lastP = pts[pts.length - 1]!;
  if (pts.length > 3 && Math.abs(first[0] - lastP[0]) < 1e-9 && Math.abs(first[1] - lastP[1]) < 1e-9) pts.pop();
  return pts;
}

export function satchelFlapSolid(theta: number) {
  const pts = flapOutline();
  const n = pts.length;
  const st = Math.max(0.2, Math.sin(theta)), ct = Math.cos(theta);
  const positions: number[] = [], indices: number[] = [];
  // Coordinates are divided by sin(theta) so the mesh size (length * sin(theta)) stretches it to full length.
  const put = (w: number, l: number, t: number): number => {
    positions.push(w / st, (l * ct - t * st) / st, (l * st + t * ct) / st);
    return positions.length / 3 - 1;
  };
  const front: number[] = [], back: number[] = [];
  for (const [w, l] of pts) {
    front.push(put(w, l, FLAP_HALF));
    back.push(put(w, l, -FLAP_HALF));
  }
  const fc = put(0, 0.5, FLAP_HALF), bc = put(0, 0.5, -FLAP_HALF);
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    indices.push(front[i]!, front[j]!, fc);
    indices.push(back[j]!, back[i]!, bc);
    indices.push(front[i]!, back[i]!, back[j]!);
    indices.push(front[i]!, back[j]!, front[j]!);
  }
  return { kind: 'custom' as const, positions, indices };
}

export const satchelShaft = defineShape({
  name: 'satchel-shaft',
  about:
    'The inside of a satchel: an elliptical mouth looking down a shaft of rooms. Rings of lit windows (c0) on walls that fade ' +
    'from c1 near the mouth to c2 far down, each ring turned its own way and rocking, with a far light of c0 at the bottom.',
  params: {
    /** Mouth half-width, as a share of the quad half-size. */
    radius: 0.78,
    /** Mouth height over width (1 is a round mouth, smaller is seen at a slant). */
    tilt: 0.72,
    /** Rings of rooms visible between the mouth and the far light. */
    levels: 5,
    /** Rooms round each ring; rounded to a whole number. */
    rooms: 7,
    /** Rings the rooms move down per layer period: a multiple of 4 keeps a loop seamless; negative climbs. */
    shift: 4,
    /** Clock offset in layer periods, for an opening copy that hands over to the loop. */
    t0: 0,
    /** How far each ring rocks side to side, in radians. */
    sway: 0.5,
    /** Share of the rooms that are lit, 0..1. */
    lit: 0.65,
    /** Radius of the far light as a share of the mouth radius. */
    far: 0.2,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 e = vec2(p_radius, p_radius * p_tilt);
  vec2 q = uv / e;
  float rq = length(q);
  // Distance to the mouth's edge in uv units: the ellipse's level set divided by its gradient.
  vec2 gq = uv / (e * e) / max(rq, 1e-4);
  float gl = max(length(gq), 1e-4);
  float d = (rq - 1.0) / gl;

  float zmax = -log(max(p_far, 0.05));
  float dens = max(p_levels, 1.0) / zmax;
  float z = -log(max(rq, 0.02));
  float clock = U + p_t0;
  float zz = z * dens - p_shift * clock;
  float L = floor(zz);
  float f = zz - L;
  float Lm = mod(L, 4.0);

  // Each ring of rooms has its own turn and rocks on its own beat; both repeat every period.
  float n = max(3.0, floor(p_rooms + 0.5));
  float ang = atan(q.y, q.x) / 6.2831853;
  float off = hash21(vec2(Lm * 3.7 + 0.5, 2.3)) + p_sway * sin(6.2831853 * clock + 1.7 * Lm) / 6.2831853;
  float gs = (ang + off) * n;
  float sc = floor(gs);
  float g = gs - sc;
  float sIdx = mod(sc, n);
  float h = hash21(vec2(Lm * 5.0 + 1.0, sIdx * 1.7 + 0.3));

  // The wall: c1 near the mouth, c2 far down, with a lighter ledge where one ring meets the next.
  float t = clamp(z / zmax, 0.0, 1.0);
  vec3 wall = mix(c1, c2, 0.15 + 0.8 * t);
  wall *= 1.0 + EDGE * (0.2 * vnoise(vec2(gs * 1.3, zz * 1.7)) - 0.1);
  // A dark seam where one ring meets the next, and a lit shelf edge just below it.
  float seam = 1.0 - smoothstep(0.0, 0.07, f);
  float shelf = smoothstep(0.07, 0.1, f) * (1.0 - smoothstep(0.1, 0.2, f));
  wall = mix(wall, c2, 0.8 * seam);
  wall = mix(wall, c0, 0.3 * shelf * (1.0 - 0.6 * t));

  // The rooms: a lit window or a dark one, drawn in uv units so they shrink with the shaft.
  float rr = length(uv);
  float df = (abs(f - 0.56) - 0.27) * rr / dens;
  float dg = (abs(g - 0.5) - 0.33) * rr * 6.2831853 / n;
  float dw = max(df, dg);
  float isLit = step(h, p_lit);
  float flick = 0.82 + 0.18 * sin(6.2831853 * clock + h * 40.0);
  vec3 room = mix(mix(wall, c2, 0.8), c0 * (1.2 - 0.4 * t) * flick, isLit);
  vec3 col = mix(wall, room, fillw(dw, 0.05));

  // A soft warm wash on the wall round a lit room, on soft themes only.
  col = mix(col, c0, EDGE * 0.16 * isLit * halo(max(dw, 0.0), 0.05) * (1.0 - fillw(dw, 0.05)) * (1.0 - t));

  // The far light at the bottom of the shaft.
  float dFar = (rq - p_far) / gl;
  col = mix(col, c0, fill(dFar));
  col = mix(col, c0 * 1.1, EDGE * 0.3 * halo(max(dFar, 0.0), 0.12) * (1.0 - fill(dFar)));

  return vec4(inked(col, d), fill(d));
}`,
});

export const satchelRim = defineShape({
  name: 'satchel-rim',
  about:
    'The leather lip round a satchel mouth: a band of c0 leather with a lighter c1 outer edge and a line of c2 stitches along it. ' +
    'Same radius and tilt as satchelShaft.',
  params: {
    radius: 0.78,
    tilt: 0.72,
    /** Band width, as a share of the quad half-size. */
    width: 0.1,
    /** Stitches round the band. */
    stitches: 30,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 e = vec2(p_radius, p_radius * p_tilt);
  vec2 q = uv / e;
  float rq = length(q);
  vec2 gq = uv / (e * e) / max(rq, 1e-4);
  float gl = max(length(gq), 1e-4);
  float d = (rq - 1.0) / gl;
  float w = p_width;
  float mid = 0.5 * (w - 0.02);
  float half_w = 0.5 * (w + 0.02);
  float db = abs(d - mid) - half_w;
  // Leather: darker where it meets the mouth, lighter on its outer edge, lighter again on its upper side.
  float across = clamp((d + 0.02) / (w + 0.02), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.35, 1.0, across));
  col = mix(col, c1, 0.25 * clamp(uv.y / max(p_radius * p_tilt, 0.1) * 0.5 + 0.5, 0.0, 1.0));
  // Stitches: short dashes on the middle of the band.
  float turn = atan(q.y, q.x) / 6.2831853;
  float dash = (abs(fract(turn * p_stitches) - 0.5) - 0.22) * 6.2831853 * rq * p_radius / p_stitches;
  float ds = max(abs(d - mid) - max(0.006, 0.07 * w), dash);
  float st = fillw(ds, 0.03);
  col = mix(col, c2, st);
  return vec4(inked(col, db), fill(db));
}`,
});

export const satchelFlap = defineShape({
  name: 'satchel-flap',
  about:
    'A satchel flap hinged at the back of the mouth. theta is how far it has turned up and over, in radians: 0 lies flat ' +
    'over the mouth, about 1.57 stands edge-on, past that it leans back. c0 leather, c1 its edge, c2 stitches and clasp.',
  params: {
    /** Hinge height, in quad half-size units (y up). */
    hinge: 0.2,
    /** Length of the flap from hinge to free edge when it lies flat, in the same units. */
    length: 0.6,
    /** Half-width at the hinge. */
    span: 0.6,
    /** Turn about the hinge in radians. */
    theta: 0,
    /** Corner rounding. */
    round: 0.12,
    /** Height of the mouth's centre in the quad, so the flap can be drawn smaller about it (y up). */
    org: 0,
    /** Scale of the whole flap about the mouth's centre; 1 is full size, 0 is gone. */
    k: 1,
  },
  glsl: `vec4 shape(vec2 uv0) {
  float kk = max(p_k, 0.001);
  vec2 uv = vec2(uv0.x, p_org + (uv0.y - p_org) / kk);
  float ty = p_hinge - p_length * cos(p_theta);
  float cy = 0.5 * (p_hinge + ty);
  float hh = max(0.5 * abs(p_hinge - ty), 0.035);
  // The flap narrows towards its free edge.
  float den = ty - p_hinge;
  den = abs(den) < 0.002 ? 0.002 : den;
  float tt = clamp((uv.y - p_hinge) / den, 0.0, 1.0);
  float wx = p_span * (1.0 - 0.16 * tt);
  float rr = min(p_round, min(hh * 0.9, wx * 0.9));
  float qx = abs(uv.x) - wx + rr;
  float qy = abs(uv.y - cy) - hh + rr;
  float d = length(max(vec2(qx, qy), 0.0)) + min(max(qx, qy), 0.0) - rr;
  float edge = clamp(-d / 0.07, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.8, edge));
  col = mix(col, c1, 0.18 * clamp((uv.y - cy) / hh * 0.5 + 0.5, 0.0, 1.0));
  // Stitching, inside the edge.
  float dsd = abs(d + 0.05) - 0.01;
  float dash = (abs(fract((uv.x + uv.y) * 22.0) - 0.5) - 0.28) * 0.05;
  col = mix(col, c2, fillw(max(dsd, dash), 0.03) * step(0.1, hh));
  // A clasp at the free edge.
  float clasp = ty + (den < 0.0 ? 0.1 : -0.1);
  float dc = length(vec2(uv.x, uv.y - clasp)) - 0.045;
  col = mix(col, c2, fillw(dc, 0.03) * step(0.2, hh));
  d *= kk;
  return vec4(inked(col, d), fill(d));
}`,
});
