import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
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
    const closingAll = () => ({ size: keys([0, 1], [0.85, 0]), alpha: (u: number) => Math.max(0, 1 - u) ** 1.8 });
    const dvx = Math.max(p.depth, 0.02);
    const dvy = dvx * 0.82;
    const hw = 0.5 * p.tread;
    const th = Math.max(p.thick, 0.02);
    const xStairs = 0.5 * (steps - 1) * p.run + hw + dvx;
    const xLamp = 0.5 * (steps - 1) * p.run + dvx * 0.5 + Math.max(p.glow * 0.95, 0.62) + 0.1;
    const yTopStairs = 0.5 * (steps - 1) * p.rise + dvy;
    const yBotStairs = 0.5 * (steps - 1) * p.rise + th;
    const yTopLamp = 0.5 * (steps - 1) * p.rise + dvy * 0.5 + 1.05 * p.lantern + Math.max(p.glow * 0.95, Math.max(1.51 * p.lantern, 0.88));
    const yBotLamp = 0.5 * (steps - 1) * p.rise + th + Math.max(0, p.glow * 0.95 - dvy * 0.5 - 1.05 * p.lantern) + 0.05;
    const reach = Math.max(xStairs, xLamp, yTopStairs, yTopLamp, yBotStairs, yBotLamp);
    const fit = Math.min(1, (EXTENT * 0.94) / Math.max(reach, 0.1));
    const scaleRatio = size / EXTENT;
    const stepZ = (k: number): number => -(k - (steps - 1) * 0.5) * Math.max(p.depth, 0.18) * 1.45;
    const sAt = (u: number): number => {
      if (calm) return Math.floor((steps - 1) * 0.5) + 0.16 * Math.sin(u * TAU);
      const u2 = (u + phase) % 1;
      return -0.35 + u2 * ((steps - 1) + 0.7);
    };
    const envAt = (u: number): number => {
      if (calm) return 1;
      const u2 = (u + phase) % 1;
      return ease.smooth(clamp01(u2 / 0.09)) * (1 - ease.smooth(clamp01((u2 - 0.91) / 0.09)));
    };
    const lampAt = (u: number): [number, number, number] => {
      const s = sAt(u);
      const kf = Math.floor(s);
      const fr = s - kf;
      const lift = ease.smooth(clamp01((fr - 0.5) / 0.46));
      const lx = (s - 0.5 * (steps - 1)) * p.run + dvx * 0.5;
      const ly = (kf - 0.5 * (steps - 1)) * p.rise + lift * p.rise + dvy * 0.5 + p.lantern * 1.05;
      return [lx * fit * scaleRatio, ly * fit * scaleRatio, stepZ(s)];
    };
    // Back-to-front stone slabs stepped cleanly into Z depth so the flight recedes diagonally in 3D.
    for (let k = steps - 1; k >= 0; k--) {
      fx.shape(lanternClimb, {
        name: 'stairs', dur: DURATION, pos: [0, 0, stepZ(k)], facing: 'upright', size, close: closing(),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { ...base, layer: 0, onlyStep: k },
      });
    }
    // 3D glowing trail ribbon linking the lantern's ascent path through the stepped depth planes.
    fx.ribbon({
      name: 'halo', dur: DURATION, segments: 24,
      path: (q, u) => {
        const back = calm ? u : (u - 0.09 * (1 - q) + 1) % 1;
        return lampAt(back);
      },
      width: (u) => 0.14 * p.lantern * Math.sqrt(fx.intensity) * envAt(u),
      taper: (q) => Math.sin(Math.PI * clamp01(q)) * (0.35 + 0.65 * q),
      color: ['secondary', 'primary', 'core'],
      alpha: 0.72, glow: 0.85,
      close: closingAll(),
    });
    fx.shape(lanternClimb, {
      name: 'halo', dur: DURATION, pos: (u) => [0, 0, stepZ(sAt(u))], facing: 'upright', size, close: closing(),
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.85,
      p: { ...base, layer: 1 },
    });
    fx.shape(lanternClimb, {
      name: 'lantern', dur: DURATION, pos: (u) => [0, 0, stepZ(sAt(u)) + 0.05], facing: 'upright', size, close: closing(),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.12,
      p: { ...base, layer: 2 },
    });
    fx.shape(lanternClimb, {
      name: 'embers', dur: DURATION, pos: (u) => [0, 0, stepZ(sAt(u)) + 0.08], facing: 'upright', size, close: closing(),
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.9,
      p: { ...base, layer: 3 },
    });
    // Rising embers scattered along the climbing 3D staircase depth.
    fx.sprites({
      name: 'embers', sprite: 'mote', dur: DURATION, rate: calm ? 4 : 9, life: [0.3, 0.5],
      from: { shape: 'box', w: 0.4 * scaleRatio, h: 0.4 * scaleRatio, at: [0, 0] },
      dir: Math.PI * 0.5, spread: 0.9, speed: [0.35, 0.85], drag: 1.4, gravity: -0.35,
      size: [0.032 * scaleRatio, 0.068 * scaleRatio],
      sizeOver: keys([0, 0.5], [0.25, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.85,
      depthOffset: (pt) => {
        const k = pt.r[0] * (steps - 1);
        return stepZ(k) + (pt.r[3] - 0.5) * 0.55;
      },
      each: (pt) => {
        const k = pt.r[0] * (steps - 1);
        pt.x += (k - 0.5 * (steps - 1)) * p.run * fit * scaleRatio;
        pt.y += (k - 0.5 * (steps - 1)) * p.rise * fit * scaleRatio;
      },
      close: closingAll(),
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
