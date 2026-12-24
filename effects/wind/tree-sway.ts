import { defineEffect, fall, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { windCrown, windingFireflies } from '../../shapes/wind-tree-sway.ts';

type Params = 'trees' | 'height' | 'crown' | 'bend' | 'lag' | 'trunk' | 'lights' | 'curl' | 'spark';

function grove(fx: Fx<Params>, calm: boolean): void {
  const { trees, height, crown, bend, lag, trunk, lights, curl, spark } = fx.p;
  const count = Math.round(trees);
  const force = (calm ? 0.16 : 1) * Math.sqrt(fx.intensity);
  const close = { size: fall(0.03, s => Math.min(1, 1.4 * s)) };
  const branchClose = { ...close, alpha: fall(0.62, s => Math.min(1, 2.6 * s)) };
  const start = fx.rand.angle();
  const flow = (u: number, s: number) => TAU * (u - lag * s) + start;
  // Each stem is anchored at the ground. The upper branches flex most and lag behind the main trunk.
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const x = (t - 0.5) * 5;
    const h = height * fx.rand.range(0.92, 1.02) * (1 - 0.25 * Math.abs(2 * t - 1));
    const radius = crown * fx.rand.range(0.9, 1.05);
    const lean = fx.rand.range(-0.1, 0.1);
    const phase = fx.rand.range(-0.2, 0.2);
    const wave = (u: number, s: number) => flow(u, t) + phase - 0.55 * s;
    const offset = (u: number, s: number) => {
      const a = wave(u, s);
      return h * s * s * (lean + bend * force * (Math.sin(a) + 0.22 * Math.sin(2 * a)));
    };
    const stem = (s: number, u: number): Vec2 => {
      const d = offset(u, s);
      return [x + d, h * s - d * d / h * 0.6];
    };
    fx.shape(windCrown, {
      name: 'canopy', pos: u => stem(1, u), size: [radius, radius * 1.16],
      color: 'primary', color2: 'secondary', color3: 'accent', close,
      p: {
        flip: fx.rand.sign(),
        tilt: u => 1.1 * offset(u, 1) / h,
        roll: u => force * Math.sin(wave(u, 1) * 2),
      },
    });
    fx.ribbon({
      name: 'trunks', path: stem, width: trunk, taper: s => 1.25 - 0.83 * s - 0.34 * s ** 6,
      color: 'secondary', segments: 12, head: 1, tail: 0, alpha: 1, close: branchClose,
    });
    for (const side of [-1, 1]) {
      const joint = side === 1 ? 0.47 : 0.61;
      fx.ribbon({
        name: 'trunks', width: trunk * 0.7, taper: s => 1 - 0.87 * s,
        head: 1, tail: 0, alpha: 1,
        color: 'secondary', segments: 7, close: branchClose,
        path(s, u) {
          const [bx, by] = stem(joint + 0.21 * s, u);
          return [bx + side * radius * 0.41 * s, by + 0.14 * s * s];
        },
      });
    }
  }

  // The line of fireflies traces the breeze through the grove.
  fx.shape(windingFireflies, {
    name: 'fireflies', pos: [0, height * 0.55], size: [4.1, 1.95],
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.45,
    p: { count: Math.round(lights), angle: u => flow(u, 0), force, lag, curl, spark },
    close: { p: { spark: close.size }, alpha: branchClose.alpha },
  });
  fx.sound('whoosh', { loop: true, volume: 0.16 });
}

export default defineEffect({
  id: 'wind.tree-sway',
  title: 'Trees swaying in the breeze',
  category: 'wind',
  kind: 'jolt',
  objects: ['canopy', 'trunks'],
  use: 'Place at ground level in the middle of a grove for a gentle breeze moving from tree to tree.',
  find: {
    en: ['gentle wind sway in trees', 'swaying trees', 'wind in the branches', 'forest breeze', 'wind through leaves'],
    zh: ['微风吹动树木', '树冠摇曳', '林间微风', '树枝随风摆动'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: 4, release: 0.65,
  extent: 4.1, extentMax: 5,
  center: [0, 2],
  params: {
    trees: { default: 3, min: 2, max: 5, about: 'Number of trees across the grove.' },
    height: { default: 3.1, min: 2.4, max: 4, about: 'Height of the central trunk in units.' },
    crown: { default: 1.32, min: 0.9, max: 1.62, about: 'Size of each cluster of foliage.' },
    bend: { default: 0.125, min: 0.05, max: 0.2, about: 'How far the breeze carries the treetops relative to trunk height.' },
    lag: { default: 0.58, min: 0.15, max: 1, about: 'Fraction of a cycle for wind to cross the grove.' },
    trunk: { default: 0.3, min: 0.19, max: 0.4, about: 'Thickness of the trunks and their forked branches.' },
    lights: { default: 9, min: 5, max: 20, about: 'Number of fireflies among the trees.' },
    curl: { default: 0.45, min: 0.2, max: 1.22, about: 'Height of the winding path the fireflies trace.' },
    spark: { default: 0.13, min: 0.08, max: 0.28, about: 'Radius of each firefly in units.' },
  },
  variants: {
    autumn: {
      about: 'A brisk gust rocks a dense stand of golden trees.',
      colors: ['#f58332', '#802f35', '#ffe980'], speed: 1.35, params: { trees: 5, bend: 0.18 },
    },
    orchard: {
      about: 'A slow breeze rustles low trees heavy with pink blossom.',
      colors: ['#ef7faa', '#74395c', '#ffe0db'], speed: 0.76, params: { trees: 4, height: 2.5, crown: 1.5 },
    },
    windingLights: {
      about: 'A winding line of lights sways in the wind.',
      parts: { canopy: { off: true }, trunks: { off: true } },
      params: { lights: 19, spark: 0.255, curl: 1.1, height: 3.65 },
      colors: ['#fcaf29', '#c7622b', '#ef5849'],
    },
    shiveringBranches: {
      about: 'Bare branches shiver and whip back and forth in brisk gusts.',
      parts: { canopy: { off: true } },
      colors: ['#9e8c7a', '#8c6a50', '#c8beb2'],
      speed: 2.2,
      intensity: 1.35,
      params: { trees: 5, height: 3.6, bend: 0.2, lag: 0.28, trunk: 0.2, lights: 5, spark: 0.08 },
    },
    strongGust: {
      about: 'Tall thick trunks bend hard and lean into a powerful gust.',
      colors: ['#59713f', '#3a2b21', '#f4e39c'],
      speed: 1.7,
      intensity: 1.6,
      params: { trees: 2, height: 4, crown: 1.4, bend: 0.2, lag: 0.32, trunk: 0.4, lights: 6, spark: 0.1 },
    },
  },
  build(fx) { grove(fx, false); },
  reduced(fx) { grove(fx, true); },
});
