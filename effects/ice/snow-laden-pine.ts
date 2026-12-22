import { defineEffect, fall } from '../../core/index.ts';
import { pineTier } from '../../shapes/snow-laden-pine.ts';

const duration = 3.6;
function settle(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ice.snow-laden-pine',
  title: 'Snow bending pine branches',
  category: 'ice',
  use: 'Place at the middle of a winter pine as successive blankets of snow bow its branches and spill from the tips.',
  find: {
    en: ['layered snow bending pine branches', 'snow laden pine tree', 'evergreen boughs sagging under snow', 'snow sliding off pine branches', 'snowpack on fir needles'],
    zh: ['层层积雪压弯松枝', '松树落雪', '积雪从树枝滑落', '雪压松树'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration,
  extent: 2.35,
  extentMax: 2.8,
  kind: 'deform',
  objects: ['boughs'],
  params: {
    span: { default: 0.83, min: 0.63, max: 0.9, about: 'Reach of the lowest pair of boughs.' },
    depth: { default: 0.175, min: 0.10, max: 0.23, about: 'Thickness of the accumulated snow at each fork.' },
    sag: { default: 0.28, min: 0.12, max: 0.36, about: 'How far the branch tips bend under a full load.' },
    fringe: { default: 0.16, min: 0.10, max: 0.22, about: 'Length of the hanging sprays of pine needles.' },
    slip: { default: 0.18, min: 0.06, max: 0.96, about: 'Fraction of the blanket that slides off before the wood rebounds.' },
    release: { default: 0.62, min: 0.44, max: 0.68, about: 'Point in the play when the first shelf gives way.' },
    count: { default: 36, min: 12, max: 72, about: 'Number of loose flakes settling over the tree.' },
  },
  variants: {
    slidingSnow: {
      about: 'Heavy snow slides down the boughs and breaks into clumps as the bare tips spring back.',
      params: { slip: 0.96, release: 0.45, depth: 0.21, sag: 0.34, count: 18 },
      colors: { secondary: '#134049', primary: '#278674', accent: '#8ecbe3', core: '#f6feff' },
    },
    snowstorm: {
      about: 'A dense squall piles thick banks of snow onto a broad, low pine.',
      params: { span: 0.9, depth: 0.23, count: 72, sag: 0.36, fringe: 0.20, slip: 0.07 },
      speed: 1.25,
    },
    sapling: {
      about: 'A slender young fir catches a light dusting on short sprays of needles.',
      params: { span: 0.64, sag: 0.13, depth: 0.105, fringe: 0.11, count: 14 },
      scale: 0.78,
    },
  },
  build(fx) {
    const p = fx.p;
    const k = Math.sqrt(fx.intensity);
    const scale = 2.15 * k;
    const depthSpread = fx.rand.range(0.85, 1.2);
    const size = (u: number) => scale * (0.66 + 0.34 * settle(u / 0.1)) * (1 - settle((u - 0.84) / 0.15));
    const load = (u: number) => 0.22 + 0.42 * settle(u / 0.23) + 0.36 * settle((u - 0.24) / 0.19);
    for (let j = 0; j < 3; j++) {
      fx.sprites({
        name: 'flurries', sprite: 'mote', count: p.count * fx.intensity / 3, emit: 1.92,
        at: 0.08 * j, from: { shape: 'line', from: [-1.7 * k, 2 * k], to: [1.7 * k, 2 * k] },
        life: [0.76, 1.15], dir: 0, spread: 2.8, speed: [0.06, 0.32], gravity: 5.2 * k,
        size: [0.05 * k, 0.092 * k], sizeOver: u => settle(u / 0.12) * (1 - settle((u - 0.64) / 0.36)),
        color: ['core', 'accent'], glow: 0.16,
        depthOffset: pt => (pt.r[3] - 0.5) * 2.1 * depthSpread * (0.3 + pt.u),
      });
    }
    const planes = [
      { facing: 'upright' as const, snowPos: [0, 0, 0.02] as const },
      { facing: [1, 0, 0] as const, snowPos: [0.02, 0, 0] as const },
    ];
    for (let i = 0; i < 3; i++) {
      const level = 0.49 - 0.35 * i;
      const span = p.span * (0.53 + 0.235 * i);
      const phase = 0.7 + 2.33 * i;
      const release = p.release + 0.032 * i;
      const shift = (u: number) => p.slip * settle((u - release) / 0.125);
      const bend = (u: number) => {
        const r = Math.max(0, (u - release - 0.10) / 0.097);
        const rebound = settle(r) + 0.20 * Math.sin(5 * r) * Math.exp(-1.35 * r);
        return p.sag * (0.68 + 0.16 * i) * (load(u - 0.018 * i) - 0.86 * p.slip * rebound);
      };
      const branch = { span, level, phase, bend, fringe: p.fringe * (0.74 + 0.13 * i) };
      for (const plane of planes) {
        fx.shape(pineTier, {
          name: 'boughs', dur: duration, size, facing: plane.facing,
          color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: branch,
        });
      }
      for (const plane of planes) {
        fx.shape(pineTier, {
          name: 'snowpack', dur: duration, size, facing: plane.facing, pos: plane.snowPos,
          color: 'primary', color2: 'accent', color3: 'core', glow: 0,
          p: { ...branch, snow: 1, slip: shift, depth: u => p.depth * load(u - 0.018 * i) * (0.87 + 0.065 * i) },
        });
      }
      const breakAt = release + 0.088;
      for (const side of [-1, 1]) {
        const a = phase + (side > 0 ? 2.4 : 0);
        const x = span * (0.97 + 0.03 * Math.sin(a)) * side;
        const y = level - 0.15 - 0.035 * Math.cos(a) - bend(breakAt) + 0.064;
        fx.sprites({
          name: 'powder', at: breakAt * duration, from: { shape: 'point', at: [scale * x, scale * y] },
          sprite: 'puff', count: (3 + 9 * p.slip) * fx.intensity, emit: 0.085,
          life: [0.27, 0.51], speed: [0.16 * k, 0.76 * k], dir: side > 0 ? 0 : Math.PI, spread: 0.56,
          gravity: 6.8 * k, size: [0.048 * k, (0.09 + 0.12 * p.slip) * k], sizeOver: fall(0.38),
          color: ['core', 'accent', 'primary'], glow: 0,
          depthOffset: pt => (pt.r[3] - 0.5) * 0.9 * depthSpread * (0.2 + pt.u),
        });
      }
    }
    fx.sound('whoosh', { at: duration * (p.release + 0.07) });
  },
});
