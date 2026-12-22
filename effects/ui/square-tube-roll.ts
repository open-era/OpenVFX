import { defineEffect, ease } from '../../core/index.ts';
import { tiledRoll } from '../../shapes/square-tube-roll.ts';

const duration = 1.8;
const smooth = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));

function build(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0]) {
  const { size, rows, length, gap, pitch, rollTime, slant, trim } = fx.p as Record<
    'size' | 'rows' | 'length' | 'gap' | 'pitch' | 'rollTime' | 'slant' | 'trim', number>;
  const calm = fx.reduced;
  const scale = size * Math.sqrt(fx.intensity);
  const pattern = fx.rand.next() * 3;
  const angle = slant + (fx.rand.next() - 0.5) * 0.095;
  const n = Math.round(rows);
  const columns = Math.round(n * length / 0.84);
  const close = 0.2 + rollTime;
  const bend = (u: number) => smooth((duration * u - 0.2) / rollTime);
  const arc = (u: number) => Math.PI * (1 - (calm ? 0.21 : 0.975) * (1 - bend(u)));
  const radius = (u: number) => (0.84 + 0.32 * bend(u)) / arc(u);
  const depth = (u: number) => pitch * (0.25 + 0.75 * bend(u));
  const turn = (u: number) => calm ? 0 : 0.85 * smooth((u * duration - close + 0.1) / 0.49);
  const rot = (u: number) => angle * (calm ? 1 : 0.23 + 0.77 * bend(u));
  const show = (u: number) => scale * smooth(u / 0.105) * (1 - smooth((u - 0.735) / 0.215));

  // Separate the inner lining and outer tiles in depth as the sheet rolls so the mouth opens into a true 3D cylinder.
  const openDepth = (u: number) => 0.18 + 0.82 * bend(u);
  for (const [inside, slices] of [[1, [-0.14, -0.09, -0.04]], [0, [0.02, 0.06, 0.1]]] as const) {
    for (const dz of slices) {
      fx.shape(tiledRoll, {
        name: inside ? 'lining' : 'tiles', dur: duration, facing: 'upright',
        pos: u => [0, 0, dz * openDepth(u) * show(u)], size: show, rot,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { arc, radius, depth, length, rows: n, columns, gap, pattern, inside, turn },
      });
    }
  }

  // Trace the near edge of the sheet in 3D from a straight line to an ellipse bridging the front tiles and rear lining.
  fx.ribbon({ name: 'lip', dur: duration, color: ['secondary', 'accent', 'core', 'primary', 'secondary'],
    path: (s, u) => {
      const a = arc(u);
      const t = (2 * s - 1) * a + turn(u);
      const x = -length + depth(u) * radius(u) * (Math.cos(t) - (1 + Math.cos(a)) / 2);
      const y = radius(u) * Math.sin(t);
      const z = (-0.02 + 0.12 * Math.cos(t)) * openDepth(u);
      const c = Math.cos(rot(u)), d = Math.sin(rot(u));
      return [show(u) * (x * c - y * d), show(u) * (y * c + x * d), show(u) * z];
    },
    width: u => trim * show(u) * (0.45 + 0.55 * bend(u)), glow: 0.12,
    alpha: u => smooth(u / 0.105) * (1 - smooth((u - 0.74) / 0.15)),
  });
  fx.sound('hit', { at: close, volume: 0.23, pitch: 1.48 });
  fx.signal('rolled', close);
}

export default defineEffect({
  id: 'ui.square-tube-roll', title: 'Colored squares roll into a tube', category: 'ui',
  use: 'Play at the center of a puzzle board when its colored squares curl up into a hollow tube.',
  find: {
    en: ['colored squares rolling into tube', 'mosaic roll up', 'tile grid curls into cylinder', 'checkerboard tube', 'wrap a sheet of squares'],
    zh: ['彩色方块卷成筒', '方格卷起', '马赛克卷成圆筒', '彩色瓷砖卷曲'],
  },
  events: ['ui.confirm'], timing: 'once', duration, extent: 2.05, extentMax: 2.75,
  kind: 'peel', objects: [],
  params: {
    size: { default: 1.85, min: 1.2, max: 2.45, about: 'Scale of the tiled sheet in game units.' },
    rows: { default: 10, min: 7, max: 15, about: 'Number of square tiles around the circumference.' },
    length: { default: 0.59, min: 0.4, max: 0.68, about: 'Half the length of the tube along its axis.' },
    gap: { default: 0.045, min: 0.016, max: 0.12, about: 'Inset on each side of a square as a share of its pitch.' },
    pitch: { default: 0.59, min: 0.32, max: 0.73, about: 'How far the open end tips toward the viewer.' },
    rollTime: { default: 0.85, min: 0.54, max: 1.05, about: 'Seconds for the two edges of the grid to meet.' },
    slant: { default: 0.39, min: -0.58, max: 0.66, about: 'Angle of the finished tube in radians.' },
    trim: { default: 0.045, min: 0.018, max: 0.075, about: 'Thickness of the piping around the opening.' },
  },
  variants: {
    cuff: { about: 'A short, chunky cuff of large squares snaps closed.', params: { rows: 7, length: 0.4, pitch: 0.73, rollTime: 0.57, trim: 0.048 } },
    porcelain: { about: 'Fine blue ceramic squares curl slowly into a long tube.', colors: ['#40bff0', '#2955ad', '#f1faf9'], params: { rows: 14, length: 0.68, gap: 0.026, rollTime: 1.04, slant: -0.48 } },
    confetti: { about: 'Widely spaced candy squares roll up at a steep angle.', colors: ['#ff478b', '#7161ff', '#ffcd45'], params: { rows: 9, gap: 0.11, slant: 0.65, pitch: 0.42 } },
    noodle: { about: 'Pale cream dough squares curl slowly and loosely into a soft, open tube.', colors: ['#f4d68f', '#e8b35e', '#fff4cf'], params: { rows: 7, length: 0.46, gap: 0.018, pitch: 0.7, rollTime: 1.03, slant: 0.16, trim: 0.075 } },
  },
  build, reduced: build,
});
