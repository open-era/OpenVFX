import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { crustLoaf, crustShadow, speckDot } from '../../shapes/bread-crust-speckles.ts';

type Knobs = 'loaf' | 'length' | 'count' | 'speckSize' | 'bloom' | 'cover' | 'contact';

const DURATION = 2.6;
/** Seconds the loaf takes to swell up from the floor. */
const GROW = 0.26;
/** Seconds everything takes to crumble away at the end. */
const EXIT = 0.42;
/** Seconds one speckle takes to bloom out of the crust. */
const POP = 0.26;
/** Everything is gone by here, well before the end so stepped themes never hold a half-gone frame. */
const ENDS = DURATION - 0.15;
const LEAVE = ENDS - EXIT;
/** Seconds the speckles take to sink back into the crust, finishing while it is still nearly whole. */
const SPOT_EXIT = 0.13;
const MAX_SPECKLES = 13;

const unit = clamp01;

/** Van der Corput radical inverse: low-discrepancy numbers that scatter evenly for any prefix. */
function vdc(index: number, base: number): number {
  let n = index + 1;
  let d = 1;
  let v = 0;
  while (n > 0) {
    d *= base;
    v += (n % base) / d;
    n = Math.floor(n / base);
  }
  return v;
}

interface Spot {
  /** Ground-local position on the joined dome surface: right, away, height. */
  x: number;
  y: number;
  z: number;
  /** Seeded size factor, turn, tilt and entrance phase. */
  size: number;
  rot: number;
  tilt: number;
  rnd: number;
}

/**
 * Evenly scattered spots on the crust of two joined domes (left and right halves, centres at -d and +d).
 * Low-discrepancy samples fill the loaf's drawn silhouette evenly and are lifted onto the dome surface:
 * in a flat projection they land where they were sampled, and in 3D they sit on the visible front and crown.
 */
function spotsOnCrust(fx: Fx<Knobs>, R: number, L: number, cover: number): Spot[] {
  const d = L * R;
  const W = R * (1 + L);
  const qmin = -0.5 + (1 - cover) * 1.1;
  const qmax = 0.9;
  const out: Spot[] = [];
  let k = 0;
  while (out.length < MAX_SPECKLES && k < 900) {
    const side = out.length % 2;
    const ctr = side === 0 ? -d : d;
    const other = side === 0 ? d : -d;
    const X = (vdc(k, 2) * 2 - 1) * W + fx.rand.range(-0.05, 0.05) * R;
    const Y2 = (-0.5 + 1.42 * vdc(k, 3)) * R + fx.rand.range(-0.05, 0.05) * R;
    const size = fx.rand.range(0.72, 1.24);
    const rot = fx.rand.angle();
    const tilt = fx.rand.range(0, 0.34);
    const rnd = fx.rand.next();
    k += 1;
    const dx = X - ctr;
    const rhoSq = R * R - dx * dx;
    if (Math.abs(dx) <= R * 0.97 && rhoSq > 0) {
      const rho = Math.sqrt(rhoSq);
      const q = Y2 / rho;
      if (q >= qmin && q <= qmax) {
        const theta = Math.asin(Math.min(1, Math.max(-0.5, q))) - Math.PI / 3;
        const y = rho * Math.sin(theta);
        const z = rho * Math.cos(theta);
        const dxo = X - other;
        // Skip the valley where the other dome covers this bit of crust.
        if (dxo * dxo + y * y + z * z >= R * R * 1.06) {
          // Seat the fleck a little inside the crust so only its cap shows.
          const seat = 0.965;
          out.push({ x: ctr + dx * seat, y: y * seat, z: z * seat, size, rot, tilt, rnd });
        }
      }
    }
  }
  return out;
}

function buildSpeckles(fx: Fx<Knobs>): void {
  const { loaf, length, count, speckSize, bloom, cover, contact } = fx.p;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const R = loaf * k;
  const L = length;
  const n = Math.min(MAX_SPECKLES, Math.max(1, Math.round(count)));
  const growDur = calm ? GROW * 1.25 : GROW;
  const t0 = GROW * 0.95;

  const time = (u: number): number => u * DURATION;
  const growAt = (t: number): number => unit(t / growDur);
  const enter = (t: number): number => (calm ? ease.outCubic(growAt(t)) : ease.outBack(growAt(t)));
  const leaveAt = (t: number): number => unit((t - LEAVE) / EXIT);
  const exit = (t: number): number => 1 - ease.in(leaveAt(t));
  const spotExit = (t: number): number => 1 - ease.out(unit((t - LEAVE) / SPOT_EXIT));
  const pop = (dt: number): number => {
    const x = unit(dt / POP);
    return x <= 0 ? 0 : calm ? ease.outCubic(x) : ease.outBack(x);
  };

  const spots = spotsOnCrust(fx, R, L, cover).slice(0, n);

  // 1. Toasted contact shadow on the floor beneath the loaf.
  const reach = 0.86 + 0.16 * contact;
  const shadowW = (R * (1 + L) * 1.06 + 0.04) * reach;
  const shadowH = (R * 0.82 + 0.04) * reach;
  fx.shape(crustShadow, {
    name: 'shadow',
    space: 'ground',
    dur: DURATION,
    pos: [0, 0],
    size: [u => shadowW * enter(time(u)) * exit(time(u)), u => shadowH * enter(time(u)) * exit(time(u))],
    color: 'secondary',
    color2: 'accent',
    color3: 'secondary',
    alpha: u => unit(time(u) / 0.16) * unit(exit(time(u)) * 1.6),
    glow: 0.05,
    p: { radius: 0.86, rim: 0.62, deep: calm ? 0.5 : 0.56, halo: calm ? 0.34 : 0.4 },
  });

  // 2. The loaf: two domed halves overlapping along the ground axis, rising out of the floor and shrinking away.
  const turn = fx.rand.range(-0.06, 0.06);
  const crustSize = (u: number): number => R * enter(time(u)) * exit(time(u));
  const crust = (count: number, radius: number, pos?: [number, number, number]): void =>
    fx.mesh({
      name: 'crust',
      geometry: 'dome',
      dur: DURATION,
      count,
      radius,
      ...(pos ? { pos } : {}),
      rot: turn,
      variation: calm ? 0 : 0.05,
      size: crustSize,
      rim: 0.95,
      emissive: 0.14,
      color: 'gold',
      color2: 'secondary',
      color3: 'accent',
      fallback: {
        shape: crustLoaf,
        spec: {
          name: 'crust',
          dur: DURATION,
          pos: [0, 0.25 * R],
          size: [u => crustSize(u) * (1 + L) * 1.08, u => crustSize(u) * 0.75 * 1.08],
          color: 'gold',
          color2: 'secondary',
          color3: 'accent',
          alpha: u => unit(exit(time(u)) * 2),
          glow: 0,
          p: { l: L, wx: (1 + L) * 1.08, wy: 0.75 * 1.08, cut: 1 },
        },
      },
    });
  if (calm) {
    // Reduced motion halves a mesh batch's count, so the two halves are placed on their own here.
    crust(1, 0, [-L * R, 0, 0]);
    crust(1, 0, [L * R, 0, 0]);
  } else {
    crust(2, L * R);
  }

  // 3. The speckles: small toasted flecks seated on the crust, blooming one after another evenly across it.
  const spotBase = speckSize * k;
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i]!;
    const at = t0 + bloom * (i + 0.55 * s.rnd) / n;
    const base = spotBase * s.size;
    const bloomCurve = (u: number): number => {
      const t = time(u);
      return base * pop(t - at) * spotExit(t);
    };
    fx.mesh({
      name: 'speckles',
      geometry: 'chunks',
      dur: DURATION,
      pos: [s.x, s.y, s.z],
      size: bloomCurve,
      rot: s.rot,
      tilt: s.tilt,
      speed: 0,
      lift: 0,
      gravity: 0,
      spin: 0,
      variation: 0,
      rim: 0.35,
      emissive: 0.1,
      color: 'secondary',
      color2: 'secondary',
      color3: 'accent',
      fallback: {
        shape: speckDot,
        spec: {
          name: 'speckles',
          dur: DURATION,
          pos: [s.x, 0.5 * s.y + 0.866 * s.z],
          size: u => bloomCurve(u) * 0.95,
          color: 'secondary',
          color2: 'accent',
          alpha: u => unit(pop(time(u) - at) * 1.4) * unit(spotExit(time(u)) * 1.5),
          glow: 0,
          p: { radius: 0.66 },
        },
      },
    });
  }

  fx.sound('whoosh', { at: 0.02, volume: 0.18, pitch: 0.9 });
  fx.sound('pop', { at: t0, volume: 0.26 });
}

export default defineEffect({
  id: 'ambient.bread-crust-speckles',
  title: 'Brown speckles on bread',
  category: 'ambient',
  use: 'Play at the centre of a baked loaf on the floor as small toasted brown speckles bloom evenly across its crust.',
  find: {
    en: ['brown speckles on bread', 'even brown speckles on a loaf', 'speckled crust', 'toasted bran spots on bread', 'whole grain flecks spread over a loaf', 'sesame crust dots'],
    zh: ['面包上的棕色斑点', '均匀的棕色面包斑点', '烤面包外皮上的小褐点', '全麦面包外壳斑点', '面包表皮斑点均匀'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.45,
  extentMax: 1.8,
  center: [0, 0.25],
  kind: 'grains',
  objects: ['crust'],
  params: {
    loaf: { default: 0.72, min: 0.56, max: 0.94, about: 'Radius of the domed crown; sets the loaf size.' },
    length: { default: 0.5, min: 0.12, max: 0.62, about: 'How far the two domes pull apart along the loaf; 0.12 is a round bun, 0.62 a long batard.' },
    count: { default: 11, min: 5, max: 13, about: 'Number of toasted speckles spread across the crust.' },
    speckSize: { default: 0.075, min: 0.05, max: 0.105, about: 'Radius of each speckle on the crust.' },
    bloom: { default: 1.15, min: 0.55, max: 1.6, about: 'Seconds the speckles take to dot the crust from first to last.' },
    cover: { default: 0.85, min: 0.45, max: 0.95, about: 'How far down the crust from the crown the speckles spread.' },
    contact: { default: 1, min: 0.6, max: 1.5, about: 'Size of the toasted contact shadow on the floor beneath the loaf.' },
  },
  variants: {
    rye: {
      about: 'A dark malty rye batard crowded with coarse toasted flecks.',
      colors: ['#9a5a30', '#3c2318', '#c98a52', '#ffe2bb'],
      params: { count: 13, speckSize: 0.095, cover: 0.92, length: 0.6, bloom: 1.05 },
    },
    sesame: {
      about: 'A pale milk-bread batard dotted with small golden-brown seed specks.',
      colors: ['#efc46c', '#8a5222', '#e3a94e', '#fff4da'],
      params: { count: 12, speckSize: 0.06, cover: 0.72, length: 0.46, bloom: 1.3 },
    },
    charred: {
      about: 'A thick round boule with large dark blistered spots that spread quickly.',
      colors: ['#b0652c', '#2a150d', '#7d3f1e', '#ffd9a6'],
      params: { count: 13, speckSize: 0.105, cover: 0.95, length: 0.2, loaf: 0.82, bloom: 0.7, contact: 1.25 },
    },
    miniBun: {
      about: 'A small round bun with a few fine speckles, light and quick.',
      colors: ['#e8b25a', '#6d3d1a', '#f6c877', '#fff0cd'],
      scale: 0.72, speed: 1.15,
      params: { loaf: 0.6, length: 0.14, count: 7, speckSize: 0.058, bloom: 0.65, contact: 0.8 },
    },
  },
  build(fx) {
    buildSpeckles(fx);
  },
});
