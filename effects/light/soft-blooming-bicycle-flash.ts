import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { bikeBloom, bikeWheel } from '../../shapes/soft-blooming-bicycle-flash.ts';

type Dial = 'radius' | 'spokes' | 'petalPower' | 'halo' | 'motes' | 'drift' | 'spin' | 'poolSize';

const open = (x: number) => ease.outCubic(clamp01(x));
const settle = (x: number) => ease.smooth(clamp01(x));

export default defineEffect({
  id: 'light.soft-blooming-bicycle-flash',
  title: 'Soft blooming bicycle flash',
  category: 'light',
  kind: 'glow',
  objects: ['wheel'],
  use: 'Play at the hub of a bicycle when its lamp or spokes catch the light in one softly blooming flash, its wheel standing on the ground.',
  find: {
    en: ['softly blooming bicycle flash', 'soft bicycle flash', 'bike lamp bloom', 'bicycle wheel flash', 'soft blooming light'],
    zh: ['柔和绽放的自行车闪光', '自行车柔光闪', '单车灯柔光绽放', '车轮光晕闪烁'],
  },
  events: ['spawn', 'charge.release'],
  timing: 'once',
  duration: 1.35,
  extent: 1.5,
  extentMax: 3,
  center: [0, 0.55],
  elemental: true,
  needs: ['light'],
  params: {
    radius: { default: 1, min: 0.66, max: 1.42, about: 'Radius of the blooming wheel of light in units.' },
    spokes: { default: 12, min: 6, max: 20, about: 'Number of spokes on the wheel and petals in the bloom.' },
    petalPower: { default: 1.7, min: 0.8, max: 2.8, about: 'Narrowness of the bloom petals: 0.8 wide soft petals, 2.8 slender rays.' },
    halo: { default: 0.55, min: 0.2, max: 1, about: 'Strength of the soft halo around the bloom: 0.2 tight, 1 broad and misty.' },
    motes: { default: 80, min: 24, max: 160, about: 'How many light motes drift out from the flash.' },
    drift: { default: 1.3, min: 0.6, max: 2.2, about: 'Launch speed of the drifting light motes in units per second.' },
    spin: { default: 1.1, min: 0.2, max: 2.4, about: 'How far the wheel and the petals turn over the flash in radians.' },
    poolSize: { default: 1, min: 0.6, max: 1.45, about: 'Size of the light pool and ripple on the ground relative to the bloom.' },
  },
  variants: {
    moonlight: {
      about: 'A cool moonlit flash with narrow pale-blue petals, many spokes and a broad soft halo.',
      colors: ['#9ed8ff', '#3b63c8', '#e6f5ff', '#ffffff'],
      params: { spokes: 18, petalPower: 2.3, halo: 0.95, spin: 0.5, motes: 110, drift: 1 },
      speed: 0.9,
    },
    emberGlow: {
      about: 'A small warm ember flash with wide golden petals and many slow rising motes.',
      colors: ['#ff8a3c', '#a3341a', '#ffd27a', '#fff3d2'],
      params: { spokes: 8, petalPower: 1, halo: 0.4, radius: 0.86, motes: 140, drift: 1.6, poolSize: 0.85 },
      speed: 1.15,
    },
    flashOnly: {
      about: 'Just the bare bright flash and its ground ripple: the wheel and the light pool are switched off.',
      colors: ['#ffe9a8', '#ff9f3c', '#fffbe6', '#ffffff'],
      parts: { wheel: { off: true }, pool: { off: true } },
      params: { spokes: 16, petalPower: 2.1, halo: 1, radius: 1.22, motes: 36, spin: 2.2 },
    },
    gardenBloom: {
      about: 'A wide pastel garden bloom: big soft petals, a broad pool on the ground and a dense cloud of drifting motes.',
      colors: ['#ffb7e0', '#8f6bff', '#fff0b8', '#ffffff'],
      params: { radius: 1.28, spokes: 10, petalPower: 1.1, halo: 0.9, motes: 160, drift: 0.85, poolSize: 1.35, spin: 0.7 },
      speed: 0.82,
    },
  },
  build(fx) {
    const { radius, spokes, petalPower, halo, motes, drift, spin, poolSize } = fx.p as Record<Dial, number>;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const calm = fx.reduced === true;
    const flat = fx.look.solid > 0;
    const start = fx.rand.angle();
    const dir = fx.rand.next() > 0.5 ? 1 : -1;
    const turn = spin * (calm ? 0.2 : 1) * dir;
    const nSpokes = Math.max(3, Math.round(spokes));
    const hubY = R * 0.9;
    const wheelHalf = R * 1.06;
    const bloomHalf = R * 1.12;
    const poolR = R * 0.9 * poolSize;
    const rippleHalf = R * 1.45 * poolSize;
    const D = fx.duration;

    // A pool of light spilled on the ground under the wheel: a real floor layer for 3D scenes.
    const poolFade = keys([0, 0.35], [0.08, 1], [0.4, 0.72], [0.8, 0.28], [1, 0]);
    const poolGrow = (u: number) => 0.32 + 0.68 * ease.outExpo(clamp01(u / 0.55));
    const poolTail = (u: number) => 1 - settle((u - 0.58) / 0.42);
    fx.shape(disc, {
      name: 'pool', space: 'ground', dur: D, pos: [0, 0],
      size: [u => poolR * 1.15 * poolGrow(u) * (flat ? poolTail(u) : 1), u => poolR * 0.42 * poolGrow(u) * (flat ? poolTail(u) : 1)],
      color: 'secondary', color2: 'primary',
      alpha: flat ? 1 : poolFade,
      glow: flat ? 0.1 : 0.55,
      p: { radius: 0.84, hole: -0.1, bloom: 0.9 },
    });

    // A ring of light rippling outward on the ground.
    const ringFade = keys([0, 0], [0.06, 0.95], [0.35, 0.55], [1, 0]);
    const ringGrow = (u: number) => 0.24 + 0.76 * ease.outCubic(clamp01(u / 0.82));
    const ringTail = (u: number) => 1 - settle((u - 0.52) / 0.48);
    fx.shape(ring, {
      name: 'ripple', space: 'ground', at: 0.04, dur: D - 0.04, pos: [0, 0],
      size: [u => rippleHalf * ringGrow(u) * (flat ? ringTail(u) : 1), u => rippleHalf * 0.45 * ringGrow(u) * (flat ? ringTail(u) : 1)],
      color: 'accent', color2: 'core',
      alpha: flat ? 1 : ringFade,
      glow: flat ? 0 : 0.8,
      p: {
        radius: u => 0.32 + 0.56 * ease.outCubic(clamp01(u / 0.85)),
        width: u => (flat ? 0.12 : 0.15 * (1 - 0.7 * ease.out(clamp01(u)))),
        bloom: 1,
      },
    });

    // The bloom: a soft flower of light petals opening from the hub.
    const bloomFade = keys([0, 0.45], [0.06, 1], [0.34, 0.66], [0.68, 0.26], [1, 0]);
    const bloomSoft = (u: number) => bloomHalf * (0.2 + 0.95 * ease.outExpo(clamp01(u / 0.62)));
    const bloomFlat = (u: number) => bloomHalf * (0.25 + 0.83 * ease.outCubic(clamp01(u / 0.28))) * (1 - settle((u - 0.42) / 0.58));
    fx.shape(bikeBloom, {
      name: 'bloom', dur: D,
      pos: [0, hubY],
      size: u => (flat ? bloomFlat(u) : bloomSoft(u)),
      color: 'primary', color2: 'accent', color3: 'core',
      alpha: flat ? 1 : bloomFade,
      glow: flat ? 0.15 : 0.9,
      p: {
        spokes: nSpokes, petals: petalPower, radius: 0.94, core: 0.3, halo, petalMix: 0.82,
        turn: u => start * 0.5 + turn * ease.outCubic(clamp01(u / 0.8)),
      },
    });

    // The bicycle wheel stands on the ground at the origin, lit from one side by the flash.
    const wheelFade = keys([0, 0.35], [0.05, 1], [0.56, 0.9], [0.86, 0.35], [1, 0]);
    const wheelClose = (u: number) => 1 - settle((u - 0.58) / 0.42);
    fx.shape(bikeWheel, {
      name: 'wheel', dur: D,
      pos: [0, hubY],
      size: u => wheelHalf * (flat ? wheelClose(u) : 0.9 + 0.1 * open(u / 0.4)),
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: flat ? 1 : wheelFade,
      glow: flat ? 0 : 0.35,
      p: {
        spokes: nSpokes, rim: 0.8, rimW: 0.055, hub: 0.115, spokeW: 0.026,
        turn: u => start + turn * ease.outCubic(clamp01(u / 0.85)),
      },
    });

    // Light motes drifting outward in 3D from the hub, lifting softly on a buoyant gravity.
    const count = Math.max(1, Math.round(motes * fx.intensity));
    fx.field({
      name: 'motes', sprite: 'mote', count,
      from3d: { shape: 'sphere', at: [0, hubY, 0], r: R * 0.24 },
      emit: 0.14,
      life: [0.6, 1.15],
      speed: calm ? [drift * 0.12, drift * 0.32] : [drift * 0.35, drift],
      gravity: calm ? -0.1 : -0.34,
      drag: 1.6,
      size: [0.055 * k, 0.11 * k],
      sizeOver: keys([0, 0.35], [0.2, 1], [0.65, 0.75], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.65], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
      flow: { strength: calm ? 0.04 : 0.14, scale: 0.55, scroll: 0.7 },
    });

    // A real point light for 3D hosts, lit at the hub and fading with the bloom.
    const lightFade = keys([0, 0.55], [0.06, 1], [0.3, 0.6], [0.72, 0.16], [1, 0]);
    fx.light({ name: 'bloom', color: 'primary', radius: R * 2.6, intensity: u => 1.2 * k * lightFade(u) });

    fx.sound('rise', { volume: 0.22, pitch: 1.35 });
    fx.sound('chime', { at: 0.06, volume: 0.2, pitch: 1.2 });
  },
});
