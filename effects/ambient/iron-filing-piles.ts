import { clamp01, defineEffect, keys, TAU, type Fx, type RngLike, type Role } from '../../core/index.ts';

type Param = 'count' | 'piles' | 'spread' | 'heap' | 'drop' | 'grain' | 'bounce' | 'strays' | 'dust' | 'fines';

interface Pile { x: number; z: number; r: number }

interface Filing {
  /** Heap index, or -1 for a loose filing skittering onto the floor. */
  pile: number;
  birth: number;
  x0: number; y0: number; z0: number;
  rx: number; rz: number;
  /** Bounce restitution kept by this filing. */
  e: number;
  rot0: number; spin: number; aspect: number; size: number;
  color: Role;
  glow: number;
}

/** Half-height of the heap profile at radius rho (0..1), as a fraction of its base radius. */
const PROFILE: readonly (readonly [number, number])[] = [
  [1, 0], [0.82, 0.16], [0.58, 0.4], [0.34, 0.64], [0.14, 0.82], [0, 0.88],
];
const HEAP: { kind: 'lathe'; profile: readonly (readonly [number, number])[]; segments: number } = {
  kind: 'lathe', profile: PROFILE, segments: 10,
};

const smooth = (t: number): number => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

function heapFrac(rho: number): number {
  if (rho >= 1) return 0;
  if (rho <= 0) return 0.88;
  for (let i = 0; i < PROFILE.length - 1; i++) {
    const a = PROFILE[i]!;
    const b = PROFILE[i + 1]!;
    if (rho <= a[0] && rho >= b[0]) {
      const t = (a[0] - rho) / (a[0] - b[0]);
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return 0;
}

/** Downward pull on a filing, in units per second squared, before the game's gravity. */
const GRAVITY = 22;

function sift(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { count, piles, spread, heap, drop, grain, bounce, strays, dust, fines } = fx.p as Record<Param, number>;
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const solid = fx.look.solid > 0;
    const floorY = fx.look.floor ? fx.look.floor.y : 0;
    const P = Math.max(1, Math.round(piles));
    const spreadS = spread * k;
    const heapS = heap * k;
    const dropS = drop * k * (calm ? 0.72 : 1);
    const grainS = grain * k;
    const emit = 0.85;

    // Heaps sit in a slightly staggered row across the floor, so the flat projection keeps every heap on the bounce
    // line while the lit floor view still shows them spread in depth.
    const heaps: Pile[] = [];
    for (let j = 0; j < P; j++) {
      const x = P > 1 ? (j - (P - 1) / 2) * (2 * spreadS / (P - 1)) + fx.rand.range(-0.04, 0.04) * k : 0;
      const z = (fx.rand.range(-0.16, 0.16) + (P > 1 ? (j % 2 ? 0.06 : -0.06) : 0)) * k;
      const r = heapS * fx.rand.range(0.92, 1.08);
      heaps.push({ x, z, r });
    }

    const grow = (t: number): number => smooth((t - 0.38) / 1.45);
    const exit = (t: number): number => 1 - smooth((t - (D - 0.5)) / 0.38);
    const terrainAt = (x: number, z: number, g: number): number => {
      let h = 0;
      for (let j = 0; j < heaps.length; j++) {
        const p = heaps[j]!;
        const dx = x - p.x;
        const dz = z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < p.r * p.r) {
          const hh = p.r * heapFrac(Math.sqrt(d2) / p.r) * g;
          if (hh > h) h = hh;
        }
      }
      return h;
    };

    // The heaps themselves: low solid mounds on the floor that swell as the filings gather and shrink away at the end.
    for (const p of heaps) {
      fx.mesh({
        name: 'piles',
        geometry: HEAP,
        size: u => p.r * grow(u * D) * exit(u * D),
        pos: [p.x, -p.z, floorY],
        color: 'secondary', color2: 'primary', color3: 'accent',
        rim: 0.45, emissive: 0.04, fallback: 'none',
      });
    }

    // The bouncing filings: released from above the middle, hopping toward their heap, rolling onto its slope and
    // resting as speckles on the growing mound. Loose strays skip past the heaps and stop on the floor.
    const poolPile = Math.max(1, Math.round(count * 3));
    const poolStray = Math.max(1, Math.round(strays * 3));
    fx.sim<Filing[]>({
      name: 'filings',
      facing: 'upright',
      init(rng: RngLike): Filing[] {
        const list: Filing[] = [];
        const addOne = (stray: boolean): void => {
          const pile = stray ? -1 : list.length % P;
          const size = grainS * rng.range(0.74, 1.16);
          const birth = rng.range(0, emit);
          const y0 = floorY + dropS * rng.range(0.94, 1.03) + rng.range(0, 0.06) * k;
          let rx = 0;
          let rz = 0;
          if (stray) {
            let placed = false;
            for (let a = 0; a < 8 && !placed; a++) {
              const ang = rng.angle();
              const rad = spreadS + heapS * rng.range(-0.2, 0.75);
              const cx = Math.cos(ang) * rad;
              const cz = Math.sin(ang) * rad * 0.42 + rng.range(-0.1, 0.1) * k;
              let clear = true;
              for (const p of heaps) {
                if (Math.hypot(cx - p.x, cz - p.z) < p.r * 1.04) clear = false;
              }
              if (clear || a === 7) { rx = cx; rz = cz; placed = clear; }
            }
          } else {
            const p = heaps[pile]!;
            const rho = Math.sqrt(rng.next()) * 0.94;
            const ang = rng.angle();
            rx = p.x + Math.cos(ang) * rho * p.r;
            rz = p.z + Math.sin(ang) * rho * p.r;
          }
          // Each filing is shaken from a broad band above the row, a little to the inner side of where it lands, so
          // it falls, hits the floor beside its heap and hops inward onto it.
          const inward = Math.abs(rx) > 0.05 ? -Math.sign(rx) : rng.sign();
          const off = rng.range(0.16, 0.48) * k * (stray ? 0.7 : 1);
          const x0 = rx + inward * off + rng.range(-0.06, 0.06) * k;
          const z0 = rz + rng.range(-0.32, 0.32) * k;
          const eBase = bounce * (stray ? 1.08 : 1) * rng.range(0.86, 1.12);
          const e = Math.min(0.76, calm ? Math.min(0.32, eBase * 0.5) : eBase);
          const pick = rng.next();
          const color: Role = pick < 0.44 ? 'primary' : pick < 0.7 ? 'secondary' : pick < 0.94 ? 'accent' : 'core';
          list.push({
            pile, birth, x0, y0, z0, rx, rz, e,
            rot0: rng.angle(), spin: rng.range(-9, 9) * (calm ? 0.4 : 1),
            aspect: rng.range(2.6, 5), size, color,
            glow: color === 'core' ? 0.3 : color === 'accent' ? 0.12 : color === 'primary' ? 0.06 : 0.04,
          });
        };
        for (let i = 0; i < poolPile; i++) addOne(false);
        for (let i = 0; i < poolStray; i++) addOne(true);
        return list;
      },
      step() {
        // Every path is the closed form of its bounce under gravity and wind; the state is the seed's release plan.
      },
      draw(list, pen, t, io) {
        const end = exit(t);
        if (end <= 0.002) return;
        const nP = Math.min(poolPile, Math.max(0, Math.round(count * io.intensity * io.density)));
        const nS = Math.min(poolStray, Math.max(0, Math.round(strays * io.intensity * io.density)));
          const g = GRAVITY * Math.max(0.02, io.gravity);
          const wind = io.wind;
          const fy = io.floor ? io.floor.y : floorY;
          const alpha = solid ? 1 : Math.min(1, end * 1.15);
          const drawOne = (f: Filing): void => {
            const tau = t - f.birth;
            if (tau < 0) return;
            const lift = f.size * f.aspect * 0.28;
            const h = Math.max(0.08, f.y0 - fy);
          const T1 = Math.sqrt(2 * h / g);
          const e = f.e;
          const e2 = e * e;
          const e3 = e2 * e;
          const e4 = e2 * e2;
          const e6 = e4 * e2;
          const T = T1 * (1 + 2 * (e + e2 + e3));
          const w = T1 * (1 + 2 * (e2 + e4 + e6));
          const d1 = 2 * T1 * e;
          const d2 = 2 * T1 * e2;
          const d3 = 2 * T1 * e3;
          let s: number;
          if (tau >= T) s = 1;
          else if (tau <= T1) s = tau / w;
          else {
            const u = tau - T1;
            const s0 = T1 / w;
            const s1 = (2 * T1 * e2) / w;
            const s2 = (2 * T1 * e4) / w;
            const s3 = (2 * T1 * e6) / w;
            if (u <= d1) s = s0 + s1 * (u / d1);
            else if (u <= d1 + d2) s = s0 + s1 + s2 * ((u - d1) / d2);
            else s = s0 + s1 + s2 + s3 * clamp01((u - d1 - d2) / d3);
          }
          const travel = Math.min(tau, T);
          const x = f.x0 + (f.rx - f.x0) * s + 0.5 * wind * travel * travel;
          const z = f.z0 + (f.rz - f.z0) * s;
          const gr = grow(t);
          let y: number;
          if (tau >= T) {
            y = terrainAt(f.rx, f.rz, gr) + lift;
          } else {
            const base = terrainAt(x, z, gr) + lift;
            if (tau <= T1) y = base + h - 0.5 * g * tau * tau;
            else {
              const u = tau - T1;
              let q: number;
              let A: number;
              if (u <= d1) { q = u / d1; A = h * e2; }
              else if (u <= d1 + d2) { q = (u - d1) / d2; A = h * e4; }
              else { q = clamp01((u - d1 - d2) / d3); A = h * e6; }
              y = base + 4 * A * q * (1 - q);
            }
          }
          const rot = tau >= T ? f.rot0 * 0.35 : f.rot0 + f.spin * tau;
          pen.mark({
            x, y: y + fy, z, size: f.size * end, aspect: f.aspect, rot, sprite: 'spark',
            color: f.color, glow: f.glow * (0.4 + 0.6 * end), alpha,
          });
        };
        for (let i = 0; i < nP; i++) drawOne(list[i]!);
        for (let i = 0; i < nS; i++) drawOne(list[poolPile + i]!);
      },
    });

    // Dust kicked off the floor and heap feet by the landing filings.
    const rowHalf = P > 1 ? spreadS * 0.96 : heapS * 1.2;
    fx.sprites({
      name: 'dust', sprite: 'puff', at: 0.4, count: Math.max(1, Math.round(dust * k)), emit: 1.3, life: [0.32, 0.62],
      from: { shape: 'line', from: [-(P > 1 ? rowHalf : heapS), floorY + 0.04], to: [P > 1 ? rowHalf : heapS, floorY + 0.04] },
      dir: Math.PI / 2, spread: 1.45, speed: [0.45 * k, 1.5 * k], gravity: -0.85, drag: 2.7,
      depthOffset: p => (p.r[0] - 0.5) * 0.52 * k,
      size: [0.085 * k, 0.19 * k], sizeOver: keys([0, 0.34], [0.32, 1], [1, 0]),
      alphaOver: keys([0, 0.85], [0.28, 1], [1, 0]),
      color: ['accent', 'primary', 'secondary'], alpha: 0.85, glow: 0.05,
    });

    // Fine filings glittering through the falling curtain and drifting down in depth around it.
    const top = floorY + dropS * 0.88;
    const boxW = P > 1 ? 2 * spreadS + 0.45 * k : 2 * heapS + 0.35 * k;
    fx.field({
      name: 'fines', sprite: 'mote', count: Math.max(1, Math.round(fines * fx.intensity)),
      emit: 0.9, life: [0.28, 0.6],
      from: { shape: 'box', w: boxW, h: 0.42 * k, at: [0, top] },
      depth: 0.95 * k,
      dir: -Math.PI / 2, spread: 0.9, speed: [0.15 * k, 1 * k], gravity: 9.5 * k, drag: 1.6, dragZ: 1.4,
      flow: { strength: 0.28, scale: 0.75, scroll: 1.2, z: 0.3 },
      size: [0.018 * k, 0.04 * k], aspect: [1.4, 2.6],
      sizeOver: keys([0, 0], [0.18, 1], [0.72, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.2, 0.9], [0.65, 0.8], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.3,
    });

    fx.sound('click', { at: 0.4, pitch: 1.5, volume: 0.36 });
    fx.sound('tick', { at: 0.66, pitch: 1.75, volume: 0.28 });
    fx.sound('click', { at: 1, pitch: 2.05, volume: 0.22 });
    fx.sound('tick', { at: 1.42, pitch: 2.2, volume: 0.18 });
    fx.sound('sparkle', { at: 1.9, pitch: 1.3, volume: 0.2 });
    fx.feel({ at: 0.4, shake: 0.05 });
  };
}

export default defineEffect({
  id: 'ambient.iron-filing-piles',
  title: 'Iron filings bouncing into piles',
  category: 'ambient',
  use: 'Play on a metal or glass work surface when a pinch of iron filings is sprinkled down to bounce and gather into small heaps.',
  find: {
    en: ['iron filings bouncing into piles', 'iron filings heaps', 'metal filings settling in piles', 'ferrous shavings bouncing and piling'],
    zh: ['铁屑弹跳成堆', '铁粉弹落堆起', '铁屑掉落堆积', '金属碎屑弹入小堆'],
  },
  events: ['item.drop'],
  kind: 'grains',
  objects: [],
  timing: 'once',
  duration: 3,
  extent: 2.1,
  extentMax: 2.7,
  center: [0, 0.95],
  params: {
    count: { default: 340, min: 120, max: 480, about: 'Number of iron filings shaken into the air.' },
    piles: { default: 4, min: 2, max: 5, about: 'Number of heaps the filings bounce into.' },
    spread: { default: 1.24, min: 0.85, max: 1.5, about: 'Half the width of the row of heaps.' },
    heap: { default: 0.42, min: 0.3, max: 0.58, about: 'Base radius of each heap.' },
    drop: { default: 1.8, min: 1.25, max: 2.3, about: 'Height from which the filings are released.' },
    grain: { default: 0.036, min: 0.026, max: 0.05, about: 'Half-width of a filing sliver.' },
    bounce: { default: 0.5, min: 0.26, max: 0.66, about: 'Share of speed a filing keeps on each bounce.' },
    strays: { default: 30, min: 8, max: 44, about: 'Loose filings that skitter onto the floor around the heaps.' },
    dust: { default: 22, min: 6, max: 30, about: 'Dust puffs kicked up where the filings land.' },
    fines: { default: 650, min: 260, max: 1400, about: 'Fine airborne filings glittering through the shower.' },
  },
  variants: {
    magnetLab: {
      about: 'A dense dark sprinkle of fine filings pours from higher and divides among five small heaps.',
      colors: ['#c9d3de', '#3e4650', '#ffe0a3'],
      params: { count: 420, piles: 5, spread: 1.34, heap: 0.34, drop: 2.05, grain: 0.032, bounce: 0.56, strays: 36, dust: 14, fines: 1000 },
    },
    coarseSwarf: {
      about: 'Coarse bright swarf drops from low and hops hard into two wide heaps.',
      colors: ['#e6f0f8', '#4c5c6e', '#ffb46b'],
      params: { count: 150, piles: 2, spread: 1.05, heap: 0.58, drop: 1.3, grain: 0.05, bounce: 0.66, strays: 10, dust: 24, fines: 420 },
    },
    softSift: {
      about: 'A slow soft sift of filings settles gently into three neat low heaps.',
      colors: ['#b9c6d4', '#2f3b4a', '#ffe8b8'],
      params: { count: 260, piles: 3, spread: 0.98, heap: 0.46, drop: 1.28, grain: 0.038, bounce: 0.26, strays: 16, dust: 8, fines: 520 },
    },
  },
  build: sift(false),
  reduced: sift(true),
});
