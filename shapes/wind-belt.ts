// A conveyor belt seen from above: a long band whose half-height widens after a fork, with side rails and cross
// ticks that run along it. Distances are in effect units, so lines keep their weight at any quad size. The quad must
// be square (pass one size); the belt lies along x, centred on the quad.
import { defineShape } from '../core/define.ts';

export const windBelt = defineShape({
  name: 'wind-belt',
  about:
    'A conveyor belt from above: c0 the belt, c1 the ticks that run along it, c2 its rails. hl is the half-length in ' +
    'units, hh0 the half-height at the start and hh1 after the fork, which opens between fork0 and fork1 along x.',
  params: {
    /** Half-length, units. */
    hl: 3,
    /** Half-height at the start and after the fork, units. */
    hh0: 0.7,
    hh1: 1,
    /** Where the belt opens out, as x in units from the centre. */
    fork0: -0.5,
    fork1: 1,
    /** Distance between ticks, and how many ticks the belt carries past in one period (whole number). */
    pitch: 0.5,
    turns: 6,
    /** Strength of the ticks, 0..1. */
    ticks: 0.7,
    /** How far c0 is darkened toward black, 0..1. */
    shade: 0.5,
  },
  thin: 'hh0',
  glsl: `vec4 shape(vec2 uv) {
  float Q = SIZE.x;
  vec2 q = uv * Q;
  float k = smoothstep(p_fork0, p_fork1, q.x);
  float hh = mix(p_hh0, p_hh1, k);
  float dBody = max(abs(q.y) - hh, abs(q.x) - p_hl) / Q;
  float rail = stroke((abs(q.y) - hh + 0.04) / Q, 0.035 / Q);
  float x = q.x - floor(p_turns + 0.5) * p_pitch * U;
  float f = fract(x / max(p_pitch, 1e-3));
  float dd = min(f, 1.0 - f) * p_pitch / Q;
  float tick = stroke(dd, 0.07 / Q) * step(abs(q.y), hh - 0.08);
  vec3 body = c0 * (1.0 - p_shade);
  vec3 col = mix(body, c1, tick * p_ticks);
  col = mix(col, c2, rail);
  // The belt body keeps a firm edge so it reads as a solid surface and the slab under it stays covered.
  float a = fillw(dBody, 0.25);
  return vec4(inked(col, dBody), a);
}`,
});

type Slab = { kind: 'custom'; positions: number[]; indices: number[] };
const slabs = new Map<string, Slab>();

/**
 * The belt as a solid slab lying on the floor, in mesh-local axes [right, away, up]: its footprint matches the
 * shader's band (half-length hl, half-width hh0 opening to hh1 between fork0 and fork1 along x) and it stands
 * thick above the floor. The top face carries the belt shader; the side walls give it real thickness.
 */
export function windBeltSlab(hl: number, hh0: number, hh1: number, fork0: number, fork1: number, thick: number): Slab {
  const key = [hl, hh0, hh1, fork0, fork1, thick].map((v) => v.toFixed(4)).join('|');
  const cached = slabs.get(key);
  if (cached) return cached;
  const n = 16;
  const span = Math.max(fork1 - fork0, 1e-4);
  const halfAt = (x: number): number => {
    const t = Math.min(1, Math.max(0, (x - fork0) / span));
    return hh0 + (hh1 - hh0) * t * t * (3 - 2 * t);
  };
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number): number => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  const top: number[] = [];
  const bot: number[] = [];
  const topLow: number[] = [];
  const botLow: number[] = [];
  for (let i = 0; i <= n; i += 1) {
    const x = -hl + (2 * hl * i) / n;
    const h = halfAt(x);
    top.push(add(x, h, thick));
    bot.push(add(x, -h, thick));
    topLow.push(add(x, h, 0));
    botLow.push(add(x, -h, 0));
  }
  const tri = (a: number, b: number, c: number): void => { indices.push(a, b, c); };
  const quad = (a: number, b: number, c: number, d: number): void => { tri(a, b, c); tri(a, c, d); };
  for (let i = 0; i < n; i += 1) {
    quad(top[i]!, bot[i]!, bot[i + 1]!, top[i + 1]!);
    quad(topLow[i]!, topLow[i + 1]!, botLow[i + 1]!, botLow[i]!);
    quad(top[i]!, top[i + 1]!, topLow[i + 1]!, topLow[i]!);
    quad(bot[i]!, botLow[i]!, botLow[i + 1]!, bot[i + 1]!);
  }
  quad(top[0]!, topLow[0]!, botLow[0]!, bot[0]!);
  quad(top[n]!, bot[n]!, botLow[n]!, topLow[n]!);
  const slab: Slab = { kind: 'custom', positions, indices };
  slabs.set(key, slab);
  return slab;
}
