import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { clockBezel, clockMist, clockNeedles, clockWave } from '../../shapes/misty-clock-rings.ts';

export default defineEffect({
  id: 'light.misty-clock-rings',
  title: 'Misty clock rings',
  category: 'light',
  use: 'Centre on a countdown or time spell to send a pair of light rings through mist with each tick.',
  find: {
    en: ['misty clock ticking light rings', 'clock ticks radiate through fog', 'luminous countdown ripples', 'clock hand time pulse'],
    zh: ['雾中时钟滴答光环', '钟表发光波纹', '倒计时光圈', '时光涟漪'],
  },
  events: ['attack.warning'],
  timing: 'once', duration: 2.8, elemental: true,
  extent: 2.65, extentMax: 3.55,
  kind: 'rings', objects: ['dial', 'hands'],
  params: {
    ticks: { default: 4, min: 3, max: 5, about: 'Number of audible hand steps and pairs of ripples.' },
    radius: { default: 1.05, min: 0.8, max: 1.28, about: 'Radius of the clock face in units.' },
    reach: { default: 1.38, min: 0.82, max: 1.92, about: 'Distance the light travels beyond the dial.' },
    width: { default: 0.061, min: 0.035, max: 0.11, about: 'Thickness of the leading crest in units.' },
    veil: { default: 0.6, min: 0.3, max: 0.95, about: 'Density of the mist banks around the dial.' },
    drift: { default: 1.1, min: 0.35, max: 2.1, about: 'Distance the folds of mist drift during the countdown.' },
    weight: { default: 1, min: 0.77, max: 1.45, about: 'Weight of the hands, bezel and hour marks.' },
    spacing: { default: 0.13, min: 0.08, max: 0.21, about: 'Delay in seconds between a crest and its echo.' },
  },
  variants: {
    midnight: { about: 'A slow violet clock in thick drifting fog for an approaching deadline.',
      colors: ['#9e95ff', '#5143b0', '#69f6ff'], speed: 0.75, params: { veil: 0.92, ticks: 3, reach: 1.8 } },
    alarm: { about: 'A heavy amber dial with quick, broad warning rings.',
      colors: ['#ffc649', '#e95a38', '#ffeeb5'], speed: 1.14, params: { ticks: 5, weight: 1.4, width: 0.1, spacing: 0.09 } },
    pocket: { about: 'A compact clock with short, fine echoes for a status icon.',
      scale: 0.72, params: { radius: 1.25, reach: 0.86, veil: 0.35, width: 0.04, spacing: 0.17 } },
  },
  build(fx) {
    const { ticks, radius, reach, width, veil, drift, weight, spacing } = fx.p as Record<
      'ticks' | 'radius' | 'reach' | 'width' | 'veil' | 'drift' | 'weight' | 'spacing', number>;
    const n = Math.round(ticks);
    const calm = fx.reduced;
    const size = Math.sqrt(fx.intensity);
    const end = radius + reach;
    const field = end * 1.08;
    const grain = fx.rand.next() * 23;
    const hour = -TAU * (0.12 + 0.16 * fx.rand.next());
    const first = 0.2;
    const interval = 1.44 / (n - 1);
    const step = (u: number) => (u * 2.8 - first) / interval;
    const beat = (u: number) => {
      const t = step(u);
      return t < 0 || t >= n ? 0 : (1 - clamp01((t - Math.floor(t)) * interval / 0.24)) ** 2;
    };
    const hand = (u: number) => {
      const t = clamp01((step(u) + 0.13) / n) * n;
      const click = Math.floor(t) + ease.outCubic(clamp01((t % 1) / (calm ? 0.7 : 0.22)));
      return (click - 0.5) * TAU / (calm ? 30 : 12);
    };
    const reveal = keys([0, 0], [0.055, 1], [0.76, 1], [0.91, 0]);
    const face = (u: number) => size * radius / 0.875 * ease.outCubic(reveal(u));
    const flow = (u: number) => u * drift * (calm ? 0.2 : 1);
    const waveRadius = (age: number, distance: number) =>
      (radius + distance * (calm ? 0.28 + 0.28 * age : 1 - (1 - age) ** 1.75)) / field;
    const front = (u: number, back: number) => {
      const t = step(u);
      const index = Math.min(Math.floor(t), n - 1) - back;
      const age = (t - index) * interval / 0.88;
      return index < 0 || age > 1 ? -1 : waveRadius(age, reach);
    };
    const mistLife = keys([0, 0], [0.15, 1], [0.68, 1], [0.89, 0]);
    fx.shape(clockMist, {
      name: 'mist', pos: [0, 0, -0.06], facing: 'upright', dur: 2.8, size: field * size, color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: mistLife, glow: 0.16,
      p: { grain, veil, hole: 0.91 * radius / field, drift: flow, pulse: u => beat(u) * (calm ? 0.1 : 0.6),
        front: u => front(u, 0), previous: u => front(u, 1) },
    });
    for (let i = 0; i < n; i++) {
      const at = first + i * interval;
      fx.sound('pop', { at, pitch: i % 2 ? 1.55 : 1.85, volume: 0.23 });
      for (const echo of [false, true]) {
        const start = at + (echo ? spacing : 0);
        const dur = echo ? 0.76 : 0.88;
        const travel = reach * (echo ? 0.85 : 1);
        const fade = keys([0, 0], [0.085, 1], [0.39, 0.96], [0.93, 0]);
        fx.shape(clockWave, {
          name: echo ? 'echo' : 'rings', at: start, dur, size: field * size,
          pos: echo ? (u) => [0, 0, -0.02 + 0.08 * u] : (u) => [0, 0, 0.02 + 0.14 * u], facing: 'upright',
          color: echo ? 'primary' : 'accent', color2: echo ? 'secondary' : 'primary', color3: echo ? 'accent' : 'core',
          glow: echo ? 0.48 : 0.8,
          p: { grain, drift: u => flow((start + u * dur) / 2.8), fade,
            width: width * (echo ? 0.67 : 1) / field,
            radius: u => waveRadius(u, travel) },
        });
      }
    }
    fx.shape(clockBezel, {
      name: 'dial', pos: [0, 0, 0], facing: 'upright', dur: 2.8, size: face, alpha: reveal, glow: 0.35,
      color: 'primary', color2: 'secondary', color3: 'accent', p: { weight, beat },
    });
    fx.shape(clockNeedles, {
      name: 'hands', pos: [0, 0, 0.045], facing: 'upright', dur: 2.8, size: face, alpha: reveal, glow: 0.46,
      color: 'core', color2: 'accent', color3: 'primary', p: { angle: hand, hour, weight, beat },
    });
  },
});
