import { defineEffect, type Fx } from '../../core/index.ts';

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function build(fx: Fx) {
  const { rows, columns, span, height, gap, radius, scatter, flight, tail } = fx.p as
    Record<'rows' | 'columns' | 'span' | 'height' | 'gap' | 'radius' | 'scatter' | 'flight' | 'tail', number>;
  const calm = fx.reduced;
  const nr = Math.round(rows);
  const nc = Math.round(columns);
  const k = Math.sqrt(fx.intensity);
  const spacing = Math.min(gap, span / (nc - 1));
  const weight = Math.min(radius * k, spacing * 0.31);

  // The longest flight leaves first. Each rank finishes with a left-to-right glint.
  for (let row = 0; row < nr; row++) {
    const rank = row / (nr - 1);
    const y = height - gap * row;
    const tint = row % 3 === 0 ? 'accent' : row % 3 === 1 ? 'primary' : 'secondary';
    const lock = flight + 0.23 * rank;
    fx.sound('hit', { at: lock + 0.045, pitch: 1.35 + 0.22 * row, volume: 0.14 });
    for (let col = 0; col < nc; col++) {
      const f = col / (nc - 1);
      const x = span * (f - 0.5);
      const start = 0.17 * rank + fx.rand.range(0, 0.14);
      const land = lock + f * 0.11;
      const end = 1.52 + 0.1 * rank + 0.07 * f;
      const dur = end - start;
      const travel = (land - start) / dur;
      const dx = fx.rand.range(-scatter, scatter);
      const dz = fx.rand.range(-scatter, scatter) * 1.15;
      const bend = fx.rand.range(-0.42, 0.42) * scatter;
      const zbend = fx.rand.range(-0.48, 0.48) * scatter;
      // Stepped rows wrap into a gentle 3D arc; 2D hosts ignore z and keep the exact flat grid.
      const zTarget = (rank - 0.5) * 0.55 + (Math.cos((f - 0.5) * Math.PI) - 0.5) * 0.85;
      const lift = calm ? gap * 0.22 : y + fx.rand.range(-0.12, 0.18);
      const r = weight * fx.rand.range(0.86, 1.1);
      const envelope = (u: number) => smooth(u * dur / 0.105) * smooth((1 - u) * dur / 0.245);
      const gleam = (u: number) => Math.max(0, 1 - Math.abs((u - travel) * dur - 0.035) / 0.16);
      const reach = (u: number) => envelope(u) * Math.min(spacing * 0.335, r * (1 + (calm ? 0.1 : 0.48) * gleam(u)));
      const px = (u: number) => {
        const t = Math.min(1, u / travel);
        return calm ? x : x + dx * (1 - smooth(t)) + 4 * bend * t * (1 - t);
      };
      const py = (u: number) => y - lift * (1 - smooth(u / travel));
      const pz = (u: number) => {
        const t = Math.min(1, u / travel);
        return calm ? zTarget : zTarget + dz * (1 - smooth(t)) + 4 * zbend * t * (1 - t);
      };
      const timing = { at: start, dur };

      // Sample the same path a little earlier for the wake so even a bent tail meets its tip.
      fx.ribbon({ ...timing, name: 'tails', segments: 4,
        path(s, u) {
          const v = Math.max(0, u - (1 - s) * tail / dur);
          return [px(v), py(v), pz(v)];
        },
        width: u => r * (1.04 + 0.24 * fx.look.solid) * envelope(u) * smooth((travel - u) * dur / 0.1),
        taper: s => Math.sqrt(s), color: ['secondary', 'primary', 'accent'], glow: 0.72,
      });
      fx.ribbon({ ...timing, name: 'sparks', segments: 4,
        path: (s, u) => [px(u), py(u) + (2 * s - 1) * reach(u) * 1.28, pz(u)],
        width: u => reach(u) * 1.36, taper: s => 1 - Math.abs(2 * s - 1),
        color: [tint, tint, 'core', tint, tint], glow: 0.84,
      });
      fx.ribbon({ ...timing, name: 'glints', segments: 4,
        path: (s, u) => [px(u) + (2 * s - 1) * reach(u) * (0.54 + 0.84 * smooth(u / travel)), py(u), pz(u) + 0.01],
        width: u => reach(u) * 0.86, taper: s => (1 - Math.abs(2 * s - 1)) ** 1.25,
        color: [tint, 'core', tint], glow: 1,
      });
    }
  }
}

export default defineEffect({
  id: 'light.rising-spark-rows', title: 'Rising spark rows', category: 'light',
  use: 'Place at the base of a rank-up display to send scattered sparks up into neat rows of stars.',
  find: {
    en: ['rising sparks aligning in rows', 'sparks rise into a grid', 'rows of twinkling stars', 'lights forming ranks'],
    zh: ['火花升起排列成行', '星火上升成阵', '成排闪烁的星光'],
  },
  events: ['levelup', 'reward.big'], timing: 'once', duration: 1.8, elemental: true,
  extent: 2.36, center: [0, 1.38], extentMax: 3.16, kind: 'glints', objects: [],
  params: {
    rows: { default: 3, min: 2, max: 4, about: 'Number of horizontal ranks to assemble.' },
    columns: { default: 7, min: 4, max: 9, about: 'Sparks in each rank.' },
    span: { default: 3.6, min: 2.7, max: 4.5, about: 'Distance between the two outside sparks.' },
    height: { default: 2.85, min: 2.45, max: 3.6, about: 'Height of the first row above the source.' },
    gap: { default: 0.56, min: 0.42, max: 0.68, about: 'Vertical separation between rows.' },
    radius: { default: 0.135, min: 0.085, max: 0.18, about: 'Size of each star before the settling glint.' },
    scatter: { default: 0.47, min: 0.16, max: 0.76, about: 'How far sparks start to either side of their final column.' },
    flight: { default: 0.79, min: 0.6, max: 0.98, about: 'Seconds until the top row begins to lock in place.' },
    tail: { default: 0.145, min: 0.06, max: 0.24, about: 'Seconds of flight traced behind each spark.' },
  },
  variants: {
    doubleGold: { about: 'Two ranks of large gold sparks for a promotion.', colors: ['#ffb537', '#ec6422', '#ffdf72'], params: { rows: 2, columns: 5, radius: 0.18, gap: 0.66 } },
    starCurtain: { about: 'Four broad rows climb slowly on long blue tails.', colors: ['#4deaff', '#7060ff', '#9affed'], params: { rows: 4, columns: 9, span: 4.4, flight: 0.97, tail: 0.23, height: 3.5 } },
    quickStep: { about: 'A compact, fast formation of short glints for a small reward.', speed: 1.32, colors: ['#17d3b0', '#1571c9', '#ff4682'], params: { columns: 6, span: 2.85, radius: 0.17, flight: 0.61, scatter: 0.2, tail: 0.08 } },
  },
  build, reduced: build,
});
