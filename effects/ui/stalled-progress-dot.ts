import { defineEffect, ease } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { progressLens } from '../../shapes/progress-lens.ts';

const duration = 1.5;
const step = (x: number) => Math.min(1, Math.max(0, x));

export default defineEffect({
  id: 'ui.stalled-progress-dot',
  title: 'Stalled progress dot',
  category: 'ui',
  use: 'Centre on a loading track when progress stalls: the moving dot brakes, turns grey and shows a pause mark.',
  find: {
    en: ['progress dot freezing grey', 'progress dot turning gray', 'stalled loading indicator', 'paused download', 'progress bar stuck', 'disabled progress marker'],
    zh: ['进度圆点停止变灰', '进度条卡住', '加载停滞', '下载暂停', '进度指示器冻结'],
  },
  events: ['ui.error'],
  timing: 'once', duration,
  extent: 1.65, extentMax: 2.2,
  kind: 'rings', objects: ['track'],
  params: {
    length: { default: 1.38, min: 1.1, max: 1.85, about: 'Half the distance between the ends of the track.' },
    radius: { default: 0.44, min: 0.3, max: 0.56, about: 'Radius of the moving indicator.' },
    width: { default: 0.1, min: 0.06, max: 0.19, about: 'Thickness of the progress line.' },
    stopAt: { default: 0.62, min: 0.4, max: 0.73, about: 'Fraction of the track completed before the dot stalls.' },
    travel: { default: 0.38, min: 0.23, max: 0.52, about: 'Fraction of the play spent advancing before the brake catches.' },
    rim: { default: 0.11, min: 0.055, max: 0.19, about: 'Thickness of the ring which tightens around the stopped dot.' },
    ticks: { default: 6, min: 3, max: 9, about: 'Number of intervals marked along the progress track.' },
  },
  variants: {
    timeout: { about: 'An amber warning catches just short of the final checkpoints.', colors: ['#ffb133', '#96471e', '#fff3bc'], params: { stopAt: 0.73, travel: 0.51, ticks: 8 } },
    compact: { about: 'A short, fine gauge for a small status panel.', scale: 0.77, speed: 1.28, params: { length: 1.12, radius: 0.33, width: 0.07, ticks: 3 } },
    interrupted: { about: 'A large brake ring stops the dot early in a time-sensitive action.', params: { stopAt: 0.41, travel: 0.24, radius: 0.55, rim: 0.18 }, parts: { track: { off: true } } },
  },
  build(fx) {
    const { length, radius, width, stopAt, travel, rim, ticks } = fx.p as Record<'length' | 'radius' | 'width' | 'stopAt' | 'travel' | 'rim' | 'ticks', number>;
    const k = Math.sqrt(fx.intensity);
    const span = length * k;
    const n = Math.round(ticks);
    const start = 0.2;
    const open = (u: number) => ease.outCubic(step(u / 0.105));
    const close = (u: number) => {
      const t = step((0.91 - u) / 0.22);
      return t * t * (3 - 2 * t);
    };
    const x = (u: number) => span * (2 * (start + (stopAt - start) * step(u / travel)) - 1);
    const lock = (u: number) => step((u - travel + 0.025) / 0.145);
    const size = (u: number) => k * open(u) * close(u);
    const trackX = (s: number, u: number) => x(u) + (span * (2 * s - 1) - x(u)) * close(u);
    fx.ribbon({ name: 'track', dur: duration, color: 'secondary', glow: 0,
      alpha: u => step(close(u) * 3), taper: () => 1, path: (s, u) => [trackX(s, u), 0, -0.06 * k], width: u => width * size(u) });
    for (let i = 0; i <= n; ++i) {
      fx.shape(disc, { name: 'track', dur: duration, facing: 'upright', pos: u => [trackX(i / n, u), 0, -0.06 * k],
        color: 'secondary', glow: 0, p: { hole: -0.15, radius: 0.48 },
        size: u => (0.115 + width * 0.93) * size(u), alpha: u => step(close(u) * 2) });
    }
    fx.ribbon({ name: 'progress', dur: duration, color: 'primary', glow: 0.12,
      alpha: u => step(close(u) * 3), taper: () => 1, path: (s, u) => [x(u) - (1 - s) * (x(u) + span) * close(u), 0, 0.02 * k], width: u => 1.16 * width * size(u) });
    const brakeScale = (u: number) => radius * size(u) * (1.87 + 0.36 * Math.sin(Math.PI * lock(u)));
    const dotScale = (u: number) => radius * size(u) * (1.08 - 0.1 * lock(u));
    fx.shape(ring, { name: 'brake', dur: duration, facing: 'upright', pos: u => [x(u), 0, -0.14 * k],
      color: 'accent', glow: 0.17,
      size: brakeScale,
      p: { radius: 0.64, width: u => rim * (0.64 + 0.33 * lock(u)) + 0.052 * fx.look.solid } });
    fx.ribbon({ name: 'brake', dur: duration, segments: 24, color: 'accent', glow: 0.17,
      alpha: u => 0.72 * step(close(u) * 3), taper: () => 0.95,
      width: u => rim * size(u) * (0.55 + 0.28 * lock(u)) * 0.75,
      path: (s, u) => {
        const a = s * Math.PI * 2;
        const r = brakeScale(u) * 0.64;
        return [x(u) + r * Math.cos(a), r * Math.sin(a), 0.18 * k];
      } });
    fx.ribbon({ name: 'dot', dur: duration, segments: 20, color: ['secondary', 'primary'], glow: 0,
      alpha: u => 0.75 * step(close(u) * 3), taper: () => 0.95,
      width: u => Math.max(0.02, radius * 0.14) * size(u),
      path: (s, u) => {
        const a = s * Math.PI * 2;
        const r = dotScale(u) * 0.88;
        return [x(u) + r * Math.cos(a), r * Math.sin(a), -0.05 * k];
      } });
    fx.shape(progressLens, { name: 'dot', dur: duration, facing: 'upright', pos: u => [x(u), 0, 0.12 * k],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      size: dotScale,
      p: { freeze: lock, mute: fx.recoloured('dot') ? 0 : 1 } });
    fx.sound('hit', { at: travel * duration, volume: 0.18 });
  },
});
