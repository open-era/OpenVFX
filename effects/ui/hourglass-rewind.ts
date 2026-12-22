import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { rewindSweep, rewindTimer } from '../../shapes/ui-hourglass-rewind.ts';

export default defineEffect({
  id: 'ui.hourglass-rewind',
  title: 'Hourglass rewinds to upright',
  category: 'ui',
  use: 'Centre on a timer or ability slot when time is restored and the inverted hourglass swings back upright.',
  find: {
    en: ['hourglass rewinds to upright', 'turn hourglass back upright', 'sand timer flips back', 'rewind time', 'reset cooldown', 'reverse sand flow'],
    zh: ['沙漏倒转回正', '沙漏翻转', '时间回溯', '沙粒倒流', '冷却重置'],
  },
  events: ['ui.ready'],
  timing: 'once', duration: 1.95, extent: 2.12, extentMax: 2.65,
  kind: 'sweep', objects: ['frame', 'glass', 'sand'],
  params: {
    radius: { default: 2, min: 1.4, max: 2.5, about: 'Outside radius of the clock dial and the timer it surrounds.' },
    breadth: { default: 1, min: 0.77, max: 1.16, about: 'Width of the paired bulbs and their end caps.' },
    stock: { default: 1, min: 0.76, max: 1.35, about: 'Thickness of the cage posts and stepped caps.' },
    load: { default: 0.65, min: 0.46, max: 0.76, about: 'Depth of the sand drawn back into the upper bulb.' },
    tilt: { default: 2.54, min: 1.15, max: 3.14, about: 'Starting clockwise tilt of the hourglass in radians.' },
    turn: { default: 0.52, min: 0.34, max: 0.61, about: 'Fraction of the play spent rotating back to vertical.' },
    ticks: { default: 20, min: 8, max: 32, about: 'Number of minute marks in opposed pairs around the dial.' },
    sweep: { default: 1.86, min: 0.78, max: 2.55, about: 'Length of each rewind arrow in radians.' },
    weight: { default: 1, min: 0.67, max: 1.22, about: 'Breadth of the arrows and minute marks.' },
  },
  variants: {
    pocket: { about: 'A quick, narrow timer with short arrows for small ability slots.', scale: 0.76, speed: 1.35,
      params: { breadth: 0.82, tilt: 1.6, ticks: 8, sweep: 1, stock: 1.25 } },
    antique: { about: 'A weighty brass clock makes a slow half turn for a restored checkpoint.', speed: 0.83,
      colors: ['#ecaa47', '#783747', '#ffe39c', '#fffae5'], params: { tilt: 3.14, stock: 1.31, turn: 0.6, ticks: 30, load: 0.74 } },
    frost: { about: 'Long ice-blue arrows turn around a wide glass with no minute marks.',
      colors: ['#60dffc', '#4856ba', '#cefff6'], params: { breadth: 1.14, sweep: 2.52, weight: 1.19 }, parts: { dial: { off: true } } },
  },
  build(fx) {
    const { radius, breadth, stock, load, tilt, turn, ticks, sweep, weight } = fx.p as Record<
      'radius' | 'breadth' | 'stock' | 'load' | 'tilt' | 'turn' | 'ticks' | 'sweep' | 'weight', number>;
    const calm = fx.reduced;
    const r = radius * Math.sqrt(fx.intensity);
    const grain = fx.rand.next();
    const phase = fx.rand.range(-0.24, 0.24);
    const land = 0.1 + turn;
    const progress = (u: number) => ease.smooth(clamp01((u - 0.1) / turn));
    const settle = (u: number) => Math.sin(Math.PI * clamp01((u - land) / 0.105));
    const rot = (u: number) => -tilt * (calm ? 0.12 : 1) * (1 - progress(u)) + (calm ? 0 : 0.095 * settle(u));
    const close = (u: number) => 1 - ease.smooth(clamp01((u - 0.8) / 0.18));
    const body = (u: number) => r * 0.635 * ease.outCubic(clamp01(u / 0.13)) * close(u) * (1 + 0.042 * settle(u));
    const face = (u: number) => 1.16 * r * ease.outCubic(clamp01(u / 0.16)) * close(u);
    const draw = (u: number) => ease.smooth(clamp01((u - 0.18) / (turn + 0.045)));

    // The dial stands at the back, the rewind arrows sweep in front of it, and the hourglass turns in front of both
    // with its cage standing proud of the glass and sand.
    fx.shape(rewindSweep, { name: 'dial', size: face, color: 'secondary', color2: 'primary',
      facing: 'upright', pos: [0, 0, -0.16 * r],
      p: { dial: 1, ticks, weight, phase } });
    fx.shape(rewindSweep, { name: 'arrows', size: face, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.26,
      facing: 'upright', pos: [0, 0, -0.11 * r],
      p: { sweep, weight, phase: u => phase + 0.57 + (calm ? 0.16 : tilt) * progress(u) } });
    fx.shape(rewindTimer, { name: 'glass', size: body, rot, color: 'primary', color2: 'core', color3: 'core',
      facing: 'upright', pos: [0, 0, 0],
      p: { breadth } });
    fx.shape(rewindTimer, { name: 'sand', size: body, rot, color: 'accent', color2: 'secondary', color3: 'core',
      facing: 'upright', pos: [0, 0, 0.005 * r],
      p: { layer: 1, breadth, draw, load, grain } });
    fx.shape(rewindTimer, { name: 'frame', size: body, rot, color: 'primary', color2: 'secondary', color3: 'accent',
      facing: 'upright', pos: [0, 0, 0.07 * r],
      p: { layer: 2, breadth, stock } });
    fx.signal('upright', (land + 0.105) * fx.duration);
    fx.sound('hit', { at: land * fx.duration, pitch: 1.6, volume: 0.26 });
  },
});
