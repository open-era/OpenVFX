import { defineEffect, fall } from '../../core/index.ts';
import { pebbleTireRut } from '../../shapes/pebble-tire-rut.ts';

export default defineEffect({
  id: 'earth.pebble-tire-rut',
  title: 'Tire rut in loose pebbles',
  category: 'earth', kind: 'trace', objects: [],
  use: 'Place at the midpoint of a wheel pass along +x to press a dry tread into gravel and heap loose stones along both edges.',
  find: {
    en: ['tire rut in loose pebbles', 'tyre track in gravel', 'wheel groove bordered by displaced stones', 'dry shingle tread print', 'crushed rock wheel furrow'],
    zh: ['碎石路上的轮胎车辙', '轮胎碾过松散的鹅卵石', '砾石车轮印', '车辙两侧堆起碎石'],
  },
  events: ['dash'], timing: 'once', duration: 2.4, extent: 2.5, extentMax: 3.1,
  params: {
    length: { default: 4.2, min: 3.1, max: 5.3, about: 'Length of the wheel pass in ground units.' },
    width: { default: 0.77, min: 0.48, max: 1.02, about: 'Full width of the strip pressed flat by the tire.' },
    bend: { default: 0.32, min: -0.48, max: 0.52, about: 'Signed sideways bow of the track between its two ends.' },
    count: { default: 10, min: 6, max: 15, about: 'Number of tread impressions down the compressed bed.' },
    stone: { default: 0.128, min: 0.083, max: 0.17, about: 'Radius scale of individual stones along the shoulders.' },
    bank: { default: 1, min: 0.64, max: 1.42, about: 'How far the displaced pebbles spread beyond each shoulder.' },
    travel: { default: 0.76, min: 0.46, max: 1.18, about: 'Seconds for the wheel to cross the loose gravel.' },
  },
  variants: {
    peaGravel: { about: 'A narrow city tire pushes fine pale gravel into tight, low banks.',
      colors: ['#c8af8d', '#594738', '#e3d7b9'], params: { width: 0.5, count: 15, stone: 0.085, bank: 0.69, bend: 0.05 } },
    quarryHauler: { about: 'A wide, slow truck tread shifts large chunks of slate.',
      colors: ['#8296ad', '#302e39', '#c6d5e1'], params: { width: 1, length: 3.4, count: 6, stone: 0.17, travel: 1.16 } },
    rallyTurn: { about: 'A quick curved pass scatters red scree far across the outside edges.',
      colors: ['#d47642', '#593326', '#efb463'], params: { bend: -0.48, travel: 0.46, length: 5, bank: 1.42, count: 12 } },
  },
  build(fx) {
    const { length, width, bend, count, stone, bank, travel } = fx.p as Record<
      'length' | 'width' | 'bend' | 'count' | 'stone' | 'bank' | 'travel', number>;
    const k = Math.sqrt(fx.intensity);
    const half = length / 2;
    const tire = width / 2;
    const span = tire + Math.abs(bend) * 0.6 + stone * (2.5 + 3.4 * bank);
    const dur = 2.3;
    const p = {
      half, tire, span, bend, pitch: Math.round(count), stone, bank, seed: fx.rand.range(1, 16),
      head: (u: number) => fx.reduced ? 1.22 : Math.min(1.22, u * dur / travel),
      wear: (u: number) => Math.max(0, (u - 0.68) / 0.32),
    };
    const ground = { space: 'ground' as const, size: [(half + 0.38) * k, span * k] as const, dur,
      glow: 0, alpha: fall(0.95) };
    fx.shape(pebbleTireRut, { ...ground, name: 'groove', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, layer: 0 } });
    fx.shape(pebbleTireRut, { ...ground, name: 'tread', color: 'primary', color2: 'accent', color3: 'core', p: { ...p, layer: 1 } });
    fx.shape(pebbleTireRut, { ...ground, name: 'pebbles', color: 'accent', color2: 'primary', color3: 'core', p: { ...p, layer: 2 } });

    // The small chips fly free; the larger stones stay registered to the bed.
    for (let i = 0; i < 8; i++) {
      const t = (i + fx.rand.range(0.28, 0.72)) / 8;
      const side = i % 2 ? 1 : -1;
      const x = (t - 0.5) * length;
      const y = bend * (0.5 - 4 * (t - 0.5) ** 2) + side * tire;
      const at = t * travel;
      fx.field({ name: 'chips', space: 'ground', at, count: 6 * fx.intensity, emit: travel / 10,
        from3d: { shape: 'box', at: [x * k, y * k, 0.025 * k], w: 0.28 * k, h: stone * k, d: 0.04 * k },
        dir: side * 2.05, spread: 1.05, tilt: 0.72, speed: [1.55 * k, 3.1 * k], drag: 1.7,
        gravityZ: -9 * k, dragZ: 0.5, life: [0.21, 0.37], sprite: 'shard', spin: [-13, 13],
        size: [0.29 * stone * k, 0.59 * stone * k], sizeOver: fall(0.45), glow: 0,
        color: ['core', 'accent', 'primary', 'secondary'] });
      if (i % 2 === 0) fx.sound('hit', { at, pitch: fx.rand.range(0.83, 1.22), volume: 0.14 });
    }
  },
});
