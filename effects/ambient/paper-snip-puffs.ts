import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Particle, Role } from '../../core/index.ts';

type Params = 'snips' | 'cutLength' | 'tilt' | 'count' | 'size' | 'speed' | 'spread' | 'puffSize' | 'fall';

const DURATION = 0.95;
const SNIP_START = 0.03;
const SNIP_SPAN = 0.39;
const FIBRE_DRAG = 2.8;
const PUFF_DRAG = 4.0;
const FLECK_DRAG = 2.6;
const GLINT_DRAG = 6.0;
// The cut line runs slightly across the depth of the scene: each snip sits further along a receding cut.
const CUT_LEAN = 0.55;

const FIBRE_ROLES: readonly Role[] = ['core', 'accent', 'secondary', 'primary'];
const PUFF_ROLES: readonly Role[] = ['core', 'secondary', 'primary'];
const FLECK_ROLES: readonly Role[] = ['core', 'accent', 'secondary', 'primary'];
const GLINT_ROLES: readonly Role[] = ['core', 'accent', 'primary'];

interface Snip {
  t: number;
  x: number;
  y: number;
  z: number;
}

function build(fx: Fx<Params>, calm: boolean): void {
  const { snips, cutLength, tilt, count, size, speed, spread, puffSize, fall } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const n = Math.max(1, Math.round(snips));
  const angle = tilt + fx.rand.range(-0.045, 0.045);
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const nx = -uy;
  const ny = ux;
  const line = cutLength * k;
  const motion = calm ? 0.72 : 1;
  const fuller = calm ? 1.22 : 1;

  // One snip every few hundredths of a second along the cut, in a slight hand-made jitter. The cut line
  // recedes into depth, so successive snips sit at different depths on the same 3D cut.
  const schedule: Snip[] = [];
  for (let i = 0; i < n; i += 1) {
    const s = n === 1 ? 0 : -1 + (2 * i) / (n - 1);
    const off = fx.rand.range(-0.022, 0.022);
    schedule.push({
      t: SNIP_START + (n === 1 ? 0 : (i / (n - 1)) * SNIP_SPAN),
      x: ux * line * s + nx * off,
      y: uy * line * s + ny * off,
      z: line * CUT_LEAN * s + fx.rand.range(-0.04, 0.04),
    });
  }

  const fibrePer = Math.max(1, Math.round(count * fx.intensity));
  const puffPer = Math.max(1, Math.round(9 * fx.intensity));
  const fleckPer = Math.max(1, Math.round(count * 0.75 * fx.intensity));
  const fibreGauge = size * fuller * k;
  const puffGauge = puffSize * fuller * k;
  const fleckGauge = size * 0.9 * fuller * k;

  // The engine bounces only particles born at or above the floor. Keep the entire birth
  // disc (and its 3D sphere) above it, even when a tilted cut passes through the floor.
  const birthY = (y: number, radius: number) => fx.look.floor ? Math.max(y, fx.look.floor.y + radius) : y;
  const envPuff = (u: number): number =>
    (0.32 + 0.68 * ease.outCubic(clamp01(u / 0.42))) * (1 - ease.in(clamp01((u - 0.52) / 0.48)));
  const envGlint = (u: number): number => Math.sin(Math.PI * Math.sqrt(u));

  // ---- 1. Paper fibres: thin pale slivers flung out to both sides of each cut, fanning in depth.
  // ---- 2. Small soft puffs of paper dust lifting off the cut edge.
  // ---- 3. Tiny paper chads and flecks tumbling out with the fibres.
  // ---- 4. Brief cut glints: the two blade edges cross for an instant at each snip.
  for (const sn of schedule) {
    const fibreY = birthY(sn.y, 0.04);
    const puffY = birthY(sn.y, 0.05);
    const bladeY = birthY(sn.y, 0);
    const fibreBirth = { shape: 'disc' as const, at: [sn.x, fibreY] as [number, number], r: 0.04 };
    for (const side of [1, -1] as const) {
      const c = side === 1 ? Math.ceil(fibrePer / 2) : Math.floor(fibrePer / 2);
      if (c > 0) {
        fx.sprites({
          name: 'fibres', at: sn.t, emit: 0.022, count: c, sprite: 'streak',
          from: fibreBirth,
          dir: angle + side * (Math.PI / 2), spread,
          speed: [speed * k * motion * 0.58, speed * k * motion * 1.05],
          drag: FIBRE_DRAG, gravity: fall, life: [0.3, 0.46],
          size: [fibreGauge * 0.72, fibreGauge * 1.2], aspect: [3.0, 4.4],
          sizeOver: 1, alphaOver: 1, rot: 'velocity', color: FIBRE_ROLES, glow: 0.55,
          each: (p: Particle) => {
            const env = Math.min(1, p.age / 0.024) * Math.pow(1 - p.u, 0.72);
            p.size *= env;
            if (soft) p.alpha *= Math.min(1, env * 1.6);
            const roll = p.r[0] * 2 - 1;
            const phase = p.r[1] * TAU;
            // Integrate the sideways flutter against drag, leaving wind and bounce to flight.
            const a = phase + 11 * p.age;
            const d = (1 - Math.exp(-FIBRE_DRAG * p.age)) / FIBRE_DRAG;
            const sway = FIBRE_DRAG * (Math.cos(phase) - Math.cos(a)) / 11 - Math.sin(a) + Math.sin(phase);
            p.x += 0.55 * k * motion * (sway - (FIBRE_DRAG * Math.sin(phase) - 11 * Math.cos(phase)) * d) / (FIBRE_DRAG ** 2 + 121);
            p.rot += roll * 0.55 * Math.sin(phase + 9 * p.age + roll * 2.2);
          },
          flight: { from3d: { shape: 'sphere', at: [sn.x, fibreY, sn.z], r: 0.04 }, dragZ: FIBRE_DRAG, flowZ: 0.22 * k * motion },
        });
      }
    }

    const puffBirth = { shape: 'disc' as const, at: [sn.x, puffY] as [number, number], r: 0.05 };
    for (const side of [1, -1] as const) {
      const c = side === 1 ? Math.ceil(puffPer / 2) : Math.floor(puffPer / 2);
      if (c > 0) {
        fx.sprites({
          name: 'puffs', at: sn.t, emit: 0.035, count: c, sprite: 'puff',
          from: puffBirth,
          dir: angle + side * (Math.PI / 2), spread: 1.9,
          speed: [speed * k * motion * 0.12, speed * k * motion * 0.28],
          drag: PUFF_DRAG, gravity: fall * 0.22, life: [0.3, 0.45],
          size: [puffGauge * 0.68, puffGauge * 1.18], aspect: [0.95, 1.25],
          sizeOver: envPuff, alphaOver: soft ? (u: number) => Math.min(1, u * 7, (1 - u) * 3.6) : 1,
          color: PUFF_ROLES, glow: 0.22,
          each(p) {
            p.x += 0.04 * Math.sin(p.r[0] * TAU + 5 * p.age) * motion;
            p.y += 0.16 * motion * (1 - Math.exp(-PUFF_DRAG * p.age)) / PUFF_DRAG;
          },
          flight: { from3d: { shape: 'sphere', at: [sn.x, puffY, sn.z], r: 0.05 }, dragZ: PUFF_DRAG, flowZ: 0.16 * k * motion },
        });
      }
    }

    fx.sprites({
      name: 'flecks', at: sn.t, emit: 0.024, count: fleckPer, sprite: 'mote',
      from: fibreBirth,
      speed: [speed * k * motion * 0.34, speed * k * motion * 0.72],
      drag: FLECK_DRAG, gravity: fall * 1.1, life: [0.3, 0.46],
      size: [fleckGauge * 0.7, fleckGauge * 1.15], aspect: [1.4, 2.4],
      rot: [0, TAU], spin: [-9 * motion, 9 * motion],
      sizeOver: 1, alphaOver: 1, color: FLECK_ROLES, glow: 0.4,
      each(p) {
        const env = Math.min(1, p.age / 0.026) * Math.pow(1 - p.u, 0.65);
        p.size *= env;
        if (soft) p.alpha *= Math.min(1, env * 1.5);
      },
      flight: { from3d: { shape: 'sphere', at: [sn.x, fibreY, sn.z], r: 0.04 }, dragZ: FLECK_DRAG, flowZ: 0.2 * k * motion },
    });

    for (let j = 0; j < 2; j += 1) {
      const blade = angle + (j === 0 ? 0.36 : -0.36) + fx.rand.range(-0.08, 0.08);
      const slide = 0.65 * k * motion;
      fx.sprites({
        name: 'cut', at: sn.t + j * 0.012, count: 1, sprite: 'streak',
        from: { shape: 'point', at: [sn.x, bladeY] },
        dir: blade, spread: 0, speed: slide,
        drag: GLINT_DRAG, life: [0.11, 0.15],
        size: 0.048 * fuller * k, aspect: [4.2, 5.4],
        rot: blade, sizeOver: envGlint, alphaOver: 1, color: GLINT_ROLES, glow: 0.95,
        each: (p: Particle) => { p.aspect *= 0.75 + 0.5 * envGlint(p.u); },
        flight: { from3d: { shape: 'sphere', at: [sn.x, bladeY, sn.z], r: 0 }, tilt: j === 0 ? 0.3 : -0.3, dragZ: GLINT_DRAG },
      });
    }
  }

  for (let i = 0; i < schedule.length; i += 1) {
    const t = schedule[i]!.t;
    fx.sound('slash', { at: t, volume: 0.22, pitch: 1.48 + i * 0.05 });
  }
}

export default defineEffect({
  id: 'ambient.paper-snip-puffs',
  title: 'Paper snip dust puffs',
  category: 'ambient',
  use: 'Play at the cut point each time scissors snip paper, raising a tiny puff of loose paper fibres instead of a heavy cloud.',
  find: {
    en: ['paper dust puffs from snips', 'paper snip puffs', 'paper fibre puffs', 'scissor snip dust', 'paper cut dust', 'tiny paper dust burst'],
    zh: ['剪纸纸屑小团', '剪裁纸纤维飞散', '剪刀剪纸粉尘', '纸屑飞溅', '纸边毛屑'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 2.5,
  kind: 'spray',
  objects: [],
  params: {
    snips: { default: 4, min: 1, max: 7, about: 'Number of quick snips along the cut; 1 for a single snip.' },
    cutLength: { default: 0.95, min: 0.3, max: 1.45, about: 'Half length of the cut line the snips run along in units.' },
    tilt: { default: -0.42, min: -1.2, max: 1.2, about: 'Angle of the cut line in radians; 0 keeps it level.' },
    count: { default: 22, min: 6, max: 28, about: 'Paper fibres flung out from each snip.' },
    size: { default: 0.095, min: 0.06, max: 0.12, about: 'Half width of a paper fibre.' },
    speed: { default: 3.6, min: 1.6, max: 5.4, about: 'Launch speed of the fibres in units per second.' },
    spread: { default: 1.7, min: 0.5, max: 2.5, about: 'Width of the fibre fan on each side of the cut in radians.' },
    puffSize: { default: 0.135, min: 0.06, max: 0.2, about: 'Half width of each little paper dust puff.' },
    fall: { default: 2.4, min: 0.5, max: 5, about: 'Downward pull on the fibres and dust in units per second squared.' },
  },
  variants: {
    single: {
      about: 'One clean snip in the middle of the sheet throws a full round puff of pale cream fibres.',
      colors: ['#f7e9cf', '#bf9a67', '#fffdf4'],
      params: { snips: 1, cutLength: 0.45, count: 28, size: 0.1, speed: 4.2, spread: 2.4, puffSize: 0.17, tilt: 0, fall: 2.1 },
    },
    fineDust: {
      about: 'Five tight little snips shed a dense spray of short pale fibres and soft bluish dust.',
      colors: ['#e4f2ff', '#86a9cf', '#fff2c8', '#ffffff'],
      params: { snips: 5, cutLength: 1.05, count: 28, size: 0.095, speed: 2.6, spread: 1.6, puffSize: 0.17, fall: 0.9 },
    },
    quickSnip: {
      about: 'Three brisk snips flick long warm fibres out fast with almost no lingering dust.',
      colors: ['#ff9a72', '#b3455c', '#ffe786'],
      params: { snips: 3, cutLength: 0.95, count: 22, size: 0.1, speed: 5.1, spread: 1.3, puffSize: 0.11, fall: 3.6, tilt: -0.85 },
    },
    flutter: {
      about: 'Six slow snips send a wide drifting cloud of fine paper dust and tumbling green flecks.',
      colors: ['#b7f0c1', '#3e8d63', '#f7ffcd'],
      params: { snips: 6, cutLength: 1.35, count: 24, size: 0.085, speed: 2.2, spread: 2.2, puffSize: 0.17, fall: 0.7, tilt: 0.65 },
      speed: 0.85,
    },
  },
  build: (fx) => build(fx, false),
  reduced: (fx) => build(fx, true),
});
