import { defineEffect, ease, keys } from '../../core/index.ts';
import { blister, wallpaper } from '../../shapes/wallpaper-star-tear.ts';

export default defineEffect({
  id: 'cosmic.wallpaper-star-tear',
  title: 'Starry tears in wallpaper',
  category: 'cosmic',
  use: 'Place on a wall when blisters in its printed paper burst to reveal a night sky behind the room.',
  find: {
    en: ['wallpaper blisters burst revealing stars', 'peeling wallpaper star field', 'bubbling wall opens to space', 'torn paper reveals night sky'],
    zh: ['墙纸鼓泡破裂露出星空', '壁纸起泡剥落', '墙后星空', '撕开墙纸看见星星'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.95, extent: 2.05, extentMax: 2.65,
  kind: 'peel', objects: ['wallpaper'], elemental: true,
  params: {
    radius: { default: 1.78, min: 1.25, max: 2.17, about: 'Half-size of the printed wall patch in scene units.' },
    repeat: { default: 3.5, min: 2, max: 5, about: 'Leaf motifs per half-width of paper.' },
    pressure: { default: 0.54, min: 0.31, max: 0.74, about: 'Seconds until the largest blister gives way.' },
    opening: { default: 1, min: 0.72, max: 1.09, about: 'Size of the blisters and the windows left behind.' },
    curl: { default: 0.16, min: 0.08, max: 0.22, about: 'Width of the folded paper around each tear.' },
    stars: { default: 4.8, min: 2.7, max: 7, about: 'Star field density across each opening.' },
    count: { default: 11, min: 5, max: 20, about: 'Paper scraps flung off the largest blister.' },
    speed: { default: 3.8, min: 2.5, max: 5.2, about: 'Speed of the scraps as the paper snaps apart.' },
  },
  variants: {
    parlor: { about: 'A slow tear in broad rose and plum print with large curls.', colors: ['#e7ab88', '#43234d', '#ffe79f'], params: { repeat: 2.2, pressure: 0.73, curl: 0.22, count: 6 } },
    pinholes: { about: 'Small holes in finely patterned paper open on a sparse, icy sky.', colors: ['#81d9eb', '#263369', '#e5faff'], params: { opening: 0.73, repeat: 4.7, stars: 2.8, speed: 2.6 } },
    rupture: { about: 'Large ragged windows open in rapid succession with a shower of scraps.', params: { pressure: 0.32, opening: 1.08, count: 20, speed: 5, stars: 6.6 }, speed: 1.26 },
  },
  build(fx) {
    const { radius, repeat, pressure, opening, curl, stars, count, speed } = fx.p as Record<
      'radius' | 'repeat' | 'pressure' | 'opening' | 'curl' | 'stars' | 'count' | 'speed', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const sheet = keys([0, 0.04], [0.05, 0.89], [0.09, 1], [0.71, 1], [0.82, 0.86], [0.92, 0.27], [0.97, 0], [1, 0]);
    const span = (u: number) => scale * sheet(u);
    fx.shape(wallpaper, {
      name: 'wallpaper', dur: 1.95, size: span, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { repeat },
    });
    const sites = [[-0.19, 0.09, 0.575], [0.46, -0.33, 0.33], [0.48, 0.39, 0.23]] as const;
    for (let i = 0; i < sites.length; i++) {
      const [cx, cy, reach] = sites[i]!;
      const x = cx + fx.rand.range(-0.03, 0.03);
      const y = cy + fx.rand.range(-0.035, 0.035);
      const phase = fx.rand.range(0, 6.28);
      const r = reach * opening;
      const pop = pressure + i * 0.155;
      const start = 0.1 + i * 0.092;
      const scrap = scale * (0.44 + reach) / Math.sqrt(fx.look.chunk);
      const flight = speed * scale / 1.78 * (fx.reduced ? 0.45 : 1);
      const swell = (u: number) => ease.smooth(Math.min(1, Math.max(0, (u * 1.95 - start) / (pop - start))));
      const split = (u: number) => ease.outCubic(Math.min(1, Math.max(0, (u * 1.95 - pop) / (fx.reduced ? 0.31 : 0.19))));
      fx.shape(blister, {
        name: 'blisters', dur: 1.95, pos: u => [x * span(u), y * span(u)],
        size: u => span(u) * r * Math.min(1, 4 * swell(u)),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { repeat, x, y, radius: r, swell, split, curl, stars, phase },
      });
      // The skin bulges toward the viewer; fibres leave its crown and fly free of the wall.
      fx.field({
        name: 'scraps', at: pop, sprite: 'shard', count: Math.ceil(count * reach / 0.575 * fx.intensity),
        from3d: { shape: 'sphere', at: [x * scale, y * scale, r * scale * 0.36], r: r * scale * 0.52 },
        speed: [0.65 * flight, flight], drag: 3.4, dragZ: 2, gravity: 4, spin: [-11, 11],
        life: [0.36, 0.6], size: [0.045 * scrap, 0.079 * scrap], aspect: [1.2, 2.25],
        sizeOver: keys([0, 0.62], [0.22, 1], [0.64, 0.85], [1, 0]), color: ['core', 'accent', 'secondary'],
      });
      fx.sound('pop', { at: pop, pitch: 0.83 + 0.24 * i, volume: 0.55 - 0.12 * i });
    }
    fx.sound('sparkle', { at: pressure + 0.11, volume: 0.38 });
    fx.feel({ at: pressure, shake: 0.06 });
  },
});
