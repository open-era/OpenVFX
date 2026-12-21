import { defineEffect } from '../../core/index.ts';
import { dataCell, packetSocket } from '../../shapes/packet-gap-fill.ts';

function glide(t: number) {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'tech.packet-gap-fill',
  title: 'Glowing packets sliding into gaps',
  category: 'tech',
  use: 'Center on a data buffer when missing packets arrive one after another and complete the row.',
  find: {
    en: ['glowing packets sliding into gaps', 'data blocks slot into empty spaces', 'fill missing packet slots', 'buffer repair'],
    zh: ['发光数据包滑入空隙', '数据块依次填补空位', '补齐缺失的数据包', '修复缓存'],
  },
  events: ['ui.confirm', 'ui.ready'],
  timing: 'once', duration: 1.8, extent: 3.25, extentMax: 4.95,
  kind: 'hud', objects: ['buffer', 'sockets'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of empty slots to fill, rounded to a whole number.' },
    pitch: { default: 0.86, min: 0.7, max: 1.02, about: 'Distance between the centers of neighboring slots.' },
    size: { default: 0.59, min: 0.44, max: 0.65, about: 'Packet half-size including the halo, as a share of the slot pitch.' },
    travel: { default: 2, min: 1.15, max: 2.6, about: 'Distance the packets slide to reach the buffer.' },
    slide: { default: 0.32, min: 0.22, max: 0.36, about: 'Fraction of the play each packet spends sliding.' },
    stagger: { default: 0.26, min: 0.08, max: 0.3, about: 'Delay between the first and last departures as a fraction of the play.' },
    bevel: { default: 0.2, min: 0.07, max: 0.37, about: 'Depth of the diagonal cut across each packet corner.' },
    wake: { default: 0.18, min: 0.08, max: 0.28, about: 'Width of the tapered light streak behind each packet.' },
  },
  variants: {
    quickPair: { about: 'Two close gaps fill almost together for a quick confirmation.', speed: 1.3, params: { count: 2, stagger: 0.08, travel: 1.25, size: 0.64 } },
    rebuild: { about: 'Four small packets take turns rebuilding a long damaged buffer.', params: { count: 4, pitch: 0.94, size: 0.49, slide: 0.24, stagger: 0.3 }, hue: 84 },
    uplink: { about: 'Broad light trails track a slow transfer into a compact buffer.', params: { pitch: 0.72, wake: 0.27, travel: 2.55, slide: 0.36, bevel: 0.35 }, speed: 0.85 },
  },
  build(fx) {
    const { count, pitch, size, travel, slide, stagger, bevel, wake } = fx.p as Record<
      'count' | 'pitch' | 'size' | 'travel' | 'slide' | 'stagger' | 'bevel' | 'wake', number>;
    const gaps = Math.round(count);
    const r = size * pitch;
    const calm = fx.reduced;
    const power = Math.sqrt(fx.intensity);
    const side = fx.rand.next() < 0.5 ? 1 : -1;
    // Split the shrink between the face and its bounds so the halo has room at small sizes.
    const envelope = (u: number) => Math.sqrt(glide(u / 0.09) * glide((0.98 - u) / 0.16));
    for (let i = 0; i <= gaps; i++) {
      const x = (2 * i - gaps) * pitch;
      fx.shape(dataCell, {
        name: 'buffer', pos: [x, 0], size: u => r * envelope(u),
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.1,
        p: { code: fx.rand.next(), charge: 0.18, bevel, span: envelope },
      });
    }
    const slots = Array.from({ length: gaps }, (_, i) => {
      const x = (2 * i + 1 - gaps) * pitch;
      const start = 0.09 + stagger * i / (gaps - 1);
      const dock = start + slide;
      const distance = side * (i % 2 ? -1 : 1) * travel * fx.rand.range(0.87, 1) * (calm ? 0.34 : 1);
      const y = (u: number) => distance * (1 - glide((u - start) / slide));
      const lock = (u: number) => glide((u - dock + 0.06) / 0.06) * glide((dock + 0.12 - u) / 0.12);
      return { x, start, dock, y, lock, code: fx.rand.next() };
    });
    if (!calm) {
      for (const { x, start, y } of slots) {
        fx.ribbon({
          name: 'wake', at: start * fx.duration, dur: slide * fx.duration,
          segments: 8, color: ['secondary', 'primary', 'accent'], glow: 0.82,
          path: (s, u) => [x, y(start + slide * (u - (1 - s) * 0.55))],
          width: u => wake * power * glide(u / 0.35) * glide((1 - u) / 0.33),
          taper: s => s * (2 - s),
        });
      }
    }
    for (const [i, { x, start, dock, y, lock, code }] of slots.entries()) {
      const guideEnd = dock + 0.12;
      fx.shape(packetSocket, {
        name: 'sockets', pos: [x, 0], dur: guideEnd * fx.duration,
        size: u => 1.35 * r * (1 + (calm ? 0 : 0.23) * lock(u * guideEnd)),
        color: 'secondary', color2: 'accent', glow: 0.32,
        p: {
          span: u => glide(u * guideEnd / 0.09) * glide((1 - u) * guideEnd / 0.09),
          gauge: u => 0.17 + 0.05 * lock(u * guideEnd),
          reach: u => 0.23 + 0.24 * glide((u * guideEnd - dock + 0.04) / 0.09),
        },
      });
      const packetSpan = (u: number) => envelope(u) * Math.sqrt(glide((u - start + 0.085) / 0.105));
      fx.shape(dataCell, {
        name: 'packets', pos: u => [x, y(u)],
        size: u => r * packetSpan(u) * (1 + (calm ? 0 : 0.1) * lock(u)),
        color: 'accent', color2: 'primary', color3: 'core', glow: 0.58,
        p: { code, charge: u => power * (0.82 + 0.5 * lock(u)), bevel, span: packetSpan },
      });
      fx.sound('hit', { at: dock * fx.duration, pitch: 1.35 + i * 0.13, volume: 0.18 });
    }
  },
});
