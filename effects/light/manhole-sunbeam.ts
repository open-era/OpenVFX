import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { manholeCover, manholePool, manholeRim, manholeShaft } from '../../shapes/manhole-sunbeam.ts';

type Controls = 'radius' | 'slide' | 'height' | 'openTime' | 'flare' | 'dust' | 'grain' | 'glare';

// A round cast-iron cover on the floor: a stepped lathe solid that slides aside along the ground while a shaft of
// sunlight widens out of the round opening, spills a pool on the floor and lifts dust motes in the beam.
const COVER_PROFILE: [number, number][] = [
  [0, 0], [1, 0], [1, 0.085], [0.9, 0.115], [0.9, 0.17], [0.56, 0.17], [0.56, 0.22], [0.14, 0.22], [0.14, 0.27], [0, 0.27],
];
const COVER_SOLID = { kind: 'lathe' as const, segments: 16, profile: COVER_PROFILE };

export default defineEffect({
  id: 'light.manhole-sunbeam',
  title: 'Sunbeam through an opened manhole',
  category: 'light',
  use: 'Place on a round street manhole as its cover slides aside and a shaft of sunlight widens up through the opening.',
  find: {
    en: ['sunbeam through an opened manhole', 'manhole cover slides aside', 'sunlight widening through a round opening', 'sun shaft through a manhole cover', 'dust in a sunbeam over a manhole'],
    zh: ['井盖滑开透出阳光', '井口光束', '阳光穿过打开的井盖', '圆形井口的光柱', '光束中的浮尘'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: 2.7,
  kind: 'lightcast',
  objects: ['cover', 'rim'],
  center: [0.585, 0.56],
  extent: 1.95,
  extentMax: 2.45,
  params: {
    radius: { default: 0.82, min: 0.6, max: 1.05, about: 'Radius of the round manhole opening in units.' },
    slide: { default: 1.55, min: 1.05, max: 1.95, about: 'How far the cover slides aside along the floor, in units.' },
    height: { default: 2.1, min: 1.5, max: 2.7, about: 'Height the shaft of sunlight climbs above the floor.' },
    openTime: { default: 1.2, min: 0.55, max: 1.75, about: 'Seconds the cover takes to slide fully aside.' },
    flare: { default: 1.05, min: 0.75, max: 1.4, about: 'Width of the shaft and spill of light in opening radii.' },
    dust: { default: 64, min: 14, max: 120, about: 'Number of dust motes drifting in the shaft.' },
    grain: { default: 0.06, min: 0.04, max: 0.09, about: 'Size of each lit dust mote.' },
    glare: { default: 0.82, min: 0.45, max: 1, about: 'Brightness of the sunbeam and the spill on the floor.' },
  },
  variants: {
    goldenHour: {
      about: 'Warm amber light and a wider, slower spill over a dusty street.',
      colors: ['#ffb443', '#8f3d1d', '#ffe08a', '#fff9e6'],
      params: { flare: 1.25, glare: 0.95, height: 2.5, openTime: 1.55, dust: 96 },
    },
    quickSkylight: {
      about: 'A fast, cool blue-white shaft snaps open and rises thin.',
      colors: ['#9bdcff', '#2d4f9e', '#d9f5ff', '#f6fbff'],
      params: { openTime: 0.6, slide: 1.25, height: 1.75, flare: 0.85, dust: 34 },
    },
    dustStorm: {
      about: 'A thick cloud of heavy motes and a wide, dim shaft for a dusty loft.',
      params: { dust: 118, flare: 1.32, glare: 0.6, grain: 0.075, openTime: 1.5 },
    },
    mini: {
      about: 'A compact, tidy version at two thirds of the size.',
      scale: 0.66,
      params: { slide: 1.15, height: 1.55, dust: 38 },
    },
  },
  build(fx) {
    const { radius, slide, height, openTime, flare, dust, grain, glare } = fx.p as Record<Controls, number>;
    const k = 0.86 + 0.14 * Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const D = fx.duration;
    const R = radius * k;
    const H = height * k;
    const coverR = R * 0.98;
    const rimR = R * 1.18;
    const spin0 = fx.rand.range(-0.35, 0.35);
    const phase = fx.rand.range(0, TAU);
    const t0 = 0.15;
    const closeStart = 0.76 * D;
    const closeEnd = 0.945 * D;
    const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
    const o = (u: number): number => ease.smooth(clamp01((u * D - t0) / openTime));
    const shrink = (u: number): number => 1 - ease.smooth(clamp01((u * D - closeStart) / (closeEnd - closeStart)));
    const fadeIn = (u: number): number => 0.35 + 0.65 * ease.smooth(clamp01((u * D) / 0.2));
    const slideX = (u: number): number => o(u) * slide * k;
    const turn = (u: number): number => spin0 + o(u) * 0.42;
    const shaftX = (u: number): number => -0.52 * R * (1 - o(u));
    const shaftW = (u: number): number => Math.max(0.001, R * flare * (0.22 + 0.78 * o(u)) * shrink(u) * fadeIn(u));
    const poolR = (u: number): number => R * (0.74 + 0.66 * flare) * (0.35 + 0.65 * o(u)) * shrink(u) * fadeIn(u);
    const poolX = (u: number): number => -0.35 * R * (1 - o(u));
    const lit = (u: number): number => (0.25 + 0.75 * o(u)) * glare * fadeIn(u);
    const boxW = Math.max(0.08, R * flare * 0.42);
    const boxH = Math.max(0.2, H * 0.5);

    // 1. pool: the sunlit spill on the floor, growing with the opening (ground layer, real contact).
    fx.shape(manholePool, {
      name: 'pool', space: 'ground',
      pos: (u: number): [number, number, number] => [poolX(u), 0, 0.003],
      size: u => poolR(u),
      color: 'primary', color2: 'accent', color3: 'core',
      alpha: flat ? 1 : u => (0.55 + 0.45 * glare) * fadeIn(u) * shrink(u),
      glow: soft ? 0.86 : 0.12,
      p: { hot: 0.52, rim: 0.72, rays: 0.5, flicker: 0.3 },
    });

    // 2. rim: the iron frame and dark round opening lying on the ground (object).
    fx.shape(manholeRim, {
      name: 'rim', space: 'ground',
      pos: [0, 0, 0.008],
      size: u => rimR * shrink(u),
      color: 'secondary', color2: 'primary', color3: 'accent',
      glow: soft ? 0.25 : 0,
      p: { hole: 0.8, wear: 0.5, lit: u => (0.25 + 0.75 * o(u)) * glare * fadeIn(u) },
    });

    // 3. cover: the round cast-iron lid, a lathe solid sliding aside on the floor, with a drawn face for flat hosts.
    fx.mesh({
      name: 'cover', geometry: COVER_SOLID,
      size: u => coverR * shrink(u),
      pos: (u: number): [number, number, number] => [slideX(u), 0, 0.035],
      rot: turn,
      variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.42,
      emissive: 0.08 + 0.14 * glare,
      fallback: {
        shape: manholeCover,
        spec: {
          pos: (u: number): [number, number] => [slideX(u), 0.03 * shrink(u)],
          size: u => (coverR / 0.94) * shrink(u),
          rot: turn,
          color: 'primary', color2: 'secondary', color3: 'accent',
          glow: 0,
          p: { tread: 0.65, lit: 0.35 + 0.5 * glare },
        },
      },
    });

    // 4. shaft: the volumetric sunbeam climbing out of the opening; the ray-marched box widens with the opening.
    fx.volume({
      name: 'shaft', material: 'holy', fallback: manholeShaft,
      pos: (u: number): [number, number] => [shaftX(u), H * 0.5],
      size: [u => shaftW(u), H * 0.5],
      thickness: 0.85,
      density: u => (flat ? 1 : (1.15 + 0.55 * glare) * fadeIn(u) * shrink(u)),
      turbulence: 0.16,
      flow: 0.22,
      color: 'core', color2: 'accent', color3: 'primary',
      alpha: flat ? 1 : u => (0.55 + 0.45 * glare) * fadeIn(u) * shrink(u),
      glow: soft ? 0.6 : 0.14,
      p: { taper: 0.32, core: 0.95, mottle: 0.8, flicker: 0.35, rays: 0.6 },
    });

    // 5. dust: lit motes drifting and settling inside the shaft, spread through its volume.
    fx.field({
      name: 'dust', sprite: 'mote',
      at: 0.72, emit: 0.66,
      count: Math.max(4, Math.round(dust * fx.intensity)),
      life: [0.42, 0.86],
      from3d: { shape: 'box', at: [-0.12 * R, H * 0.42, 0], w: 2 * boxW, h: boxH, d: 2 * boxW },
      speed: [0.06, 0.3], dir: Math.PI / 2, spread: 2.6, tilt: 0.45 + 0.15 * Math.sin(phase),
      gravity: 0.45, drag: 0.9, dragZ: 0.9,
      flow: { strength: 0.16, z: 0.07, scale: 0.4, scroll: 0.6 },
      size: [grain * k * 1.05, grain * k * 2.1],
      sizeOver: keys([0, 0.35], [0.16, 1], [0.72, 0.9], [1, 0]),
      alpha: soft ? 0.95 : 1,
      alphaOver: keys([0, 0], [0.12, 1], [0.7, 0.95], [0.9, 0], [1, 0]),
      color: ['primary', 'accent', 'core'],
      glow: soft ? 0.8 : 0,
    });

    // 6. light: the shaft lights the floor around the opening as it widens.
    fx.light({
      name: 'pool', color: 'primary', pos: [0, 0.3], radius: R * (2.1 + 0.7 * flare),
      intensity: u => glare * (0.3 + 0.7 * o(u)) * fadeIn(u) * shrink(u),
    });

    fx.sound('sweep', { at: t0, pitch: 0.52, volume: 0.34 });
    fx.sound('sparkle', { at: t0 + openTime * 0.86, pitch: 0.72, volume: 0.14 });
  },
});
