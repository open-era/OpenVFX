import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { shopBadge, shopHalo, shopStamp } from '../../shapes/price-tag-double-flash.ts';

type Control = 'radius' | 'interval' | 'hold' | 'tilt' | 'band' | 'weight' | 'punch' | 'bell';

function alertBadge(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { radius, interval, hold, tilt, band, weight, punch, bell } = fx.p as Record<Control, number>;
    const size = radius * Math.sqrt(fx.intensity);
    const angle = (tilt + (fx.rand.next() - 0.5) * 0.15) * (bell > 0.5 ? 0.32 : 1);
    const first = 0.12;
    const second = first + interval;
    const duration = 1.24;
    const beat = keys([0, 0], [0.15, 1], [0.54, 1], [1, 0]);
    const hit = (t: number) => t < 0 || t > hold ? 0 : beat(t / hold);
    const open = keys([0, 0.46], [0.09, 1], [0.78, 1], [0.97, 0], [1, 0]);
    const lit = (u: number) => calm ? 0.72 : hit(u * duration - first) + hit(u * duration - second);
    const faceSize = (u: number) => size * open(u) * (1 + (calm ? 0 : punch * lit(u)));
    const rot = (u: number) => angle * (1 + (calm ? 0 : lit(u) * 0.22));

    const depthScale = size / 1.16;
    for (const at of calm ? [first] : [first, second]) {
      const dur = calm ? interval + hold : hold + 0.055;
      const pulse = calm ? keys([0, 0], [0.25, 0.68], [0.72, 0.68], [1, 0]) : beat;
      const reach = (bell > 0.5 ? 1.19 : 1.4) + (calm ? 0 : punch) + band * 0.5;
      fx.shape(shopHalo, {
        name: 'halo', at, dur, pos: [0, 0, -0.15 * depthScale], facing: 'upright',
        size: u => size * reach * (calm ? 1 : 0.94 + 0.1 * ease.outCubic(u)),
        color: 'bad', color2: 'core', glow: 0.15, alpha: fx.look.solid > 0 ? 1 : pulse, p: { band, strength: pulse },
      });
    }
    // Stack tight upright slices behind the exact original front face so both tag and bell read as thick solids.
    const badgeSlices: readonly [number, number][] = [
      [-0.3, 0.96], [-0.25, 0.985], [-0.2, 1], [-0.15, 1], [-0.1, 1], [-0.05, 1], [0, 1],
    ];
    for (const [z, scale] of badgeSlices) {
      fx.shape(shopBadge, {
        name: 'badge', dur: duration, pos: u => [0, 0, z * depthScale * open(u)], facing: 'upright',
        size: u => faceSize(u) * scale, rot, glow: 0,
        color: 'secondary', color2: 'bad', color3: 'accent', p: { bell, lit, trim: 0.055 },
      });
    }
    // Raise the stamped symbol and eyelet ring slightly proud of the front face.
    for (const z of [0.03, 0.06, 0.09]) {
      fx.shape(shopStamp, {
        name: 'stamp', dur: duration, pos: u => [0, 0, z * depthScale * open(u)], facing: 'upright',
        size: faceSize, rot, glow: 0,
        color: 'core', color2: 'secondary', p: { bell, weight },
      });
    }
    fx.sound('pop', { at: first, pitch: 1.24, volume: 0.35 });
    fx.sound('pop', { at: second, pitch: 0.91, volume: 0.41 });
  };
}

export default defineEffect({
  id: 'ui.price-tag-double-flash', category: 'ui', title: 'Price tag flashes red twice',
  use: 'Centre on a shop item to flash its price tag red twice when a purchase is refused.',
  find: {
    en: ['price tag flashes red twice', 'price label blinks twice', 'not enough money', 'cannot afford item', 'shop price warning'],
    zh: ['价签闪红两次', '价格标签双闪', '余额不足', '购买失败', '商品价格警告'],
  },
  events: ['ui.error'], timing: 'once', duration: 1.24, extent: 1.9, extentMax: 2.75,
  kind: 'hud', objects: [],
  params: {
    radius: { default: 1.16, min: 0.8, max: 1.55, about: 'Scale of the badge and its surrounding light in effect units.' },
    interval: { default: 0.45, min: 0.37, max: 0.54, about: 'Seconds from the first warning to the second.' },
    hold: { default: 0.255, min: 0.17, max: 0.3, about: 'Seconds a single colour pulse lasts.' },
    tilt: { default: -0.26, min: -0.56, max: 0.42, about: 'Resting slant of the label in radians.' },
    band: { default: 0.067, min: 0.028, max: 0.13, about: 'Thickness of the warning halo relative to its frame.' },
    weight: { default: 0.046, min: 0.03, max: 0.066, about: 'Stroke weight of the price stamp or bell glint.' },
    punch: { default: 0.12, min: 0.04, max: 0.23, about: 'Extra fraction of badge size at each peak.' },
    bell: { default: 0, min: 0, max: 1, about: 'Use a price tag at 0 or a notification bell above one half.' },
  },
  variants: {
    bellHalo: { about: 'A red halo lights up twice around a notification bell.', params: { bell: 1, tilt: 0, band: 0.12, punch: 0.055 } },
    markdown: { about: 'A large gold and berry sale tag tips up to announce a markdown.', colors: ['#ffb727', '#962856', '#ff8253', '#fff8dc'], params: { tilt: 0.34, radius: 1.44, hold: 0.29 } },
    compact: { about: 'A small upright label gives two quick icy blue warnings in a packed inventory.', colors: ['#3fdffd', '#214687', '#328beb', '#f4fffd'], params: { tilt: 0, radius: 0.84, hold: 0.18, interval: 0.38, weight: 0.058 } },
    greenFlash: { about: 'A bare upright green label flashes twice, without the price stamp, for a sign or note that turns green.', colors: { core: '#f4fff8', secondary: '#1a7a42', accent: '#9fffc0', bad: '#3cf07d' }, params: { tilt: 0.03, radius: 1.28, hold: 0.28 }, parts: { stamp: { off: true } } },
  },
  build: alertBadge(false), reduced: alertBadge(true),
});
