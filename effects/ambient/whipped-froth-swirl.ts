import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { whippedFold } from '../../shapes/whipped-froth-swirl.ts';

type Params = 'radius' | 'height' | 'turns' | 'richness' | 'spin' | 'bubbles' | 'sparkles' | 'starSize';
const swell = keys([0, 0], [0.12, 0.78], [0.24, 1.03], [0.35, 1], [0.72, 1], [0.84, 0.81], [0.94, 0]);
const twinkle = keys([0, 0], [0.31, 1], [0.55, 0.52], [0.69, 0.74], [1, 0]);

function build(fx: Fx<Params>) {
  const { radius, height, turns, richness, spin, bubbles, sparkles, starSize } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(-0.65, 0.65);
  const motion = fx.reduced ? 0.09 : 1;
  const folds = Math.round(turns) + 1;
  const angle = (u: number) => phase + spin * motion * TAU * (1 - (1 - u) ** 2);
  // Each turn is projected with the same viewing tilt. Its leading edge
  // bows toward the viewer, with loose bubbles around the full circumference.
  for (let i = 0; i < folds; i++) {
    const s = i / (folds - 1);
    const r = radius * (1 - 0.8 * s);
    const w = Math.max(richness * (1 - 0.24 * s), 0.39 * height / (folds - 1) + 0.12 * richness);
    const box = Math.max(1.1 * (r + 1.3 * w), 1.4 * w + 0.54 * height / turns + 0.25 * r);
    const start = 0.24 * s;
    const a = (u: number) => angle(u) - s * turns * TAU;
    const grow = (u: number) => Math.min(1, Math.max(0, (u - start) * 6));
    fx.shape(whippedFold, {
      name: i === folds - 1 ? 'peak' : 'folds',
      pos: u => [k * swell(u) * (r * 0.11 * Math.cos(a(u)) + 0.085 * s),
        k * swell(u) * ((s * 0.69 - 0.31 - 0.075 * s ** 5 - (i ? 0.57 * (1 - grow(u)) / (folds - 1) : 0)) * height + 0.018 * Math.sin(a(u)))],
      size: u => box * k * swell(u) * (1 - (1 - grow(u)) ** 2),
      color: 'primary', color2: 'secondary', color3: i % 2 === 0 ? 'core' : 'accent', glow: 0,
      p: { phase: a, radius: r / box, width: w / box, pitch: height / (turns * box), tip: i === folds - 1 ? 1 : 0 },
    });
  }
  for (let j = 0; j < 6; j++) {
    const a = phase + TAU * j / 6;
    const x = Math.cos(a) * radius * k;
    const z = Math.sin(a) * radius * k;
    const y = -0.24 * height * k - 0.29 * z;
    fx.sprites({
      name: 'fizz', sprite: 'ring', at: 0.14, count: bubbles * fx.intensity / 6, emit: 1.23, life: [0.39, 0.71],
      from: { shape: 'disc', at: [x, y], r: richness * k },
      flight: { from3d: { shape: 'sphere', r: richness * k, at: [x, y, z] }, tilt: 0.3 * Math.sin(a) },
      speed: [0.32 * k * motion, 0.94 * k * motion], gravity: -1.4 * motion * k, drag: 1.1,
      size: [0.049 * k, 0.127 * k], sizeOver: keys([0, 0], [0.33, 1], [0.79, 0.85], [0.9, 1.07], [1, 0]),
      color: ['primary', 'accent', 'core'], glow: 0.16,
    });
  }
  fx.sprites({
    name: 'sparkles', sprite: 'star', at: 0.27, count: sparkles * fx.intensity, emit: 1.31, life: [0.32, 0.57],
    from: { shape: 'ring', r: radius * k * 1.09, at: [0, 0.08 * k] },
    flight: { from3d: { shape: 'sphere', r: 1.24 * radius * k, at: [0, 0.12 * height * k, 0.34 * k] }, flowZ: 0.14 },
    speed: [0.12 * k * motion, 0.48 * k * motion], drag: 1.6, gravity: -0.64 * k * motion,
    size: [starSize * k * 0.52, starSize * k], sizeOver: twinkle, spin: [-1.3 * motion, 1.3 * motion], rot: [-0.36, 0.36],
    color: ['accent', 'core', 'accent'], glow: 0.52,
  });
  fx.sound('rise', { volume: 0.21, pitch: 1.18 });
  fx.sound('pop', { at: 0.83, volume: 0.25, pitch: 1.46 });
}

export default defineEffect({
  id: 'ambient.whipped-froth-swirl', title: 'Sparkling whipped froth', category: 'ambient',
  use: 'Play just above a drink or a freshly mixed potion as its foam curls into a sparkling peak.',
  find: {
    en: ['whipped froth swirling with sparkles', 'sparkling whipped cream swirl', 'twinkling spiral of foam', 'fizzy meringue peak', 'glittering milk froth'],
    zh: ['闪闪发光的旋转奶泡', '奶油泡沫旋涡', '星光奶盖', '旋转的打发奶油', '闪耀泡沫尖顶'],
  },
  events: ['pickup.item'], timing: 'once', duration: 2.24, extent: 1.75, extentMax: 2.32,
  kind: 'bubbles', objects: [], elemental: true,
  params: {
    radius: { default: 0.88, min: 0.65, max: 1.15, about: 'Radius of the first turn of foam.' },
    height: { default: 1.62, min: 1.24, max: 2.04, about: 'Height from the bottom fold to the whipped tip.' },
    turns: { default: 2.55, min: 2, max: 3.4, about: 'Coils piped into the peak.' },
    richness: { default: 0.36, min: 0.29, max: 0.45, about: 'Thickness of the whipped strand.' },
    spin: { default: 1.24, min: 0.6, max: 1.85, about: 'Revolutions before the cream settles.' },
    bubbles: { default: 42, min: 16, max: 76, about: 'Number of loose bubbles escaping the folds.' },
    sparkles: { default: 35, min: 14, max: 62, about: 'Number of star glints across the foam.' },
    starSize: { default: 0.2, min: 0.12, max: 0.29, about: 'Reach of the longest sparkle rays.' },
  },
  variants: {
    strawberry: { about: 'A tall pink rosette for a parfait.', colors: ['#ffadc5', '#cb4f79', '#ffdd74', '#fff6e9'], params: { radius: 0.68, turns: 3.3, height: 2, richness: 0.38 } },
    seaFoam: { about: 'A low blue eddy with a broad skirt of bubbles.', colors: ['#70e7e5', '#167eaa', '#b9fcff'], params: { height: 1.25, radius: 1.13, bubbles: 74, sparkles: 16, spin: 0.72 } },
    stardust: { about: 'A quick violet whirl with large golden flashes for a magic brew.', colors: ['#ce99ff', '#7042c4', '#ffdf67', '#fffada'], speed: 1.22, params: { starSize: 0.28, sparkles: 59, richness: 0.3, spin: 1.78 } },
  },
  build, reduced: build,
});
