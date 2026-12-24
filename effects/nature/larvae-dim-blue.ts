import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { dimLarva } from '../../shapes/dim-larva.ts';

type Params =
  | 'count' | 'radius' | 'size' | 'glow' | 'pulseDepth' | 'pulseRate'
  | 'wriggle' | 'curl' | 'motes' | 'moteSize' | 'rise';

/** One period of the slow breathing loop, a whole number of drawings in every stepped theme. */
const DURATION = 3;

/** Shared builder for normal and reduced motion: a patch of glowing larvae on the floor, a dim blue pool and rising specks. */
function buildLarvae(fx: Fx<Params>): void {
  const { count, radius, size, glow: brightness, pulseDepth, pulseRate, wriggle, curl, motes, moteSize, rise } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced === true;
  const motion = calm ? 0.3 : 1;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const R = radius * k;
  const n = Math.max(1, Math.round(count));
  const cycles = Math.max(1, Math.round(pulseRate));
  const seedAngle = fx.rand.range(0, TAU);
  const seedShift = fx.rand.range(0, 1);
  const oval = fx.rand.range(0.76, 0.84);
  const poolOval = oval * fx.rand.range(0.94, 1.06);
  const leaveSize = (u: number): number => Math.max(0, 1 - ease.smooth(Math.min(1, u * 1.7)));

  // ---- 1. The dim blue glow the larvae cast on the floor, breathing with the same slow wave, laid underneath them.
  const poolR = R * (soft ? 1.18 : 0.94);
  const poolWave = (u: number): number => 0.5 + 0.5 * Math.cos(TAU * (cycles * u - seedShift));
  const poolPulse = (u: number): number => 0.84 + 0.16 * poolWave(u);
  const poolSize: [((u: number) => number), ((u: number) => number)] = [
    (u: number): number => poolR * poolPulse(u),
    (u: number): number => poolR * poolPulse(u) * poolOval,
  ];
  if (soft) {
    fx.shape(glow, {
      name: 'pool', space: 'ground', pos: [0, 0, 0.004], size: poolSize,
      color: 'secondary', color2: 'primary',
      alpha: 0.28 + 0.5 * brightness, glow: 0.75,
      p: { radius: 0.96, power: 1.7 },
      close: { size: leaveSize },
    });
  } else {
    fx.shape(disc, {
      name: 'pool', space: 'ground', pos: [0, 0, 0.004], size: poolSize,
      color: 'secondary', color2: 'primary',
      alpha: 1, glow: 0,
      p: { radius: 0.94, hole: -0.1 },
      close: { size: leaveSize },
    });
  }

  // ---- 2. The larvae: each one a soft segmented grub lying on the floor, spread over an oval patch and
  // wriggling at its own phase; their dimming wave sweeps across the patch from left to right.
  for (let i = 0; i < n; i += 1) {
    const angle = seedAngle + i * 2.39996;
    const d = R * (0.22 + 0.78 * Math.sqrt((i + 0.5) / n)) * fx.rand.range(0.84, 1.05);
    const x = Math.cos(angle) * d;
    const y = Math.sin(angle) * d * oval;
    const rot = fx.rand.range(0, TAU);
    const s = size * k * fx.rand.range(0.84, 1.1);
    const lift = 0.015 + 0.014 * fx.rand.next();
    const phase = fx.rand.next();
    const dphase = (0.5 + 0.45 * (x / Math.max(R, 0.01)) + seedShift + fx.rand.range(-0.05, 0.05)) % 1;
    const larvaGlow = brightness * fx.rand.range(0.88, 1.04);
    fx.shape(dimLarva, {
      name: 'larvae', space: 'ground', pos: [x, y, lift], rot, size: s,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        thick: 0.2,
        curl: curl * fx.rand.range(0.82, 1.08),
        wriggle: wriggle * motion * fx.rand.range(0.75, 1.05),
        wave: 1,
        phase,
        dphase,
        segs: 4 + Math.floor(fx.rand.next() * 3),
        dims: cycles,
        depth: pulseDepth,
        glow: larvaGlow,
      },
      close: { size: leaveSize },
    });
  }

  // ---- 3. Luminous specks lifting off the larvae in three dimensions and curling slowly upward.
  if (motes > 0) {
    const m = motes * fx.intensity;
    fx.field({
      name: 'motes', sprite: 'mote',
      rate: m * 0.85, life: [0.75, 1.5],
      from: { shape: 'box', w: R * 1.6, h: R * 1.2, at: [0, 0.1] },
      from3d: { shape: 'box', w: R * 1.6, h: 0.12, d: R * 1.2, at: [0, 0.12, 0] },
      speed: [0.04 * motion, 0.16 * motion], gravity: -0.62 * rise * motion, drag: 0.8,
      flow: { strength: calm ? 0.025 : 0.07, z: calm ? 0.025 : 0.07, scale: 0.6, scroll: 0.7 },
      size: [0.035 * moteSize * k, 0.085 * moteSize * k],
      sizeOver: flat
        ? keys([0, 0.3], [0.14, 1], [0.68, 0.85], [0.9, 0.3], [1, 0])
        : keys([0, 0], [0.14, 1], [0.7, 0.85], [1, 0]),
      alphaOver: flat ? 1 : keys([0, 0], [0.12, 1], [0.62, 0.85], [0.95, 0], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.95,
      close: { size: (u: number): number => Math.max(0, 1 - 3 * u) },
    });
  }

  // ---- 4. The dim blue light thrown onto the scene, pulsing with the pool.
  fx.light({
    name: 'pool', color: 'primary', pos: [0, 0.22], radius: poolR * 2.0,
    intensity: (u: number): number => brightness * (0.55 + 0.45 * poolWave(u)),
    close: { alpha: leaveSize },
  });

  fx.sound('hum', { loop: true, volume: 0.16, pitch: 0.72 });
}

export default defineEffect({
  id: 'nature.larvae-dim-blue',
  title: 'Glowing larvae dim blue',
  category: 'nature',
  use: 'Place on a patch of dark ground where a cluster of bioluminescent larvae glows dim blue and slowly dims in a gentle wave.',
  find: {
    en: ['glowing larvae dim blue', 'blue glowing grubs on the ground', 'bioluminescent larvae dimming', 'dim blue glow worms cluster', 'faint blue maggots glowing'],
    zh: ['发光的幼虫暗蓝色', '蓝色荧光的蛆虫', '暗蓝色发光幼虫群', '荧光幼虫慢慢变暗', '地上的蓝色发光幼虫'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: DURATION,
  release: 0.7,
  attack: 0.45,
  extent: 1.75,
  extentMax: 2.4,
  kind: 'glow',
  objects: ['larvae'],
  elemental: true,
  params: {
    count: { default: 9, min: 4, max: 12, about: 'Number of glowing larvae resting on the patch; rounded to a whole number.' },
    radius: { default: 0.95, min: 0.55, max: 1.35, about: 'Half-width of the oval patch the larvae are scattered over.' },
    size: { default: 0.5, min: 0.3, max: 0.64, about: 'Half-size of the quad holding each larva; sets its body length.' },
    glow: { default: 0.62, min: 0.35, max: 1, about: 'Brightness of the larvae, pool and light; lower is dimmer.' },
    pulseDepth: { default: 0.72, min: 0.1, max: 0.9, about: 'How far each larva dims in the slow wave; 0.1 keeps them barely dimming.' },
    pulseRate: { default: 1, min: 1, max: 3, about: 'Dimming waves per loop; rounded to a whole number, higher pulses faster.' },
    wriggle: { default: 0.26, min: 0.05, max: 0.28, about: 'How far each larva bends and wriggles as it moves.' },
    curl: { default: 0.26, min: 0.08, max: 0.34, about: 'How strongly each larva curls its body into a C shape.' },
    motes: { default: 40, min: 0, max: 120, about: 'Number of luminous specks rising above the larvae; 0 for none.' },
    moteSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of each rising luminous speck.' },
    rise: { default: 1, min: 0.35, max: 2, about: 'How quickly the luminous specks lift and drift upward from the larvae.' },
  },
  variants: {
    deepBlue: {
      about: 'A darker indigo cluster glowing faintly with only a few slow drifting specks.',
      colors: ['#3f6bff', '#131c4a', '#8fb4ff', '#dbe8ff'],
      speed: 0.84,
      params: { glow: 0.42, pulseDepth: 0.78, pulseRate: 1, motes: 22, moteSize: 0.9, size: 0.5 },
    },
    bright: {
      about: 'A bright icy-blue swarm pulsing quickly with a thick cloud of rising specks.',
      colors: ['#49b6ff', '#1b4b8c', '#e0f4ff', '#ffffff'],
      params: { glow: 1, count: 12, radius: 1.15, size: 0.54, pulseDepth: 0.85, pulseRate: 3, wriggle: 0.28, motes: 110, rise: 1.6, moteSize: 1.2 },
    },
    sleepy: {
      about: 'A small tight cluster of curled larvae barely breathing with sparse faint specks.',
      scale: 0.8,
      speed: 0.7,
      params: { count: 6, radius: 0.62, size: 0.44, glow: 0.5, pulseDepth: 0.35, pulseRate: 1, wriggle: 0.07, curl: 0.34, motes: 16, rise: 0.5, moteSize: 0.75 },
    },
    swarm: {
      about: 'A crowded patch of small quick-wriggling larvae with many bright specks lifting off.',
      speed: 1.2,
      params: { count: 12, radius: 1.3, size: 0.36, glow: 0.72, pulseDepth: 0.55, pulseRate: 2, wriggle: 0.28, curl: 0.16, motes: 95, rise: 1.35, moteSize: 0.85 },
    },
  },
  build: buildLarvae,
});
