import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { cageGlow, cageMist, cagePool, wireCage } from '../../shapes/wire-cage-mist.ts';

type Params = 'radius' | 'height' | 'breaths' | 'swell' | 'ribs' | 'hoops' | 'mist' | 'puffs' | 'pool';

/** Seconds in one breath cycle of the default loop. */
const DURATION = 4;

function draw(fx: Fx<Params>, calm: boolean) {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const R = p.radius * k;
  const H = p.height * k;
  const beats = Math.max(1, Math.round(p.breaths));
  const swell = p.swell * (calm ? 0.5 : 1);
  const sway = calm ? 0.45 : 1;
  const phase = fx.rand.range(0, 1);
  const turn = fx.rand.range(0, 1);
  const mistSeed = fx.rand.range(1, 17);
  const poolSeed = fx.rand.range(1, 17);
  const angle = (u: number) => TAU * (beats * u + phase);
  const beat = (u: number) => 0.5 - 0.5 * Math.cos(angle(u));
  // The mist leaves a touch after the cage starts to widen.
  const exhale = (u: number) => 0.5 - 0.5 * Math.cos(angle(u - 0.06 / beats));
  const expand = (u: number) => 1 + swell * (beat(u) - 0.5);
  const puff = (u: number) => 0.82 + (calm ? 0.14 : 0.36) * exhale(u);
  const closeSize = { size: keys([0, 1], [0.06, 0.9], [0.4, 0], [1, 0]) };
  const closePool = { size: keys([0, 1], [0.06, 0.88], [0.38, 0], [1, 0]) };
  const closeMotes = { size: keys([0, 1], [0.05, 0.55], [0.3, 0], [1, 0]) };
  const crown = 1 - Math.min(0.56, (R / H) * 1.04);

  // 1. The breath: an upright ray-marched bank of slow mist inside the cage, with the painterly bank as fallback.
  fx.volume({
    name: 'mist', material: 'water', fallback: cageMist,
    pos: u => [0, 0.52 * H + 0.05 * H * exhale(u)],
    size: [u => 0.82 * R * p.mist * puff(u), u => 0.53 * H * p.mist * puff(u)],
    thickness: 0.85,
    density: soft ? u => 0.62 + 0.5 * exhale(u) : 1,
    turbulence: calm ? 0.32 : 0.8, flow: calm ? 0.16 : 0.4,
    color: 'core', color2: 'accent', color3: 'secondary', glow: soft ? 0.2 : 0,
    p: { seed: mistSeed, phase: u => angle(u), puff: u => exhale(u), curl: calm ? 0.25 : 0.62, fold: 0.85 },
    close: closeSize,
  });

  // 3. Slow puffs seeping out through the wires in every direction, then lifting on real buoyancy.
  fx.field({
    name: 'wisps', sprite: 'puff', rate: Math.max(1, p.puffs * fx.intensity), life: [0.5, 1],
    from3d: { shape: 'box', w: 0.9 * R, h: 0.72 * H, d: 0.9 * R, at: [0, 0.48 * H, 0] },
    speed: [0.22 * H * sway, 0.5 * H * sway],
    gravity: -0.1 * H * sway, drag: 1.3,
    flow: { strength: calm ? 0.04 : 0.14, z: 0.07, scale: 0.55 * R, scroll: 0.7 },
    size: [0.075 * R * p.mist, 0.16 * R * p.mist],
    sizeOver: keys([0, 0], [0.18, 0.68], [0.48, 1], [0.8, 0.84], [1, 0]),
    alphaOver: keys([0, 0.82], [0.5, 0.76], [0.86, 0.62], [1, 0]),
    color: ['primary', 'secondary', 'accent', 'core'],
    glow: soft ? 0.24 : 0.08, close: closeMotes,
  });

  // 3. A soft inner light held inside the cage that swells as the cage breathes out.
  fx.shape(cageGlow, {
    name: 'glow', pos: u => [0, 0.52 * H * expand(u)],
    size: u => 0.46 * R * (0.86 + 0.24 * exhale(u)),
    color: 'core', color2: 'primary', p: { reach: 0.82 },
    alpha: flat ? 1 : u => 0.42 + 0.38 * exhale(u) * (calm ? 0.6 : 1),
    glow: 0.5, close: closeSize,
  });

  // 4. A ragged pool of mist spreading on the ground around the foot ring.
  fx.shape(cagePool, {
    name: 'pool', space: 'ground', pos: [0, 0],
    size: u => R * p.pool * (0.88 + 0.24 * exhale(u)),
    color: 'secondary', color2: 'accent', color3: 'core',
    alpha: flat ? 1 : u => 0.66 + 0.3 * exhale(u) * (calm ? 0.6 : 1),
    glow: soft ? 0.12 : 0,
    p: { seed: poolSeed, phase: u => angle(u), puff: u => exhale(u), curl: calm ? 0.24 : 0.58 },
    close: closePool,
  });

  // 5. The wire cage itself: a projected 3D lattice of ribs, hoops and a domed crown that swells on each breath.
  fx.shape(wireCage, {
    name: 'cage', pos: u => [0, 0.4186 * H * expand(u)],
    size: [u => R * 1.351 * expand(u), u => H * 0.786 * expand(u)],
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: 1, glow: soft ? 0.38 : 0.12,
    p: {
      ribs: Math.round(p.ribs), hoops: Math.round(p.hoops), crown,
      breath: u => beat(u), turn, wire: 0.026,
    },
    close: closeSize,
  });

  // 6. The heavy foot ring of the cage, a real torus lying on the floor with a plain ring fallback.
  fx.mesh({
    name: 'cage', geometry: 'ring3', size: u => R * 0.99 * expand(u),
    pos: [0, 0, 0.055 * R], rot: 0, count: 1, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.7, emissive: 0.3,
    close: closeSize,
    fallback: {
      shape: ring,
      spec: {
        pos: [0, 0], size: u => R * 1.24 * expand(u), color: 'primary', color2: 'accent',
        p: { radius: 0.8, width: 0.085, bloom: 0.45 },
      },
    },
  });

  fx.sound('wind', { loop: true, volume: 0.14, pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.wire-cage-mist',
  title: 'Breathing wire cage with slow mist',
  category: 'ambient',
  use: 'Place a caged containment prop in a haunted room or lab where it slowly breathes out pale mist between its wires.',
  find: {
    en: ['wire cage breathing slow mist', 'breathing cage leaking vapour', 'domed wire cage with mist', 'slow mist from a cage'],
    zh: ['铁丝笼慢慢吐雾', '呼吸的铁笼', '铁丝网笼与薄雾', '笼中缓缓溢出的雾气'],
  },
  events: ['weather.fog'],
  timing: 'loop', duration: DURATION, release: 0.72, attack: 0.25,
  kind: 'vapour', objects: ['cage'],
  center: [0, 0.9], extent: 2.3, extentMax: 3.6,
  elemental: true,
  params: {
    radius: { default: 1.02, min: 0.78, max: 1.35, about: 'Radius of the wire cage and the reach of its mist.' },
    height: { default: 2.05, min: 1.6, max: 2.55, about: 'Height of the wire cage from its base to the crown.' },
    breaths: { default: 1, min: 1, max: 3, about: 'Whole slow breaths the cage takes in each four-second cycle.' },
    swell: { default: 0.16, min: 0.05, max: 0.26, about: 'How far the cage and its mist swell on each breath.' },
    ribs: { default: 7, min: 4, max: 8, about: 'Number of vertical wire ribs around the cage.' },
    hoops: { default: 4, min: 2, max: 6, about: 'Number of horizontal wire hoops up the cage.' },
    mist: { default: 1, min: 0.55, max: 1.45, about: 'Size of the mist bank breathing inside the cage.' },
    puffs: { default: 16, min: 5, max: 30, about: 'Mist puffs seeping through the wires per second.' },
    pool: { default: 1.18, min: 0.82, max: 1.75, about: 'Reach of the mist pooled on the ground around the base.' },
  },
  variants: {
    frostVault: {
      about: 'A pale blue frost cage breathing thin cold vapour in a slow tight rhythm.',
      colors: ['#8fd8ff', '#3b5ea8', '#e8fbff'],
      params: { swell: 0.1, mist: 0.72, ribs: 8, hoops: 5, pool: 1.25 },
    },
    marshCage: {
      about: 'A green-grey cage that pants out thick swamp mist in heavy slow clouds.',
      colors: ['#a8e26b', '#355c3a', '#e8ffb6'],
      params: { swell: 0.21, mist: 1.4, puffs: 26, pool: 1.72, ribs: 5 },
    },
    quickBreath: {
      about: 'A warm copper cage breathing fast with a bright pulsing glow.',
      colors: ['#ff9b3d', '#a12e4b', '#fff0b8'],
      params: { breaths: 3, swell: 0.24, puffs: 24, mist: 1.12 },
    },
    tinyShrine: {
      about: 'A small jewel-like cage for a shrine or tabletop, with a compact pool of mist.',
      colors: ['#c79bff', '#5d3fa6', '#fbe8ff'],
      scale: 0.72,
      params: { radius: 0.86, height: 1.7, puffs: 8, pool: 1.1, swell: 0.12 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
