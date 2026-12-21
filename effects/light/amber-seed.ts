import { defineEffect, keys, TAU } from '../../core/index.ts';
import { amberCast, amberKernel, amberPolish, amberPulse } from '../../shapes/amber-seed.ts';
import { amberFloorPool } from '../../shapes/light-amber-seed-depth.ts';

type Controls = 'radius' | 'breadth' | 'rim' | 'kernel' | 'plump' | 'tilt' | 'beats' | 'strength' | 'bubbles';

// The casting's rolled foot sits at uv.y = -0.81 of its quad. Every card rises with the casting radius so the drop
// stands on the floor through the effect origin, where its light spills into a ground pool and trapped pockets lift
// through the resin in depth. The declared centre follows the grounded layout, holding the 2D framing.
const FOOT = 0.81;
const GAP = 0.02;
const CENTER_Y = 1.05;

export default defineEffect({
  id: 'light.amber-seed',
  title: 'Seed pulsing in amber',
  category: 'light',
  use: 'Place at the heart of a relic while a living seed stirs inside a drop of golden resin.',
  find: {
    en: ['seed pulsing inside golden resin', 'living seed trapped in amber', 'glowing kernel suspended in sap', 'amber seed heartbeat'],
    zh: ['金色树脂中脉动的种子', '琥珀里的种子', '树脂中发光的种仁', '琥珀心跳'],
  },
  events: ['charge.gather'],
  timing: 'loop', duration: 2, release: 0.5,
  extent: 1.8, extentMax: 2.5, center: [0, CENTER_Y],
  kind: 'glow', objects: ['resin', 'seed', 'polish'],
  params: {
    radius: { default: 1.55, min: 1, max: 2.1, about: 'Half-size of the resin casting in units.' },
    breadth: { default: 0.82, min: 0.71, max: 0.98, about: 'Width of the drop relative to its height.' },
    rim: { default: 0.11, min: 0.06, max: 0.19, about: 'Depth of the folded amber edge.' },
    kernel: { default: 0.47, min: 0.35, max: 0.54, about: 'Resting length of the seed relative to the casting.' },
    plump: { default: 0.56, min: 0.44, max: 0.7, about: 'Fullness of the two lobes of the seed coat.' },
    tilt: { default: -0.4, min: -0.85, max: 0.85, about: 'Turn of the seed within the resin in radians.' },
    beats: { default: 2, min: 1, max: 4, about: 'Whole pulses of the germ in two seconds, rounded to the nearest beat.' },
    strength: { default: 0.8, min: 0.28, max: 1, about: 'How much the kernel swells and lights up the surrounding resin.' },
    bubbles: { default: 6, min: 2, max: 8, about: 'Number of trapped air pockets around the edge of the resin.' },
  },
  variants: {
    dormant: { about: 'A small, slow seed in a thick rind for a relic still asleep.',
      params: { beats: 1, kernel: 0.36, strength: 0.36, breadth: 0.73, rim: 0.18, bubbles: 2 } },
    sprouting: { about: 'A plump green seed beating quickly in clear spring sap just before it opens.',
      colors: ['#ade663', '#356728', '#ffff91'], params: { beats: 3, kernel: 0.53, plump: 0.66, tilt: 0.56, strength: 1 } },
    frostPearl: { about: 'Round blue resin with many trapped bubbles for a seed preserved in ice.',
      colors: ['#54cef9', '#3850af', '#e2ffff'], params: { bubbles: 8, breadth: 0.98, tilt: 0.12, plump: 0.45, rim: 0.07 } },
  },
  build(fx) {
    const { radius, breadth, rim, kernel, plump, tilt, beats, strength, bubbles } = fx.p as Record<Controls, number>;
    const skew = (fx.rand.next() - 0.5) * 0.26;
    const angle = TAU * fx.rand.next();
    const rot = tilt + (fx.rand.next() - 0.5) * 0.17;
    const calm = fx.reduced;
    const force = strength * (calm ? 0.25 : 1) * Math.min(1.15, Math.sqrt(fx.intensity));
    const beat = (u: number, lag: number) => force * (0.5 - 0.5 * Math.cos(TAU * (u * Math.round(beats) - lag))) ** 3;
    const heat = (u: number) => beat(u, -0.12);
    const wave = (u: number) => beat(u, 0.02);
    const echo = (u: number) => beat(u, 0.16);
    const close = { size: keys([0, 1], [0.1, 1.025], [0.42, 0.47], [0.69, 0]) };
    const cast = fx.recoloured('resin');
    const lit = fx.recoloured('pulse');
    const shell = fx.recoloured('seed');
    const gloss = fx.recoloured('polish');
    const lift = (FOOT + GAP) * radius;

    // 1. The resin's light spilled across the floor around its foot: a warm pool with a caustic ring that breathes
    //    out with each beat, lying flat on the receiving floor in 3D hosts.
    fx.shape(amberFloorPool, {
      name: 'pulse', space: 'ground', size: [radius * breadth * 1.15, radius * 0.46], close, glow: 0.55,
      color: lit ? 'accent' : 'gold', color2: lit ? 'primary' : 'gold', color3: lit ? 'core' : 'gold',
      p: { wave, heat },
    });
    // 2. The resin casting: a revolved 3D teardrop core wrapped in upright translucent shells so the pebble keeps
    //    real thickness, internal flow folds and rim caustics as the camera turns.
    const rb = radius * breadth;
    const dropProfile: [number, number][] = [];
    const ys = [-0.8, -0.76, -0.58, -0.34, -0.06, 0.22, 0.48, 0.69, 0.81, 0.85];
    for (let i = 0; i < ys.length; i += 1) {
      const y = ys[i]!;
      const edge = i === 0 || i === ys.length - 1;
      const r = edge ? 0 : Math.sqrt(Math.max(0.01, 0.855 * 0.855 - y * y)) * breadth * (1 - 0.16 * y) * 0.91;
      dropProfile.push([r, y * 0.94]);
    }
    fx.mesh({
      name: 'resin', pos: [0, 0, lift], size: radius, close,
      alpha: 0.34, rim: 0.72, emissive: 0.22, fallback: 'none',
      color: cast ? 'primary' : 'gold', color2: cast ? 'secondary' : 'gold', color3: cast ? 'accent' : 'gold',
      geometry: { kind: 'lathe', profile: dropProfile, segments: 18 },
    });
    const castP = { breadth, rim, skew, heat: echo, natural: cast ? 0 : 1 };
    const castSlices = [
      { z: -0.26 * rb, s: 0.78 },
      { z: -0.13 * rb, s: 0.92 },
      { z: 0, s: 1 },
    ];
    for (const sl of castSlices) {
      fx.shape(amberCast, {
        name: 'resin', pos: [0, lift, sl.z], facing: 'upright', size: radius * sl.s, close, glow: 0,
        color: cast ? 'primary' : 'gold', color2: 'secondary', color3: 'accent', p: castP,
      });
    }
    const pulseP = { wave, bloom: heat };
    fx.shape(amberPulse, {
      name: 'pulse', pos: [0, lift, -0.08 * rb], facing: 'upright', size: radius * (kernel + 0.24), rot, close, glow: 0.42,
      color: lit ? 'accent' : 'gold', color2: lit ? 'primary' : 'gold', color3: lit ? 'core' : 'gold', p: pulseP,
    });
    fx.shape(amberPulse, {
      name: 'pulse', pos: [0, lift, 0.04 * rb], facing: 'upright', size: radius * (kernel + 0.26), rot, close, glow: 0.52,
      color: lit ? 'accent' : 'gold', color2: lit ? 'primary' : 'gold', color3: lit ? 'core' : 'gold', p: pulseP,
    });
    const rK = radius * kernel;
    const kernelP = { heat, plump };
    const kernelSlices = [
      { z: -0.1 * rK, s: 0.85 },
      { z: 0, s: 1 },
      { z: 0.1 * rK, s: 0.85 },
    ];
    for (const sl of kernelSlices) {
      fx.shape(amberKernel, {
        name: 'seed', pos: [0, lift, sl.z], facing: 'upright', size: (u) => rK * sl.s * (1 + 0.22 * heat(u)), rot, close, glow: 0,
        color: shell ? 'secondary' : 'gold', color2: shell ? 'accent' : 'gold', color3: shell ? 'core' : 'gold', p: kernelP,
      });
    }
    fx.shape(amberPolish, {
      name: 'polish', pos: [0, lift, 0.28 * rb], facing: 'upright', size: radius, close, glow: 0.12,
      color: gloss ? 'primary' : 'gold', color2: gloss ? 'core' : 'gold',
      p: { breadth, skew, angle, count: Math.round(bubbles), shine: (u: number) => 0.85 + 0.42 * echo(u) },
    });
    // 3. The trapped air pockets live in the resin's depth too: a from3d cloud filling the drop's volume, drifting
    //    out from its heart and lifting buoyantly on the beat, carried by the scene's gravity and wind.
    const pockets = Math.max(1, Math.round(bubbles * 2 * fx.intensity));
    fx.field({
      name: 'polish', sprite: 'mote',
      count: pockets, emit: 1, life: [0.72, 1],
      from3d: { shape: 'sphere', at: [0, lift, 0], r: 0.56 * radius },
      speed: [0.02 * radius, 0.12 * radius], drag: 1.5, dragZ: 1.3,
      gravity: -0.3 * radius, gravityZ: 0.04 * radius,
      flow: { strength: 0.06 * radius, scale: 0.5, scroll: 0.9, z: 0.08 },
      size: [0.035 * radius, 0.07 * radius],
      sizeOver: keys([0, 0], [0.16, 1], [0.7, 0.75], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 0.92], [0.6, 0.72], [1, 0]),
      color: gloss ? ['primary', 'core'] : 'gold',
      glow: 0.85, close,
    });
    // 4. A real light at the heart of the seed for hosts that light the scene, breathing with the beat.
    fx.light({
      name: 'pulse', color: lit ? 'accent' : 'gold', pos: [0, lift], radius: 2.6 * radius,
      intensity: (u: number) => 0.18 + heat(u),
    });
    fx.sound('shield', { volume: 0.24, pitch: 1.25 });
  },
});
