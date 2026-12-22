import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { causticPool, spectrumFan } from '../../shapes/glass-stack-rainbows.ts';

type Controls = 'vessels' | 'height' | 'sway' | 'rock' | 'reach' | 'spread' | 'pool' | 'bands' | 'glints';

/** Flat hosts draw upright ground solids with their height foreshortened by cos 30°. */
const FLAT_UP = Math.cos(Math.PI / 6);

type Profile = [number, number][];
/** Lathe profiles of the vessels from the bottom up, height normalised to 1; radius is relative to that height. */
const VESSELS: readonly { h: number; profile: Profile }[] = [
  { h: 0.44, profile: [[0.46, 0], [0.5, 0.07], [0.45, 0.2], [0.64, 0.45], [1, 0.7], [1.14, 0.9], [1.06, 1]] },
  { h: 0.46, profile: [[0.55, 0], [0.6, 0.08], [0.63, 0.36], [0.67, 0.74], [0.64, 1]] },
  { h: 0.58, profile: [[0.36, 0], [0.5, 0.09], [0.62, 0.3], [0.62, 0.54], [0.45, 0.75], [0.24, 0.86], [0.27, 1]] },
  { h: 0.52, profile: [[0.32, 0], [0.4, 0.07], [0.42, 0.4], [0.4, 0.6], [0.22, 0.73], [0.14, 0.86], [0.17, 1]] },
  { h: 0.34, profile: [[0.38, 0], [0.48, 0.12], [0.52, 0.42], [0.44, 0.68], [0.24, 0.82], [0.23, 1]] },
];

/** A cut triangular prism balanced on the top glass: a real solid whose face turns with the rock. */
const PRISM: { kind: 'extrude'; outline: Profile; depth: number; bevel: number } = {
  kind: 'extrude', outline: [[-0.58, 0], [0.58, 0], [0.08, 0.96]], depth: 0.5, bevel: 0.05,
};
const PRISM_H = 0.4;

/** Colour roles for each glass piece, from its body to its deeper shade and rim highlight. */
const GLASS_ROLES: readonly (readonly [Role, Role, Role])[] = [
  ['primary', 'secondary', 'core'],
  ['secondary', 'accent', 'core'],
  ['accent', 'primary', 'core'],
  ['primary', 'accent', 'core'],
  ['secondary', 'primary', 'core'],
];

function stack(fx: Fx<Controls>, calm: boolean) {
  const { vessels, height, sway, rock, reach, spread, pool, bands, glints } = fx.p as Record<Controls, number>;
  const n = Math.round(vessels);
  const turns = Math.round(rock);
  const motion = calm ? 0.16 : 1;
  const k = Math.sqrt(fx.intensity);
  const solid = fx.look.solid > 0;
  const phase = fx.rand.next();
  const bias = fx.rand.range(-0.055, 0.055);
  const yaw0 = fx.rand.range(-0.9, 0.9);
  const poolAim = fx.rand.range(-0.22, 0.22);

  // Piece heights and small depth offsets, so the stack is a little crooked when seen from the side.
  const heights: number[] = [];
  for (let j = 0; j < n; j += 1) heights.push(VESSELS[j]!.h * height);
  heights.push(PRISM_H * height);
  const away: number[] = [];
  let walk = 0;
  for (let j = 0; j <= n; j += 1) {
    walk = Math.max(-0.05, Math.min(0.05, walk + fx.rand.range(-0.02, 0.02)));
    away.push(walk * height);
  }

  const waveAt = (u: number): number => TAU * (turns * u + phase);
  // Each piece leans about its own base and is seated on the top of the piece below.
  const poseAt = (u: number) => {
    const w = waveAt(u);
    const x: number[] = [];
    const y: number[] = [];
    const theta: number[] = [];
    let cx = 0;
    let cy = 0;
    for (let j = 0; j <= n; j += 1) {
      const rank = (j + 1) / (n + 1);
      const th = bias * (0.35 + 0.65 * rank) + sway * motion * (0.45 + 0.75 * rank) * Math.sin(w - j * 0.62);
      x.push(cx);
      y.push(cy);
      theta.push(th);
      cx += heights[j]! * Math.sin(th);
      cy += heights[j]! * Math.cos(th);
    }
    return { x, y, theta, topX: cx };
  };

  const close = { size: keys([0, 1], [0.45, 0.95], [0.8, 0], [1, 0]) };

  // ---- Contact shadow on the floor, under and slightly with the swaying foot.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: fx.duration, close, color: 'dark', glow: 0,
    pos: (u) => { const p = poseAt(u); return [0.3 * p.topX, 0.04, 0.014]; },
    size: [(u) => (0.72 + 0.14 * Math.abs(poseAt(u).theta[0]!)) * height, (u) => (0.46 + 0.08 * Math.abs(poseAt(u).theta[0]!)) * height],
    alpha: 0.42, p: { radius: 0.86, hole: -0.1, bloom: 0.5 },
  });

  // ---- Refracted caustic pools on the floor, drawn under the glass.
  const poolSplit = fx.recoloured('caustics') ? 0 : 0.88;
  fx.shape(causticPool, {
    name: 'caustics', space: 'ground', dur: fx.duration, close,
    pos: (u) => { const p = poseAt(u); return [0.42 * p.topX, 0.1, 0.018]; },
    size: pool * 1.12 * k,
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: 0.94, glow: 0.34,
    p: {
      turn: (u) => 0.12 * Math.sin(waveAt(u)),
      aim: (u) => 0.55 + poolAim + 1.5 * poseAt(u).theta[0]!,
      radius: (u) => 0.92 - 0.05 * Math.abs(poseAt(u).theta[0]!),
      bands: Math.max(3, Math.round(bands)), phase: (u) => u, bend: 0.18, split: poolSplit,
    },
  });
  fx.shape(causticPool, {
    name: 'caustics', space: 'ground', dur: fx.duration, close,
    pos: (u) => { const p = poseAt(u); return [0.52 * pool + 0.5 * p.topX, -0.44 * pool, 0.022]; },
    size: [pool * 0.64 * k, pool * 0.5 * k],
    color: 'accent', color2: 'primary', color3: 'core', alpha: 0.9, glow: 0.46,
    p: {
      turn: (u) => 0.24 * Math.sin(waveAt(u) + 0.4),
      aim: (u) => 1.35 + 1.2 * poseAt(u).theta[0]!,
      radius: 0.9, bands: Math.max(3, Math.round(bands * 0.72)), phase: (u) => 0.35 - 2 * u, bend: 0.24, split: poolSplit,
    },
  });

  // ---- The stack itself: turned glass vessels with a cut prism balanced on top.
  const glassAlpha = solid ? 1 : 0.76;
  for (let j = 0; j < n; j += 1) {
    const profile = VESSELS[j]!.profile;
    const [c0, c1, c2] = GLASS_ROLES[j % GLASS_ROLES.length]!;
    fx.mesh({
      name: 'glass', dur: fx.duration, close,
      geometry: { kind: 'lathe', profile, segments: 14 },
      size: heights[j]!,
      pos: (u) => { const p = poseAt(u); return [p.x[j]!, away[j]!, p.y[j]!]; },
      tilt: (u) => poseAt(u).theta[j]!,
      color: c0, color2: c1, color3: c2,
      rim: 0.56, emissive: 0.14, alpha: glassAlpha, fallback: 'none',
    });
  }
  fx.mesh({
    name: 'glass', dur: fx.duration, close, geometry: PRISM,
    size: heights[n]! / 0.96,
    pos: (u) => { const p = poseAt(u); return [p.x[n]!, away[n]!, p.y[n]!]; },
    tilt: (u) => poseAt(u).theta[n]!,
    rot: (u) => yaw0 + (calm ? 0.1 : 0.5) * Math.sin(waveAt(u) - n * 0.62 + 0.9),
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.62, emissive: 0.17, alpha: glassAlpha, fallback: 'none',
  });

  // ---- Refracted spectral fans opening from the glass at two depths.
  const fanSplit = fx.recoloured('fans') ? 0 : 0.9;
  const swing = 0.34 * motion;
  const mid = Math.min(n - 1, Math.max(1, Math.round(n * 0.6)));
  fx.shape(spectrumFan, {
    name: 'fans', dur: fx.duration, close, facing: 'upright',
    pos: (u) => { const p = poseAt(u); return [p.x[n]! * 0.86, p.y[n]! * FLAT_UP * 0.97, -0.24]; },
    size: reach * k,
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: 0.9, glow: 0.4,
    p: {
      angle: (u) => 0.42 + swing * Math.sin(waveAt(u) + 0.9),
      spread, reach: 0.94, bend: 0.19, bands: Math.max(3, Math.round(bands)), phase: (u) => u, split: fanSplit,
    },
  });
  fx.shape(spectrumFan, {
    name: 'fans', dur: fx.duration, close, facing: 'upright',
    pos: (u) => { const p = poseAt(u); return [p.x[mid]! * 0.9 - 0.05, p.y[mid]! * FLAT_UP * 0.98, 0.26]; },
    size: reach * 0.86 * k,
    color: 'accent', color2: 'primary', color3: 'secondary', alpha: 0.84, glow: 0.38,
    p: {
      angle: (u) => Math.PI - 0.3 - swing * 0.82 * Math.sin(waveAt(u) + 1.3),
      spread: spread * 0.86, reach: 0.92, bend: 0.16,
      bands: Math.max(3, Math.round(bands * 0.86)), phase: (u) => 0.37 - u, split: fanSplit,
    },
  });

  // ---- Refracted beams: two curved spectral rays from the glass down to the floor pools, at different depths.
  const rays = [
    { sgn: 1, from: n, thick: 0.1, depth: 0.34, color: ['accent', 'primary', 'core'] as ('accent' | 'primary' | 'core')[] },
    { sgn: -1, from: mid, thick: 0.09, depth: -0.3, color: ['secondary', 'accent', 'primary'] as ('secondary' | 'accent' | 'primary')[] },
  ];
  for (const ray of rays) {
    const raySeed = fx.rand.next();
    const { sgn, from, thick, depth, color } = ray;
    fx.ribbon({
      name: 'rays', dur: fx.duration, segments: 22,
      close: { alpha: keys([0, 1], [0.45, 0.95], [0.82, 0], [1, 0]), size: keys([0, 1], [0.45, 0.95], [0.82, 0], [1, 0]) },
      color, glow: 0.55, alpha: 0.92,
      width: (u) => thick * reach * k * (0.74 + 0.26 * Math.cos(waveAt(u) + raySeed * TAU)),
      taper: (s) => Math.sin(Math.PI * s) ** 0.6,
      path: (s, u) => {
        const p = poseAt(u);
        const w = waveAt(u);
        const sx = p.x[from]! * 0.9 + sgn * 0.08;
        const sy = p.y[from]! * FLAT_UP * 0.97 + 0.02;
        const ex = sgn * (0.82 * reach + 0.1) + 0.35 * p.topX;
        const ey = 0.045;
        const lift = 0.3 + 0.05 * Math.sin(w + 0.7 + raySeed * TAU);
        const x = sx + (ex - sx) * s + sgn * 0.14 * Math.sin(Math.PI * s);
        const y = sy + (ey - sy) * s + lift * Math.sin(Math.PI * s);
        const z = sgn * 0.06 + depth * s + sgn * 0.12 * Math.sin(Math.PI * s);
        return [x, y, z] as [number, number, number];
      },
    });
  }

  // ---- Refracted motes of light drifting up off the glass, spread through space.
  const pace = calm ? 0.45 : 1;
  fx.field({
    name: 'glints', sprite: 'mote', rate: glints * fx.intensity * (calm ? 0.55 : 1), life: [0.5, 1],
    from3d: { shape: 'sphere', r: 0.52 * height * k, at: [0, 0.98 * height, 0] },
    speed: [0.18 * k * pace, 0.62 * k * pace],
    drag: 1.35, gravity: -0.16 * pace, dragZ: 1.1,
    size: [0.036 * k, 0.098 * k],
    sizeOver: keys([0, 0.15], [0.16, 1], [0.72, 0.86], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 0.95], [0.62, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.95,
    close: { size: keys([0, 1], [0.32, 0]) },
  });

  // ---- A light where the refracted glow gathers, pulsing with each rock.
  fx.light({
    name: 'glow', dur: fx.duration, color: 'accent', radius: 1.9 * height * k,
    pos: [0, 0.86 * height, 0.14],
    intensity: (u) => 0.72 + 0.28 * Math.cos(waveAt(u) + 0.6),
    close: { alpha: keys([0, 1], [0.55, 0.85], [1, 0]) },
  });

  // Soft glass chimes at the ends of each swing.
  for (let i = 0; i < turns; i += 1) {
    fx.sound('chime', { at: ((i + 0.25) / turns) * fx.duration, pitch: 1.5 + 0.12 * i, volume: 0.09 });
    fx.sound('chime', { at: ((i + 0.75) / turns) * fx.duration, pitch: 1.72 + 0.1 * i, volume: 0.07 });
  }
}

export default defineEffect({
  id: 'light.glass-stack-rainbows',
  title: 'Swaying glass stack rainbows',
  category: 'light',
  use: 'Place on a tabletop or shelf where a wobbly stack of glasses rocks and throws refracted rainbow fans and caustic pools across the surface.',
  find: {
    en: ['swaying glass stack refracting rainbows', 'wobbling stack of glass bottles and glasses', 'rocking glassware rainbow caustics', 'prism stack splitting light into rainbows', 'swaying glass tower refracted spectrum'],
    zh: ['摇晃的玻璃叠堆折射彩虹', '摆动的玻璃瓶塔折射光谱', '玻璃器皿晃动投下彩虹光斑', '棱镜叠塔折射出的彩色光扇', '摇摇欲坠的玻璃堆'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: 4,
  release: 0.7,
  extent: 2.05,
  extentMax: 3.2,
  center: [0, 0.98],
  kind: 'lightcast',
  objects: ['glass'],
  params: {
    vessels: { default: 4, min: 3, max: 5, about: 'Number of glass vessels in the stack; a prism always sits on top.' },
    height: { default: 1, min: 0.78, max: 1.22, about: 'Height scale of the whole stack and its vessels.' },
    sway: { default: 0.22, min: 0.07, max: 0.32, about: 'How far each vessel leans at the peak of the rock, in radians.' },
    rock: { default: 1, min: 1, max: 3, about: 'Number of full side-to-side rocks in one loop.' },
    reach: { default: 1.32, min: 0.95, max: 1.8, about: 'Reach of the refracted rainbow fans and rays from the glass.' },
    spread: { default: 0.92, min: 0.5, max: 1.35, about: 'Opening angle of each rainbow fan in radians.' },
    pool: { default: 1.05, min: 0.65, max: 1.5, about: 'Size of the spectral caustic pools on the floor.' },
    bands: { default: 7, min: 4, max: 10, about: 'Number of spectral bands in each fan and floor pool.' },
    glints: { default: 12, min: 3, max: 20, about: 'Motes of refracted light drifting off the glass per second.' },
  },
  variants: {
    tallFlute: {
      about: 'Five slim glasses stack into a tall column that shivers quickly and throws narrow cool rainbows.',
      colors: ['#8fe3ff', '#2f5fce', '#e6f8ff'],
      params: { vessels: 5, height: 1.12, sway: 0.11, rock: 2, reach: 1.06, spread: 0.62, pool: 0.82, bands: 8, glints: 7 },
    },
    squatDecanter: {
      about: 'Three broad squat decanters rock slowly and spill a wide amber rainbow pool.',
      colors: ['#ffb14e', '#b8431a', '#ffe9b0'],
      params: { vessels: 3, height: 0.86, sway: 0.3, rock: 1, reach: 1.6, spread: 1.22, pool: 1.42, bands: 6, glints: 13 },
    },
    bareFans: {
      about: 'The glass and its shadow drop away, leaving drifting spectral fans and floor caustics to play alone.',
      colors: ['#ff66c9', '#6b2fe0', '#fff06e'],
      parts: { glass: { off: true }, shadow: { off: true } },
      params: { reach: 1.62, spread: 1.28, pool: 1.28, bands: 9, rock: 2, glints: 16, sway: 0.16 },
    },
    prismRiot: {
      about: 'A lively stack shakes fast and spills dense bright spectral bands in a shower of sparkles.',
      params: { sway: 0.31, rock: 3, reach: 1.5, spread: 0.84, bands: 10, glints: 20, pool: 1.24, height: 1.08 },
    },
  },
  build(fx) { stack(fx, false); },
  reduced(fx) { stack(fx, true); },
});
