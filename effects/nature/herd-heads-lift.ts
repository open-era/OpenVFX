import { clamp01, defineEffect, ease, hash01, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { alertAntelope } from '../../shapes/herd-heads-lift.ts';

type Params = 'count' | 'size' | 'spread' | 'waveTime' | 'lift' | 'ear' | 'jitter' | 'dust' | 'motes';

const DURATION = 3.2;
const WAVE_START = 0.22;
const SNAP = 0.17;
const GROUND_LINE = 0.86; // feet at y = -0.86 inside the antelope shape
const BODY_X = -0.15; // body centre x inside the shape, facing right
const SPREAD_X = 1.62; // half-width of the front rank at size 1 and spread 1
const CLOSE_START = DURATION - 0.62;
const CLOSE_DUR = 0.58;

interface Member {
  front: boolean;
  base: number;
  x: number;
  size: number;
  side: number;
  tLift: number;
  phase: number;
  color: Role;
  color2: Role;
  color3: Role;
}

interface Mote {
  m: number;
  birth: number;
  life: number;
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  size: number;
  color: Role;
  spin: number;
}

/** Shared builder: the full alert wave, and a calm even ripple with fewer drifting motes for reduced motion. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const n = Math.max(3, Math.min(6, Math.round(p.count)));
  const s0 = p.size;
  const halfW = SPREAD_X * s0 * p.spread;
  const salt = fx.rand.next();
  const flat = fx.look.solid > 0;
  const closeAt = (t: number): number => 1 - ease.smooth(clamp01((t - CLOSE_START) / CLOSE_DUR));
  const show = (u: number): number => closeAt(u * DURATION);

  const frontCount = Math.ceil(n / 2);
  const backCount = n - frontCount;
  const raw: { front: boolean; base: number; x: number; size: number; side: number; phase: number }[] = [];
  for (let i = 0; i < frontCount; i++) {
    const xn = frontCount === 1 ? 0 : (i / (frontCount - 1)) * 2 - 1;
    raw.push({
      front: true,
      x: xn * halfW + fx.rand.range(-0.035, 0.035) * s0,
      base: fx.rand.range(-0.02, 0.02) * s0,
      size: s0 * fx.rand.range(0.95, 1.035),
      side: fx.rand.next() < 0.5 ? 1 : -1,
      phase: fx.rand.next(),
    });
  }
  for (let i = 0; i < backCount; i++) {
    const xn = backCount === 1 ? 0.1 : ((i + 0.5) / backCount) * 2 - 1;
    raw.push({
      front: false,
      x: xn * halfW * 0.86 + fx.rand.range(-0.04, 0.04) * s0,
      base: 0.36 * s0 + fx.rand.range(-0.02, 0.02) * s0,
      size: s0 * 0.78 * fx.rand.range(0.95, 1.035),
      side: fx.rand.next() < 0.5 ? 1 : -1,
      phase: fx.rand.next(),
    });
  }
  const minX = Math.min(...raw.map((r) => r.x));
  const maxX = Math.max(...raw.map((r) => r.x));
  const span = Math.max(0.001, maxX - minX);
  const members: Member[] = raw.map((r, i) => {
    const wx = (r.x - minX) / span;
    const jit = calm ? 0.12 * r.phase : p.jitter * (r.phase - 0.5) * 0.9;
    const phase = clamp01(wx + jit);
    const alt = i % 3 === 1;
    return {
      ...r,
      tLift: WAVE_START + p.waveTime * phase + (r.front ? 0 : 0.04),
      color: r.front ? (alt ? 'accent' : 'primary') : 'secondary',
      color2: r.front ? 'secondary' : 'secondary',
      color3: r.front ? (alt ? 'primary' : 'accent') : 'accent',
    };
  });

  const snapped = (m: Member, t: number): number => ease.outCubic(clamp01((t - m.tLift) / (calm ? SNAP * 1.6 : SNAP)));
  const liftAt = (m: Member, t: number): number => {
    const s = snapped(m, t);
    const dt = t - m.tLift;
    const bob = dt > 0 ? 0.035 * Math.sin(dt * 3.2 + m.phase * 6.3) * Math.exp(-dt * 1.3) : 0;
    return clamp01(p.lift * s + bob * s);
  };
  const earAt = (m: Member, t: number): number => {
    const s = snapped(m, t);
    const dt = t - m.tLift;
    const twitch = dt > 0 ? 0.05 * Math.sin(dt * 14 + m.phase * 9) * Math.exp(-dt * 2.4) : 0;
    return clamp01(0.12 + (p.ear * (calm ? 0.85 : 1) - 0.12) * s + twitch);
  };
  const tailAt = (m: Member, t: number): number => {
    const dt = t - m.tLift;
    const swish = 0.16 * Math.sin(t * 2.4 + m.phase * TAU);
    const flick = dt > 0 ? (calm ? 0.35 : 1) * 0.75 * Math.sin(dt * 10) * Math.exp(-dt * 3.6) : 0;
    return Math.max(-1, Math.min(1, swish + flick));
  };

  // ---- 1. Contact shadows on the floor under the herd (ground space, so they sit on the 3D ground plane).
  fx.sim<null>({
    name: 'shadows',
    space: 'ground',
    init: () => null,
    step() {},
    draw(_, pen, t) {
      const sh = closeAt(t);
      if (sh <= 0.004) return;
      for (const m of members) {
        const s = m.size * sh;
        const raised = snapped(m, t);
        const k = flat ? 0.7 : 1;
        const rx = (0.5 - 0.05 * raised) * s * k;
        const ry = (0.155 - 0.015 * raised) * s * k;
        pen.mark({
          x: m.x + BODY_X * m.side * s,
          y: m.base + 0.02 * s,
          z: 0,
          size: ry,
          aspect: rx / Math.max(ry, 0.001),
          rot: 0,
          sprite: 'disc',
          color: 'secondary',
          alpha: flat ? 1 : 0.5,
          glow: 0,
        });
      }
    },
  });

  // ---- 2. The antelope herd: the back rank first, then the front rank; each head snaps up on the wave.
  const ordered = [...members].sort((a, b) => Number(a.front) - Number(b.front));
  for (const m of ordered) {
    fx.shape(alertAntelope, {
      name: m.front ? 'frontHerd' : 'backHerd',
      dur: DURATION,
      pos: (u) => [m.x, m.base + GROUND_LINE * m.size * show(u)],
      size: (u) => m.size * show(u),
      color: m.color,
      color2: m.color2,
      color3: m.color3,
      glow: 0.06,
      p: {
        lift: (u) => liftAt(m, u * DURATION),
        ear: (u) => earAt(m, u * DURATION),
        tail: (u) => tailAt(m, u * DURATION),
        side: m.side,
        tense: (u) => snapped(m, u * DURATION),
      },
    });
  }

  // ---- 3. Hoof dust: world-space motes kicked up across the herd as the wave passes (from3d depth for 3D views).
  fx.field({
    name: 'dust',
    sprite: 'puff',
    at: WAVE_START,
    emit: p.waveTime + 0.15,
    count: Math.max(2, Math.round(p.dust * fx.intensity)),
    life: [0.55, 1.05],
    from3d: {
      shape: 'box',
      at: [0, 0.2 * s0, 0],
      w: 2 * halfW + 0.9 * s0,
      h: 0.16 * s0,
      d: 1.05 * s0,
    },
    dir: Math.PI / 2,
    spread: 1.05,
    speed: [0.22, 0.7],
    gravity: 0.55,
    drag: 1.35,
    flow: { strength: 0.1, z: 0.07, scale: 0.6, scroll: 0.7 },
    size: [0.085 * s0, 0.19 * s0],
    aspect: [0.85, 1.2],
    sizeOver: keys([0, 0.1], [0.2, 1], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    alphaOver: keys([0, 0], [0.12, 0.95], [0.7, 0.66], [1, 0]),
    glow: 0.42,
  });

  // ---- 4. Alert motes: tiny bright specks popping up beside each raised head in turn.
  const moteTotal = Math.max(1, Math.round(p.motes * fx.intensity * (calm ? 0.6 : 1)));
  const motes: Mote[] = [];
  for (let j = 0; j < moteTotal; j++) {
    const mi = j % members.length;
    const m = members[mi]!;
    const r = (k: number): number => hash01(salt, j, k);
    const roll = r(10);
    motes.push({
      m: mi,
      birth: m.tLift + 0.04 + 0.13 * r(1),
      life: 0.5 + 0.4 * r(2),
      ox: (r(3) - 0.5) * 0.30 * m.size,
      oy: (r(4) - 0.25) * 0.18 * m.size,
      vx: (r(5) - 0.5) * 0.46 + 0.18 * m.side,
      vy: 0.55 + 0.6 * r(6),
      z: (r(7) - 0.5) * 0.8,
      vz: (r(8) - 0.5) * 0.22,
      size: (0.05 + 0.04 * r(9)) * m.size,
      color: roll < 0.45 ? 'core' : roll < 0.8 ? 'accent' : 'primary',
      spin: r(11) * TAU,
    });
  }
  fx.sim<null>({
    name: 'motes',
    init: () => null,
    step() {},
    draw(_, pen, t, io) {
      const sh = closeAt(t);
      if (sh <= 0.004) return;
      const drag = 1.6;
      const g = -0.22 * io.gravity;
      const wind = io.wind * (calm ? 0.5 : 1);
      for (const q of motes) {
        const age = t - q.birth;
        if (age >= 0 && age < q.life) {
          const m = members[q.m]!;
          const u = age / q.life;
          const env = ease.smooth(clamp01(age / 0.07)) * (1 - ease.smooth(clamp01((u - 0.55) / 0.45)));
          if (env > 0.01) {
            const e = Math.exp(-drag * age);
            const k = (1 - e) / drag;
            const x0 = m.x + 0.22 * m.side * m.size + q.ox;
            const y0 = m.base + 1.22 * m.size + q.oy;
            const x = m.x + (x0 - m.x) * sh + (q.vx * k + wind * (age - k) / drag) * (calm ? 0.6 : 1);
            const y = m.base + (y0 - m.base) * sh + (q.vy * k + g * (age - k) / drag) * (calm ? 0.55 : 1);
            const z = q.z + q.vz * k;
            const size = q.size * (flat ? env * sh : 1) * (calm ? 0.85 : 1);
            if (size > 0.002) {
              pen.mark({
                x, y, z,
                size,
                sprite: 'mote',
                color: q.color,
                alpha: flat ? 1 : env * sh,
                rot: q.spin + age * 1.4,
                glow: 0.85,
              });
            }
          }
        }
      }
    },
  });

  fx.sound('whoosh', { at: WAVE_START, volume: calm ? 0.16 : 0.26, pitch: 0.82 });
}

export default defineEffect({
  id: 'nature.herd-heads-lift',
  title: 'Heads lifting across antelope herd',
  category: 'nature',
  use: 'Play on the plain where an antelope herd grazes when something alerts them and their heads snap up one after another.',
  find: {
    en: ['heads lifting across antelope herd', 'antelope herd alert wave', 'gazelle herd heads up', 'herd looks up in sequence', 'startled antelope heads rising', 'antelope heads lift in a wave'],
    zh: ['羚羊群抬头警觉', '羚群依次抬头', '羚羊受惊抬头', '兽群抬头波浪', '羚羊群抬头', '羚羊警觉抬头'],
  },
  events: ['enemy.alert'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  extentMax: 4.15,
  center: [0, 1.05],
  kind: 'wave',
  objects: ['backHerd', 'frontHerd', 'shadows'],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of antelopes in the two ranks of the herd.' },
    size: { default: 1, min: 0.75, max: 1.25, about: 'Size of an antelope in the front rank.' },
    spread: { default: 1, min: 0.75, max: 1.3, about: 'How wide the herd stands across the plain.' },
    waveTime: { default: 0.85, min: 0.35, max: 1.6, about: 'Seconds the alert wave takes to cross the whole herd.' },
    lift: { default: 0.88, min: 0.4, max: 1, about: 'How high each head lifts: 0.4 a wary half-raise, 1 fully erect.' },
    ear: { default: 0.85, min: 0, max: 1, about: 'How far the ears prick up; 0 lays them back along the neck.' },
    jitter: { default: 0.3, min: 0, max: 1, about: 'Irregularity of the wave; 0 lifts every head evenly left to right.' },
    dust: { default: 34, min: 8, max: 64, about: 'Dust motes kicked up at the hooves across the herd.' },
    motes: { default: 20, min: 5, max: 36, about: 'Tiny alert motes that lift off the raised heads.' },
  },
  variants: {
    bigHerd: {
      about: 'A bigger, wider herd of larger antelopes takes a longer sweep before the last head rises.',
      params: { count: 6, size: 1.1, spread: 1.15, waveTime: 1.05, dust: 40, motes: 20 },
    },
    ragged: {
      about: 'A jumpy, irregular sweep: heads jerk up out of order with pricked ears and plenty of dust.',
      params: { jitter: 0.95, waveTime: 1.3, lift: 1, ear: 1, dust: 36, motes: 18 },
    },
    gentle: {
      about: 'A soft even ripple: heads lift only partway and settle gently with little dust.',
      params: { lift: 0.5, waveTime: 1.35, jitter: 0.08, ear: 0.5, dust: 12, motes: 6 },
      speed: 1.15,
    },
    golden: {
      about: 'Warm sunset colours over a quick alert wave with bright motes flying off the heads.',
      colors: ['#ffc861', '#9a5a1f', '#fff1c2'],
      params: { lift: 0.95, waveTime: 0.7, dust: 24, motes: 24 },
    },
    mini: {
      about: 'A small distant herd of four antelopes lifting their heads in a short ripple.',
      scale: 0.8,
      params: { count: 4, size: 0.95, spread: 0.9, dust: 16, motes: 10 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
