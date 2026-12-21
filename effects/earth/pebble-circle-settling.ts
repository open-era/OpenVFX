import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import { pebbleRing, sandPatch, sandRipple } from '../../shapes/pebble-circle-settling.ts';

const duration = 2.8;
const waveStart = 0.42;
const sinkDur = 0.82;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export default defineEffect({
  id: 'earth.pebble-circle-settling',
  title: 'Pebble circle settling into sand',
  category: 'earth',
  use: 'Place on loose sand at ground level when a ring of pebbles presses down and beds into the surface in a slow wave around the circle.',
  find: {
    en: ['pebble circle settling into sand', 'ring of pebbles sinking into sand', 'stones embedding in sand', 'pebble ring pressed into sand', 'gravel circle settling'],
    zh: ['卵石圈沉入沙地', '一圈石子陷进沙里', '石子沉入沙中', '环形鹅卵石下沉', '砂砾圆环陷入沙里'],
  },
  events: ['break.stone', 'land.heavy'],
  timing: 'once',
  duration,
  extent: 2.32,
  extentMax: 3.35,
  kind: 'grains',
  objects: ['pebbles'],
  elemental: true,
  params: {
    count: { default: 11, min: 6, max: 16, about: 'Number of pebbles along the ring.' },
    radius: { default: 1.35, min: 1, max: 1.75, about: 'Radius of the pebble circle.' },
    pebble: { default: 0.31, min: 0.2, max: 0.4, about: 'Half-size of each pebble before its own variation.' },
    settle: { default: 0.56, min: 0.25, max: 0.9, about: 'How deeply each pebble beds into the sand once pressed.' },
    stagger: { default: 0.85, min: 0.25, max: 1.15, about: 'Seconds between the first and last pebble beginning to sink.' },
    facet: { default: 0.55, min: 0, max: 1, about: 'How angular each stone is, from 0 for a smooth river pebble to 1 for a split facet.' },
    grains: { default: 10, min: 3, max: 16, about: 'Sand grains thrown up by each pebble.' },
    grainSize: { default: 0.085, min: 0.05, max: 0.12, about: 'Half-size of the kicked-up sand grains.' },
    ripple: { default: 0.5, min: 0.22, max: 0.85, about: 'How far the ring of displaced sand spreads outward.' },
    dust: { default: 7, min: 2, max: 12, about: 'Dust puffs raised around the ring.' },
  },
  variants: {
    riverStones: {
      about: 'Few large smooth river pebbles bed slowly into pale sand with a soft dusty ring.',
      colors: ['#9dc7db', '#476a84', '#e6f5ff', '#ffffff'],
      speed: 0.88,
      params: { count: 9, pebble: 0.36, facet: 0.1, settle: 0.66, ripple: 0.44, dust: 4, grains: 7 },
    },
    dryGrit: {
      about: 'Many small angular grit stones rattle quickly down into dry ochre sand.',
      colors: ['#e8a23c', '#9c5a28', '#ffe3a0', '#fff6dc'],
      speed: 1.24,
      params: { count: 16, pebble: 0.2, facet: 0.95, settle: 0.45, stagger: 0.55, grains: 14, dust: 10, grainSize: 0.058, ripple: 0.4 },
    },
    heavyPress: {
      about: 'A few broad dark cobbles press deep and slowly send a wide ripple through the sand.',
      colors: ['#74849a', '#343c55', '#ccd9ee', '#f4f8ff'],
      speed: 0.78,
      params: { count: 8, radius: 1.55, pebble: 0.39, settle: 0.85, stagger: 1.05, facet: 0.72, ripple: 0.83, dust: 3, grains: 6 },
    },
  },
  build(fx) {
    const { count, radius, pebble, settle, stagger, facet, grains, grainSize, ripple, dust } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const R = radius * k;
    const P = pebble * k;
    const angle = fx.rand.range(0, TAU);
    const salt = fx.rand.range(1, 59);
    const sRing = 1.07 * R + 1.7 * P;
    const sSand = (1.06 * R + 1.78 * P) / 0.86;
    const progress = (t: number) => ease.smooth(clamp01((t - waveStart) / (stagger + sinkDur)));
    const swell = (u: number) => progress(u * duration);
    const endFade = (start: number, end: number) => (u: number) => (u < start ? 1 : u >= end ? 0 : 1 - ease.in((u - start) / (end - start)));

    fx.shape(sandPatch, {
      name: 'sand', dur: duration, size: sSand, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      alpha: endFade(0.82, 0.97),
      p: { ring: R / sSand, stone: P / sSand, swell, salt },
    });

    const rings = [
      { at: 0.26, dur: 2.1, reach: 1, width: 0.085, salt: salt + 3.7 },
      { at: 0.58, dur: 1.9, reach: 0.66, width: 0.07, salt: salt + 11.3 },
    ];
    for (const ring of rings) {
      const startR = R * 0.98;
      const endR = R + ripple * k * ring.reach;
      const size = (u: number) => (startR + (endR - startR) * ease.out(clamp01(u))) / 0.8;
      fx.shape(sandRipple, {
        name: 'ripple', at: ring.at, dur: ring.dur, size,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, alpha: fade(0, 0.3),
        p: { width: ring.width, rough: 1, salt: ring.salt },
      });
    }

    const stoneBase = {
      dur: duration, size: sRing, color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const,
      glow: 0, alpha: endFade(0.86, 0.98),
      p: {
        ring: R / sRing, stone: P / 0.87 / sRing, count: n, angle, salt,
        waveStart, wave: stagger, sinkDur, settle, facet,
      },
    };
    fx.shape(pebbleRing, { ...stoneBase, name: 'pebbles', p: { ...stoneBase.p, parity: 0 } });
    fx.shape(pebbleRing, { ...stoneBase, name: 'pebbles', p: { ...stoneBase.p, parity: 1 } });

    fx.sprites({
      name: 'grains', sprite: 'mote', at: waveStart, emit: stagger + 0.16,
      count: Math.max(1, Math.round(grains * n * fx.intensity)),
      from: { shape: 'ring', r: R }, life: [0.26, 0.48],
      speed: [0.55 * k, 2.15 * k], drag: 2.2, gravity: 5.6,
      size: [grainSize * k * 0.55, grainSize * k * 1.15], aspect: [1, 1.5], rot: [0, TAU], spin: [-7, 7],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.72, 0.9], [1, 0]), alphaOver: (u: number) => 1 - u,
      color: ['core', 'primary', 'accent'], glow: 0,
    });

    fx.sprites({
      name: 'dust', sprite: 'puff', at: waveStart + 0.04, emit: stagger + 0.16,
      count: Math.max(1, Math.round(dust * n * fx.intensity * 0.8)),
      from: { shape: 'ring', r: R * 1.02 }, life: [0.38, 0.68],
      speed: [0.18 * k, 0.72 * k], drag: 2.4, gravity: -0.45,
      size: [P * 0.4, P * 0.95], aspect: [1, 1.4], rot: [0, TAU], spin: [-1.2, 1.2],
      sizeOver: keys([0, 0.25], [0.3, 1], [0.72, 0.9], [1, 0]), alphaOver: (u: number) => 0.85 * (1 - u),
      color: ['primary', 'secondary', 'core'], glow: 0,
    });

    fx.sound('sweep', { at: waveStart - 0.05, pitch: 0.66, volume: 0.3 });
    for (let i = 0; i < 3; i++) {
      const at = waveStart + stagger * (i + 0.4) / 3;
      fx.sound('hit', { at, pitch: 0.72 - 0.08 * i, volume: 0.34 - 0.06 * i });
    }
  },
});
