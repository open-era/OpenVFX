import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { chainShade, lampPool, overheadChain, overheadRig } from '../../shapes/overhead-chain.ts';

type Controls = 'reach' | 'shrink' | 'drop' | 'links' | 'gauge' | 'splay' | 'pace' | 'glints' | 'pool';

const DURATION = 2.6;
const REEL_AT = 0.08;
/** Hanging chain quads: half-width, half-height, and the world height their tops hinge from. */
const CHAIN_W = 0.62;
const CHAIN_H = 1.75;
/** World height of the chain origin (just under the rail); the quads stay anchored there as they grow. */
const CHAIN_TOP = 2.78;
/** Overhead rig quad, centred so its rail sits at world height 2.88. */
const RIG_POS: [number, number] = [0, 2.74];
const RIG_W = 1.42;
const RIG_H = 0.42;
/** Ground shadow quads: half the longest reach they can hold, and half the band across. */
const HALF_LEN = 1.45;
const BAND_HALF = 0.62;
/** X of the three hanging chains, under the rig's two eyebolts and central drum. */
const CHAINS = [-0.62, 0, 0.62];

/**
 * Shared builder for the full and reduced-motion plays. Three blue steel chains hang overhead from a riveted
 * rail and its winding drum; their links cast a fan of chain-link shadows flat on the floor (`space: 'ground'`)
 * around the overhead lamp pool. Reeling the chains up shortens the hanging drop and shrinks the whole fan
 * toward the lamp foot, while link glints shed from the chain in a 3D slab (`from3d`).
 */
function paint(fx: Fx<Controls>, calm: boolean): void {
  const { reach, shrink, drop, links, gauge, splay, pace, glints, pool } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const n = Math.round(links);
  const motion = calm ? 0.22 : 1;
  const phases = CHAINS.map(() => fx.rand.range(0, TAU));
  const shines = CHAINS.map(() => fx.rand.range(0, TAU));
  const bends = CHAINS.map(() => fx.rand.range(-0.04, 0.04));
  const drum = fx.rand.range(0, TAU);

  const open = (u: number) => ease.smooth(clamp01(u / 0.07));
  const shut = (u: number) => ease.smooth(clamp01((0.985 - u) / 0.16));
  const grow = (u: number) => open(u) * shut(u);
  const pull = (u: number) => ease.smooth(clamp01((u - REEL_AT) / pace));

  // 1. Overhead lamp pool lying on the floor beneath the chains, tightening as the reel turns.
  fx.shape(lampPool, {
    name: 'pool', space: 'ground', pos: [0, 0], size: (u: number) => pool * k * grow(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ring: (u: number) => 0.74 - 0.24 * pull(u) },
  });

  // 2. Three ground shadows of the chains, fanning out from the lamp foot and shrinking with the reel.
  const shadowColour = fx.recoloured('shadow') ? 'primary' : 'dark';
  CHAINS.forEach((_, i) => {
    const angle = -Math.PI / 2 + (i - 1) * splay;
    const ph = phases[i] ?? 0;
    const b0 = bends[i] ?? 0;
    const len = (u: number) => reach * k * grow(u) * (1 - shrink * pull(u));
    const quad = (u: number) => HALF_LEN * k * grow(u);
    const bend = (u: number) => k * (b0 + 0.035 * motion * Math.sin(TAU * 1.05 * u + ph)) * grow(u);
    fx.shape(chainShade, {
      name: 'shadow', space: 'ground',
      pos: (u: number) => [Math.cos(angle) * quad(u), Math.sin(angle) * quad(u)], rot: angle,
      size: [(u: number) => quad(u), (u: number) => BAND_HALF * k * grow(u)],
      color: shadowColour, color2: 'secondary', color3: 'accent', glow: 0,
      p: { len, links: n, gauge, soft: 0.55, bend },
    });
  });

  // 3. Blue link glints shedding from the hanging chains through a 3D slab and falling to the floor.
  if (glints > 0) {
    fx.field({
      name: 'glints', sprite: 'mote', at: 0.1, emit: Math.min(1.3, pace * DURATION),
      count: glints * fx.intensity, life: [0.5, 0.95],
      from3d: { shape: 'box', w: 1.35 * k, h: 1.8 * k, d: 0.6 * k, at: [0, 1.55, 0] },
      dir: -Math.PI / 2, spread: 1.3, tilt: 0.45, speed: [0.1, 0.55],
      gravity: 2.2, gravityZ: 0.25, drag: 0.65, dragZ: 0.75,
      flow: { strength: 0.07, scale: 0.6, scroll: 0.6, z: 0.05 },
      size: [0.04 * k, 0.082 * k],
      sizeOver: keys([0, 0.25], [0.15, 1], [0.7, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.15, 0.9], [0.65, 0.55], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.85 : 0.25,
    });
  }

  // 4. Three heavy steel chains hanging from the overhead rig, swaying and drawing up into the drum.
  CHAINS.forEach((x, i) => {
    const ph = phases[i] ?? 0;
    const sh = shines[i] ?? 0;
    const sway = (u: number) =>
      0.06 * k * motion * Math.sin(TAU * (0.85 + 0.12 * i) * u + ph) * (1 - 0.65 * pull(u)) * grow(u);
    const dropAt = (u: number) => drop * k * (1 - 0.58 * pull(u)) * grow(u);
    fx.shape(overheadChain, {
      name: 'chain', pos: (u: number) => [x, CHAIN_TOP - 0.84 * CHAIN_H * k * grow(u)],
      size: [(u: number) => CHAIN_W * k * grow(u), (u: number) => CHAIN_H * k * grow(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { drop: dropAt, links: n, gauge, sway, shine: (u: number) => sh + u * 7.5 },
    });
  });

  // 5. The riveted overhead rail, hanger eyebolts and spoked winding drum the chains run through.
  fx.shape(overheadRig, {
    name: 'beam', pos: RIG_POS, size: [(u: number) => RIG_W * grow(u), (u: number) => RIG_H * grow(u)],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: {
      wheel: 0.18, bolt: 0.62, span: 1.28,
      scale: grow,
      turn: (u: number) => drum + pull(u) * 5.4 * (calm ? 0.35 : 1),
    },
  });

  fx.sound('click', { at: REEL_AT * DURATION, volume: 0.34, pitch: 0.82 });
  fx.sound('click', { at: (REEL_AT + pace * 0.5) * DURATION, volume: 0.28, pitch: 0.98 });
  fx.sound('click', { at: (REEL_AT + pace) * DURATION, volume: 0.42, pitch: 1.18 });
}

export default defineEffect({
  id: 'shadow.overhead-chain',
  title: 'Shrinking overhead chain shadow',
  category: 'shadow',
  use: 'Centre under an overhead winch as three blue-lit chains reel up and their long floor shadows shrink toward the lamp pool.',
  find: {
    en: ['blue chain shadows shrink overhead', 'overhead chain shadow shrinking', 'reeling chain cast shadow', 'hanging chain shadows pulling in', 'winch lifting blue chain shadow', 'shrinking chain shadows on floor'],
    zh: ['头顶链条影子收缩', '蓝色锁链投影缩小', '卷起的链条影子', '吊链收短影子', '蓝色链条影子'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.75,
  extentMax: 3.05,
  center: [0, 0.4],
  kind: 'shadow',
  objects: ['beam', 'chain'],
  params: {
    reach: { default: 1.95, min: 1.2, max: 2.5, about: 'Default length of the longest cast shadow from the lamp foot, in units.' },
    shrink: { default: 0.72, min: 0.32, max: 0.92, about: 'Share of the shadow length the reel draws in.' },
    drop: { default: 2.2, min: 1.6, max: 3.0, about: 'Length of the hanging chains from the beam before the reel, in units.' },
    links: { default: 6, min: 4, max: 8, about: 'Links in each hanging chain and in its ground shadow.' },
    gauge: { default: 1, min: 0.72, max: 1.3, about: 'Thickness of the forged chain links and their shadow.' },
    splay: { default: 0.44, min: 0.2, max: 0.82, about: 'Half-angle of the fan of three cast shadows, in radians.' },
    pace: { default: 0.62, min: 0.36, max: 0.78, about: 'Share of the play spent reeling the chains up.' },
    glints: { default: 26, min: 0, max: 60, about: 'Blue link glints shed over the play; 0 for none.' },
    pool: { default: 0.62, min: 0.35, max: 1.05, about: 'Radius of the blue lamp pool on the floor beneath the chains.' },
  },
  variants: {
    fastReel: {
      about: 'A quick winch snaps the chains up in a tight fan with short heavy links.',
      speed: 1.35,
      params: { pace: 0.4, splay: 0.26, shrink: 0.88, links: 5, gauge: 1.12, drop: 1.9, reach: 1.7 },
    },
    heavyHang: {
      about: 'Long heavy blue-steel chains hang low and cast broad shadows that retreat slowly.',
      colors: ['#5fa8e6', '#1d3c66', '#cfeaff', '#ffffff'],
      speed: 0.82,
      params: { drop: 2.95, links: 8, gauge: 1.28, splay: 0.78, reach: 2.45, shrink: 0.52, pace: 0.72, pool: 1.0 },
    },
    deepBlue: {
      about: 'Deep sapphire lamp light floods the floor while only a little of the shadow is drawn in.',
      colors: ['#49a7ff', '#0c2f6a', '#b6ecff', '#ffffff'],
      params: { pool: 1.05, glints: 54, shrink: 0.42, splay: 0.6, reach: 2.2, links: 7 },
      parts: { shadow: { colors: ['#0a1e3d', '#144b8f', '#66c4ff'] } },
    },
    quietFloor: {
      about: 'A wide close lamp pool and a narrow short fan with no falling glints for a still scene.',
      params: { glints: 0, splay: 0.2, reach: 1.4, shrink: 0.8, links: 4, pool: 1.02, drop: 1.75, gauge: 0.82 },
      parts: { glints: { off: true } },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
