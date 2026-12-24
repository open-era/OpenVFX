import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { meltPool, turretOutline } from '../../shapes/ice-turret-melt.ts';

type Params = 'height' | 'barrel' | 'thaw' | 'pool' | 'rim' | 'drips' | 'mist' | 'chips' | 'wipe';

/** Play length in seconds. */
const DUR = 2.2;
const UP = Math.PI / 2;

function draw(fx: Fx<Params>) {
  const { height, barrel, thaw, pool, rim, drips, mist, chips, wipe } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next();
  const S = (height / 1.7) * k;

  // Timeline: the turret cracks, melts over `thaw` of the play, its footprint outline is traced as it goes,
  // then the clearing sweep starts when the turret is gone and wipes the ground clean over `wipe` seconds.
  const meltEnd = thaw * DUR;
  const meltOn = 0.08;
  const q = (u: number) => clamp01((u * DUR - meltOn) / Math.max(0.12, meltEnd - meltOn));
  const clear = (u: number) => clamp01((u * DUR - meltEnd) / Math.max(0.05, wipe));
  const trace = (u: number) => clamp01((u * DUR - 0.1) / Math.max(0.12, meltEnd * 0.88 - 0.1));
  const spread = (u: number) => ease.inOut(clamp01((u * DUR - 0.14) / Math.max(0.15, meltEnd * 0.9 - 0.14)));
  const erodeOf = (start: number, span: number) => (u: number) => clamp01((q(u) - start) / span);
  const sag = (u: number) => 1 - 0.16 * ease.in(q(u));
  const drop = (u: number) => 1.34 + 0.5 * ease.in(q(u));

  // Puddle and footprint outline share one straight wipe front sweeping left to right across the ground.
  const sizePool = (pool * k) / 0.735;
  const sizeOutline = S * 0.98;
  const reachW = Math.max(sizePool, sizeOutline) * 1.14;
  const front = (u: number) => -reachW + clear(u) * 2 * reachW;

  // 1. Meltwater pool spreading on the ground from under the base, then wiped clean.
  fx.shape(meltPool, {
    name: 'puddle', space: 'ground', dur: DUR,
    size: sizePool,
    color: 'primary', color2: 'accent', color3: 'secondary', glow: soft ? 0.14 : 0.06,
    alpha: keys([0, 1], [0.94, 1], [1, 0]),
    p: {
      spread: (u: number) => Math.max(0.001, spread(u)),
      wipe: (u: number) => front(u) / sizePool,
      ripple: 0.55,
      phase,
      width: 0.085,
    },
  });

  // 2. Turret-shaped footprint outline traced on the ground as the turret melts, wiped clean by the same front.
  fx.shape(turretOutline, {
    name: 'outline', space: 'ground', dur: DUR,
    size: sizeOutline,
    color: 'core', color2: 'accent', color3: 'primary', glow: soft ? 0.22 : 0.08,
    alpha: keys([0, 1], [0.94, 1], [1, 0]),
    p: {
      trace: (u: number) => trace(u),
      wipe: (u: number) => front(u) / sizeOutline,
      width: rim,
      phase,
    },
  });

  // 3. The ice turret, built in 3D from ground meshes: faceted base block, body block, dome head, cannon barrel
  //    pointing along +x and a crown of icicles around the base. All share the object part 'turret'.
  fx.mesh({
    name: 'turret', geometry: 'chunks', count: 1, variation: 0.1,
    pos: [0, 0, 0.56 * S], size: u => 0.64 * S * sag(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.6, emissive: 0.32, erode: erodeOf(0.24, 0.76),
    fallback: {
      shape: disc, spec: {
        name: 'turret', dur: DUR, pos: [0, 0.48 * S], size: u => 0.58 * S * sag(u),
        color: 'primary', color2: 'accent', p: { hole: -0.1, radius: 0.85 }, alpha: u => 1 - ease.in(q(u)),
      },
    },
  });
  fx.mesh({
    name: 'turret', geometry: 'chunks', count: 1, variation: 0.1,
    pos: [0, 0, 1.02 * S], size: u => 0.46 * S * sag(u),
    color: 'primary', color2: 'accent', color3: 'core',
    rim: 0.62, emissive: 0.32, erode: erodeOf(0.16, 0.78),
    fallback: {
      shape: disc, spec: {
        name: 'turret', dur: DUR, pos: [0, 0.88 * S], size: u => 0.42 * S * sag(u),
        color: 'accent', color2: 'primary', p: { hole: -0.1, radius: 0.85 }, alpha: u => 1 - ease.in(q(u)),
      },
    },
  });
  fx.mesh({
    name: 'turret', geometry: 'dome', count: 1, variation: 0.06,
    pos: [0, 0, 1.36 * S], size: u => 0.37 * S * (1 - 0.14 * ease.in(q(u))),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.7, emissive: 0.38, erode: erodeOf(0.06, 0.74),
    fallback: {
      shape: disc, spec: {
        name: 'turret', dur: DUR, pos: [0, 1.18 * S], size: u => 0.34 * S * sag(u),
        color: 'primary', color2: 'accent', p: { hole: -0.1, radius: 0.85 }, alpha: u => 1 - ease.in(q(u)),
      },
    },
  });
  fx.mesh({
    name: 'turret', geometry: 'column', count: 1, variation: 0,
    pos: [0.2 * S, 0, 1.28 * S], size: u => barrel * S * (1 - 0.3 * ease.in(q(u))),
    rot: 0, tilt: drop,
    color: 'secondary', color2: 'primary', color3: 'core',
    rim: 0.6, emissive: 0.36, erode: erodeOf(0, 0.7),
    fallback: {
      shape: disc, spec: {
        name: 'turret', dur: DUR, pos: [0.5 * S, 1.11 * S], size: u => barrel * S * 0.42 * sag(u),
        color: 'secondary', color2: 'primary', p: { hole: -0.1, radius: 0.85 }, alpha: u => 1 - ease.in(q(u)),
      },
    },
  });
  fx.mesh({
    name: 'turret', geometry: 'spikes', count: 8, variation: 0.34,
    pos: [0, 0, 0.42 * S], radius: u => 0.52 * S * (1 - 0.16 * ease.in(q(u))),
    size: u => 0.38 * S * (1 - 0.18 * ease.in(q(u))),
    color: 'primary', color2: 'accent', color3: 'core',
    rim: 0.55, emissive: 0.34, erode: erodeOf(0.02, 0.6),
    fallback: {
      shape: disc, spec: {
        name: 'turret', dur: DUR, pos: [0, 0.34 * S], size: u => 0.56 * S * sag(u),
        color: 'accent', color2: 'primary', p: { hole: -0.1, radius: 0.85 }, alpha: u => 1 - ease.in(q(u)),
      },
    },
  });

  // 4. Cold vapour puffs: 3D volume emission off the melting turret, drifting up and away.
  const emitM = Math.max(0.18, (meltEnd - 0.16) * 0.72);
  fx.field({
    name: 'mist', sprite: 'puff',
    at: 0.14, emit: emitM, count: Math.max(1, Math.round(mist * fx.intensity)),
    life: [0.7, 0.95], from3d: { shape: 'box', w: 0.8 * S, h: 1.0 * S, d: 0.52 * S, at: [0, 0.78 * S, 0] },
    dir: UP, spread: 2.2, speed: [0.18, 0.55], gravity: -0.34, drag: 1.2,
    size: [0.11 * S, 0.21 * S], sizeOver: ramp(0.7, 1.45, ease.out),
    alphaOver: fade(0.16, 0.42),
    color: ['accent', 'primary', 'core'], glow: soft ? 0.24 : 0.1,
  });

  // 5. Meltwater droplets falling from the thawing turret body and barrel.
  const emitD = Math.max(0.16, (meltEnd - 0.14) * 0.76);
  fx.field({
    name: 'drips', sprite: 'mote',
    at: 0.12, emit: emitD, count: Math.max(2, Math.round(drips * fx.intensity)),
    life: [0.26, 0.44], from3d: { shape: 'box', w: 0.84 * S, h: 1.05 * S, d: 0.52 * S, at: [0.08 * S, 0.86 * S, 0] },
    dir: -UP, spread: 0.75, speed: [0.15, 0.6], gravity: 6.2, drag: 0.2,
    size: [0.032 * S, 0.062 * S], aspect: [1.1, 1.7], rot: 'velocity',
    sizeOver: fall(0.25, ease.in), alphaOver: fade(0.1, 0.4),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.36 : 0.14,
  });

  // 6. Ice chips shed from the cracking shell, tumbling and falling around the base.
  const emitC = Math.max(0.14, (meltEnd - 0.14) * 0.66);
  fx.field({
    name: 'chips', sprite: 'shard',
    at: 0.06, emit: emitC, count: Math.max(2, Math.round(chips * fx.intensity)),
    life: [0.36, 0.6], from3d: { shape: 'box', w: 0.72 * S, h: 0.78 * S, d: 0.44 * S, at: [0.08 * S, 1.0 * S, 0] },
    dir: 0.5, spread: 2.4, speed: [0.6, 1.6], gravity: 3.4, drag: 0.8,
    rot: [0, TAU], spin: [-8, 8], size: [0.045 * S, 0.085 * S], aspect: [1.2, 2.0],
    sizeOver: fall(0.3), alphaOver: fade(0.06, 0.45),
    color: ['core', 'accent', 'primary', 'secondary'], glow: soft ? 0.3 : 0.12,
  });

  fx.sound('pop', { at: 0.05, pitch: 1.45, volume: 0.3 });
  fx.sound('hiss', { at: meltOn, pitch: 1.35, volume: 0.14 });
  fx.sound('drip', { at: meltEnd * 0.55, pitch: 1.15, volume: 0.28 });
  fx.sound('sweep', { at: meltEnd + 0.02, pitch: 0.85, volume: 0.24 });
}

export default defineEffect({
  id: 'ice.turret-melt-outline',
  title: 'Ice turret melts into an outline',
  category: 'ice',
  use: 'Place on a frozen gun turret when its ice thaws, leaves a turret-shaped wet outline on the ground and the clearing sweep wipes it away.',
  find: {
    en: ['ice turret melts into outline', 'frozen turret thaws away', 'ice turret melting', 'turret-shaped outline cleared', 'icy sentry melts'],
    zh: ['冰炮塔融化', '冰塔融成轮廓', '冰炮台解冻', '炮塔融化消失', '冰霜炮塔消融'],
  },
  events: ['debuff.clear', 'spell.cast'],
  timing: 'once',
  duration: DUR,
  extent: 1.7,
  extentMax: 2.35,
  center: [0, 0.35],
  kind: 'liquid',
  objects: ['turret'],
  elemental: true,
  params: {
    height: { default: 1.7, min: 1.25, max: 2.2, about: 'Height of the ice turret in units.' },
    barrel: { default: 0.72, min: 0.45, max: 0.95, about: 'Length of the turret cannon barrel in units.' },
    thaw: { default: 0.6, min: 0.42, max: 0.64, about: 'Share of the play before the turret has fully melted.' },
    pool: { default: 0.95, min: 0.62, max: 1.4, about: 'Radius of the meltwater pool on the ground in units.' },
    rim: { default: 0.072, min: 0.04, max: 0.13, about: 'Thickness of the turret-shaped ground outline.' },
    drips: { default: 28, min: 8, max: 48, about: 'Meltwater droplets that fall from the thawing turret.' },
    mist: { default: 14, min: 4, max: 26, about: 'Cold vapour puffs that rise off the melting ice.' },
    chips: { default: 12, min: 4, max: 24, about: 'Ice chips shed as the turret melts.' },
    wipe: { default: 0.58, min: 0.34, max: 0.64, about: 'Seconds over which the clearing sweep wipes the outline and pool.' },
  },
  variants: {
    quickThaw: {
      about: 'A fast small thaw with a brisk clear and few drips.',
      colors: ['#f2fbff', '#4d9fe0', '#c8efff', '#ffffff'],
      params: { thaw: 0.44, wipe: 0.36, pool: 0.7, drips: 14, mist: 8, chips: 8 },
    },
    glacier: {
      about: 'A tall broad turret that melts slowly into a huge pool with heavy mist and a thick outline.',
      colors: ['#cdeeff', '#1d4f9c', '#6cc6ff', '#f4fbff'],
      speed: 0.85,
      params: { height: 2.0, barrel: 0.9, thaw: 0.62, wipe: 0.63, pool: 1.35, drips: 42, mist: 22, chips: 18, rim: 0.105 },
    },
    warmMelt: {
      about: 'A heat-thawed amber turret that drips heavily into a warm shallow pool.',
      colors: ['#ffb347', '#c05a16', '#ffe6a8', '#fff6d8'],
      params: { drips: 36, mist: 8, pool: 1.1, rim: 0.055, thaw: 0.55 },
    },
    shatter: {
      about: 'A sudden thaw that throws many ice chips with a thin outline and a small pool.',
      speed: 1.12,
      params: { chips: 24, thaw: 0.46, pool: 0.75, mist: 5, rim: 0.04, wipe: 0.42 },
    },
    warmingColours: {
      about: 'A frozen turret that thaws slowly and warms from icy blue-white into glowing gold, peach and rose.',
      colors: [
        { at: 0, color: '#eaf9ff' },
        { at: 0.22, color: '#45b6ff' },
        { at: 0.5, color: '#ffb84a' },
        { at: 0.78, color: '#ff7c40' },
        { at: 1, color: '#ff4f80' },
      ],
      speed: 0.76,
      glow: 1.05,
      params: { thaw: 0.62, wipe: 0.6, pool: 1.12, rim: 0.062, drips: 32, mist: 22, chips: 9 },
    },
  },
  build(fx) { draw(fx); },
});
