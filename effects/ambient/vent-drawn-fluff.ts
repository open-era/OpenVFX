import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { downClump, louvreVent, tornCushion } from '../../shapes/vent-drawn-fluff.ts';

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

const VENT: readonly [number, number] = [1.40, 0.56];
const PILLOW: readonly [number, number] = [-1.38, -0.55];
const SEAM: readonly [number, number] = [-0.80, -0.44];

function flow(fx: Fx, calm: boolean) {
  const { count, size, fluff, fluffSize, spread, bend, bob, roll, pull, ventSize } = fx.p as Record<
    'count' | 'size' | 'fluff' | 'fluffSize' | 'spread' | 'bend' | 'bob' | 'roll' | 'pull' | 'ventSize', number>;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.18 : 1;
  const duration = fx.duration;
  const turn = Math.PI * 2;
  const mouthX = VENT[0] - ventSize * 0.02;
  const mouthY = VENT[1];
  const seamY = SEAM[1];
  const fadeOut = { size: (v: number) => Math.max(0, 1 - v), alpha: (v: number) => Math.max(0, 1 - v) };

  // Suction streamlines: curved 3D threads of air that funnel from the pillow seam into the vent.
  for (let j = 0; j < 3; j++) {
    const lane = (j - 1) * spread * 0.62;
    const p0x = SEAM[0] - 0.02;
    const p0y = seamY + lane * 0.75;
    const p0z = -0.08 + lane * 0.55;
    const p2x = mouthX - 0.04;
    const p2y = mouthY + lane * 0.26;
    const p2z = lane * 0.22;
    const cx = (p0x + p2x) * 0.5 + 0.1;
    const cy = (p0y + p2y) * 0.5 + bend * 0.7 + Math.abs(lane) * 0.22;
    const cz = (j - 1) * 0.44;
    const at = ((j * 0.34 + fx.rand.range(0, 0.16)) % 1) * duration;
    fx.ribbon({
      name: 'draft', at, dur: duration,
      path: (s) => {
        const a = 1 - s;
        return [
          a * a * p0x + 2 * a * s * cx + s * s * p2x,
          a * a * p0y + 2 * a * s * cy + s * s * p2y,
          a * a * p0z + 2 * a * s * cz + s * s * p2z,
        ];
      },
      width: u => 0.08 * k * (0.6 + 0.4 * Math.sin(Math.PI * u)),
      head: u => smooth(u / 0.46),
      tail: u => smooth((u - 0.52) / 0.48),
      taper: s => Math.sin(Math.PI * clamp01(s)),
      color: ['secondary', 'accent', 'core'],
      glow: 0.3,
      close: fadeOut,
    });
  }

  // Loose fluff motes lifted from the seam and pulled toward the vent mouth in 3D space.
  fx.sprites({
    name: 'fluff', sprite: 'puff', rate: fluff * fx.intensity, life: [2, 4],
    from: { shape: 'box', w: 0.22, h: 0.42 + spread * 0.55, at: [SEAM[0], seamY] },
    flight: {
      from3d: { shape: 'sphere', at: [SEAM[0], seamY, 0], r: 0.25 + spread * 0.35 },
      tilt: 0.16, dragZ: 0.45, flowZ: 0.14,
    },
    dir: Math.atan2(mouthY - seamY, mouthX - SEAM[0]), spread: 0.6, speed: [0.1, 0.34],
    drag: 0.35, gravity: -0.2, wobble: { amp: 0.05 + bob * 0.55 * motion, freq: 2.1 },
    pull: { to: [mouthX, mouthY], over: u => Math.pow(u, pull) },
    size: [fluffSize * 0.72 * k, fluffSize * 1.35 * k],
    sizeOver: keys([0, 0.2], [0.12, 1], [0.72, 0.92], [1, 0]),
    aspect: [0.8, 1.35], spin: [-2.4, 2.4],
    color: ['accent', 'core', 'primary'],
    alphaOver: keys([0, 0], [0.1, 1], [0.76, 0.9], [1, 0]),
    glow: 0.12,
  });

  // Large down tufts that float along 3D curved arcs from the pillow into the intake.
  const n = Math.max(3, Math.round(count * Math.sqrt(fx.intensity)));
  for (let i = 0; i < n; i++) {
    const at = (((i + fx.rand.range(0.06, 0.94)) / n) % 1) * duration;
    const sx = SEAM[0] + fx.rand.range(-0.1, 0.08);
    const sy = seamY + spread * (fx.rand.next() - 0.5) * 0.95;
    const sz = (fx.rand.next() - 0.5) * 0.56;
    const ex = mouthX + fx.rand.range(-0.05, 0.05);
    const ey = mouthY + ventSize * fx.rand.range(-0.26, 0.26);
    const ez = (fx.rand.next() - 0.5) * 0.20;
    const arc = bend * fx.rand.range(0.55, 1) * (fx.rand.next() < 0.18 ? -0.45 : 1);
    const zArc = (fx.rand.next() - 0.5) * 0.52;
    const seed = fx.rand.next();
    const tilt = fx.rand.range(-0.7, 0.7);
    const rollDir = fx.rand.next() < 0.5 ? -1 : 1;
    const spinR = rollDir * roll * fx.rand.range(0.7, 1.1);
    const bobA = bob * fx.rand.range(0.7, 1.15) * motion;
    const bobP = fx.rand.range(0, turn);
    const wobX = fx.rand.range(0.02, 0.06) * motion;
    const wobP = fx.rand.range(0, turn);
    const s0 = size * fx.rand.range(0.72, 1.22) * k;
    const grow = (u: number) => smooth(u / 0.12);
    const shrink = (u: number) => 1 - smooth((u - 0.78) / 0.22);
    fx.shape(downClump, {
      name: 'tufts', facing: 'camera', at, dur: duration,
      pos: u => {
        const p = Math.pow(u, pull);
        const x = sx + (ex - sx) * p + wobX * Math.sin(turn * 1.25 * u + wobP) * (1 - p);
        const y = sy + (ey - sy) * p + arc * Math.sin(Math.PI * p) + bobA * Math.sin(turn * 1.5 * u + bobP) * (1 - 0.85 * p);
        const z = sz + (ez - sz) * p + zArc * Math.sin(Math.PI * p);
        return [x, y, z];
      },
      rot: u => tilt + spinR * u * motion + 0.22 * motion * Math.sin(turn * u + bobP),
      size: u => s0 * grow(u) * shrink(u),
      color: 'core', color2: 'primary', color3: 'accent',
      p: { seed, fray: 1 }, glow: 0.08,
      close: fadeOut,
    });
  }

  // Stacked puffy cushion slices and a recessed wall-vent housing frame the 3D stream within the 16-item budget.
  const spare = 16 - (3 + 1 + n + 2);
  const pillowSlices: readonly [number, number][] = spare >= 4
    ? [[-0.072, 0.95], [0, 1], [0.072, 0.95]]
    : spare >= 2 ? [[-0.055, 0.96], [0.055, 1]] : [[0, 1]];
  const ventSlices: readonly number[] = spare >= 4
    ? [-0.1, -0.05, 0]
    : spare >= 2 ? [-0.08, 0] : [0];
  for (const [pz, pScale] of pillowSlices) {
    fx.shape(tornCushion, {
      name: 'pillow', facing: 'upright', dur: duration,
      pos: [PILLOW[0], PILLOW[1], pz], rot: 0.12, size: [0.74 * pScale, 0.60 * pScale],
      color: 'primary', color2: 'secondary', color3: 'core', glow: pz === 0 ? 0.04 : 0,
      close: fadeOut,
    });
  }
  for (const vz of ventSlices) {
    fx.shape(louvreVent, {
      name: 'vent', facing: 'upright', dur: duration,
      pos: [VENT[0], VENT[1], vz], size: [ventSize, ventSize * 1.04],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: vz === 0 ? 0.05 : 0,
      p: { spin: 1 },
      close: fadeOut,
    });
  }

  fx.sound('wind', { loop: true, volume: 0.085, pitch: 1.12 });
}

export default defineEffect({
  id: 'ambient.vent-drawn-fluff',
  title: 'Pillow fluff drawn to a vent',
  category: 'ambient',
  use: 'Play in a room with a wall intake when loose pillow down streams across the air and is drawn into the vent.',
  find: {
    en: ['pillow fluff floats toward vent', 'down sucked into air vent', 'loose lint drifting into intake', 'feathers pulled toward vent grille', 'air vent drawing fluff'],
    zh: ['枕头绒毛飘向通风口', '绒毛被吸进排风口', '枕芯飞絮飘向风口'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 4,
  release: 0.7,
  attack: 0.35,
  extent: 2.22,
  extentMax: 2.28,
  kind: 'motes',
  objects: ['pillow', 'vent'],
  params: {
    count: { default: 6, min: 3, max: 10, about: 'Number of large down tufts drifting toward the vent.' },
    size: { default: 0.36, min: 0.22, max: 0.48, about: 'Half-length of one large down tuft.' },
    fluff: { default: 22, min: 8, max: 40, about: 'Small loose fluff motes released toward the vent each second.' },
    fluffSize: { default: 0.075, min: 0.045, max: 0.115, about: 'Half-width of one small fluff mote.' },
    spread: { default: 0.56, min: 0.26, max: 0.86, about: 'How widely the stream fans out as it leaves the pillow.' },
    bend: { default: 0.26, min: 0.08, max: 0.54, about: 'Height of the upward arc the tufts float along.' },
    bob: { default: 0.12, min: 0.04, max: 0.24, about: 'Vertical bobbing of each tuft as it floats.' },
    roll: { default: 1.6, min: 0.4, max: 3.2, about: 'Radians each tuft tumbles over its journey.' },
    pull: { default: 1.45, min: 0.55, max: 2.4, about: 'How late the intake takes hold; higher lingers then snaps in.' },
    ventSize: { default: 0.64, min: 0.5, max: 0.78, about: 'Half-width of the wall vent grille.' },
  },
  variants: {
    gentleDraft: {
      about: 'A small vent and a handful of down tufts drift slowly across the room in a soft arc.',
      colors: ['#e6f1ff', '#8da9c9', '#fff7e8'],
      params: { count: 3, size: 0.27, fluff: 10, fluffSize: 0.055, spread: 0.3, bend: 0.12, bob: 0.06, roll: 0.6, pull: 0.85, ventSize: 0.5 },
    },
    heavyGust: {
      about: 'A large vent drags a dense, churning stream of big pillow tufts into its grille.',
      params: { count: 10, size: 0.45, fluff: 38, fluffSize: 0.1, spread: 0.8, bend: 0.44, bob: 0.2, roll: 2.9, pull: 2.2, ventSize: 0.7 },
    },
    dustBunny: {
      about: 'A few oversized fluffy clumps tumble lazily across a wide path into a modest vent.',
      params: { count: 4, size: 0.48, fluff: 14, fluffSize: 0.115, spread: 0.84, bend: 0.1, bob: 0.22, roll: 0.8, pull: 0.8, ventSize: 0.5 },
    },
    stillHush: {
      about: 'Scarce small motes and tufts hover almost still as they are drawn into a narrow vent.',
      speed: 0.65,
      colors: ['#e8ddff', '#9787c4', '#fff4dc'],
      params: { count: 4, size: 0.25, fluff: 8, fluffSize: 0.05, spread: 0.28, bend: 0.18, bob: 0.05, roll: 0.45, pull: 0.9, ventSize: 0.5 },
    },
  },
  build: fx => flow(fx, false),
  reduced: fx => flow(fx, true),
});
