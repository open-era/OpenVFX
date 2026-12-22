import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { settlingPixels } from '../../shapes/settling-pixels.ts';

type Controls = 'rows' | 'columns' | 'pitch' | 'gap' | 'travel' | 'rate' | 'stagger' | 'tabs';

export default defineEffect({
  id: 'ui.blinking-pixel-rows',
  title: 'Blinking pixel rows settling',
  category: 'ui',
  use: 'Center on a puzzle grid when blinking rows slide into alignment and hold steady to confirm a match.',
  find: {
    en: ['blinking pixel rows settling', 'flashing blocks lock into rows', 'pixel grid snaps into place', 'blinking tiles turn solid', 'staggered row alignment'],
    zh: ['像素行闪烁后稳定', '方块逐行对齐', '闪烁像素归位', '拼图行锁定'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 2.2, extent: 2.95, extentMax: 4.6,
  kind: 'lamprow', objects: [],
  params: {
    rows: { default: 4, min: 2, max: 6, about: 'Number of rows locking in from bottom to top.' },
    columns: { default: 9, min: 6, max: 12, about: 'Number of square pixels across each row.' },
    pitch: { default: 0.5, min: 0.34, max: 0.62, about: 'Distance between pixel centers in game units.' },
    gap: { default: 0.16, min: 0.09, max: 0.36, about: 'Fraction of each cell left open between pixels.' },
    travel: { default: 0.92, min: 0.32, max: 1.3, about: 'Sideways offset of the loose rows in cell widths.' },
    rate: { default: 2.25, min: 1.3, max: 2.8, about: 'Blinks per second before a pixel settles.' },
    stagger: { default: 0.53, min: 0.24, max: 0.76, about: 'Seconds between the first and last rows locking.' },
    tabs: { default: 0.52, min: 0.3, max: 0.72, about: 'Length of the locking tabs in cell widths.' },
  },
  variants: {
    pair: { about: 'Two short rows snap together for a quick match.', speed: 1.28, params: { rows: 2, columns: 6, pitch: 0.56, stagger: 0.24 } },
    terminal: { about: 'A dense green readout resolves one line at a time.', colors: ['#50efa0', '#107669', '#bdff7a'], params: { rows: 6, columns: 12, pitch: 0.39, travel: 0.38, gap: 0.26, stagger: 0.75 } },
    chunky: { about: 'Large amber blocks travel a full cell before locking in a square stack.', colors: ['#ffa326', '#c34b28', '#ffe785'], params: { rows: 6, columns: 6, pitch: 0.62, travel: 1.24, gap: 0.11, rate: 1.6 } },
    packing: { about: 'Chunky packing cubes in blue and aqua slide in tight and snap flush into neat rows.', colors: ['#4a9fe8', '#24508f', '#7be0e8'], speed: 0.85, parts: { tabs: { off: true } }, params: { rows: 4, columns: 6, pitch: 0.62, gap: 0.09, travel: 1.3, rate: 1.35, stagger: 0.5 } },
  },
  build(fx) {
    const { rows, columns, pitch, gap, travel, rate, stagger, tabs } = fx.p as Record<Controls, number>;
    const count = Math.round(rows), across = Math.round(columns);
    const step = pitch * (0.76 + 0.24 * Math.sqrt(fx.intensity));
    const half = step * across / 2;
    const calm = fx.reduced;
    const life = fx.duration;
    const open = keys([0, 0.46], [0.065, 1], [0.81, 1], [0.955, 0]);
    const first = 0.64;
    const planeZ = 0;
    const tabData: { at: number; y: number; click: (u: number) => number }[] = [];
    for (let row = 0; row < count; row++) {
      const at = first + stagger * row / (count - 1);
      const side = row % 2 ? -1 : 1;
      const y = (row - (count - 1) / 2) * step;
      const offset = fx.rand.range(0.82, 1) * travel * step * side;
      const seed = fx.rand.range(1, 80);
      const phase = fx.rand.next();
      const seat = (u: number) => clamp01((u * life - at + 0.39) / 0.39);
      const x = (u: number) => calm ? 0 : offset * (1 - ease.outBack(seat(u)));
      const z = (u: number) => calm ? 0 : side * 0.56 * (1 - ease.outBack(seat(u)));
      const face = row % 3 === 1 ? 'accent' : row % 3 === 2 ? 'secondary' : 'primary';
      const shade = row % 3 === 2 ? 'primary' : 'secondary';
      const pRow = { columns: across, gap, seed, phase: (u: number) => phase + rate * Math.min(at, u * life),
        blink: (u: number) => calm ? 0 : 1 - ease.smooth(seat(u)) };
      // Recessed backing row gives every blinking square cube thickness in 3D. Its squares are a little smaller than
      // the front ones, so in 2D they sit wholly under the front squares' opaque cores and change no pixel.
      fx.shape(settlingPixels, {
        name: 'pixels', pos: (u): Vec3 => [x(u), y, planeZ + z(u) - 0.16 * step], facing: 'upright',
        size: [half + step / 2, u => step * open(u)],
        color: shade, color2: shade, color3: 'primary', glow: 0,
        p: { ...pRow, gap: 1 - 0.8 * (1 - gap) },
      });
      fx.shape(settlingPixels, {
        name: 'pixels', pos: (u): Vec3 => [x(u), y, planeZ + z(u)], facing: 'upright',
        size: [half + step / 2, u => step * open(u)],
        color: face, color2: shade, color3: 'core', glow: 0.12,
        p: pRow,
      });
      // The glint only crosses a seated row. No pixel is removed as the front passes.
      fx.shape(settlingPixels, {
        name: 'glint', at, dur: 0.31, pos: [0, y, planeZ + 0.045], facing: 'upright', size: [half + step / 2, step],
        color: calm ? 'accent' : 'core', glow: calm ? 0 : 0.4,
        p: { columns: across, gap, blink: 0, shine: calm ? 2 : 1,
          front: calm ? u => Math.sin(Math.PI * u) : u => (across + 3) * (side > 0 ? u : 1 - u) - 1.5 },
      });
      const click = keys([0, 0], [(at - 0.14) / life, 0], [at / life, calm ? 1 : 1.28], [(at + 0.12) / life, 1], [0.81, 1], [0.955, 0]);
      tabData.push({ at, y, click });
    }
    // Emit all locking tabs together so they batch into a single ribbon item with 3D wedge depth.
    for (const { y, click } of tabData) {
      for (const end of [-1, 1]) {
        fx.ribbon({
          name: 'tabs', segments: 2, color: ['accent', 'core'], glow: 0.23,
          alpha: u => Math.min(1, click(u)),
          path: (s, u) => [end * (half + step * (0.13 + s * tabs * click(u))), y, planeZ + 0.04 - 0.22 * s * click(u)],
          width: u => step * 0.46 * click(u), taper: s => 0.28 + 1.1 * s,
        });
      }
    }
    fx.signal('settled', first + stagger);
    fx.sound('hit', { at: first + stagger, pitch: 1.65, volume: 0.22 });
  },
});
