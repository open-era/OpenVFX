import { defineEffect, ease, fall, keys, ramp, type Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { featherHalf, splitRift } from '../../shapes/feather-split.ts';

export default defineEffect({
  id: 'nature.feather-split',
  title: 'Feather split',
  category: 'nature',
  use: 'A single feather tears down its shaft into two peeling vanes and throws a scatter of bright flecks from the seam.',
  find: {
    en: ['feather splits', 'feather burst', 'splitting feather', 'bright flecks', 'feather shatters', 'plume breaks apart', 'quill splits'],
    zh: ['羽毛裂开', '羽毛爆裂', '散落亮屑', '羽毛碎片', '羽片飞散'],
  },
  events: ['hit.light', 'pickup.item'],
  timing: 'once',
  duration: 1.2,
  extent: 3.3,
  extentMax: 4.6,
  kind: 'spray',
  objects: ['feather'],
  params: {
    count: { default: 42, min: 14, max: 64, about: 'How many bright flecks scatter from the split seam.' },
    featherSize: { default: 1, min: 0.75, max: 1.3, about: 'Overall length and breadth of the splitting feather.' },
    splitGap: { default: 0.55, min: 0.2, max: 0.9, about: 'How far apart the two vane halves peel as they split.' },
    vaneCurl: { default: 0.52, min: 0.15, max: 0.9, about: 'How far each vane half swings around its shaft in radians as it peels away.' },
    fleckSpeed: { default: 7.2, min: 3.8, max: 9.4, about: 'Launch speed of the bright flecks in units per second; faster flecks scatter further.' },
    fleckSize: { default: 0.11, min: 0.075, max: 0.17, about: 'Half-width of the bright flecks in units.' },
    spread: { default: 2.6, min: 0.8, max: 5.8, about: 'Fan angle of the fleck spray on each side of the seam in radians; 5.8 is nearly all round.' },
  },
  variants: {
    mini: {
      about: 'A small quick pluck: a short feather snaps open with only a tight spray of flecks.',
      scale: 0.8, speed: 1.15,
      params: { featherSize: 0.95, splitGap: 0.35, vaneCurl: 0.28, count: 30, fleckSize: 0.1, fleckSpeed: 6.0, spread: 2.2 },
    },
    radiant: {
      about: 'A golden burst: a broad split throws many bright yellow flecks wide.',
      colors: ['#ffd54a', '#c97b12', '#fff7cc', '#ffffff'],
      params: { count: 54, splitGap: 0.82, vaneCurl: 0.72, fleckSize: 0.145, fleckSpeed: 8.8, spread: 4.4 },
    },
    storm: {
      about: 'An icy gale: pale blue vanes peel far apart as cold white flecks whip almost all round.',
      colors: ['#9fd4ff', '#2c5aa8', '#e8fbff', '#ffffff'], speed: 0.85,
      params: { count: 48, featherSize: 1.12, splitGap: 0.9, vaneCurl: 0.88, fleckSize: 0.1, fleckSpeed: 9.0, spread: 5.6 },
    },
  },
  build(fx) {
    const p = fx.p;
    const k = Math.sqrt(fx.intensity);
    const tilt = -0.36 + (fx.rand.next() - 0.5) * 0.14;
    const axX = Math.cos(tilt);
    const axY = Math.sin(tilt);
    const ayX = -Math.sin(tilt);
    const ayY = Math.cos(tilt);
    const calm = fx.reduced ? 0.62 : 1;

    // The feather starts whole, then tears down its shaft into two vane halves that peel and swing apart.
    const featherDur = 1.0;
    const halfW = 0.85 * p.featherSize * k;
    const halfH = 1.28 * p.featherSize * k;
    const raw = keys([0, 0], [0.1, 0], [0.32, 1]);
    const open = (u: number): number => ease.outCubic(raw(u)) * (1 + 0.16 * Math.max(0, (u - 0.32) / 0.68));
    const featherAlpha = keys([0, 1], [0.56, 1], [0.8, 0.55], [0.98, 0], [1, 0]);
    for (const side of [-1, 1] as const) {
      fx.shape(featherHalf, {
        name: 'feather', dur: featherDur, size: [halfW, halfH],
        pos: (u): Vec2 => {
          const sep = p.splitGap * k * open(u) * calm;
          return [axX * sep * side, axY * sep * side];
        },
        rot: (u) => tilt - side * p.vaneCurl * open(u) * calm,
        color: 'primary', color2: 'secondary', color3: 'accent',
        alpha: featherAlpha,
        p: { side, breadth: 0.72, barbs: 11, notch: 0.62 },
      });
    }

    // The seam: a jagged blade of light along the shaft and a short hot star where it gives way.
    const seamLen = halfH * 0.92;
    const seamW = halfW * 0.72;
    fx.shape(splitRift, {
      name: 'rift', at: 0.105, dur: 0.48, size: [seamW, seamLen], rot: tilt,
      color: 'accent', color2: 'core', color3: 'primary',
      alpha: keys([0, 0], [0.1, 1], [0.42, 0.85], [0.8, 0], [1, 0]),
      p: {
        reach: ramp(0.28, 0.86, ease.outCubic),
        waist: keys([0, 0.2], [0.16, 1], [0.55, 0.75], [1, 0.3]),
        teeth: 7, bloom: 1,
      },
    });
    fx.shape(disc, {
      name: 'rift', at: 0.125, dur: 0.2, size: [halfW * 0.7, halfW * 1.15], rot: tilt,
      color: 'accent', color2: 'core', alpha: fall(0.15), glow: 0.9,
      p: { radius: ramp(0.28, 0.7, ease.outCubic), hole: -0.1, bloom: 0.6 },
    });

    // Bright fragments are flung from both sides of the seam and scatter under gravity.
    const seamHalf = 0.94 * p.featherSize * k;
    const seamFrom: Vec2 = [-ayX * seamHalf, -ayY * seamHalf];
    const seamTo: Vec2 = [ayX * seamHalf, ayY * seamHalf];
    const seam = { shape: 'line' as const, from: seamFrom, to: seamTo };
    const speedMax = p.fleckSpeed * k * (fx.reduced ? 0.68 : 1);
    const speedMin = speedMax * (fx.reduced ? 0.45 : 0.38);
    for (const side of [-1, 1] as const) {
      const dir = side > 0 ? tilt : tilt + Math.PI;
      fx.sprites({
        name: 'flecks', sprite: 'spark', at: 0.13, count: p.count * 0.22 * fx.intensity,
        emit: 0.055, life: [0.38, 0.86], from: seam,
        dir, spread: p.spread, speed: [speedMin, speedMax],
        drag: 2.1, gravity: 3.4,
        size: [p.fleckSize * 0.72 * k, p.fleckSize * 1.3 * k], aspect: [2.2, 4.6],
        sizeOver: keys([0, 0.62], [0.12, 1], [0.58, 0.85], [1, 0]),
        alphaOver: keys([0, 0], [0.06, 1], [0.55, 0.85], [1, 0]),
        color: ['core', 'primary', 'accent'], glow: 0.9,
      });
      fx.sprites({
        name: 'flecks', sprite: 'mote', at: 0.135, count: p.count * 0.2 * fx.intensity,
        emit: 0.06, life: [0.48, 0.94], from: seam,
        dir, spread: p.spread, speed: [speedMin * 0.55, speedMax * 0.72],
        drag: 2.6, gravity: 2.2,
        size: [p.fleckSize * 0.64 * k, p.fleckSize * 1.0 * k], aspect: [1, 1],
        rot: [0, Math.PI * 2], spin: [-3.5, 3.5],
        sizeOver: keys([0, 0.5], [0.16, 1], [0.6, 0.8], [1, 0]),
        alphaOver: keys([0, 0], [0.1, 1], [0.6, 0.8], [1, 0]),
        color: ['core', 'accent'], glow: 0.75,
      });
      fx.sprites({
        name: 'flecks', sprite: 'shard', at: 0.145, count: p.count * 0.12 * fx.intensity,
        emit: 0.05, life: [0.42, 0.9], from: seam,
        dir, spread: p.spread, speed: [speedMin * 0.6, speedMax * 0.85],
        drag: 2.3, gravity: 3.0,
        size: [p.fleckSize * 0.8 * k, p.fleckSize * 1.15 * k], aspect: [1.0, 1.35],
        rot: [0, Math.PI * 2], spin: [-7, 7],
        sizeOver: keys([0, 0.55], [0.12, 1], [0.6, 0.85], [1, 0]),
        alphaOver: keys([0, 0], [0.07, 1], [0.55, 0.85], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.7,
      });
    }

    fx.light({ name: 'rift', at: 0.11, dur: 0.34, color: 'accent', intensity: fall(0.05), radius: 3.4 * p.featherSize * k });
    fx.feel({ shake: 0.13, hitstop: 25, zoom: 0.025 });
    fx.sound('sparkle', { at: 0.12, volume: 0.55 });
    fx.sound('pop', { at: 0.1, volume: 0.4, pitch: 1.15 });
  },
});
