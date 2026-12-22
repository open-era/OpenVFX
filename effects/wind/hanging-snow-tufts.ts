import { defineEffect, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { snowPendant } from '../../shapes/wind-hanging-snow-tufts.ts';

type Param = 'tufts' | 'span' | 'drop' | 'bulk' | 'sway' | 'beats' | 'sag' | 'powder';

function snowLoad(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { tufts, span, drop, bulk, sway, beats, sag, powder } = fx.p as Record<Param, number>;
    const n = Math.round(tufts);
    const phase = fx.rand.angle();
    const strength = (calm ? 0.16 : 1) * Math.sqrt(fx.intensity);
    const cycles = calm ? 1 : Math.round(beats);
    const gust = (t: number, u: number) => {
      const a = TAU * (cycles * u - 0.32 * t) + phase;
      return (Math.sin(a) + 0.2 * Math.sin(2 * a - 0.6) + 0.15 * Math.cos(TAU * u)) / 1.35;
    };
    const limb = (t: number, u: number): Vec2 => [span * (t - 0.5),
      -sag * (4 * t * (1 - t) - 1) + 0.33 * (t - 0.5) + 0.08 * strength * t * gust(t, u)];
    const close = { size: keys([0, 1], [0.34, 0.6], [0.68, 0]) };
    const branchClose = {
      size: keys([0, 1], [0.18, 0.82], [0.4, 0]),
      alpha: keys([0, 1], [0.3, 1], [0.4, 0]),
    };
    fx.ribbon({
      name: 'branch', path: limb, width: 0.24, taper: s => 1.3 - 1.02 * s,
      head: 1, tail: 0, segments: 32, color: 'secondary', close: branchClose,
    });
    for (const joint of [0.13, 0.52, 0.82]) {
      fx.ribbon({
        name: 'branch', width: 0.092, taper: s => 1 - 0.96 * s, segments: 8,
        color: 'secondary', head: 1, tail: 0, close: branchClose,
        path(s, u) {
          const [x, y] = limb(joint, u);
          return [x + 0.13 * span * s, y + s * (0.29 + 0.25 * joint + 0.14 * s)];
        },
      });
    }
    const grain = (fx.look.edge > 0.2 ? 1.85 : 1.13) / Math.sqrt(fx.look.chunk);
    const spacing = span * 0.84 / (n - 1);
    for (let i = 0; i < n; i++) {
      const t = 0.08 + 0.84 * i / (n - 1);
      const h = drop * (i % 2 ? 0.76 : 1) * fx.rand.range(0.88, 1.09);
      const w = Math.min(spacing * 0.99, 1.22) * fx.rand.range(0.88, 1.03);
      const fold = fx.rand.range(0.07, 0.31);
      const tilt = Math.min(0.53, strength * sway) * h / drop;
      fx.shape(snowPendant, {
        name: 'tufts', size: [w, h], color: 'primary', color2: 'secondary', color3: 'core', close,
        pos(u) {
          const [x, y] = limb(t, u);
          return [x, y - 0.74 * h];
        },
        p: { bend: u => tilt * gust(t + fold * 0.38, u), bulk, fold, handed: fx.rand.sign() },
      });
      const [x, y] = limb(t, 0);
      fx.sprites({
        name: 'powder', sprite: 'mote', rate: powder * fx.intensity / n, life: [0.63, 1],
        from: { shape: 'line', from: [x - w * 0.31, y - h * 1.19], to: [x + w * 0.27, y - h * 1.26] },
        dir: 0, spread: 0.32, speed: [0.24 * strength, 1.3 * sway * strength + 0.26],
        gravity: calm ? 0.72 : 2.35, size: [0.05 * grain, 0.106 * grain], color: ['core', 'primary', 'secondary'],
        sizeOver: keys([0, 0], [0.21, 1], [0.65, 0.77], [1, 0]),
        close: { size: keys([0, 1], [0.32, 0]) },
      });
    }
    fx.sound('whoosh', { loop: true, volume: 0.1, pitch: 0.82 });
  };
}

export default defineEffect({
  id: 'wind.hanging-snow-tufts', title: 'Hanging snow tufts in a breeze', category: 'wind',
  kind: 'jolt', objects: ['branch'],
  use: 'Place at the middle of a winter bough for hanging clumps of snow that sway and shed fine powder.',
  find: {
    en: ['hanging snow tufts in breeze', 'snow clumps swaying on a branch', 'wind shaking powder from a snowy bough', 'dangling snow pillows'],
    zh: ['微风中摇摆的悬雪', '枝头垂挂的雪团', '风吹树枝积雪飘落', '摇晃的雪簇'],
  },
  events: ['weather.snow'], timing: 'loop', duration: 4, release: 0.62,
  center: [0, -0.76], extent: 3.12, extentMax: 3.94,
  params: {
    tufts: { default: 5, min: 3, max: 7, about: 'Number of separate snow pockets along the branch.' },
    span: { default: 5.4, min: 4.2, max: 6.6, about: 'Width of the loaded branch in world units.' },
    drop: { default: 1.28, min: 0.86, max: 1.67, about: 'Hanging depth of the longest snow pockets.' },
    bulk: { default: 0.98, min: 0.68, max: 1.22, about: 'Fullness of each rounded snow lobe.' },
    sway: { default: 0.37, min: 0.1, max: 0.52, about: 'Sideways travel of the loose tips in the breeze.' },
    beats: { default: 2, min: 1, max: 4, about: 'Whole swings of the loaded tips per four seconds.' },
    sag: { default: 0.4, min: 0.12, max: 0.81, about: 'Depth of the bow between the ends of the branch.' },
    powder: { default: 26, min: 10, max: 68, about: 'Grains of loose snow shed per second.' },
  },
  variants: {
    heavySnow: { about: 'Three deep snow pillows weigh down a bowed limb in still air.',
      params: { tufts: 3, drop: 1.65, bulk: 1.19, sag: 0.8, sway: 0.13, beats: 1, powder: 11 },
      colors: ['#a1d6ed', '#42638d', '#f8fcff'] },
    flurry: { about: 'A gust flicks powder off a row of small windblown tufts.',
      params: { tufts: 7, drop: 0.93, sway: 0.52, beats: 4, powder: 68, span: 6.3 } },
    frostedEave: { about: 'Short scallops of snow hang from an existing roof edge without the branch.',
      parts: { branch: { off: true } }, params: { sag: 0.12, tufts: 6, drop: 0.89, bulk: 1.22, sway: 0.2 },
      colors: ['#becaff', '#7374bc', '#fff4fb'] },
    loadedCanopy: { about: 'A tent canopy buried in deep snow bows low at the middle and slowly gives way under the load.',
      parts: { branch: { off: true } }, params: { sag: 0.81, span: 5.2, tufts: 5, drop: 1.67, bulk: 1.22, sway: 0.16, beats: 1, powder: 17 },
      colors: ['#c3d2e4', '#3f4e6a', '#f6faff'] },
  },
  build: snowLoad(false), reduced: snowLoad(true),
});
