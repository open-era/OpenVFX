import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { cairnSlab, cairnSun } from '../../shapes/earth-floating-cairn.ts';

const duration = 2.2;
function smooth(t: number) {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'earth.floating-cairn',
  title: 'Floating stone stack with gold flare',
  category: 'earth',
  use: 'Play at the foot of a shrine when floating rocks stack themselves and the capstone lights up.',
  find: {
    en: ['floating rocks stacking gold flare', 'levitating stones', 'magic cairn assembly', 'stone tower golden flash'],
    zh: ['浮石堆叠金光', '悬浮石块', '石塔聚合', '石堆顶部闪光'],
  },
  events: ['charge.release', 'achievement'],
  timing: 'once', duration, center: [0, 1.25], extent: 2.15, extentMax: 2.95,
  kind: 'growth', objects: [],
  params: {
    stones: { default: 4, min: 3, max: 5, about: 'Number of floating rocks that lock into the stack.' },
    width: { default: 0.99, min: 0.75, max: 1.22, about: 'Half width of the broad foundation stone.' },
    height: { default: 1.95, min: 1.5, max: 2.45, about: 'Height occupied by the assembled stones.' },
    spread: { default: 1.22, min: 0.75, max: 1.65, about: 'Sideways reach of the loose stones before they gather.' },
    gather: { default: 1.22, min: 0.94, max: 1.45, about: 'Seconds until the top rock locks in place.' },
    flare: { default: 1.42, min: 0.78, max: 1.94, about: 'Reach of the golden rays at the top.' },
    sparks: { default: 19, min: 7, max: 32, about: 'Number of sparks cast off by the capstone.' },
  },
  variants: {
    altar: { about: 'Three broad sandstone slabs come together for a small offering.',
      colors: ['#e6a852', '#78402b', '#fff3ac'], params: { stones: 3, width: 1.22, height: 1.5, spread: 0.9, sparks: 9 } },
    moonSpire: { about: 'A tall slender stack catches moonlight in a long quiet ritual.',
      colors: ['#87cbff', '#403581', '#c9fff6'], params: { stones: 5, width: 0.79, height: 2.39, gather: 1.45, flare: 0.88 }, speed: 0.8 },
    sunSeal: { about: 'Distant stones rush together and shower the shrine with golden sparks.',
      params: { spread: 1.65, gather: 0.94, sparks: 32, flare: 1.94 }, speed: 1.2, parts: { stones: { saturation: 0.38 } } },
    settle: {
      about: 'The stones sink into a quiet balanced stack and settle in a soft puff of dust with no flare.',
      colors: ['#a6957c', '#5c5146', '#e2d6bf'], speed: 0.78, glow: 0.6, gravity: 1.3,
      parts: {
        flare: { off: true }, sparks: { off: true }, seal: { opacity: 0.45, colors: '#c7b89e' },
        dust: { density: 2, size: 2.2, speed: 0.6 },
      },
      params: { stones: 5, width: 1.04, height: 2.05, spread: 0.84, gather: 1.18, sparks: 7, flare: 0.78 },
      shake: 0.4,
    },
  },
  build(fx) {
    const { stones, width, height, spread, gather, flare, sparks } = fx.p as Record<
      'stones' | 'width' | 'height' | 'spread' | 'gather' | 'flare' | 'sparks', number>;
    const n = Math.round(stones);
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const travel = calm ? 0.16 : 1;
    const soft = fx.look.edge > 0.2;
    const foot = 0.23;
    const tip = foot + height + 0.09 * flare;
    const phase = fx.rand.next() * Math.PI * 2;
    const breath = (t: number) => travel * 0.05 * Math.sin((t - gather) * 6);
    const seal = (u: number) => smooth(u / 0.13) * (1 - smooth((u - 0.69) / 0.25));
    fx.shape(ring, {
      name: 'seal', space: 'ground', dur: duration, color: 'gold', color2: 'primary', glow: 0.54,
      size: [u => 1.42 * width * seal(u), u => 0.28 * width * seal(u)],
      p: { radius: 0.66, width: u => 0.09 + 0.1 * smooth(u * duration / gather), bloom: soft ? 0.55 : 0 },
    });
    // The raising field closes on the same point that lights up under the last stone.
    fx.sprites({
      name: 'dust', sprite: 'mote', count: 26 * fx.intensity, emit: gather * 0.83,
      from: { shape: 'box', w: 1.9 * spread, h: 0.18 }, life: [0.46, 0.76],
      gravity: calm ? -1.2 : -4.5, speed: [0.04, 0.25], size: [0.025, 0.063],
      sizeOver: keys([0, 0], [0.19, 1], [0.65, 0.8], [1, 0]), color: ['gold', 'accent', 'primary'], glow: 0.75,
    });
    let base = foot;
    for (let i = 0; i < n; i++) {
      const rank = i / (n - 1);
      const side = i % 2 ? -1 : 1;
      const cut = fx.rand.next() * 2 - 1;
      const w = width * (1 - 0.59 * rank) * (0.96 + fx.rand.next() * 0.08);
      const h = height * (1.2 - 0.4 * rank) / n;
      const y = base + h * 0.5;
      base += h;
      const x = cut * w * 0.12;
      const source = side * spread * (i === 0 ? 0.18 : 0.83 + 0.17 * fx.rand.next());
      const seat = gather * (0.32 + rank * 0.68);
      const local = (u: number) => smooth((u * duration - seat + gather * 0.34) / (gather * 0.34));
      const appear = (u: number) => ease.outCubic(clamp01((u * duration - 0.055 * i) / 0.26));
      const leave = (u: number) => smooth((u * duration - 1.62 - rank * 0.15) / 0.32);
      const scale = (u: number) => appear(u) * (1 - leave(u));
      fx.shape(cairnSlab, {
        name: 'stones', dur: duration,
        pos: u => {
          const t = duration * u;
          const p = local(u);
          const arc = (i === 0 ? 0.08 : 0.21) * Math.sin(Math.PI * p);
          const drift = 0.07 * Math.sin(5 * t + phase + i);
          return [x + travel * (source + drift) * (1 - p),
            y + breath(t) + travel * (arc + (1 - p) * (0.04 + rank * 0.31 + drift) + 0.19 * leave(u))];
        },
        size: [u => w * scale(u), u => h * 0.735 * scale(u)],
        rot: u => cut * 0.045 + side * travel * (1 - local(u)) * (0.31 + cut * 0.16),
        color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: 'gold', glow: 0,
        p: { cut, light: u => 1 - smooth(Math.abs(duration * u - seat) / 0.27) },
      });
      fx.sound('hit', { at: seat, pitch: 0.57 + rank * 0.65, volume: 0.26 });
    }
    const flashTime = 0.58;
    const rays = (u: number) => flare * (calm ? 0.6 : 1) * (0.75 + 0.25 * k) *
      ease.outCubic(clamp01(u / 0.24)) * (1 - smooth((u - 0.26) / 0.74));
    const top = (u: number): [number, number] => [0, tip + breath(u * flashTime + gather)];
    if (soft) fx.shape(glow, {
      name: 'flare', at: gather, dur: flashTime, pos: top, size: u => rays(u) * 0.63,
      color: 'gold', glow: 1, alpha: 0.68, p: { radius: 0.93, power: 2 },
    });
    fx.shape(cairnSun, {
      name: 'flare', at: gather, dur: flashTime, pos: top,
      size: [rays, u => rays(u) * 0.84], color: 'gold', color2: 'core', glow: 0.7,
      p: { beam: u => lerp(0.095, 0.048, u) },
    });
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: gather, from: { shape: 'point', at: [0, tip] },
      count: sparks * fx.intensity, life: [0.32, 0.56], speed: calm ? [0.4, 1] : [2.4, 4.4],
      drag: 2.6, gravity: 3.2, size: [0.05, 0.082], aspect: [1.6, 3.4],
      sizeOver: u => 1 - u ** 3, color: ['gold', 'gold', 'accent'], glow: 0.68,
    });
    fx.signal('stacked', gather);
    fx.feel({ at: gather, shake: 0.06 });
  },
});
