import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { tapSheet } from '../../shapes/paper-stack-tap.ts';

const unit = (x: number) => Math.max(0, Math.min(1, x));

function stack(fx: Fx, calm: boolean) {
  const { count, spread, depth, fold, gleam, tempo, width, bend } = fx.p as Record<'count' | 'spread' | 'depth' | 'fold' | 'gleam' | 'tempo' | 'width' | 'bend', number>;
  const n = Math.round(count);
  const scale = Math.sqrt(fx.intensity);
  const step = tempo / (n - 1);
  const hand = fx.rand.sign();
  const reach = calm ? 0.18 : 1;
  const finish = fx.duration - 0.09;
  const close = (t: number) => ease.inOut(unit((finish - t) / 0.32));

  for (let i = 0; i < n; i++) {
    const side = (i % 2 ? hand : -hand);
    const at = i * step;
    const dur = finish - at;
    const tap = at + 0.32;
    const dx = side * spread * reach * fx.rand.range(0.76, 1);
    const turn = side * fx.rand.range(0.15, 0.32) * reach;
    const level = (i - (n - 1) * 0.5) * depth;
    const offset = level * 0.38 * width / 1.15;
    const approach = (u: number) => 1 - ease.inOut(unit(u * dur / 0.32));
    const bounce = (u: number) => {
      const a = unit((u * dur - 0.32) / 0.16);
      return calm ? 0 : Math.sin(Math.PI * a) * (1 - a);
    };
    const zoom = (u: number) => scale * close(at + u * dur) * ease.out(unit(u * dur / 0.14));
    const name = i === n - 1 ? 'cover' : 'pages';
    const tinted = fx.recoloured(name);
    const stock = (['primary', 'secondary', 'accent'] as const)[(n - 1 - i) % 3]!;
    const print = stock === 'secondary' ? 'primary' : 'secondary';
    const trim = stock === 'accent' ? 'primary' : 'accent';
    fx.shape(tapSheet, {
      name, at, dur,
      pos: u => [zoom(u) * (dx * (approach(u) - 0.13*bounce(u)) + offset),
        zoom(u) * (level + reach * 0.61*approach(u) + 0.12*bounce(u))],
      size: [u => width * zoom(u), u => 1.15 * zoom(u)],
      rot: u => turn * (approach(u) - 0.19*bounce(u)),
      color: tinted ? stock : 'core', color2: tinted ? print : 'secondary',
      color3: tinted ? trim : i % 2 === 0 ? 'accent' : 'primary', glow: 0,
      p: {
        fold, gleam, print: 1,
        curl: u => bend * reach * (approach(u) - 0.54*bounce(u)),
        shine: u => unit((dur*u - 0.24) / 0.36),
      },
    });
    // Paired short pen strokes kick out from the two edges on contact.
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 2; j++) {
        fx.ribbon({
          name: 'tapMarks', at: tap, dur: 0.2, segments: 4,
          path: (s, u) => {
            const r = (0.06 + 0.14*ease.out(u) + s*(j ? 0.19 : 0.3)) * (calm ? 0.5 : 1);
            return [scale * (offset + sign * (width*0.76 + r)),
              scale * (level - 0.35 + j*0.12 + r*(j ? 0.48 : -0.44))];
          },
          width: u => scale * 0.115 * Math.sin(Math.PI*u), taper: s => 1 - 0.65*s,
          color: ['primary', 'accent'], glow: 0.12,
        });
      }
    }
    fx.sound('hit', { at: tap, volume: i === n - 1 ? 0.24 : 0.15, pitch: 1.38 + 0.08*i });
  }
}

export default defineEffect({
  id: 'ui.paper-stack-tap',
  title: 'Paper sheets tapping into a stack',
  category: 'ui',
  use: 'Play at the centre of a document tray when a batch of pages is filed or a report is complete.',
  find: {
    en: ['paper sheets tapping into stack', 'pages sliding into alignment', 'tidy document pile', 'filing paperwork'],
    zh: ['纸张拍齐成叠', '文件叠放', '纸页归档', '整理一摞纸'],
  },
  events: ['ui.confirm'], timing: 'once', duration: 1.68,
  extent: 2.04, extentMax: 2.6, kind: 'jolt', objects: ['pages', 'cover'],
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Number of sheets tapped into place.' },
    spread: { default: 0.85, min: 0.36, max: 1.2, about: 'Sideways travel of the alternating sheets.' },
    depth: { default: 0.13, min: 0.08, max: 0.19, about: 'Separation of the visible cut edges.' },
    fold: { default: 0.29, min: 0.17, max: 0.41, about: 'Size of the folded corner on each page.' },
    gleam: { default: 0.55, min: 0.15, max: 1.4, about: 'Width and reach of the moving edge reflection.' },
    tempo: { default: 0.67, min: 0.48, max: 0.84, about: 'Seconds between the first and last taps.' },
    width: { default: 1.36, min: 1.07, max: 1.62, about: 'Width of the paper relative to its length.' },
    bend: { default: 0.21, min: 0.06, max: 0.35, about: 'Lift at the loose corners before each tap.' },
  },
  variants: {
    edgeHighlights: {
      about: 'Thick gold highlights travel along the edges as ivory sheets stack up.',
      colors: ['#fff7d7', '#334878', '#f5a429'],
      params: { gleam: 1.4, depth: 0.18, count: 5, spread: 0.5, tempo: 0.82 },
    },
    rush: {
      about: 'A quick flurry of six thin sheets for a busy inbox.',
      speed: 1.3, params: { count: 6, spread: 1.13, depth: 0.09, fold: 0.18, bend: 0.32 },
    },
    receipts: {
      about: 'Three narrow mint slips settle quietly after a purchase.',
      colors: ['#d4fff1', '#184962', '#22ac90'],
      params: { width: 1.07, count: 3, spread: 0.4, fold: 0.2 }, parts: { tapMarks: { off: true } },
    },
    bambooStrips: {
      about: 'Six narrow bamboo-green strips slide in from both sides and tap into an even stack.',
      colors: ['#e3f0b4', '#2f5d34', '#c9a24b'],
      stretch: [0.5, 1.1],
      params: { width: 1.07, count: 6, spread: 1.08, depth: 0.11, fold: 0.17, gleam: 0.42, tempo: 0.84, bend: 0.16 },
      parts: { tapMarks: { off: true } },
    },
  },
  build(fx) { stack(fx, false); },
  reduced(fx) { stack(fx, true); },
});
