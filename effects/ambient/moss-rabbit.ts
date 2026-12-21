import { defineEffect, keys } from '../../core/index.ts';
import { mossRabbit, earDew } from '../../shapes/moss-rabbit.ts';

export default defineEffect({
  id: 'ambient.moss-rabbit',
  title: 'Moss rabbit with dripping ears',
  category: 'ambient',
  use: 'Place at the centre of a damp forest hollow when a light tap reveals a moss rabbit shedding dew from both ears.',
  find: {
    en: ['moss rabbit with dripping ears', 'wet moss bunny', 'dew falling from rabbit ears', 'rain soaked woodland hare', 'mossy forest spirit'],
    zh: ['耳朵滴水的苔藓兔', '湿漉漉的青苔小兔', '兔耳上的露珠', '森林水兔精灵'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 3.6,
  extent: 2.1, extentMax: 2.55,
  kind: 'figure', objects: ['rabbit'],
  params: {
    radius: { default: 2, min: 1.55, max: 2.4, about: 'Size of the seated rabbit and the droplets it carries.' },
    spread: { default: 0.41, min: 0.32, max: 0.57, about: 'How far each ear leans out from its root.' },
    height: { default: 0.68, min: 0.54, max: 0.8, about: 'Length of the long moss ears relative to the rabbit.' },
    width: { default: 0.16, min: 0.125, max: 0.21, about: 'Breadth of the ears at their middle.' },
    tufts: { default: 1.1, min: 0.35, max: 1.7, about: 'Depth of the little cushions of moss around the silhouette.' },
    count: { default: 2, min: 1, max: 3, about: 'Number of beads each ear sheds in succession.' },
    bead: { default: 0.076, min: 0.04, max: 0.092, about: 'Radius of a ripe dewdrop relative to the rabbit.' },
    gather: { default: 0.52, min: 0.32, max: 0.65, about: 'Seconds for a bead to swell and pull free.' },
  },
  variants: {
    rainstorm: { about: 'A broad fern-green hare sheds a quick succession of heavy blue drops.', colors: ['#64b746', '#173e36', '#57cffa', '#e4ffaf'], params: { count: 3, bead: 0.074, spread: 0.56, gather: 0.33 }, speed: 1.15 },
    frost: { about: 'Tall silver ears hold a single slow bead of icy meltwater apiece.', colors: ['#9bd5d4', '#334079', '#78bfff', '#f3fff9'], params: { count: 1, gather: 0.65, height: 0.8, width: 0.13 }, speed: 0.76 },
    cloverKit: { about: 'A small, shaggy clover rabbit with short ears and tiny drops for a garden path.', colors: ['#90cf3c', '#315521', '#ffbc5b', '#fff8ad'], scale: 0.72, params: { tufts: 1.7, height: 0.54, width: 0.2, bead: 0.04 } },
  },
  build(fx) {
    const { radius, spread, height, width, tufts, count, bead, gather } = fx.p as Record<
      'radius' | 'spread' | 'height' | 'width' | 'tufts' | 'count' | 'bead' | 'gather', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const move = fx.reduced ? 0.18 : 1;
    const phase = fx.rand.next() * Math.PI * 2;
    const show = keys([0, 0], [0.055, 0.93], [0.085, 1], [0.82, 1], [0.88, 0.95], [0.96, 0]);
    fx.shape(mossRabbit, {
      name: 'rabbit', size: u => size * show(u), glow: 0,
      color: fx.recoloured('rabbit') ? 'primary' : 'good', color2: 'secondary',
      color3: fx.recoloured('rabbit') ? 'accent' : 'core',
      p: {
        spread, height, width, tufts, seed: fx.rand.next(),
        blink: keys([0, 1], [0.36, 1], [0.38, 0], [0.4, 1], [0.696, 1], [0.71, 0], [0.73, 1]),
        sniff: u => move * 0.009 * Math.sin(52 * u + phase),
        breath: u => move * 0.014 * Math.sin(11 * u + phase),
      },
    });
    const n = Math.round(count);
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        // Sample the downhill edge of the same elliptical leaf the silhouette uses.
        const t = fx.rand.range(0.62, 0.75);
        const x = side * size * (0.16 + t * spread + width * Math.sqrt(1 - (2 * t - 1) ** 2) - 0.014);
        const y = size * (0.12 + height * (side < 0 ? 0.94 : 1) * t);
        const r = bead * size * fx.rand.range(0.85, 1.06);
        const at = 0.31 + (side > 0 ? 0.25 : 0) + i * (1.35 / Math.max(1, n - 1)) + fx.rand.range(0, 0.045);
        const pull = keys([0, 0], [0.58, 0.16], [0.86, 0.48], [1, 1]);
        const grow = keys([0, 0], [0.53, 0.81], [1, 1]);
        fx.shape(earDew, {
          name: 'beads', at, dur: gather, size: u => 2.32 * r * grow(u),
          pos: u => [x, y - r * grow(u)], glow: 0.08,
          color: 'accent', color2: 'secondary', color3: 'core', p: { pull },
        });
        fx.sprites({
          name: 'drops', at: at + gather, count: 1, sprite: 'drop', life: 0.77,
          from: { shape: 'point', at: [x, y - 1.9 * r] }, gravity: size * 4.35,
          speed: 0, size: 1.55 * r / fx.look.chunk, aspect: 1.24, rot: -Math.PI / 2,
          sizeOver: keys([0, 1], [0.62, 1.03], [0.86, 0.78], [1, 0]),
          color: ['accent', 'accent', 'primary'], glow: 0.14,
        });
        fx.sound('drip', { at: at + gather, volume: 0.23, pitch: side > 0 ? 1.13 : 0.94 });
      }
    }
  },
});
