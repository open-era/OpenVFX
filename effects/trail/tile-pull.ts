import { defineEffect } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { pullTile } from '../../shapes/pull-tile.ts';

const duration = 0.92;
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

type Brush = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
function build(fx: Brush) {
  const { distance, size, bow, width, spread, count, lag, inset } = fx.p as Record<
    'distance' | 'size' | 'bow' | 'width' | 'spread' | 'count' | 'lag' | 'inset', number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const weight = Math.sqrt(fx.intensity);
  const run = distance * (calm ? 0.53 : 1);
  const height = bow * (calm ? 0.2 : 0.86 + fx.rand.next() * 0.28);
  const tilt = calm ? 0 : 0.11 + 0.15 * fx.rand.next();
  const tile = size * weight;
  const stroke = width * weight;
  const strands = Math.max(2, Math.round(count * Math.min(1.35, weight)));
  const path = (t: number, offset = 0): [number, number] => [run * (t - 1), height * Math.sin(Math.PI * t) + offset];
  const guide = (u: number) => calm ? 1 : smooth(u / 0.61);
  const follow = (u: number) => calm ? 0.55 + 0.45 * smooth(u / 0.82) : smooth((u - lag) / (0.78 - lag));
  const show = (u: number) => smooth(u / (calm ? 0.22 : 0.095)) * (1 - smooth((u - 0.76) / 0.17));
  const edge = (u: number) => 0.76 * tile * show(u) / run;
  const front = (u: number) => Math.min(guide(u), follow(u) + edge(u));
  const tension = (u: number) => smooth((guide(u) - front(u)) * run / (0.57 * tile));
  const wake = (u: number) => smooth((u - 0.52) / 0.4);
  const back = (u: number) => Math.max(0, follow(u) - edge(u));
  const tail = (u: number) => Math.min(back(u), wake(u));
  const trace = (u: number) => show(u) * smooth((back(u) - tail(u)) / 0.14);

  // The guide runs ahead first. Its last stretch of thread winds into the tile as it catches up.
  fx.ribbon({
    name: 'thread', dur: duration, color: ['accent', 'primary', 'core'], glow: 0.24,
    path: (s, u) => path(front(u) + (guide(u) - front(u)) * s),
    width: u => stroke * show(u) * tension(u), taper: s => 0.48 + 0.52 * s,
    alpha: u => (flat ? 0.95 : 0.55) * show(u) * tension(u),
  });
  for (let i = 0; i < strands; i++) {
    const lane = 2 * i / (strands - 1) - 1;
    const trim = 0.06 + 0.28 * fx.rand.next();
    const bend = (fx.rand.next() - 0.5) * 0.16;
    const role = i % 3 === 0 ? 'secondary' : i % 3 === 1 ? 'accent' : 'primary';
    fx.ribbon({
      name: 'wake', dur: duration, color: [role, 'primary', role], glow: 0.16,
      path: (s, u) => {
        const t = tail(u) + (back(u) - tail(u)) * (trim + (1 - trim) * s);
        const fan = spread + (Math.min(spread, 0.48 * tile) - spread) * smooth((s - 0.52) / 0.48);
        const [x, y] = path(t, fan * (lane * (0.45 + 0.55 * s) + bend * Math.sin(Math.PI * s)) * trace(u));
        const seat = smooth((s - 0.65) / 0.35);
        return [x, y + seat * (path(follow(u))[1] - path(back(u))[1])];
      },
      width: u => stroke * trace(u) * (flat ? 0.8 : 1.17), taper: s => Math.sqrt(s),
      alpha: u => (flat ? 0.95 : 0.43) * trace(u),
    });
  }
  fx.shape(burst, {
    name: 'guide', dur: duration, pos: u => path(guide(u)), color: 'accent', color2: 'core', glow: 0.6,
    size: u => (0.12 * weight + stroke) * show(u) * tension(u),
    p: { spikes: 4, inner: 0.3, sharp: 2, jitter: 0 },
  });
  fx.shape(pullTile, {
    name: 'tile', dur: duration, pos: u => path(follow(u)), rot: u => -tilt * Math.sin(Math.PI * follow(u)),
    size: u => tile * show(u), color: 'primary', color2: 'secondary', color3: 'accent', p: { inset },
  });
  fx.sound('whoosh', { at: 0.06, volume: 0.22 });
  fx.sound('hit', { at: 0.78 * duration, volume: 0.12 });
}

export default defineEffect({
  id: 'trail.tile-pull', title: 'Faint tile pull trail', category: 'trail',
  use: 'Play at the destination of a puzzle move to pull a tile in from the left along a faint coloured trail.',
  find: {
    en: ['faint colored trail pulling tile', 'tile drag trail', 'puzzle piece pulled by a thread', 'sliding square with a soft wake'],
    zh: ['微弱彩色拖尾牵引方块', '拼图方块拖动轨迹', '光丝拉动棋子', '滑块淡彩尾迹'],
  },
  events: ['ui.select'], kind: 'trail', objects: ['tile'], elemental: true,
  timing: 'once', duration, center: [-1.6, 0], extent: 2.24, extentMax: 3.42,
  params: {
    distance: { default: 3.2, min: 2.3, max: 4.2, about: 'Distance between the starting cell and the destination.' },
    size: { default: 0.52, min: 0.37, max: 0.73, about: 'Half-size of the moving tile in units.' },
    bow: { default: 0.34, min: -0.56, max: 0.82, about: 'Signed height of the arc between cells.' },
    width: { default: 0.105, min: 0.065, max: 0.16, about: 'Thickness of the lead thread and trailing strokes.' },
    spread: { default: 0.24, min: 0.13, max: 0.36, about: 'Half-spacing of the outer strands behind the tile.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of coloured strands that the tile leaves behind.' },
    lag: { default: 0.19, min: 0.08, max: 0.33, about: 'Fraction of the play before the guide pulls the tile loose.' },
    inset: { default: 0.43, min: 0.26, max: 0.6, about: 'Size of the diamond inlay relative to the tile.' },
  },
  variants: {
    quickSlide: { about: 'Two straight threads tug a small tile across an adjacent cell.', speed: 1.38,
      params: { distance: 2.3, size: 0.4, bow: 0, count: 2, lag: 0.09 } },
    silk: { about: 'Five fine strands sweep high in a slow pink and gold arc.', colors: ['#ea6688', '#a150af', '#ffcf66'],
      speed: 0.8, params: { bow: 0.8, count: 5, spread: 0.34, width: 0.076 } },
    lodestone: { about: 'A heavy blue tile hangs back before a thick thread draws it through a low curve.',
      colors: ['#54b3dd', '#4753ac', '#98f5e9'], params: { size: 0.71, inset: 0.58, lag: 0.32, bow: -0.5, width: 0.15 } },
    facadeSlide: { about: 'A broad cream map tile glides straight and flush into place like a facade panel.',
      colors: ['#e9c98b', '#c2603e', '#3f6d85'], speed: 0.9, glow: 0.65,
      params: { distance: 3.7, size: 0.72, bow: 0, width: 0.1, spread: 0.22, count: 4, lag: 0.14, inset: 0.6 },
      parts: { guide: { off: true } } },
  },
  build, reduced: build,
});
