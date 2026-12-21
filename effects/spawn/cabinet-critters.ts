import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cabinetCritter, curioCabinet } from '../../shapes/spawn-cabinet-critters.ts';

type Params =
  | 'creatures'
  | 'size'
  | 'leap'
  | 'spread'
  | 'hops'
  | 'cabinetSize'
  | 'doorSwing'
  | 'sparkles'
  | 'puffs'
  | 'glow';

// Ballistic hops use one gravity, so every creature's arc is a closed-form piecewise parabola.
const G = 16;
const REST_E = 0.36;
const FRICTION = 0.55;
const STAGGER = 0.48;
const DUR_CAP = 1.68;
/** Bottom of the critter's feet in its own uv space, so it rests on the floor. */
const FOOT = 0.685;
/** How much shader squash (p_squash) shortens the critter's height, so its feet stay planted. */
const SQUASH_SHORTEN = 0.48;

interface Segment {
  t0: number;
  t1: number;
  x0: number;
  vx: number;
  y0: number;
  vy: number;
}

interface Flight {
  idx: number;
  at: number;
  dur: number;
  t1: number;
  totalFlight: number;
  restX: number;
  restY: number;
  size: number;
  side: number;
  ear: number;
  flip: number;
  phase: number;
  blinkPhase: number;
  lookPhase: number;
  segments: Segment[];
  lands: { t: number; x: number }[];
}

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const S = fx.p.cabinetSize;
  const Hc = 0.95 * S * k;
  const n = Math.max(2, Math.round(fx.p.creatures));
  const hops = Math.max(0, Math.round(fx.p.hops));

  // ---- 1. The curio cabinet stands on the floor at the origin, its doors swinging open as the critters burst out.
  const rattleAmp = calm ? 0 : fx.rand.range(0.014, 0.03);
  const rattlePhase = fx.rand.range(0, Math.PI * 2);
  const rattle = (u: number): number =>
    rattleAmp * Math.sin(u * 95 + rattlePhase) * Math.exp(-u * 27);
  const openCurve = keys([0, 0], [0.035, 0.16], [0.10, 1], [0.15, 0.93], [0.21, 1], [1, 1]);
  fx.shape(curioCabinet, {
    name: 'cabinet',
    dur: fx.duration,
    pos: [0, 0.94 * Hc],
    size: Hc,
    rot: rattle,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: keys([0, 1], [0.84, 1], [0.97, 0], [1, 0]),
    glow: flat ? 0.08 : 0.26,
    p: {
      open: (u) => fx.p.doorSwing * openCurve(u),
      glow: fx.p.glow,
    },
  });

  // ---- 2. Plan the leaping critters: staggered launches, parabolic leaps and little bounces under gravity.
  const flights: Flight[] = [];
  const stagger = n > 1 ? STAGGER / (n - 1) : 0;
  for (let i = 0; i < n; i++) {
    const size = 0.30 * fx.p.size * k * fx.rand.range(0.86, 1.18);
    const restY = size * FOOT;
    const x0 = fx.rand.range(-0.16, 0.16) * Hc;
    const y0 = fx.rand.range(0.68, 0.93) * Hc;
    const side = i % 2 === 0 ? 1 : -1;
    const spreadSlot = (i * 0.6180339887 + 0.19) % 1;
    const distMix = 0.68 * spreadSlot + 0.32 * fx.rand.next();
    const dist = (0.36 + 0.88 * distMix) * fx.p.spread * (0.85 + 0.15 * S);
    const xLand = side * dist + x0 * 0.3;
    const hA = (0.44 + 0.36 * fx.rand.next()) * fx.p.leap * (0.82 + 0.18 * S);
    const vy = Math.sqrt(2 * G * hA);
    const t1 = (vy + Math.sqrt(vy * vy + 2 * G * Math.max(0.05, y0 - restY))) / G;
    const vx = (xLand - x0) / t1;
    const flip = calm ? 0 : fx.rand.next() < 0.55 ? (fx.rand.next() < 0.5 ? 1 : -1) : 0;
    const ear = fx.rand.range(0.72, 1.32);
    const phase = fx.rand.range(0, Math.PI * 2);
    const blinkPhase = fx.rand.range(0, 1);
    const lookPhase = fx.rand.range(0, Math.PI * 2);

    const segments: Segment[] = [{ t0: 0, t1, x0, vx, y0, vy }];
    const lands: { t: number; x: number }[] = [{ t: t1, x: x0 + vx * t1 }];
    let tCur = t1;
    let xCur = lands[0]!.x;
    let impact = Math.max(0, -(vy - G * t1));
    for (let b = 1; b <= hops; b++) {
      const vb = Math.min(impact * REST_E, 2.35);
      const tb = (2 * vb) / G;
      const vxb = vx * FRICTION ** b;
      segments.push({ t0: tCur, t1: tCur + tb, x0: xCur, vx: vxb, y0: restY, vy: vb });
      xCur += vxb * tb;
      tCur += tb;
      lands.push({ t: tCur, x: xCur });
      impact = vb;
    }
    const totalFlight = tCur;
    const dur = Math.min(DUR_CAP, Math.max(1.22, totalFlight / 0.78 + 0.06));
    flights.push({
      idx: i,
      at: 0.14 + i * stagger,
      dur,
      t1,
      totalFlight,
      restX: xCur,
      restY,
      size,
      side,
      ear,
      flip,
      phase,
      blinkPhase,
      lookPhase,
      segments,
      lands,
    });
  }

  const squashAt = (f: Flight, t: number): number => {
    let sq = 0;
    for (const seg of f.segments) {
      if (t >= seg.t0 && t <= seg.t1) {
        const vyT = seg.vy - G * (t - seg.t0);
        sq -= 0.11 * Math.min(1, Math.abs(vyT) / 5.5);
      }
    }
    for (const land of f.lands) {
      if (t >= land.t) sq += 0.34 * Math.exp(-(t - land.t) * 13);
    }
    if (t >= f.totalFlight) sq += 0.025 * Math.sin((t - f.totalFlight) * 7 + f.phase);
    return Math.max(-0.4, Math.min(0.4, sq));
  };

  const posAt = (f: Flight, t: number): [number, number] => {
    for (const seg of f.segments) {
      if (t <= seg.t1) {
        const dt = Math.max(0, t - seg.t0);
        return [seg.x0 + seg.vx * dt, seg.y0 + seg.vy * dt - 0.5 * G * dt * dt];
      }
    }
    const sq = squashAt(f, t);
    return [f.restX, f.restY * (1 - SQUASH_SHORTEN * sq)];
  };

  const rotAt = (f: Flight, t: number): number => {
    if (t <= f.t1) {
      const u1 = t / f.t1;
      if (f.flip !== 0) return f.flip * Math.PI * 2 * u1;
      return -f.side * 0.22 * Math.sin(Math.PI * u1);
    }
    if (t < f.totalFlight) return 0;
    const since = t - f.totalFlight;
    return 0.07 * Math.sin(since * 17 + f.phase) * Math.exp(-since * 7);
  };

  const tailAt = (f: Flight, t: number): number =>
    t < f.totalFlight ? -0.55 * f.side : 0.62 * Math.sin((t - f.totalFlight) * 8.5 + f.phase);

  const blinkAt = (f: Flight, t: number): number => {
    const x = t * 1.35 + f.blinkPhase;
    const part = x - Math.floor(x);
    return part > 0.9 ? Math.sin(((part - 0.9) / 0.1) * Math.PI) : 0;
  };

  const lookAt = (f: Flight, t: number): number => 0.55 * Math.sin(t * 1.6 + f.lookPhase);

  for (const f of flights) {
    const T = (u: number): number => u * f.dur;
    fx.shape(cabinetCritter, {
      name: 'creatures',
      at: f.at,
      dur: f.dur,
      size: f.size,
      pos: (u) => posAt(f, T(u)),
      rot: (u) => rotAt(f, T(u)),
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      alpha: keys([0, 0], [0.05, 1], [0.88, 1], [0.985, 0], [1, 0]),
      glow: flat ? 0.1 : 0.32,
      p: {
        squash: (u) => squashAt(f, T(u)),
        tail: (u) => tailAt(f, T(u)),
        blink: (u) => blinkAt(f, T(u)),
        ear: f.ear,
        look: (u) => lookAt(f, T(u)),
      },
    });
    fx.sound('step', { at: f.at + f.lands[0]!.t, volume: 0.26, pitch: 0.95 + 0.09 * f.idx });
  }

  // ---- 3. Dust puffs kicked up along the floor while the critters come down.
  if (fx.p.puffs > 0) {
    let firstLand = Infinity;
    let lastLand = 0;
    let maxAbsX = 0.6;
    for (const f of flights) {
      firstLand = Math.min(firstLand, f.at + f.lands[0]!.t);
      for (const land of f.lands) {
        lastLand = Math.max(lastLand, f.at + land.t);
        maxAbsX = Math.max(maxAbsX, Math.abs(land.x) + f.size);
      }
    }
    const emitEnd = Math.min(lastLand, fx.duration - 0.72);
    const pAt = Math.min(firstLand, Math.max(0.1, emitEnd - 0.01));
    fx.sprites({
      name: 'puffs',
      sprite: 'puff',
      at: pAt,
      emit: Math.max(0.01, emitEnd - pAt),
      count: Math.max(1, Math.round(fx.p.puffs * fx.intensity)),
      life: [0.26, 0.44],
      from: { shape: 'box', w: maxAbsX * 2.05, h: 0.06, at: [0, 0.09 * k] },
      dir: Math.PI / 2,
      spread: 1.35,
      speed: [0.25 * k, 0.95 * k],
      drag: 2.0,
      size: [0.06 * k, 0.115 * k],
      sizeOver: ramp(0.55, 1.5, ease.outCubic),
      alphaOver: keys([0, 0.7], [0.25, 1], [1, 0]),
      color: ['secondary', 'primary', 'core'],
      glow: flat ? 0.12 : 0.34,
    });
  }

  // ---- 4. Warm magic sparkles spilling from the open cabinet and floating up around the leap.
  if (fx.p.sparkles > 0) {
    fx.sprites({
      name: 'sparkles',
      sprite: 'flare',
      at: 0.1,
      emit: 0.5,
      count: fx.p.sparkles * fx.intensity,
      life: [0.45, 0.85],
      from: { shape: 'box', w: 0.78 * Hc, h: 0.52 * Hc, at: [0, 0.93 * Hc] },
      dir: Math.PI / 2,
      spread: 2.0,
      speed: [0.35 * k, 1.15 * k],
      drag: 1.5,
      gravity: -0.75 * k,
      size: [0.035 * k, 0.07 * k],
      sizeOver: keys([0, 0.6], [0.2, 1], [0.8, 0.8], [1, 0]),
      alphaOver: fade(0.12, 0.45),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0.24 : 0.95,
    });
  }

  // ---- 5. A warm pool of light spilling from the open cabinet onto the floor and the critters.
  const glowCurve = keys([0, 0.15], [0.08, 0.85], [0.16, 1.35], [0.55, 1.05], [0.85, 0.7], [0.98, 0]);
  fx.light({
    name: 'glow',
    pos: [0, 0.93 * Hc],
    color: 'accent',
    radius: 2.4 * S * k,
    intensity: (u) => fx.p.glow * glowCurve(u),
  });

  // ---- Sound & feel
  fx.sound('click', { at: 0.02, volume: 0.5, pitch: 1.1 });
  fx.sound('whoosh', { at: 0.1, volume: 0.45, pitch: 1.15 });
  fx.sound('pop', { at: 0.15, volume: 0.55, pitch: 1.2 });
  fx.sound('sparkle', { at: 0.2, volume: 0.38 });
  if (!calm) fx.feel({ at: 0.1, shake: 0.05, zoom: 0.01 });
}

export default defineEffect({
  id: 'spawn.cabinet-critters',
  title: 'Cabinet critters',
  category: 'spawn',
  kind: 'spray',
  objects: ['cabinet'],
  use: 'When a cabinet, wardrobe or curio chest bursts open and a litter of little pixel critters leaps out, squashes onto the floor and scatters. Play it at the base of the cabinet.',
  find: {
    en: ['cabinet critters', 'creatures leap from cabinet', 'pixel creatures', 'critters burst out', 'cabinet opens', 'little monsters leap', 'curio cabinet critters'],
    zh: ['柜子小怪', '像素小生物', '柜门蹦出', '小怪物跳出', '柜子蹦出生物'],
  },
  events: ['spawn', 'chest.open', 'spawn.enemy'],
  timing: 'once',
  duration: 2.4,
  extent: 2.1,
  center: [0, 1.05],
  // At creatures 9, size 1.5, leap 1.6, spread 1.9 and cabinetSize 1.4 together the critters scatter to about 3.5 units.
  extentMax: 3.6,
  elemental: true,
  params: {
    creatures: { default: 6, min: 2, max: 9, about: 'How many little critters leap out of the cabinet.' },
    size: { default: 1, min: 0.6, max: 1.5, about: 'Size of each critter as a multiple of its normal size.' },
    leap: { default: 1, min: 0.5, max: 1.6, about: 'How high each critter leaps above the cabinet before it comes down.' },
    spread: { default: 1.1, min: 0.5, max: 1.9, about: 'How far the critters scatter to either side as they land.' },
    hops: { default: 2, min: 0, max: 3, about: 'Little bounces each critter takes after its first landing; 0 for one landing only.' },
    cabinetSize: { default: 1, min: 0.7, max: 1.4, about: 'Size of the curio cabinet in units.' },
    doorSwing: { default: 0.92, min: 0.8, max: 1, about: 'How wide the cabinet doors swing open, from a narrow crack (0.8) to flung wide (1).' },
    sparkles: { default: 14, min: 0, max: 34, about: 'Magic sparkles that spill out of the open cabinet; 0 for none.' },
    puffs: { default: 10, min: 0, max: 24, about: 'Dust puffs kicked up along the floor while the critters land; 0 for none.' },
    glow: { default: 1, min: 0.3, max: 2, about: 'Brightness of the warm glow inside the cabinet and the light pool it spills.' },
  },
  variants: {
    swarm: {
      about: 'A packed swarm of tiny critters that scatter wide with one bounce each and no dust.',
      params: { creatures: 9, size: 0.68, leap: 0.8, spread: 1.75, hops: 1, puffs: 0, sparkles: 8 },
    },
    giant: {
      about: 'Three huge, heavy critters leaping high out of a bigger cabinet and thumping down in thick dust.',
      params: { creatures: 3, size: 1.45, leap: 1.35, spread: 1.0, hops: 1, cabinetSize: 1.25, doorSwing: 1, puffs: 24, sparkles: 10 },
    },
    arcane: {
      about: 'A violet enchanted cabinet that spills a storm of bright sparkles around six nimble critters.',
      colors: ['#c084fc', '#6d28d9', '#fde68a'],
      params: { creatures: 6, spread: 1.5, leap: 1.15, doorSwing: 1, sparkles: 34, glow: 1.8 },
    },
    mantel: {
      about: 'A small tabletop cabinet with two gentle critters, a narrow door swing and no sparkles.',
      params: { cabinetSize: 0.8, creatures: 2, size: 0.82, leap: 0.75, spread: 0.7, hops: 1, doorSwing: 0.9, sparkles: 0, puffs: 5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
