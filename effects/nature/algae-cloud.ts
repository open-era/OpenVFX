import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { algaeCloud } from '../../shapes/algae-cloud.ts';

type Params = 'radius' | 'thickness' | 'spin' | 'lump' | 'swirl' | 'arms' | 'grain' | 'count' | 'clumps' | 'wisps';

/** Ten seconds: a whole number of drawings in toon (150) and pixel (120), and one slow full turn of the cloud. */
const PERIOD = 10;
/** Seconds after stop() for the cloud to swell, thin and drift apart cleanly. */
const RELEASE = 1.4;
/** The reference half-width the sprite sizes are authored at. */
const REF = 1.85;
/** The cloud quads are drawn a little larger than the cloud so the lumpy edge never touches its quad border. */
const QS = 1.04;

const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Shared builder for the full and reduced-motion plays; `calm` turns the full turn into a gentle sway. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { radius: R0, thickness: T, spin, lump, swirl, arms, grain, count, clumps, wisps } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = R0 * k;
  const sR = R / REF;
  const soft = fx.look.edge > 0.2;
  const turns = Math.max(1, Math.round(spin));
  const armCount = Math.max(2, Math.round(arms));
  const wispCount = Math.max(0, Math.round(wisps));
  const phase = fx.rand.range(0, TAU);
  const drift = fx.rand.range(0, TAU);
  const coreStart = fx.rand.range(0, TAU);

  // A whole number of slow turns per loop keeps the seam closed; reduced motion only sways the mass a little.
  const angle = (u: number): number => (calm ? 0.34 * Math.sin(TAU * u) : TAU * turns * u);
  // Suspended cells and clumps circulate through the cloud a little faster than the mass turns.
  const omega = ((TAU * turns) / PERIOD) * (calm ? 0.22 : 1.35);
  const bob = (u: number): number => 0.03 * R * Math.sin(TAU * u + drift);
  const coreX = 0.24 * R;
  const coreY = 0.24 * R * T;
  const corePos = (u: number): [number, number] => {
    const a = coreStart + angle(u);
    return [coreX * Math.cos(a) + 0.025 * R * Math.sin(TAU * u + drift), coreY * Math.sin(a) + bob(u) * 0.8];
  };

  // On a dark backdrop the pale core is the highlight; on a light one the core turns dark, so keep the bright green.
  const coreRgb = fx.look.rgb.core;
  const goodRgb = fx.look.rgb.good;
  const hot: Role = lum(coreRgb) > lum(goodRgb) && Math.min(coreRgb[0], coreRgb[1], coreRgb[2]) > 0.55 ? 'core' : 'good';

  // While nothing is recoloured the cloud stays green in the role `good`; a game's own colours lay a list of four on
  // primary, secondary, accent and core, and every part paints all four.
  const cloudMain: Role = fx.recoloured('cloud') ? 'primary' : 'good';
  const cloudShade: Role = fx.recoloured('cloud') ? 'secondary' : 'good';
  const cloudCrest: Role = fx.recoloured('cloud') ? 'accent' : hot;
  const wispPaint: readonly Role[] = fx.recoloured('wisps') ? ['secondary', 'primary', 'accent'] : ['good', 'good', hot];
  const cellPaint: readonly Role[] = fx.recoloured('cells') ? ['core', 'accent', 'primary'] : [hot, hot, 'good'];
  const clumpPaint: readonly Role[] = fx.recoloured('clumps') ? ['secondary', 'accent', 'primary'] : ['good', 'good', 'good'];

  // Endings: swell and thin, then close completely before the release ends, by size in the flat themes as well.
  const cloudClose = {
    size: keys([0, 1], [0.42, 1.12], [0.85, 0]),
    alpha: soft ? keys([0, 1], [0.42, 0.9], [0.82, 0]) : keys([0, 1], [0.68, 1], [0.84, 0]),
  };
  const wispClose = {
    size: keys([0, 1], [0.38, 1.05], [0.82, 0]),
    alpha: soft ? keys([0, 1], [0.38, 0.7], [0.8, 0]) : keys([0, 1], [0.66, 1], [0.82, 0]),
  };
  const moteClose = {
    size: keys([0, 1], [0.45, 0.5], [0.92, 0]),
    alpha: keys([0, 1], [0.45, 0.55], [0.9, 0]),
  };

  // 1. The outer cloud body: a ray-marched volume of green haze in 3D, turned as one mass about its centre.
  fx.volume({
    name: 'cloud', material: 'water', fallback: algaeCloud,
    dur: PERIOD,
    pos: (u) => [0.03 * R * Math.sin(TAU * u + drift), bob(u)],
    size: [R * QS, R * T * QS],
    thickness: 0.75 + 0.35 * T,
    density: 0.95, turbulence: 0.8, flow: 0,
    rot: (u) => angle(u),
    color: cloudMain, color2: cloudShade, color3: cloudCrest,
    glow: soft ? 0.38 : 0,
    p: { lump, swirl, arms: armCount, grain, heart: 0.55, phase },
    close: cloudClose,
  });

  // 2. Soft billowing clumps drifting over the body: three-dimensional puffs of algae turning with the cloud.
  if (clumps > 0) {
    fx.field({
      name: 'clumps', sprite: 'puff', dur: PERIOD,
      rate: clumps * fx.intensity,
      life: [0.7, 1],
      from3d: { shape: 'box', w: 0.85 * R, h: 0.85 * R * T, d: 0.7 * R },
      speed: [0.05, 0.18], drag: 0.85,
      orbit: [omega, omega],
      flow: { strength: 0.32 * (calm ? 0.4 : 1), scale: 0.9 * sR, scroll: 0.6, z: 0.08 },
      size: soft ? [0.28 * sR, 0.52 * sR] : [0.16 * sR, 0.3 * sR],
      sizeOver: keys([0, 0.3], [0.3, 0.9], [0.72, 1], [1, 0.35]),
      alpha: soft ? 0.55 : 1,
      alphaOver: keys([0, 0], [0.22, 1], [0.68, 0.8], [1, 0]),
      color: clumpPaint,
      glow: soft ? 0.14 : 0,
      close: moteClose,
    });
  }

  // 3. The dense inner heart: a smaller, brighter volume orbiting the centre inside the cloud as it turns.
  const innerR = 0.56 * R;
  fx.volume({
    name: 'cloud', material: 'water', fallback: algaeCloud,
    dur: PERIOD,
    pos: corePos,
    size: [innerR * QS, innerR * T * QS],
    thickness: 0.85 + 0.3 * T,
    density: 1.2, turbulence: 0.6, flow: 0,
    rot: (u) => angle(u) + 0.7,
    color: cloudMain, color2: cloudShade, color3: cloudCrest,
    glow: soft ? 0.42 : 0,
    p: { lump: lump * 0.85, swirl: swirl * 1.25, arms: armCount, grain, heart: 0.9, phase: phase + 1.9 },
    close: cloudClose,
  });

  // 4. Spiral filaments curling round the mass, turning with it as one body.
  if (wispCount > 0) {
    for (let i = 0; i < wispCount; i += 1) {
      const a0 = phase + (i / wispCount) * TAU + fx.rand.range(-0.3, 0.3);
      const rIn = 0.22 + fx.rand.range(-0.04, 0.08);
      const rOut = 1.02 + fx.rand.range(-0.06, 0.12);
      const sweep = fx.rand.range(1.3, 2.2);
      const curl = fx.rand.range(-0.25, 0.25);
      const w0 = (0.13 + fx.rand.range(0, 0.06)) * R;
      const wPhase = fx.rand.range(0, TAU);
      fx.ribbon({
        name: 'wisps', dur: PERIOD, segments: 26,
        path: (s, u) => {
          const la = a0 + s * sweep;
          const rad = R * (rIn + (rOut - rIn) * s) * (1 + curl * Math.sin(Math.PI * s));
          const lx = rad * Math.cos(la);
          const ly = rad * Math.sin(la) * T;
          const turn = angle(u);
          const c = Math.cos(turn);
          const sn = Math.sin(turn);
          return [lx * c - ly * sn, lx * sn + ly * c];
        },
        taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.7) * (0.5 + 0.5 * s),
        width: (u) => w0 * (0.8 + 0.2 * Math.sin(TAU * u + wPhase)),
        color: wispPaint,
        alpha: soft ? 0.72 : 1,
        glow: soft ? 0.6 : 0,
        close: wispClose,
      });
    }
  }

  // 5. Loose glowing cells suspended in three dimensions, circulating round the cloud as it turns.
  if (count > 0) {
    fx.field({
      name: 'cells', sprite: 'mote', dur: PERIOD,
      rate: count * fx.intensity,
      life: [0.6, 1],
      from3d: { shape: 'box', w: 0.95 * R, h: 0.95 * R * T, d: 0.8 * R },
      speed: [0.05, 0.16], drag: 0.9,
      orbit: [omega, omega],
      flow: { strength: 0.28 * (calm ? 0.4 : 1), scale: 1.0 * sR, scroll: 0.8, z: 0.06 },
      size: [0.06 * sR, 0.12 * sR],
      sizeOver: keys([0, 0.35], [0.25, 1], [0.72, 0.95], [1, 0.25]),
      alphaOver: keys([0, 0], [0.16, 1], [0.68, 0.85], [1, 0]),
      color: cellPaint,
      glow: soft ? 1 : 0,
      close: moteClose,
    });
  }

  fx.sound('water', { volume: 0.24, pitch: 0.72, loop: true });
}

export default defineEffect({
  id: 'nature.algae-cloud',
  title: 'Slowly turning algae cloud',
  category: 'nature',
  kind: 'vortex',
  objects: [],
  elemental: true,
  use: 'Place in open water or over a still pond for a dense green algae cloud that hangs in place and slowly turns as one mass until stopped.',
  find: {
    en: ['green algae cloud slowly turning', 'slowly turning algae bloom', 'green plankton gyre', 'turning green cloud', 'suspended algae cloud', 'slow swirling algae'],
    zh: ['绿色藻类云缓慢旋转', '缓慢旋转的绿藻云', '绿色浮游生物漩涡', '悬浮藻云'],
  },
  events: ['weather.fog', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.5,
  extentMax: 4,
  params: {
    radius: { default: 1.85, min: 1.2, max: 2.4, about: 'Half-width of the algae cloud in effect units; the cloud and its drift grow with it.' },
    thickness: { default: 1, min: 0.55, max: 1.25, about: 'How tall and deep the cloud is relative to its width: low is a flat drifting lens, high a rounder ball.' },
    spin: { default: 1, min: 1, max: 3, about: 'Slow full turns the cloud makes in one loop, rounded to a whole number.' },
    lump: { default: 0.75, min: 0, max: 1, about: 'How lumpy and ragged the outline of the cloud is: 0 a smooth oval, 1 a torn, billowing edge.' },
    swirl: { default: 1, min: 0, max: 1.6, about: 'How tightly the spiral arms wind through the cloud.' },
    arms: { default: 4, min: 2, max: 6, about: 'How many spiral arms curl through the cloud, rounded to a whole number.' },
    grain: { default: 0.55, min: 0, max: 1, about: 'How many fine granular algae cells speckle the cloud: 0 for none.' },
    count: { default: 88, min: 30, max: 160, about: 'Number of loose glowing algae cells suspended in the cloud.' },
    clumps: { default: 14, min: 6, max: 28, about: 'Number of soft billowing clumps drifting through the cloud.' },
    wisps: { default: 4, min: 0, max: 7, about: 'Number of spiral filaments curling around the cloud: 0 for none.' },
  },
  variants: {
    deepBloom: {
      about: 'A heavy, dark green bloom that turns slowly in murky water with broad spiral arms and many clumps.',
      colors: ['#2fbf5a', '#0f5132', '#9bffcc', '#eafff2'],
      params: { radius: 2.15, thickness: 1.15, spin: 1, lump: 0.9, swirl: 1.3, arms: 5, grain: 0.8, count: 130, clumps: 22, wisps: 6 },
    },
    sunlit: {
      about: 'A bright lime algae cloud in clear sunlit water with fine swirling filaments and few clumps.',
      colors: ['#a6ff4d', '#3d8a2b', '#f2ffb0', '#fbfff0'],
      params: { radius: 1.6, thickness: 0.85, lump: 0.55, swirl: 0.7, arms: 3, grain: 0.35, count: 95, clumps: 10, wisps: 7 },
    },
    redTide: {
      about: 'A rust-red tide bloom that turns languidly with tight spiral arms and curling filaments.',
      colors: ['#ff6a3d', '#7a1f2b', '#ffd166', '#fff3e0'],
      speed: 0.75,
      params: { radius: 1.95, thickness: 1.05, swirl: 1.4, arms: 5, grain: 0.7, count: 80, clumps: 12, wisps: 3 },
    },
    stillPond: {
      about: 'A compact, smooth teal cloud with no spiral filaments and a dense speckled heart.',
      colors: ['#57d6a6', '#184b5e', '#c8ffe0', '#f4fff9'],
      params: { radius: 1.55, thickness: 0.8, lump: 0.45, swirl: 0.5, arms: 2, grain: 0.9, count: 55, clumps: 8 },
      parts: { wisps: { off: true } },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
