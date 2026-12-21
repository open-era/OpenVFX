import { defineEffect, keys } from '../../core/index.ts';
import { wetTyre, wheelFace, wheelDrop, wheelGlint } from '../../shapes/wheel-dew-glints.ts';

const tau = 2 * Math.PI;

export default defineEffect({
  id: 'water.wheel-dew-glints',
  title: 'Water beads glinting on a wheel',
  category: 'water',
  use: 'Place at the axle after rain or a wash to catch the light in drops clinging to the rim and spokes.',
  find: {
    en: ['water beads glinting on wheel', 'wet wheel rim', 'raindrops sparkling on spokes', 'car wash alloy wheel shine', 'dew on a tire'],
    zh: ['车轮上的水珠闪光', '轮毂水滴', '雨后车轮', '辐条上的露珠', '洗车轮胎反光'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.4, extent: 1.75, extentMax: 2.55,
  kind: 'drops', objects: ['tyre', 'alloy'],
  params: {
    radius: { default: 1.48, min: .95, max: 1.95, about: 'Outside radius of the tyre in world units.' },
    spokes: { default: 5, min: 3, max: 8, about: 'Number of spokes meeting at the axle.' },
    lip: { default: .076, min: .055, max: .11, about: 'Half-width of the polished lip relative to the tyre radius.' },
    count: { default: 15, min: 8, max: 20, about: 'Number of beads on the rim and spokes together.' },
    bead: { default: .095, min: .064, max: .125, about: 'Radius of a large bead relative to the wheel.' },
    glint: { default: 2.25, min: 1.3, max: 3.15, about: 'Length of the sun rays in bead radii.' },
    linger: { default: .12, min: .076, max: .2, about: 'Fraction of the play each glint takes to reach its peak.' },
  },
  variants: {
    misted: { about: 'Fine spray beads a narrow many-spoked wheel.', params: { count: 20, bead: .066, spokes: 8, lip: .058 } },
    downpour: { about: 'Large separated drops catch long flashes on a broad lip.', params: { count: 9, bead: .124, lip: .11, glint: 3 } },
    sunset: { about: 'A copper three-spoke wheel reflects the last light of day.', colors: ['#f49753', '#713452', '#ffdf88', '#fff9df'], params: { spokes: 3, linger: .19 } },
  },
  build(fx) {
    const { radius, spokes, lip, count, bead, glint, linger } = fx.p as Record<
      'radius' | 'spokes' | 'lip' | 'count' | 'bead' | 'glint' | 'linger', number>;
    const n = Math.round(spokes);
    const turn = fx.rand.range(.05, tau / n);
    const scale = keys([0, 0], [.055, .86], [.12, 1], [.81, 1], [.9, .74], [.975, 0], [1, 0]);
    const size = (u: number) => radius * scale(u);
    const dur = fx.duration;
    const calm = fx.reduced;
    // Present the torus face-on in the 30 degree preview projection. The wet face
    // and its attached lenses share the same axle and projected radius.
    fx.mesh({ name: 'tyre', geometry: 'ring3', tilt: -Math.PI / 3, rot: Math.PI / 2, variation: 0, size, dur,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: .22, emissive: .035,
      fallback: { shape: wetTyre, spec: { size, dur, color: 'secondary', color2: 'primary', color3: 'accent' } } });
    fx.shape(wheelFace, { name: 'alloy', size, dur, color: 'secondary', color2: 'accent', color3: 'core',
      p: { turn, spokes: n, lip, shine: u => (calm ? .18 : 1.4) * (u - .5) } });

    const total = Math.max(6, Math.min(23, Math.round(count * Math.sqrt(fx.intensity))));
    const inside = Math.min(n, Math.floor(total / 3));
    const outer = total - inside;
    const start = fx.rand.range(0, tau);
    type Batch = Record<string, number | ((u: number) => number)>;
    const water: Batch[] = [], rays: Batch[] = [];
    const reach = .9 + bead * glint * 1.17;
    let stars = 0;
    for (let i = 0; i < total; i++) {
      const rim = i < outer;
      const a = rim ? start + tau * (i + fx.rand.range(-.22, .22)) / outer : turn + tau * Math.floor((i - outer) * n / inside) / n;
      const r = rim ? .781 + lip * fx.rand.range(-.58, .58) : fx.rand.range(.32, .6);
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      const focus = (rim ? i : i - outer) % 2 === 0;
      const b = bead * (focus ? fx.rand.range(.93, 1.17) : fx.rand.range(.46, .84));
      // A reflection crosses from the upper left to the lower right. Keep each
      // lens pinned to its seat even when the host applies a crosswind.
      const peak = .48 + .32 * (x - .7 * y) + fx.rand.range(-.055, .055);
      const glimmer = (u: number) => Math.pow(Math.max(0, 1 - ((u - peak) / linger) ** 2), 2);
      const grow = (u: number) => Math.min(1, Math.max(0, (u - .035 - .06 * r) * 12), Math.max(0, (.94 - u) * 8));
      const drop: Batch = water[Math.floor(i / 4)] ??= {};
      const j = i % 4;
      drop[`x${j}`] = x;
      drop[`y${j}`] = y;
      drop[`r${j}`] = u => b * grow(u);
      drop[`f${j}`] = u => glimmer(u) * (calm ? .3 : 1);
      if (focus) {
        const ray: Batch = rays[Math.floor(stars / 4)] ??= {};
        const k = stars++ % 4;
        ray[`x${k}`] = (x-.33*b) / reach;
        ray[`y${k}`] = (y+.4*b) / reach;
        ray[`r${k}`] = u => b * glint * glimmer(u) * (calm ? .46 : 1) / reach;
        ray[`f${k}`] = fx.rand.range(-.35, .08);
      }
    }
    for (const p of water) fx.shape(wheelDrop, { name: 'beads', dur, size, p,
      color: 'primary', color2: 'secondary', color3: 'core' });
    for (const p of rays) fx.shape(wheelGlint, { name: 'glints', dur, size: u => size(u)*reach, p,
      color: 'core', color2: 'accent', glow: .55 });
    fx.sound('sparkle', { at: .36, volume: .18 });
  },
});
