import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { fishScale, scaleGlint } from '../../shapes/fish-scales.ts';

type Param = 'columns' | 'radius' | 'spacing' | 'flutter' | 'sweeps' | 'glint' | 'bubbles';

function shimmer(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const close = { size: keys([0, 1], [0.24, 0.56], [0.52, 0]) };
  const strength = Math.sqrt(fx.intensity);
  const columns = Math.round(p.columns);
  const drift = calm ? 0.1 : 1;
  const stagger = fx.rand.next() * TAU;
  const flutter = p.flutter * drift;
  const glints: (() => void)[] = [];
  for (let i = columns - 1; i >= 0; i--) {
    const x = i - (columns - 1) / 2;
    const rows = columns === 6 && (i === 0 || i === 5) ? 1 : 2 + i % 2;
    for (let j = 0; j < rows; j++) {
      const y = j - (rows - 1) / 2;
      const phase = fx.rand.next() * TAU;
      const roll = (u: number) => TAU * u + phase;
      const wave = (u: number) => TAU * u - x * 0.68 + stagger;
      const shine = (u: number) => Math.cos(TAU * u * (calm ? 1 : Math.round(p.sweeps))
        - 0.96 * x + 1.13 * y + 0.19 * phase + stagger);
      const size = p.radius * strength * (0.94 + 0.12 * fx.rand.next());
      const width = (u: number) => size * (1 - 0.68 * flutter * Math.sin(roll(u)) ** 2);
      const turn = (u: number) => 0.16 + flutter * Math.cos(roll(u)) + 0.15 * drift * Math.cos(wave(u));
      const pos = (u: number): Vec2 => [
        p.spacing * x + 0.23 * flutter * Math.cos(roll(u)),
        p.spacing * (1.31 * y + 0.18 * x) + 0.1 * drift * Math.sin(wave(u)) + 0.35 * flutter * Math.sin(roll(u)),
      ];
      fx.shape(fishScale, {
        name: 'scales', pos, size: [width, size], rot: turn, close,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
        p: { shine: u => (0.5 + shine(u) * 0.5) ** 3, lean: u => 0.55 * Math.cos(wave(u)) },
      });
      if (i % 2 === 0 && j === (i === 2 ? 1 : 0)) {
        glints.push(() => fx.shape(scaleGlint, {
          name: 'glints', close, color: 'core', glow: 0.78, rot: u => 0.22 * Math.sin(wave(u)),
          pos: u => {
            const [cx, cy] = pos(u);
            return [cx + 0.68 * width(u) * Math.cos(turn(u)), cy + 0.68 * width(u) * Math.sin(turn(u))];
          },
          size: u => p.glint * strength * (calm ? 0.63 : 0.18 + 0.98 * (0.5 + 0.5 * shine(u)) ** 3),
        }));
      }
    }
  }
  for (const gleam of glints) gleam();
  fx.sprites({
    name: 'bubbles', sprite: 'ring', from: { shape: 'box', w: 2.9, h: 1.85 },
    size: [0.065, 0.14], life: [0.68, 1], rate: p.bubbles * fx.intensity, gravity: -1.25 * drift,
    color: ['accent', 'primary', 'core'], glow: 0.4, alphaOver: fade(0.2, 0.4), close,
  });
  fx.sound('rain', { loop: true, volume: 0.1, pitch: 0.74 });
}

export default defineEffect({
  id: 'water.fish-scales',
  title: 'Shimmering fish scales',
  category: 'water',
  kind: 'wave',
  objects: ['scales'],
  use: 'Place on the flank of a swimming fish to send waves of light across overlapping scales.',
  find: {
    en: ['fish scales shimmering in water', 'iridescent scales', 'fluttering silver fish scales', 'underwater shimmer'],
    zh: ['水中闪烁的鱼鳞', '银色鱼鳞飘动', '鳞片反光'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 4,
  release: 0.62,
  extent: 2.05,
  extentMax: 2.95,
  elemental: true,
  params: {
    columns: { default: 5, min: 3, max: 6, about: 'Number of staggered scale columns, rounded to whole columns.' },
    radius: { default: 0.69, min: 0.39, max: 0.84, about: 'Half size of each scale in units.' },
    spacing: { default: 0.55, min: 0.4, max: 0.74, about: 'Distance between neighbouring columns.' },
    flutter: { default: 0.17, min: 0.04, max: 1, about: 'How far each scale twists and slips in the current.' },
    sweeps: { default: 2, min: 1, max: 4, about: 'Number of light sweeps per cycle, rounded to a whole number.' },
    glint: { default: 0.32, min: 0.17, max: 0.51, about: 'Radius of the sharp reflections along the rims.' },
    bubbles: { default: 10, min: 4, max: 18, about: 'Number of tiny air bubbles released per second.' },
  },
  variants: {
    silverFlutter: {
      about: 'Loose silver scales flutter independently in the current.',
      colors: ['#ccdce8', '#516583', '#f9ffff', '#ffffff'],
      params: { columns: 5, spacing: 0.61, flutter: 0.94, radius: 0.49, sweeps: 3 },
    },
    goldfish: {
      about: 'Tightly packed copper and gold scales catch a warm pond reflection.',
      colors: ['#ff9142', '#ad2714', '#ffe572'], params: { columns: 6, spacing: 0.44, glint: 0.23 },
    },
    deepSea: {
      about: 'Broad indigo scales glow slowly in a stream of rising bubbles.',
      colors: ['#3861d4', '#19104f', '#4af8df'], params: { sweeps: 1, bubbles: 13, radius: 0.68 }, speed: 0.68,
    },
    waterMirror: {
      about: 'A silvery fish reflection breaks into bright glimmers across a calm rippling surface.',
      colors: ['#9cc9dd', '#1c4d68', '#f0fdff', '#ffffff'],
      params: { columns: 6, spacing: 0.5, radius: 0.72, flutter: 0.05, sweeps: 4, glint: 0.51, bubbles: 4 },
      stretch: [1.6, 0.62], speed: 0.58, glow: 1.1, intensity: 1.05,
    },
  },
  build(fx) { shimmer(fx, false); },
  reduced(fx) { shimmer(fx, true); },
});
