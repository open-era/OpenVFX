import { defineEffect, fade, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'ambient.parting-dust',
  title: 'Falling dust parting around an opening',
  category: 'ambient',
  use: 'Place at the foot of a newly opened passage so a sheet of falling powder splits over its crown and streams down both sides.',
  find: {
    en: ['falling dust parts around opening', 'dust curtain splits around a doorway', 'powder falling either side of a gap', 'divided sandfall', 'dust cascading over an arch'],
    zh: ['落尘在洞口两侧分流', '门洞上方分开的尘幕', '沙尘沿拱门两侧落下', '分叉的沙瀑'],
  },
  events: ['level.start', 'chest.open'],
  timing: 'once', duration: 3.4, center: [0, 1.75], extent: 2.05, extentMax: 2.65,
  kind: 'grains', objects: [],
  params: {
    count: { default: 780, min: 420, max: 960, about: 'Number of grains feeding the two falls.' },
    gap: { default: 0.98, min: 0.63, max: 1.32, about: 'Distance from the middle of the passage to the inner fall.' },
    width: { default: 1.78, min: 1.2, max: 2.36, about: 'Width of the continuous curtain before the split.' },
    grain: { default: 0.06, min: 0.041, max: 0.083, about: 'Half size of the larger drifting grains.' },
    fall: { default: 1, min: 0.79, max: 1.16, about: 'Acceleration of the powder under gravity.' },
    pour: { default: 1.28, min: 0.83, max: 1.45, about: 'Seconds of dust pouring from overhead.' },
    eddies: { default: 0.14, min: 0.04, max: 0.26, about: 'Speed of the little eddies that fray both streams.' },
  },
  variants: {
    sand: { about: 'A dense golden sandfall hugs a narrow slit.', colors: ['#e9ae55', '#955830', '#ffd99b'], params: { gap: 0.66, count: 960, grain: 0.052, width: 1.32, pour: 1.44 } },
    breach: { about: 'A quick spill of coarse grit clears a wide breach.', params: { count: 540, grain: 0.081, gap: 1.3, width: 2.22, fall: 1.14, pour: 0.86 } },
    chalk: { about: 'Pale chalk dust drifts in loose curls beside the opening.', colors: ['#ccd6dd', '#77839b', '#fff4de'], speed: 0.78, params: { eddies: 0.25, fall: 0.83, grain: 0.072, width: 2.3 } },
  },
  build(fx) {
    const { count, gap, width, grain, fall, pour, eddies } = fx.p as Record<
      'count' | 'gap' | 'width' | 'grain' | 'fall' | 'pour' | 'eddies', number>;
    const n = count * fx.intensity;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const r = grain * (flat ? 0.88 : 1.66);
    const curl = eddies * (calm ? 0.22 : 1);
    const split = (fx.rand.next() - 0.5) * 0.14;
    const depth = width * 0.31;
    const crown = 2.64;
    const delay = 0.43 / Math.sqrt(fall);
    const gravity = 6.55 * fall;
    const sizeOver = keys([0, 0], [0.09, 1], [0.65, 0.96], [0.87, 0.68], [1, 0]);

    // The whole lip feeds one sheet. Its lower edge overlaps the two deflected streams.
    for (let i = 0; i < 7; i++) {
      const x = split + (i - 3) * width / 7;
      const z = (fx.rand.next() - 0.5) * depth * 0.52;
      fx.sprites({
        name: 'curtain', sprite: 'mote', count: n * 0.085, emit: pour, life: [delay * 1.12, delay * 1.35],
        from: { shape: 'box', at: [x, 3.37], w: width / 5, h: 0.24 },
        flight: { from3d: { shape: 'sphere', at: [x, 3.37, z], r: width / 8 }, flowZ: curl },
        gravity, speed: [0.04, 0.25], spread: Math.PI * 2,
        size: [r * 0.42, r], sizeOver, color: ['secondary', 'primary', 'accent'], alphaOver: fade(0.15, 0.25), glow: 0.08,
        each(p) { p.z += z + (p.r[0] - 0.5) * depth; },
      });
    }

    for (const side of [-1, 1]) {
      // Grains near the centre get the strongest push. Drag turns each shoulder into a vertical fall.
      for (let lane = 0; lane < 3; lane++) {
        const band = width / 6;
        const x = (lane + 0.5) * band;
        const target = gap + lane * band * 0.54;
        const vx = Math.max(0.08, target - x) * 2.8;
        const z = (fx.rand.next() - 0.5) * depth * 0.28;
        fx.sprites({
          name: lane === 0 ? 'innerEdge' : 'drifts', sprite: 'mote', at: delay + lane * 0.026,
          count: n / 6, emit: pour, life: [1.09, 1.41],
          from: { shape: 'box', at: [split + side * x, crown], w: band * 1.12, h: 0.26 },
          flight: { from3d: { shape: 'sphere', at: [split + side * x, crown, z], r: band * 0.6 }, dragZ: 1.25, flowZ: curl },
          dir: side > 0 ? 0 : Math.PI, speed: [vx * (1 - curl), vx * (1 + curl)], spread: 0.12 + curl,
          gravity, drag: 2.65,
          each(p) { p.z += z + (p.r[0] - 0.5) * depth + curl * Math.sin(5 * p.age + p.r[1] * 6.28); },
          size: [r * 0.44, r * 1.12], sizeOver, alphaOver: fade(0.085, 0.28), glow: 0.09,
          color: lane === 0 ? ['accent', 'primary', 'accent'] : ['primary', 'secondary', 'primary'],
        });
      }
    }
    fx.sound('sweep', { at: delay, pitch: 0.74, volume: 0.18 });
  },
});
