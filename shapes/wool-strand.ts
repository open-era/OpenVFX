import type { Vec3 } from '../core/types.ts';

const TAU = Math.PI * 2;

/** Half-length of the straight part of the strand in span-relative (uv) units, as on the flat card. */
export const WOOL_HALF = 0.68;

/** The spatial shape of the spun wool strand: its swept centre line, twisted plies and the fibers rooted on it. */
export interface WoolStrand {
  /** Half-size of the strand close-up in effect units. */
  span: number;
  /** Thickness parameter of the yarn, in span-relative units. */
  radius: number;
  /** Depth of the loose bend in the strand, in span-relative units. */
  bend: number;
  /** Amplitude of the traveling flex, in span-relative units. */
  sway: number;
  /** Number of ply ridges per half-span. */
  turns: number;
  /** Reach of the brushed nap, in span-relative units. */
  length: number;
  /** Per-play phase offset, 0..1, so two plays are not the same picture. */
  phase: number;
  /** Silhouette radius of the cord in effect units. */
  r: number;
}

/** Furthest span-relative position along the strand a fiber roots at, including the rounded end cap. */
export function woolReach(w: WoolStrand, longHair: boolean): number {
  return WOOL_HALF + w.radius * (longHair ? 0.43 : 0.72);
}

/** A fixed 0..1 random number for fiber i's k-th draw, taken from the play's phase so it repeats every loop. */
export function woolHash(i: number, k: number, phase: number): number {
  const v = Math.sin(i * 127.1 + k * 311.7 + phase * 74.7) * 43758.5453;
  return v - Math.floor(v);
}

/** The strand's centre line in space at span-relative position xu (world x = xu * span) and loop phase u (0..1). */
export function woolCentre(xu: number, u: number, w: WoolStrand): Vec3 {
  const t = TAU * (u + w.phase);
  const wave = 4.85 * xu + w.sway * Math.sin(t);
  const y = w.span * (0.38 * xu + w.bend * Math.sin(wave) + w.sway * Math.sin(t - 3.6 * xu));
  // The cord also winds toward and away from the viewer, flexing in depth with the same slow sway.
  const z = w.span * (0.17 * Math.sin(1.85 * xu + 0.45 + 0.5 * Math.sin(t)) + 0.42 * w.sway * Math.sin(t - 2.4 * xu));
  return [xu * w.span, y, z];
}

/** A point on one of the two twisted plies at xu: `ply` is 0 or 1; the helix winds both upward and through depth. */
export function woolPly(xu: number, u: number, ply: number, w: WoolStrand): Vec3 {
  const [x, y, z] = woolCentre(xu, u, w);
  const turn = TAU * (w.turns * xu + w.phase * 0.37) + ply * Math.PI;
  const o = w.r * 0.42;
  return [x, y + o * Math.cos(turn), z + o * Math.sin(turn)];
}

/** Root and tip of one fiber rooted on the cord, in effect units. */
export interface WoolFiber {
  root: Vec3;
  tip: Vec3;
}

/**
 * One fiber rooted on the cord at span-relative xu, on its upper (side = 1) or lower (side = -1) side.
 * `r` holds four fixed random numbers for the fiber; `freq` is its roots per span along the cord.
 */
export function woolFiber(xu: number, u: number, side: number, r: readonly [number, number, number, number], longHair: boolean, freq: number, w: WoolStrand): WoolFiber {
  const t = TAU * (u + w.phase);
  const [cx, cy, cz] = woolCentre(xu, u, w);
  // The root sits on the cord's rounded surface: its radius narrows over the end caps.
  let rootR = w.radius * (longHair ? 0.81 : 0.67);
  const end = Math.abs(xu) - WOOL_HALF;
  if (end > 0) {
    const cap = 0.92 * w.radius;
    rootR *= Math.sqrt(Math.max(0, 1 - (end * end) / (cap * cap)));
  }
  // Fibers fan around the cord's cross-section into depth as well as up and down, mostly hugging the upright silhouette.
  const beta = (r[3] * 2 - 1) * 0.68;
  const up = side * Math.cos(beta), deep = Math.sin(beta);
  const rootX = cx + w.span * 0.018 * Math.sin(t + TAU * r[2]);
  const rootY = cy + rootR * w.span * up;
  const rootZ = cz + rootR * w.span * deep;
  const len = (0.47 + 0.51 * r[0]) * (longHair ? 1.48 : 1) * w.length;
  // The fiber leans along the strand with a side bias and a traveling flex, and curls slightly toward its tip.
  const s = 0.5 + 0.5 * r[2];
  const curl = (longHair ? 0.37 : 0.48) * Math.sin(5.7 * s + TAU * r[1] + 0.42 * Math.sin(t + r[2] * 8)) * s;
  const lean = (0.75 + 0.43 * Math.sin(t - 4.8 * xu)) * side;
  const dx = w.span * (len * lean + curl) / freq;
  const dy = len * w.span * up;
  const dz = len * w.span * deep;
  return {
    root: [rootX, rootY, rootZ],
    tip: [rootX + dx, rootY + dy, rootZ + dz],
  };
}
