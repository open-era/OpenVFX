import { defineEffect } from '../../core/index.ts';
import { lanternClimb } from '../../shapes/lantern-climbing-stairs.ts';

const DURATION = 3;
const EXTENT = 2.6;

type Params = 'steps' | 'run' | 'rise' | 'tread' | 'thick' | 'depth' | 'glow' | 'lantern' | 'linger' | 'flicker';

const closing = () => ({ alpha: (u: number) => Math.max(0, 1 - u) ** 1.8 });

function draw(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const p = fx.p as Record<Params, number>;
    const steps = Math.max(2, Math.round(p.steps));
    const size = EXTENT * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 1);
    const base = {
      steps, run: p.run, rise: p.rise, tread: p.tread, thick: p.thick, depth: p.depth,
      glow: p.glow, lantern: p.lantern, linger: p.linger, flicker: p.flicker,
      phase, calm: calm ? 1 : 0, power: 0.75 + 0.25 * Math.sqrt(fx.intensity), nominal: EXTENT,
    };
    fx.shape(lanternClimb, {
      name: 'stairs', dur: DURATION, size, close: closing(),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...base, layer: 0 },
    });
    fx.shape(lanternClimb, {
      name: 'halo', dur: DURATION, size, close: closing(),
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.85,
      p: { ...base, layer: 1 },
    });
    fx.shape(lanternClimb, {
      name: 'lantern', dur: DURATION, size, close: closing(),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.12,
      p: { ...base, layer: 2 },
    });
    fx.shape(lanternClimb, {
      name: 'embers', dur: DURATION, size, close: closing(),
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.9,
      p: { ...base, layer: 3 },
    });
    fx.sound('fire', { loop: true, volume: calm ? 0.14 : 0.22 });
  };
}

export default defineEffect({
  id: 'light.lantern-climbing-stairs',
  title: 'Lantern climbing endless stairs',
  category: 'light',
  use: 'Place over a stairway to show a lantern’s warm glow climbing the treads in a seamless loop.',
  find: {
    en: ['lantern light climbing endless stairs', 'lantern glow moving up stair treads', 'looping staircase lantern climb', 'ascending stair lamp'],
    zh: ['灯笼光沿无尽台阶攀升', '沿楼梯向上移动的灯光', '循环上升的灯笼', '无尽阶梯灯火'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: DURATION,
  release: 0.5,
  extent: EXTENT,
  kind: 'glow',
  objects: ['stairs', 'lantern'],
  params: {
    steps: { default: 6, min: 4, max: 8, about: 'Number of stone steps in the flight.' },
    run: { default: 0.6, min: 0.44, max: 0.74, about: 'Horizontal spacing between neighbouring steps.' },
    rise: { default: 0.46, min: 0.4, max: 0.56, about: 'Vertical spacing between neighbouring steps.' },
    tread: { default: 1.04, min: 0.78, max: 1.28, about: 'Length of each step slab.' },
    thick: { default: 0.26, min: 0.18, max: 0.32, about: 'Thickness of the step slabs.' },
    depth: { default: 0.24, min: 0.12, max: 0.34, about: 'Depth of the oblique projection on every step.' },
    glow: { default: 0.74, min: 0.48, max: 0.96, about: 'Reach of the lantern halo in units.' },
    lantern: { default: 0.29, min: 0.18, max: 0.34, about: 'Size of the lantern body.' },
    linger: { default: 0.7, min: 0.2, max: 1.1, about: 'How many steps behind the lantern a tread stays lit.' },
    flicker: { default: 0.16, min: 0, max: 0.36, about: 'Depth of the flame flicker; 0 for a steady glow.' },
  },
  variants: {
    coldCellar: {
      about: 'A cold blue lantern climbs a tall, steep flight in slow motion.',
      colors: ['#7fc8ff', '#33418f', '#e8fbff'],
      params: { steps: 8, rise: 0.54, run: 0.68, glow: 0.86, linger: 0.72 },
      speed: 0.72,
    },
    rushedTorch: {
      about: 'A quick, flickering torch sprints up four short steps.',
      colors: ['#ff8a3c', '#8a2f2f', '#fff0a8'],
      params: { steps: 4, run: 0.74, rise: 0.56, tread: 0.92, glow: 0.92, lantern: 0.31, flicker: 0.33, linger: 0.22 },
      speed: 1.45,
    },
    quietWatchman: {
      about: 'A steady watchman’s lamp leaves a long warm afterglow on the steps.',
      colors: ['#ffd27a', '#6b4423', '#fff7d6'],
      params: { flicker: 0, linger: 0.82, glow: 0.9, run: 0.66 },
      speed: 0.55,
    },
    candlelit: {
      about: 'A small candle lantern climbs many narrow, shallow steps with a thin halo.',
      colors: ['#ffcf8a', '#5b3b5e', '#fff1c9'],
      params: { steps: 8, run: 0.46, rise: 0.4, tread: 0.9, thick: 0.19, depth: 0.16, lantern: 0.19, glow: 0.58, linger: 0.45 },
      speed: 0.9,
    },
  },
  build: draw(false),
  reduced: draw(true),
});
