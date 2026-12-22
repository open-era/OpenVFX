import { defineEffect, ease } from '../../core/index.ts';
import { instarCap, instarFold, instarHead } from '../../shapes/caterpillar-head-molt.ts';

function phase(u: number, start: number, end: number): number {
  return ease.smooth(Math.min(1, Math.max(0, (u - start) / (end - start))));
}

export default defineEffect({
  id: 'ambient.caterpillar-head-molt',
  title: 'Caterpillar sheds its head cap',
  category: 'ambient',
  use: 'Play at the neck of a right-facing caterpillar when it wriggles free of its old head shell at a growth stage.',
  find: {
    en: ['caterpillar shedding head shell', 'larva head capsule molt', 'caterpillar sheds head cap', 'instar moult', 'insect ecdysis'],
    zh: ['毛毛虫蜕头壳', '幼虫蜕皮', '毛虫脱掉头壳', '幼虫换龄', '昆虫蜕壳'],
  },
  events: ['levelup'],
  timing: 'once', duration: 2, extent: 2.55, extentMax: 3.15,
  kind: 'peel', objects: ['segments', 'head'],
  params: {
    segments: { default: 6, min: 5, max: 8, about: 'Number of pleated segments behind the neck.' },
    girth: { default: 0.55, min: 0.45, max: 0.66, about: 'Thickness of the folded body and its prolegs.' },
    arch: { default: 0.53, min: 0.24, max: 0.86, about: 'Height of the contraction that pushes the cap loose.' },
    headSize: { default: 0.57, min: 0.48, max: 0.68, about: 'Radius of the cheek and its fitted cap.' },
    stripe: { default: 0.22, min: 0.09, max: 0.39, about: 'Width of the saddle stripe on each segment.' },
    release: { default: 0.37, min: 0.26, max: 0.5, about: 'Fraction of the play before the casing breaks free.' },
    reach: { default: 1.36, min: 1.05, max: 1.75, about: 'How far the empty cap rolls forward from the head.' },
    chips: { default: 9, min: 4, max: 17, about: 'Number of tiny scales flicked off the splitting seam.' },
  },
  variants: {
    leaf: { about: 'A plump green leaf feeder pushes off a chestnut shell with a slow arch.',
      colors: ['#95cf40', '#265942', '#ffda66'], parts: { cap: { colors: ['#b45a23','#542318','#ffca80'] } },
      speed: 0.83, params: { girth: 0.65, arch: 0.82, stripe: 0.32, release: 0.45 } },
    hatchling: { about: 'A small, short-bodied larva pauses only briefly to shrug off its oversized cap.',
      scale: 0.77, speed: 1.3, params: { segments: 5, headSize: 0.65, girth: 0.46, chips: 4, release: 0.27 } },
    banded: { about: 'A long, boldly banded caterpillar flings the casing out in a spray of scales.',
      colors: ['#ffb735','#35223d','#fff3b2'], params: { segments: 8, stripe: 0.39, reach: 1.74, chips: 16 } },
  },
  build(fx) {
    const { segments, girth, arch, headSize, stripe, release, reach, chips } = fx.p as
      Record<'segments' | 'girth' | 'arch' | 'headSize' | 'stripe' | 'release' | 'reach' | 'chips', number>;
    const n = Math.round(segments);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const effort = calm ? 0.32 : 1;
    const curl = fx.rand.range(0.86, 1.12);
    const roll = fx.rand.range(2.62, 3.31);
    const stretch = fx.rand.range(0.94, 1.04);
    const show = (u: number) => k * phase(u, 0, 0.12) * (1 - phase(u, 0.78, 0.975));
    const push = (u: number) => effort * phase(u, 0.09, release) * (1 - phase(u, release, release + 0.17));
    const freed = (u: number) => phase(u, release, release + 0.18);
    const turn = (u: number) => phase(u, release, release + 0.31);
    const headX = (u: number) => 0.42 - 0.21 * push(u) + 0.11 * freed(u);
    const headY = (u: number) => 0.1 - 0.14 * push(u) + 0.19 * freed(u);
    const headZ = (u: number) => 0.12 * headSize + 0.08 * freed(u);

    // Each fold leads the next into the contraction; the tail stays planted.
    for (let i = 0; i < n; ++i) {
      const s = i / (n - 1);
      const spot = fx.rand.range(-0.08, 0.085);
      const hump = Math.sin(Math.PI * s);
      const r = girth * (0.72 + 0.25 * hump + 0.18 * s);
      const wave = (u: number) => push(u + 0.085 * (1 - s));
      fx.shape(instarFold, {
        name: 'segments', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        pos: u => [show(u) * (-0.06 - (1 - s) * (1.9 + 0.23 * (n - 6)) * stretch - 0.17 * s * wave(u) + 0.1 * s * freed(u)),
          show(u) * (-0.42 + 0.32 * s + hump * arch * (0.34 + 0.66 * curl * wave(u)) + 0.13 * s * freed(u)),
          show(u) * (-0.62 * (1 - s) * stretch + 0.26 * Math.sin(s * Math.PI * 1.5) * girth + 0.16 * hump * wave(u))],
        size: [u => show(u) * r, u => show(u) * r * (1 + 0.14 * wave(u))],
        rot: u => (s - 0.5) * (0.45 + 0.47 * wave(u)),
        p: { stripe, spot, leg: i === 1 || i === n - 2 ? 0 : 1 },
      });
    }
    fx.shape(instarHead, {
      name: 'head', color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      pos: u => [show(u) * headX(u), show(u) * headY(u), show(u) * headZ(u)],
      size: u => show(u) * headSize * (1.53 + 0.13 * freed(u)),
      rot: u => -0.19 * push(u) + 0.14 * freed(u),
      p: { extend: u => 0.17 + 0.83 * phase(u, release + 0.065, release + 0.2),
        blink: u => 1 - 0.88 * phase(u, release - 0.07, release) * (1 - phase(u, release, release + 0.08)) },
    });
    // The cap hinges around the brow before rolling over to show its empty socket.
    for (const zf of [-0.09, 0, 0.09]) {
      fx.shape(instarCap, {
        name: 'cap', facing: 'upright', color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        size: u => show(u) * headSize * 1.39 * (1 - phase(u, release + 0.29, release + 0.43)),
        pos: u => [show(u) * (headX(u) + reach * (calm ? 0.84 : 1) * (0.47 * freed(u) + 0.53 * turn(u))),
          show(u) * (headY(u) + headSize * (0.05 + 0.29 * push(u) + 1.23 * Math.sin(Math.PI * turn(u)) * effort - 0.73 * turn(u))),
          show(u) * (headZ(u) + 0.56 * turn(u) + zf * headSize)],
        rot: u => -0.38 * push(u) - (calm ? 0.95 : roll) * turn(u),
        p: { split: u => phase(u, release - 0.14, release) * (1 - freed(u)), hollow: u => 0.48 * freed(u) },
      });
    }
    fx.sprites({ name: 'scales', at: fx.duration * release, count: chips * fx.intensity, emit: 0.075,
      sprite: 'shard', from: { shape: 'point', at: [k * headX(release), k * (headY(release) + 0.86 * headSize)] },
      flight: { from3d: { shape: 'sphere', at: [k * headX(release), k * (headY(release) + 0.86 * headSize), k * headZ(release)], r: 0.2 * k }, tilt: 0.24, dragZ: 1.4, flowZ: 0.14 },
      color: ['core', 'accent', 'secondary'], size: [0.058 * k, 0.104 * k], sizeOver: u => 1 - u * u * u,
      life: [0.34, 0.58], speed: calm ? [0.65, 1.35] : [2.2, 4.15], dir: 1.75, spread: 2.72, gravity: 6,
      drag: 1.8, spin: [-5, 5], glow: 0 });
    fx.sound('hit', { at: release * fx.duration, volume: 0.23, pitch: 1.65 });
    fx.signal('shed', release * fx.duration);
  },
});
