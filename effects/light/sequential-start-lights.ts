import { defineEffect, ease, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { startLens, startSocket } from '../../shapes/sequential-start-lights.ts';

export default defineEffect({
  id: 'light.sequential-start-lights',
  title: 'Sequential start lights',
  category: 'light',
  use: 'Centre the row above a starting line and release the racers on the go signal when the final red lamp turns green.',
  find: {
    en: ['sequential red lights turning green', 'race start countdown', 'red to green signal lights', 'starting grid lamps', 'ready set go lights'],
    zh: ['红灯依次变绿', '赛车起跑灯', '起跑倒计时', '发车信号灯'],
  },
  events: ['ui.ready'],
  timing: 'once', duration: 2.4, extent: 2.75, extentMax: 5.2,
  kind: 'lamprow', objects: ['sockets'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of lamps in the row.' },
    radius: { default: 0.46, min: 0.32, max: 0.52, about: 'Outer radius of each lamp in units.' },
    spacing: { default: 2.2, min: 2, max: 2.72, about: 'Distance between lamp centres in lamp radii.' },
    lens: { default: 0.73, min: 0.6, max: 0.83, about: 'Share of each socket occupied by the glass.' },
    sweep: { default: 1.28, min: 0.8, max: 1.52, about: 'Seconds between the first and last changes to green.' },
    weight: { default: 0.12, min: 0.08, max: 0.17, about: 'Stroke radius of the stop bar and check in lens units.' },
    pulse: { default: 1.42, min: 1.18, max: 1.7, about: 'Reach of the confirmation ring in lamp radii.' },
  },
  variants: {
    sprint: { about: 'Three large lamps clear in quick succession for a sprint.', params: { count: 3, radius: 0.52, lens: 0.83, sweep: 0.8 }, speed: 1.25 },
    runway: { about: 'Seven small, widely spaced beacons mark a long launch strip.', params: { count: 7, radius: 0.38, spacing: 2.64, sweep: 1.52, weight: 0.16 } },
    dashboard: { about: 'Four close indicator lights sit flush on an existing panel.', params: { count: 4, radius: 0.35, spacing: 2, lens: 0.8 }, parts: { sockets: { off: true } } },
  },
  build(fx) {
    const { count, radius, spacing, lens, sweep, weight, pulse } = fx.p as Record<
      'count' | 'radius' | 'spacing' | 'lens' | 'sweep' | 'weight' | 'pulse', number>;
    const n = Math.round(count);
    const r = radius * Math.sqrt(fx.intensity);
    const first = 0.38;
    const dur = fx.duration;
    const tilt = fx.rand.range(0.1, 0.64);
    const body = (u: number) => {
      const close = Math.min(1, Math.max(0, (u - 0.84) / 0.12));
      return r * ease.outCubic(Math.min(1, u / 0.08)) * (1 - close * close * (3 - 2 * close));
    };
    for (let i = 0; i < n; ++i) {
      const x = (i - (n - 1) / 2) * r * spacing;
      const at = first + sweep * i / (n - 1);
      const ready = (u: number) => u * dur >= at ? 1 : 0;
      const surge = (u: number) => fx.reduced ? 0 : Math.max(0, 1 - Math.abs(u * dur - at) / 0.16) ** 2;
      const glass = (u: number) => body(u) * lens * (1 + 0.07 * surge(u));
      fx.shape(startSocket, {
        name: 'sockets', dur, pos: [x, 0], size: body, color: 'secondary', color2: 'accent', color3: 'primary',
        p: { seat: lens * 0.85, tilt },
      });
      fx.shape(startLens, {
        name: 'lamps', dur, pos: [x, 0], size: glass, color: 'bad', color2: 'good', color3: 'core', glow: 0.32,
        p: { ready, surge, weight, gleam: fx.rand.range(-0.31, 0.12) },
      });
      if (!fx.reduced) {
        fx.shape(ring, {
          name: 'pulse', at, dur: 0.24, pos: [x, 0], size: r * pulse, color: 'good', color2: 'core', glow: 0.65,
          p: { radius: ramp(lens / pulse, 0.94, ease.outCubic), width: ramp(0.13, 0, ease.out) },
          alpha: u => 1 - u * u,
        });
      }
      fx.sound('hit', { at, pitch: 1.1 + 0.65 * i / (n - 1), volume: i === n - 1 ? 0.32 : 0.18 });
    }
    fx.signal('go', first + sweep);
  },
});
