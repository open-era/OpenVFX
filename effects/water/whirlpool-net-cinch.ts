import { defineEffect, ease, fade, ramp, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { netBasin, netBeads, netKnot, netMesh } from '../../shapes/whirlpool-net.ts';

type Params = 'radius' | 'spin' | 'twist' | 'arms' | 'eye' | 'cells' | 'foam' | 'cinch' | 'spray' | 'mist';

interface Piece {
  rOut: number;
  rIn: number;
  wMul: number;
  colors: Role[];
  stagger: number;
}

export default defineEffect({
  id: 'water.whirlpool-net-cinch',
  title: 'Whirlpool in a closing fishing net',
  category: 'water',
  kind: 'vortex',
  objects: ['net'],
  use: 'Cast on open water: a diamond fishing net spreads round a spinning vortex and draws shut, cinching the whirlpool into its knot.',
  find: {
    en: ['whirlpool inside closing fishing net', 'fishing net closes around a whirlpool', 'net cinching a water vortex', 'purse seine trapping a whirlpool', 'closing net water vortex', 'caught in a fishing net'],
    zh: ['收拢的渔网困住漩涡', '渔网里的漩涡', '渔网收紧水涡', '收网困住水涡', '关闭的渔网与漩涡'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 2.4,
  extent: 2.45,
  extentMax: 2.85,
  elemental: true,
  params: {
    radius: { default: 1.85, min: 1.2, max: 2.5, about: 'Half-size of the open net and water funnel in units.' },
    spin: { default: 2.6, min: 1.2, max: 4.2, about: 'Whole turns the whirlpool makes across the play.' },
    twist: { default: 5.2, min: 2.8, max: 7.8, about: 'How tightly the spiral foam arms wind inward toward the eye.' },
    arms: { default: 5, min: 3, max: 7, about: 'Number of foaming spiral arms around the vortex, rounded to a whole number.' },
    eye: { default: 0.28, min: 0.16, max: 0.42, about: 'Width of the dark funnel eye as a share of the water funnel.' },
    cells: { default: 5, min: 3, max: 8, about: 'Diamond mesh repeats across the open net, rounded to whole cells.' },
    foam: { default: 1, min: 0.35, max: 1.8, about: 'Thickness of the breaking foam crests on the water.' },
    cinch: { default: 0.66, min: 0.45, max: 0.72, about: 'Fraction of the play when the net is drawn completely shut.' },
    spray: { default: 96, min: 32, max: 180, about: 'Water spray droplets flung off the churned vortex.' },
    mist: { default: 18, min: 6, max: 50, about: 'Soft puffs of spray mist rising off the water.' },
  },
  variants: {
    deepHaul: {
      about: 'A heavy deep-sea haul: a wide dark net with tight mesh draws slowly over a big vortex and heavy spray.',
      colors: ['#1e8ea6', '#07293e', '#8df2e8', '#e9feff'],
      speed: 0.85,
      params: { radius: 2.25, cells: 7, twist: 7.2, cinch: 0.72, spin: 2.1, foam: 1.35, spray: 160, mist: 34, eye: 0.34 },
    },
    quickScoop: {
      about: 'A small fast scoop: a compact bright net snaps shut early with a burst of spray.',
      colors: ['#35d6d0', '#0f5f7a', '#fff7a8', '#ffffff'],
      speed: 1.15,
      params: { radius: 1.3, cells: 4, spin: 3.8, twist: 6.2, cinch: 0.45, spray: 150, mist: 14, eye: 0.22, arms: 4 },
    },
    stormMist: {
      about: 'A pale stormy draw: a slow vortex under grey mist with light spray and a fine net.',
      colors: ['#9fc7d6', '#3d5c73', '#e6fbff', '#ffffff'],
      speed: 0.82,
      params: { radius: 1.75, cells: 6, twist: 4.2, spin: 1.5, cinch: 0.6, spray: 48, mist: 46, foam: 0.7, arms: 6 },
    },
  },
  build(fx) {
    const { radius, spin, twist, arms, eye, cells, foam, cinch, spray, mist } = fx.p as Record<Params, number>;
    const D = fx.duration;
    const R = radius;
    const tc = cinch * D;
    const t0 = 0.16 * tc;
    const endT = 0.94 * D;
    const nArms = Math.max(2, Math.round(arms));
    const nCells = Math.max(2, Math.round(cells));
    const cordBase = 0.2 / nCells;
    const seed = fx.rand.angle();
    const calm = fx.reduced ? 0.35 : 1;
    const spinTurns = spin * calm;

    const grow = (t: number) => ease.outCubic(Math.min(1, Math.max(0, t / Math.max(1e-4, t0))));
    const closeP = (t: number) => ease.inOut(Math.min(1, Math.max(0, (t - t0) / Math.max(1e-4, tc - t0))));
    // Open rim shrinks to a cinched bundle at tc, then drains to nothing by endT.
    const rFactor = (t: number): number => {
      if (t <= t0) return 0.86 + 0.14 * grow(t);
      if (t <= tc) return 1 - 0.76 * closeP(t);
      const e = Math.min(1, Math.max(0, (t - tc) / Math.max(1e-4, endT - tc)));
      return 0.24 * (1 - ease.inOut(e));
    };
    const basinFactor = (t: number) => rFactor(t) * (0.58 + 0.42 * grow(t));
    const swirl = (t: number) => seed + TAU * spinTurns * (t / D);
    const netTurn = (t: number) => seed + TAU * spinTurns * 0.55 * closeP(t);
    const knotSize = (t: number): number => {
      if (t < tc - 0.015) return 0;
      const rise = ease.outCubic(Math.min(1, Math.max(0, (t - (tc - 0.015)) / (0.07 * D))));
      const drain = 1 - ease.inCubic(Math.min(1, Math.max(0,
        (t - (tc + (endT - tc) * 0.55)) / Math.max(1e-4, (endT - tc) * 0.45))));
      return R * 0.46 * rise * drain;
    };
    const foamOut = (t: number): number => Math.min(1, Math.max(0, (endT - t) / (0.16 * D)));
    const foamFactor = (t: number): number => {
      const f = rFactor(t);
      const open = 0.55 + 0.45 * grow(t);
      const shrink = 0.34 + 0.66 * Math.min(1, f / 0.86);
      return shrink * open * ease.in(foamOut(t));
    };

    // 1. Swirling water funnel on the ground.
    fx.shape(netBasin, {
      name: 'basin', space: 'ground',
      size: (u) => R * basinFactor(u * D),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
      p: {
        phase: (u) => swirl(u * D), twist, eye, arms: nArms, chop: 1,
        grip: (u) => closeP(u * D),
      },
    });

    // 2. Broken foam crests spiralling inward, following the shrinking pool.
    const pieces: Piece[] = [
      { rOut: 0.9, rIn: 0.44, wMul: 1, colors: ['accent', 'core'], stagger: 0 },
      { rOut: 0.47, rIn: Math.max(0.06, eye * 1.08), wMul: 0.84, colors: ['accent', 'core'], stagger: Math.PI / nArms },
    ];
    for (let i = 0; i < nArms; i += 1) {
      const armOff = seed + TAU * (i + 0.35 * (fx.rand.next() - 0.5)) / nArms;
      const wiggle = 0.86 + 0.28 * fx.rand.next();
      for (const piece of pieces) {
        const off = armOff + piece.stagger;
        fx.ribbon({
          name: 'foam', space: 'ground', segments: 22,
          color: piece.colors, glow: 0.22,
          alpha: (u) => ease.in(foamOut(u * D)),
          width: (u) => R * 0.076 * foam * piece.wMul * foamFactor(u * D),
          taper: (s) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.45) * (0.88 + 0.12 * Math.sin(8 * s + off)),
          path: (s, u) => {
            const t = u * D;
            const f = rFactor(t);
            const g = closeP(t);
            const q = (piece.rOut + (piece.rIn - piece.rOut) * s) * (1 + 0.03 * Math.sin(8 * s + off * 1.7 + 2 * swirl(t)));
            const ang = off - swirl(t) + twist * (1 + 0.3 * g) * Math.log(Math.max(q * wiggle, 0.05));
            return [R * f * q * Math.cos(ang), R * f * q * Math.sin(ang)];
          },
        });
      }
    }

    // 3. Mist puffs rising off the churned water (drawn under the net so the mesh stays crisp).
    fx.sprites({
      name: 'mist', at: t0 * 0.5, emit: Math.max(0.05, tc - t0 * 0.5 - 0.08),
      sprite: 'puff', count: Math.max(2, Math.round(mist * fx.intensity)),
      from: { shape: 'ring', r: R * 0.55 },
      flight: { from3d: { shape: 'sphere', at: [0, 0.12 * R, 0], r: R * 0.5 }, tilt: 0.4, dragZ: 1.0 },
      dir: Math.PI / 2, spread: 1.7, speed: [0.3, 0.8], gravity: -0.45, drag: 0.85,
      orbit: [0.4, 0.9],
      life: [0.33, 0.5],
      size: [0.045, 0.085],
      sizeOver: ramp(0.7, 1.45), alphaOver: fade(0.12, 0.5),
      color: ['accent', 'core'], glow: 0.35,
    });

    // 4. The fishing net: diamond mesh and twisted head rope drawing shut.
    fx.shape(netMesh, {
      name: 'net', space: 'ground',
      size: (u) => R * rFactor(u * D),
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: {
        rim: 0.9, ribs: 7, cells: nCells,
        rope: (u) => 0.042 * (1 + 0.55 * closeP(u * D)),
        cord: (u) => cordBase * (1 + 1.05 * closeP(u * D)),
        turn: (u) => netTurn(u * D),
        gather: (u) => closeP(u * D),
      },
    });

    // Float beads along the head rope.
    fx.shape(netBeads, {
      name: 'net', space: 'ground',
      size: (u) => R * rFactor(u * D),
      color: 'core', color2: 'secondary', color3: 'accent', glow: 0.1,
      p: { ring: 0.9, count: nArms * 2, bead: 0.062, shine: 1, phase: (u) => netTurn(u * D) },
    });

    // Gathered knot binding the net shut at the cinch.
    fx.shape(netKnot, {
      name: 'net', space: 'ground',
      size: (u) => knotSize(u * D),
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { twist: (u) => 4 + 2.5 * closeP(u * D), tangle: 1, shine: 1 },
    });

    // 4. Spray droplets flung up off the churned water, under real gravity.
    fx.sprites({
      name: 'spray', at: t0 * 0.9, emit: Math.max(0.05, tc - t0 * 0.9),
      sprite: 'mote', count: Math.max(4, Math.round(spray * fx.intensity)),
      from: { shape: 'ring', r: R * 0.55 },
      flight: { from3d: { shape: 'sphere', at: [0, 0.1 * R, 0], r: R * 0.45 }, tilt: 0.35, dragZ: 0.9 },
      dir: Math.PI / 2, spread: 2.1, speed: [1.3, 2.9], gravity: 7.4, drag: 0.55,
      orbit: [0.9, 2.0],
      life: [0.28, 0.48],
      size: [0.07, 0.14], aspect: [1.2, 2.2], rot: 'velocity',
      sizeOver: ramp(1, 0.32), alphaOver: fade(0.08, 0.42),
      color: ['core', 'accent', 'primary'], glow: 0.72,
    });
    fx.sprites({
      name: 'spray', at: tc - 0.03, emit: 0.05,
      sprite: 'mote', count: Math.max(4, Math.round(spray * 0.6 * fx.intensity)),
      from: { shape: 'disc', r: R * 0.16 },
      flight: { from3d: { shape: 'sphere', at: [0, 0.08 * R, 0], r: R * 0.22 }, tilt: 0.3, dragZ: 0.9 },
      dir: Math.PI / 2, spread: 2.7, speed: [1.2, 3.0], gravity: 7.0, drag: 0.5,
      orbit: [1.1, 2.3],
      life: [0.24, 0.44],
      size: [0.065, 0.13], aspect: [1.2, 2.2], rot: 'velocity',
      sizeOver: ramp(1, 0.3), alphaOver: fade(0.06, 0.44),
      color: ['core', 'accent', 'primary'], glow: 0.7,
    });

    fx.feel({ at: tc, shake: 0.12 });
    fx.sound('water', { at: 0.04, volume: 0.5, pitch: 0.82 });
    fx.sound('sweep', { at: t0, volume: 0.4, pitch: 0.9 });
    fx.sound('splash', { at: tc, volume: 0.58, pitch: 1.05 });
  },
});
