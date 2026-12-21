import { defineEffect, keys, TAU } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { iceShadow, stoneBed } from '../../shapes/ice-shadow-stones.ts';

type Control = 'reach' | 'slide' | 'sway' | 'length' | 'depth' | 'ripple' | 'caustics' | 'stones' | 'frost' | 'bubbles';

export default defineEffect({
  id: 'shadow.ice-shadow-stones',
  title: 'Underwater ice shadow on stones',
  category: 'shadow',
  use: 'Place on a pebbled seabed beneath a floating ice floe to lay its wavering, light-veined shadow across the stones with cold caustics and drifting crystals.',
  find: {
    en: [
      'underwater ice shadow on stones',
      'ice floe shadow over pebbles',
      'shadow of ice on river rocks underwater',
      'cold caustic shade on a stone bed',
      'frozen riverbed shade',
    ],
    zh: ['水下冰块在石头上的影子', '水下冰影', '冰下石床光影', '石头上的冰影', '水下冰层阴影'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 4,
  release: 0.6,
  extent: 2.15,
  extentMax: 3.3,
  center: [0, 0.48],
  kind: 'shadow',
  objects: ['stones', 'ice'],
  params: {
    reach: { default: 1, min: 0.78, max: 1.24, about: 'Scale of the stone bed, the stones and the ice above.' },
    slide: { default: 0.5, min: 0, max: 0.95, about: 'Sideways wander of the ice shadow across the stones, 0 for a fixed shadow.' },
    sway: { default: 0.14, min: 0, max: 0.3, about: 'Wobble of the floating ice floe and the depth of its shadow, 0 for a still floe.' },
    length: { default: 1, min: 0.66, max: 1.15, about: 'Sideways reach of the cast shadow in bed half-widths.' },
    depth: { default: 1, min: 0.58, max: 1.05, about: 'Front-to-back breadth of the cast shadow.' },
    ripple: { default: 0.72, min: 0, max: 1, about: 'Water refraction bending the shadow edge and caustic net, 0 for still water.' },
    caustics: { default: 0.82, min: 0, max: 1, about: 'Brightness of the caustic net and the light transmitted through the ice, 0 for none.' },
    stones: { default: 6, min: 3, max: 8, about: 'Stones scattered across the bed.' },
    frost: { default: 14, min: 0, max: 30, about: 'Floating ice crystals drifting per second, 0 for none.' },
    bubbles: { default: 5, min: 0, max: 12, about: 'Rising air bubbles per second, 0 for none.' },
  },
  variants: {
    shallow: {
      about: 'Sunlit turquoise shallows with a bright caustic net and a small quick shadow.',
      colors: ['#5fe6dc', '#1b7a96', '#d6fff8', '#f2fffd'],
      speed: 1.1,
      params: { reach: 1.06, slide: 0.72, sway: 0.2, length: 0.86, depth: 0.82, ripple: 0.9, caustics: 1, stones: 7, frost: 8, bubbles: 10 },
    },
    glacier: {
      about: 'A broad deep-blue glacier shadow hangs almost still over a wide stone bed.',
      colors: ['#9cc8f2', '#1a3566', '#e6f5ff', '#ffffff'],
      speed: 0.65,
      params: { reach: 1.22, slide: 0.16, sway: 0.07, length: 1.15, depth: 1.04, ripple: 0.35, caustics: 0.5, stones: 8, frost: 22, bubbles: 2 },
    },
    thaw: {
      about: 'Thin spring ice casts a narrow lacy shadow with strong refracted light and many crystals.',
      colors: ['#b6efd2', '#3a7d73', '#fff3c4', '#fffbe8'],
      speed: 0.9,
      params: { reach: 0.9, slide: 0.62, sway: 0.26, length: 0.68, depth: 0.62, ripple: 0.96, caustics: 1, stones: 5, frost: 30, bubbles: 12 },
    },
    still: {
      about: 'A calm winter pool where the ice shadow rests almost motionless and no bubbles rise.',
      colors: ['#a9c7e8', '#243a5e', '#e9f0ff', '#ffffff'],
      speed: 0.7,
      params: { slide: 0.05, sway: 0.04, ripple: 0.14, caustics: 0.42, bubbles: 0, frost: 10 },
      parts: { bubbles: { off: true } },
    },
  },
  build(fx) {
    const { reach, slide, sway, length, depth, ripple, caustics, stones, frost, bubbles } = fx.p as Record<Control, number>;
    const r = reach * Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 0.28 : 1;
    const phase = fx.rand.angle();
    const shadowPhase = phase + 0.9 + fx.rand.range(-0.35, 0.35);
    const floePhase = fx.rand.angle();
    const close = { size: keys([0, 1], [0.34, 0]) };
    const turn = (u: number): number => TAU * u;
    const driftX = (u: number): number => 0.08 * r + slide * r * calm * Math.sin(turn(u) + phase);
    const driftY = (u: number): number => -0.3 * r + 0.16 * depth * slide * r * calm * Math.sin(turn(u) * 2 + shadowPhase);
    const breath = (u: number): number => 1 + 0.35 * sway * calm * Math.sin(turn(u) + shadowPhase);

    fx.shape(stoneBed, {
      name: 'bed', space: 'ground',
      size: [2.05 * r, 0.95 * r],
      pos: [0, -0.3 * r],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close,
      p: { phase: (u) => phase + turn(u), caustics, ripple: ripple * calm },
    });

    // Each stone is its own fixed 3D chunk so the loop never re-rolls it across a period.
    const nStones = Math.max(1, Math.min(8, Math.round(stones)));
    for (let i = 0; i < nStones; i += 1) {
      const ang = (i / nStones) * TAU + fx.rand.range(-0.38, 0.38);
      const rad = fx.rand.range(0.44, 0.95) * r;
      const sx = Math.cos(ang) * rad;
      const sy = -0.3 * r + Math.sin(ang) * rad * 0.86;
      const sz = 0.18 * r;
      const ss = fx.rand.range(0.3, 0.5) * r;
      const srot = fx.rand.angle();
      const stilt = fx.rand.range(-0.16, 0.16);
      fx.mesh({
        name: 'stones', geometry: 'chunks', count: 1,
        pos: [sx, sy, sz], rot: srot, tilt: stilt, size: ss,
        speed: 0, lift: 0, gravity: 0, spin: 0, variation: 0,
        color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.12,
        close,
        fallback: {
          shape: disc,
          spec: { pos: [sx, 0.5 * sy + 0.866 * sz], size: [ss * 0.9, ss * 0.5], color: 'primary', color2: 'secondary', alpha: 1, close },
        },
      });
    }

    fx.shape(iceShadow, {
      name: 'shadow', space: 'ground',
      size: [1.38 * r * length, (u) => 0.82 * r * depth * breath(u)],
      pos: (u) => [driftX(u), driftY(u)],
      color: fx.recoloured('shadow') ? 'secondary' : 'dark', color2: 'accent', color3: 'core',
      glow: 0, close,
      p: { phase: (u) => shadowPhase + turn(u), ripple: ripple * calm, streaks: caustics },
    });

    // The floating ice floe is a small cluster of 3D crystal wedges, each its own fixed chunk.
    for (let i = 0; i < 4; i += 1) {
      const ang = floePhase + (i / 4) * TAU + fx.rand.range(-0.4, 0.4);
      const rad = fx.rand.range(0.18, 0.52) * r;
      const ix = 0.05 * r + Math.cos(ang) * rad;
      const iy = 0.08 * r + Math.sin(ang) * rad * 0.8;
      const ih = 1.34 * r + fx.rand.range(-0.08, 0.08) * r;
      const is = fx.rand.range(0.4, 0.62) * r;
      const irot = fx.rand.angle();
      const itilt = fx.rand.range(-0.28, 0.28);
      const iPhase = fx.rand.angle();
      fx.mesh({
        name: 'ice', geometry: 'shards', count: 1,
        pos: [ix, iy, ih],
        size: (u) => is * (1 + 0.55 * sway * calm * Math.sin(turn(u) + iPhase)),
        rot: (u) => irot + 1.1 * sway * calm * Math.sin(turn(u) + iPhase),
        tilt: (u) => itilt + 0.6 * sway * calm * Math.sin(turn(u) * 2 + iPhase * 1.3),
        speed: 0, lift: 0, gravity: 0, spin: 0, variation: 0,
        color: 'accent', color2: 'primary', color3: 'core', rim: 1, emissive: 0.5,
        close,
        fallback: {
          shape: disc,
          spec: { pos: [ix, 0.5 * iy + 0.866 * ih], size: [is * 0.8, is * 0.5], color: 'accent', color2: 'primary', alpha: 1, close },
        },
      });
    }

    fx.sprites({
      name: 'frost', sprite: 'shard', rate: frost * fx.intensity, life: [0.75, 1],
      from: { shape: 'disc', r: 0.95 * r, at: [0, 0.1 * r] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.1 * r, 0], r: 0.95 * r }, dragZ: 0.5, flowZ: 0.14 },
      speed: [0.06, 0.32], gravity: -0.28, drag: 0.5,
      size: [0.05, 0.11], aspect: [1.6, 2.6], rot: [0, TAU], spin: [-2, 2],
      sizeOver: keys([0, 0.2], [0.22, 1], [0.78, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.16, 1], [0.76, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.35, close,
    });

    fx.sprites({
      name: 'bubbles', sprite: 'ring', rate: bubbles * fx.intensity, life: [0.75, 1],
      from: { shape: 'disc', r: 0.66 * r, at: [0, -0.28 * r] },
      flight: { from3d: { shape: 'sphere', at: [0, -0.28 * r, 0.04], r: 0.62 * r }, dragZ: 0.25, flowZ: 0.2 },
      speed: [0.12, 0.5], gravity: -1.9, drag: 0.3,
      size: [0.065, 0.13], sizeOver: keys([0, 0.2], [0.12, 1], [0.86, 1.05], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.82, 1], [1, 0]),
      color: ['accent', 'core'], glow: 0.28, close,
    });

    fx.sound('water', { loop: true, volume: 0.15 });
  },
});
