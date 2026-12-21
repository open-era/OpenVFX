import { defineEffect, keys, type Fx } from '../../core/index.ts';

type Control = 'count' | 'size' | 'speed' | 'spread' | 'spin' | 'flutter' | 'glint' | 'fall';

function flurry(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { count, size, speed, spread, spin, flutter, glint, fall } = fx.p as Record<Control, number>;
    const turn = spin * (calm ? 0.15 : 1);
    const gust = speed * (calm ? 0.32 : 1);
    const phase = fx.rand.angle();
    const show = keys([0, 0], [0.1, 0.85], [0.25, 1], [0.67, 1], [0.85, 0.64], [1, 0]);
    // Fine flecks mark the slipstream behind the heavier pieces of foil.
    fx.field({
      name: 'dust', sprite: 'diamond', from3d: { shape: 'box', at: [-0.5 * gust, 0.1, -0.25], w: 0.84, h: spread * 0.82, d: spread },
      count: count * (fx.look.theme.pixel > 0 ? 0.42 : 1.18) * fx.intensity, emit: 1.04, life: [0.86, 1.3],
      dir: 0.06, spread: spread * 0.3, tilt: 0.12, speed: [0.84 * gust, 1.14 * gust], drag: 0.51,
      gravity: fall * (calm ? 0.12 : 0.4), flow: { strength: flutter * (calm ? 0.18 : 0.9), scale: 0.58, z: 0.16 },
      size: [0.27 * size, 0.57 * size], aspect: [1.05, 1.9], rot: [0, Math.PI], spin: [turn * 0.6, turn],
      sizeOver: show, color: ['secondary', 'primary', 'accent'], glow: 0.68,
    });
    // The two outer folds of the gust cross in projection, but rake away from each other in depth.
    for (let j = -1; j <= 1; j++) {
      const x = -0.48 * gust + fx.rand.range(-0.12, 0.12);
      const y = j * spread * 0.48 + 0.08;
      const z = j * spread * 0.55;
      const radius = spread * (j === 0 ? 0.51 : 0.39);
      const roll = (j === 0 ? -1 : 1) * turn;
      const drift = fx.rand.range(-0.055, 0.055);
      const flight = {
        from: { shape: 'disc' as const, at: [x, y] as [number, number], r: radius },
        flight: { from3d: { shape: 'sphere' as const, at: [x, y, z] as [number, number, number], r: radius },
          tilt: 0.18 * j, dragZ: 0.7, flowZ: flutter * (calm ? 0.2 : 1) },
        dir: 0.14 - 0.21 * j + drift, spread: 0.36 * spread,
        gravity: fall * (calm ? 0.28 : 1), drag: 0.7,
        wobble: { amp: flutter * (calm ? 0.2 : 1), freq: calm ? 1.3 : 5.4 + j },
      };
      const at = 0.12 * (1 - j);
      const scale = size * (1 + 0.17 * j) * (1 + 0.37 * fx.look.edge);
      const laneSpeed = gust * (1 + 0.14 * j);
      fx.sprites({
        ...flight, name: j === 1 ? 'foil' : 'flakes', sprite: j === 1 ? 'square' : 'diamond',
        at, emit: 0.55, count: count * fx.intensity / 3, life: [1.19, 1.58],
        speed: [laneSpeed * 0.74, laneSpeed * 1.06], size: [scale * 0.7, scale * 1.26], sizeOver: show,
        rot: [0, Math.PI], spin: [roll - turn * 0.34, roll + turn * 0.34],
        color: j === 1 ? ['primary', 'accent', 'primary'] : j === 0 ? ['accent', 'primary', 'secondary'] : ['primary', 'secondary', 'accent'],
        glow: 0.35,
        each(p) {
          // Project a rolling foil face onto its short axis. The broadside reflection is brief.
          const face = Math.abs(Math.cos(phase + p.r[0] * Math.PI + p.age * turn * (0.9 + 0.63 * p.r[1])));
          const width = 0.15 + face * 0.85;
          p.size *= width;
          p.aspect = (1.08 + 0.24 * p.r[2]) / width;
          p.alpha *= 0.78 + 0.22 * face ** 6;
        },
      });
      fx.sprites({
        ...flight, name: 'glints', sprite: 'star', at: at + 0.09, emit: 0.64,
        count: count * fx.intensity * 0.14, life: [0.96, 1.39], speed: [0.94 * gust, 1.16 * gust],
        size: [scale * glint, scale * glint * 1.65], sizeOver: show, rot: [-0.24, 0.24],
        color: ['accent', 'core', 'primary'], glow: 0.94,
        each(p) {
          const shine = Math.cos(p.r[3] * Math.PI + p.age * turn * 0.84) ** 8;
          p.size *= calm ? 0.78 : 0.24 + 0.95 * shine;
        },
      });
    }
    fx.sound('whoosh', { volume: 0.24 });
  };
}

export default defineEffect({
  id: 'wind.glitter-flurry', title: 'Spinning glitter in a gust', category: 'wind',
  use: 'Place at the centre of a crosswind to send spinning foil flakes glinting from left to right.',
  find: {
    en: ['spinning glitter flakes in wind', 'windblown glitter', 'tumbling foil sparkles', 'shimmering confetti gust', 'glitter flurry'],
    zh: ['风中旋转的亮片', '随风飘舞的闪粉', '闪光碎箔', '风吹彩屑'],
  },
  events: ['item.drop'], timing: 'once', duration: 2.45, extent: 2.65, extentMax: 3.65,
  kind: 'sweep', objects: [], elemental: true,
  params: {
    count: { default: 78, min: 36, max: 124, about: 'Number of foil flakes across the gust.' },
    size: { default: 0.097, min: 0.067, max: 0.145, about: 'Typical half width of a flake seen face on.' },
    speed: { default: 3.3, min: 2.2, max: 4.4, about: 'Initial speed of the crosswind in units per second.' },
    spread: { default: 1.06, min: 0.58, max: 1.46, about: 'Separation of the outer folds of the gust in units.' },
    spin: { default: 6.2, min: 2.4, max: 9.2, about: 'Typical angular speed of a tumbling flake in radians per second.' },
    flutter: { default: 0.19, min: 0.04, max: 0.36, about: 'Amplitude of the eddies that toss flakes across the breeze.' },
    glint: { default: 1.55, min: 0.8, max: 2.35, about: 'Size of star reflections relative to the foil.' },
    fall: { default: 0.72, min: 0.12, max: 1.48, about: 'Downward acceleration as the gust subsides.' },
  },
  variants: {
    goldLeaf: { about: 'Large gold leaf flakes drift slowly in a loose cloud.', colors: ['#ffc546', '#c66b26', '#ffed91', '#fff9db'],
      params: { size: 0.14, count: 42, speed: 2.48, spin: 3.1, spread: 1.35 }, speed: 0.82 },
    diamondDust: { about: 'A narrow stream of fine ice-blue glitter whips past in a quick draught.', colors: ['#8deaff', '#507ee8', '#c2fff6'],
      params: { count: 120, size: 0.072, speed: 4.28, spread: 0.62, glint: 2.23 }, speed: 1.23 },
    carnival: { about: 'Pink and jade foil turns rapidly in a wide, turbulent gust.', colors: ['#ff5295', '#9f67ff', '#46edbc'],
      params: { count: 96, spread: 1.4, flutter: 0.34, spin: 8.9, fall: 1.35 } },
  },
  build: flurry(false), reduced: flurry(true),
});
