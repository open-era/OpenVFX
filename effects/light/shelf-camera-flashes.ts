import { defineEffect, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { ledge, shelfCamera, shelfDeck, shutterStar } from '../../shapes/shelf-camera-flashes.ts';

export default defineEffect({
  id: 'light.shelf-camera-flashes',
  title: 'Shelf camera flashes',
  category: 'light',
  use: 'Centre on a shop display to fire individual cameras across the top shelf and back along the lower shelf.',
  find: {
    en: ['camera flashes cycle across shelves', 'camera shop display', 'sequential flashbulbs', 'shelf camera flashes', 'flash chase along shelves'],
    zh: ['货架上的相机依次闪光', '相机店橱窗', '闪光灯循环亮起', '相机陈列架'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 3, attack: 0, release: 0.42,
  extent: 3.25, extentMax: 4.5,
  kind: 'glow', objects: ['shelves', 'cameras'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Cameras per shelf, firing once each per cycle.' },
    span: { default: 2.72, min: 2.1, max: 3.35, about: 'Half the width of each shelf in units.' },
    gap: { default: 2.16, min: 1.8, max: 2.8, about: 'Vertical separation of the shelves in units.' },
    cameraSize: { default: 0.8, min: 0.54, max: 0.95, about: 'Camera body scale, limited by the space in each bay.' },
    radius: { default: 1.16, min: 0.72, max: 1.4, about: 'Reach of the longest flash rays in units.' },
    exposure: { default: 0.45, min: 0.24, max: 0.56, about: 'Seconds from the first glint to the end of a flash.' },
    reflection: { default: 0.68, min: 0.36, max: 1, about: 'Half-length of the reflected streak on the shelf.' },
  },
  variants: {
    boutique: { about: 'Two big cameras per shelf with long gold flashes in a compact window.',
      colors: ['#ffb247', '#803259', '#ffe590', '#fffce1'], params: { count: 2, span: 2.15, cameraSize: 0.94, exposure: 0.52 } },
    showroom: { about: 'A wide double rack of small cameras with crisp blue flashes.',
      colors: ['#4bc4fa', '#3d4291', '#84ffef', '#ffffff'], params: { count: 4, span: 3.32, cameraSize: 0.64, exposure: 0.28, radius: 0.8 } },
    reverseChase: { about: 'Start at the opposite end of a tall rack and chase back with long rays.',
      mirror: true, params: { gap: 2.76, radius: 1.32, reflection: 1 }, speed: 0.8 },
  },
  build(fx) {
    const { count, span, gap, cameraSize, radius, exposure, reflection } = fx.p as Record<
      'count' | 'span' | 'gap' | 'cameraSize' | 'radius' | 'exposure' | 'reflection', number>;
    const n = Math.round(count);
    const pitch = 2 * span / n;
    const body = Math.min(cameraSize, pitch * 0.5);
    const step = fx.duration / (2 * n);
    const calm = fx.reduced;
    const close = { size: keys([0, 1], [0.24, 0.62], [0.56, 0]) };
    const shut = { size: keys([0, 1], [0.16, 0.28], [0.3, 0]) };
    const echo = keys([0, 0], [0.17, 1], [0.43, 0.8], [1, 0]);
    const snap = keys([0, 0], [0.09, 1], [0.3, 0.93], [0.56, 0.55], [1, 0]);
    for (let row = 0; row < 2; row++) {
      const y = (0.5 - row) * gap - 0.66;
      const rowZ = row === 0 ? -0.44 : 0.28;
      fx.shape(shelfDeck, {
        name: 'shelves', pos: [0, y + 0.08, rowZ - 0.14], facing: 'floor', size: [span * 1.12, 0.14], close,
        color: 'primary', color2: 'secondary', color3: 'accent',
      });
      fx.shape(ledge, {
        name: 'shelves', pos: [0, y, rowZ], facing: 'upright', size: [span * 1.16, 0.23 * 1.16], close,
        color: 'primary', color2: 'secondary', color3: 'accent',
      });
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5 - n / 2) * pitch;
        const arcZ = rowZ + 0.14 * (1 - Math.abs(x) / Math.max(span, 0.1));
        const s = body * fx.rand.range(0.9, 1.02);
        const cy = y + 0.14 + 0.64 * s;
        const bx = x + 0.39 * s;
        const by = cy + 0.54 * s;
        const start = (row === 0 ? i : 2 * n - 1 - i) * step;
        const reach = radius * fx.rand.range(0.91, 1.06) * Math.sqrt(fx.intensity);
        // Modular age carries the last reflection through the seam into the first exposure.
        const age = (u: number) => (u * fx.duration - start + fx.duration) % fx.duration;
        const open = (u: number) => calm
          ? 0.22 + 0.17 * Math.cos(2 * Math.PI * age(u) / fx.duration)
          : snap(age(u) / exposure);
        const glint = (u: number) => calm ? open(u) : echo(age(u) / (exposure + 0.22));
        fx.shape(shelfCamera, {
          name: 'cameras', pos: [x, cy, arcZ], facing: 'upright', size: s, color: 'primary', color2: 'secondary', color3: 'accent', close,
          p: { lens: fx.rand.range(0.84, 1.07), charge: open },
        });
        fx.shape(disc, {
          name: 'reflections', pos: [x + 0.12 * s, y + 0.13, arcZ + 0.08], facing: 'floor', size: [u => 1.4 * reflection * glint(u), u => 0.224 * glint(u)],
          color: 'accent', color2: 'core', p: { hole: -0.1, radius: 0.66, bloom: 0 }, glow: 0.7, close: shut,
        });
        fx.shape(shutterStar, {
          name: 'flashes', pos: [bx, by, arcZ + 0.28], facing: 'camera', size: u => reach * open(u), rot: fx.rand.range(-0.14, 0.14),
          color: 'core', color2: 'accent', color3: 'primary', glow: 0.9, close: shut,
        });
        fx.sound('hit', { at: start + 0.04, volume: 0.11, pitch: fx.rand.range(1.6, 1.95) });
      }
    }
  },
});
