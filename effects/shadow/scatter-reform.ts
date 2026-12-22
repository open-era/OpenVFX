import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { shadeScrap, shadeSlit } from '../../shapes/shade-scrap.ts';

type Controls = 'rows' | 'height' | 'reach' | 'curl' | 'rim' | 'hang' | 'embers' | 'gaze';
const duration = 1.8;
const smooth = (v: number) => ease.smooth(Math.min(1, Math.max(0, v)));

function choreography(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { rows, height, reach, curl, rim, hang, embers, gaze } = fx.p as Record<Controls, number>;
    const n = Math.round(rows);
    const half = 1 / n;
    const k = Math.sqrt(fx.intensity);
    const h = height * (0.86 + 0.14 * k);
    const flight = reach * (calm ? 0.26 : 1) * (0.82 + 0.18 * k);
    const tear = fx.rand.angle();
    const recall = 0.47 + hang;
    const seal = recall + 0.2;
    const size = (u: number) => h * smooth(u / 0.095) * (1 - smooth((u - 0.815) / 0.15));
    const leave = (u: number) => smooth((u - 0.188) / 0.07);
    const joined = (u: number) => 1 - leave(u) + smooth((u - seal + 0.07) / 0.07);

    // The foot contracts under the empty space and opens again on contact.
    fx.shape(shadeSlit, {
      name: 'footprint', pos: u => [0, -0.78 * size(u)],
      size: [u => size(u) * (0.36 + 0.8 * joined(u)), u => size(u) * (0.07 + 0.14 * joined(u))],
      color: 'secondary', color2: fx.recoloured('footprint') ? 'primary' : 'dark', glow: 0,
      p: { pinch: 0.15 },
    });

    // Peel from hem to hood, then stitch from the hood down. The pieces
    // sweep across their original bearings on the way home instead of rewinding.
    for (let i = 0; i < n; i++) {
      const y = -1 + (2 * i + 1) * half;
      for (const side of [-1, 1]) {
        const start = 0.155 + (y + 1) * 0.046 + fx.rand.range(0, 0.025);
        const pull = recall - 0.04 * (y + 1) + fx.rand.range(-0.012, 0.012);
        const angle = Math.atan2(y, 0.39 * side) + fx.rand.range(-0.47, 0.47);
        const radius = flight * fx.rand.range(0.56, 1.04);
        const turn = curl * (calm ? 0.12 : 1) * fx.rand.range(0.65, 1.25);
        const twist = fx.rand.range(-1.25, 1.25) * (calm ? 0.1 : 1);
        const split = (u: number) => smooth((u - start) / 0.195) * (1 - smooth((u - pull) / 0.20));
        const pos = (u: number): Vec2 => {
          const a = angle + turn * (smooth((u - start) / (pull + 0.2 - start)) - 0.5);
          const r = radius * split(u);
          return [side * 0.34 * size(u) + r * Math.cos(a), y * size(u) + r * 0.72 * Math.sin(a)];
        };
        const span = (u: number) => size(u) * (1 - 0.27 * split(u));
        fx.shape(shadeScrap, {
          name: 'shadow', pos, size: [u => 0.71 * span(u), u => (half + 0.38) * span(u)],
          rot: u => split(u) * (twist + turn * (u - 0.45)),
          color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
          p: { side, half, row: y, open: split, tear, rim, dye: fx.recoloured('shadow') ? 1 : 0 },
        });
        if ((side < 0 && i === 1) || (side > 0 && i === n - 2)) {
          const end = pull + 0.20;
          fx.ribbon({
            name: 'wisps', segments: 12, dur: duration * end,
            path: (s, u) => pos(Math.max(0, u * end - (1 - s) * (calm ? 0.045 : 0.15))),
            width: u => h * rim * 2.15 * split(u * end), taper: s => s * (1.2 - 0.2 * s),
            color: ['accent', 'primary', 'secondary'], glow: 0.22,
          });
        }
      }
    }

    for (const side of [-1, 1]) {
      fx.shape(shadeSlit, {
        name: 'eyes', pos: u => [side * 0.135 * size(u), 0.48 * size(u)],
        size: [u => 1.4 * gaze * size(u) * joined(u), u => 0.59 * gaze * size(u) * joined(u)],
        rot: side * 0.33, color: 'accent', color2: 'core', glow: 0.64,
        p: { pinch: 1.45 },
      });
    }
    fx.sprites({
      name: 'flecks', at: 0.34, count: Math.round(embers * fx.intensity), emit: 0.24,
      from: { shape: 'disc', r: 0.38 * h }, sprite: 'shard', life: [0.32, 0.64],
      speed: [0.85 * flight, 2.9 * flight], drag: 2.5, gravity: -0.28,
      size: [0.031 * h, 0.078 * h], aspect: [1.2, 2.5],
      sizeOver: keys([0, 0], [0.15, 1], [0.56, 0.76], [1, 0]),
      color: ['primary', 'accent', 'secondary'], glow: 0.28,
    });
    fx.sound('whoosh', { at: 0.28, volume: 0.53, pitch: 0.62 });
    fx.sound('whoosh', { at: recall * duration, volume: 0.44, pitch: 0.94 });
    fx.sound('heavy', { at: seal * duration, volume: 0.28, pitch: 0.65 });
    fx.signal('reformed', seal * duration);
  };
}

export default defineEffect({
  id: 'shadow.scatter-reform', title: 'Scattering shadow', category: 'shadow',
  use: 'Center on a phasing enemy to scatter its hooded shadow into scraps and pull them back into the same silhouette.',
  find: {
    en: ['shadow scattering and reforming', 'shadow breaks apart and reassembles', 'shattered silhouette', 'shadow clone disperses', 'wraith dissolves and returns'],
    zh: ['暗影四散重聚', '黑影碎裂重组', '影分身消散再现', '幽影重新凝聚'],
  },
  events: ['spell.cast'], kind: 'debris', objects: [], elemental: true,
  timing: 'once', duration, extent: 1.95, extentMax: 2.8,
  params: {
    rows: { default: 4, min: 3, max: 5, about: 'Pairs of scraps torn from the shadow.' },
    height: { default: 1.06, min: 0.8, max: 1.32, about: 'Half-height of the joined silhouette.' },
    reach: { default: 1.15, min: 0.6, max: 1.65, about: 'Distance the loose pieces scatter.' },
    curl: { default: 1.5, min: -2.5, max: 2.5, about: 'Signed sweep of the paths in radians.' },
    rim: { default: 0.065, min: 0.05, max: 0.1, about: 'Width of the luminous torn edges and trailing wisps.' },
    hang: { default: 0.055, min: 0.01, max: 0.1, about: 'Extra fraction of the play before the shadow draws together.' },
    embers: { default: 24, min: 8, max: 48, about: 'Small flecks shed at the break.' },
    gaze: { default: 0.108, min: 0.07, max: 0.145, about: 'Length of each glowing eye slit.' },
  },
  variants: {
    blink: { about: 'A small quick dodge with only a few broad tears.', speed: 1.46, scale: 0.8, params: { reach: 0.7, rows: 3, hang: 0.01, embers: 10 } },
    eclipse: { about: 'Wide black and crimson tatters hang in the air for a boss entrance.', colors: ['#e42c52', '#190e2b', '#ff965d'], params: { reach: 1.57, hang: 0.1, rim: 0.095 }, speed: 0.82 },
    undertow: { about: 'Fine scraps spiral backwards with a cold blue edge.', colors: ['#279fbd', '#101937', '#86ffe0'], params: { curl: -2.4, rows: 5, embers: 42 } },
    lattice: { about: 'Pale crystal shards burst straight out and snap back into a tight lattice of points.', colors: ['#aef9ff', '#0d2a3a', '#ffffff'], params: { rows: 5, height: 1.3, reach: 1.55, curl: 0, hang: 0.01, embers: 48 }, parts: { shadow: { size: 0.46 }, eyes: { off: true }, wisps: { off: true }, footprint: { off: true } } },
    tiles: { about: 'A square mosaic of violet and cyan board tiles thins out and settles back into its own cells.', colors: ['#7d6bff', '#141a3c', '#5ef2d6'], speed: 0.88, params: { rows: 5, height: 1.24, reach: 0.6, curl: 0, hang: 0.03, embers: 12, rim: 0.06, gaze: 0.08 }, parts: { shadow: { size: 0.93 }, eyes: { off: true }, wisps: { off: true }, footprint: { off: true } } },
  },
  build: choreography(false), reduced: choreography(true),
});
