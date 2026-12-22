import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { climbingAnt, trunkGrain } from '../../shapes/bark-ants.ts';

type Params = 'width' | 'height' | 'ridges' | 'workers' | 'size' | 'weave' | 'stride' | 'ripple';

function colony(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const w = k * p.width;
  const h = k * p.height;
  const close = { size: keys([0, 1], [0.32, 1], [0.95, 0]) };
  fx.shape(trunkGrain, {
    name: 'bark', size: [w, h], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ridges: p.ridges, ripple: p.ripple, radius: (u) => calm ? 0.42 : 1.85 * u - 0.19 },
    close,
  });

  const n = Math.round(p.workers);
  const offset = fx.rand.next();
  fx.sound('whoosh', { volume: 0.13 });
  for (let i = 0; i < n; i++) {
    const scout = i % 2 === 0;
    const fileCount = scout ? Math.ceil(n / 2) : Math.floor(n / 2);
    const shift = (Math.floor(i / 2) + (scout ? 0.1 : 0.6) + fx.rand.next() * 0.08) / fileCount;
    const scale = Math.min(k * p.size * (scout ? 0.99 : 1.07), h * 0.84 / fileCount);
    const phase = offset + (scout ? 0 : 0.17);
    const travel = (u: number) => (shift + (calm ? 0.018 * Math.sin(TAU * u) : u)) % 1;
    const turn = (u: number) => TAU * (phase + travel(u));
    fx.shape(climbingAnt, {
      name: scout ? 'scouts' : 'workers', color: scout ? 'secondary' : 'accent', color2: 'primary', color3: 'core',
      pos: (u) => [
        w * ((scout ? -0.27 : 0.27) + p.weave * Math.sin(turn(u))),
        h * 1.54 * (travel(u) - 0.5),
      ],
      rot: (u) => -Math.atan(TAU * p.weave * w * Math.cos(turn(u)) / (1.54 * h)),
      size: (u) => scale * Math.max(0, Math.min(1, travel(u) * 7, (1 - travel(u)) * 7)),
      p: { stepPhase: (u) => Math.sin(TAU * (shift + u * (calm ? 1 : Math.round(p.stride)))) },
      glow: 0, close: { size: keys([0, 1], [scout ? 0.26 : 0.32, 0]) },
    });
  }
}

export default defineEffect({
  id: 'nature.bark-ants',
  title: 'Ants climbing tree bark',
  category: 'nature',
  use: 'Centre on a tree trunk for two winding lines of ants marching up its split bark.',
  find: {
    en: ['ants climbing tree bark', 'marching ants', 'ant trail', 'insects crawling up a trunk', 'ant colony'],
    zh: ['蚂蚁爬树皮', '蚁群', '蚂蚁队伍', '昆虫爬树'],
  },
  events: [],
  kind: 'flock',
  objects: ['bark'],
  timing: 'loop',
  duration: 4,
  attack: 0,
  release: 0.55,
  extent: 2.2,
  extentMax: 2.85,
  params: {
    width: { default: 1.74, min: 1.5, max: 2.28, about: 'Half-width of the bark panel in units before cutting its edges.' },
    height: { default: 2.28, min: 1.96, max: 3, about: 'Half-height of the climb in units before cutting the edges.' },
    ridges: { default: 7, min: 4, max: 13, about: 'Number of furrows across the trunk.' },
    workers: { default: 6, min: 3, max: 10, about: 'Ants in both files together, rounded to whole workers.' },
    size: { default: 0.48, min: 0.25, max: 0.57, about: 'Half-size of each ant including its legs and feelers.' },
    weave: { default: 0.14, min: 0.035, max: 0.21, about: 'Sideways detour as a fraction of the panel half-width.' },
    stride: { default: 12, min: 6, max: 18, about: 'Full cycles of leg movement per ascent, rounded to a whole cycle.' },
    ripple: { default: 0, min: 0, max: 1, about: 'Strength of the expanding wave through the bark, 0 for still wood.' },
  },
  variants: {
    fireAnts: {
      about: 'A busy raid of tiny red ants across pale amber timber.',
      colors: ['#edbb76', '#84211a', '#ee3b19'], speed: 1.35,
      params: { size: 0.27, workers: 10, ridges: 11, weave: 0.07 },
    },
    carpenters: {
      about: 'Three big black carpenter ants explore a wide slab of old oak.',
      colors: ['#dc9851', '#40271a', '#1e191d'], speed: 0.68,
      params: { size: 0.48, workers: 3, width: 2.2, ridges: 4, weave: 0.2 },
    },
    barkRipple: {
      about: 'A golden ripple rolls outward through the bare bark of an enchanted tree.',
      colors: ['#99582d', '#46251b', '#ffde84'], speed: 1.6,
      params: { ripple: 1, width: 2.14, ridges: 9 },
      parts: { scouts: { off: true }, workers: { off: true } },
    },
    darkSwarm: {
      about: 'A dense mass of near-black ants boiling fast over deep shadowed bark.',
      colors: ['#6b5239', '#33241a', '#1b161a', '#0e0c10'], speed: 1.6,
      params: { size: 0.5, workers: 10, ridges: 13, weave: 0.21, width: 1.9, height: 2, stride: 16 },
      parts: { scouts: { size: 1.3 }, workers: { size: 1.3 } },
    },
  },
  build(fx) { colony(fx, false); },
  reduced(fx) { colony(fx, true); },
});
