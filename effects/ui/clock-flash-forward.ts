import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { ring } from '../../shapes/basic.ts';
import { foresightDial, foresightHands, foresightWindow } from '../../shapes/clock-flash-forward.ts';

const duration = 2.4;
const leap = 0.62;
const unit = (t: number) => Math.max(0, Math.min(1, t));

function clocks(calm: boolean) {
  return (fx: Fx) => {
    const { radius, spacing, satellite, start, advance, hold, rim, markers, weight } = fx.p as Record<
      'radius' | 'spacing' | 'satellite' | 'start' | 'advance' | 'hold' | 'rim' | 'markers' | 'weight', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const shine = fx.rand.range(0, TAU);
    const light = fx.look.backdrop === 'light';
    const now = Math.round(start);
    const jump = Math.round(advance);
    const back = leap + 0.24 + hold;
    const enter = (t: number) => ease.outCubic(unit(t / 0.31));
    const leave = (t: number) => 1 - ease.smooth(unit((t - 1.92) / 0.39));
    // The needles, the readout and the returning reflection share one clock.
    const offset = (t: number) => calm ? Number(t >= leap + 0.12 && t < back + 0.08) :
      ease.smooth(unit((t - leap) / 0.24)) - ease.smooth(unit((t - back) / 0.16));
    const minutes = (u: number) => now + jump * offset(u * duration);
    const future = (u: number) => offset(u * duration);
    const body = (u: number) => scale * enter(u * duration) * leave(u * duration);

    for (const side of [-1, 1, 0]) {
      const lag = calm ? 0 : side * 0.075;
      const zBase = side < 0 ? -0.32 * scale : side > 0 ? 0.28 * scale : 0;
      const size = (u: number) => {
        const t = u * duration;
        const pulse = calm ? 0 : 0.085 * Math.max(0, 1 - Math.abs(t - leap - lag - 0.22) / 0.18);
        return scale * (side ? satellite : 1) * enter(t - Math.abs(lag)) * leave(t + Math.abs(lag)) * (1 + pulse);
      };
      const posAt = (zOff: number) => (u: number): Vec3 => {
        const spread = calm ? 1 : enter(u * duration) * leave(u * duration);
        return [scale * spacing * side * spread, scale * (0.08 + (side < 0 ? -0.18 : side * 0.65) * spread),
          zBase * spread + zOff * size(u)];
      };
      const time = (u: number) => offset(u * duration - lag);
      fx.shape(ring, {
        name: 'echo', facing: 'upright', pos: posAt(-0.04), size: u => size(u) * (calm ? 1.13 : 1.45), color: 'accent', color2: 'primary',
        glow: 0.48, alpha: u => Math.sin(Math.PI * unit((u * duration - leap - lag) / 0.6)),
        p: { radius: u => calm ? 0.81 : 0.58 + 0.21 * ease.outCubic(unit((u * duration - leap - lag) / 0.6)),
          width: 0.046, bloom: 0.6 },
      });
      const backDepths = side === 0 ? [-0.14, -0.07, 0] : [-0.11, 0];
      for (const zOff of backDepths) {
        fx.shape(foresightDial, {
          name: 'faces', facing: 'upright', pos: posAt(zOff), size, color: side ? 'accent' : 'secondary', color2: 'primary', color3: side ? 'secondary' : 'accent', glow: 0,
          p: { rim, index: markers, gleam: shine + side * 0.72, future: time,
            sweep: u => calm ? -2 : -1.4 + 2.8 * time(u) },
        });
      }
      fx.shape(foresightHands, {
        name: 'hands', facing: 'upright', pos: posAt(0.045), size, color: 'accent', color2: light ? 'primary' : 'core', color3: light ? 'accent' : 'primary', glow: 0.06,
        p: { minutes: u => now + jump * time(u), weight, future: time },
      });
    }
    for (const zOff of [-0.08, 0]) {
      fx.shape(foresightWindow, {
        name: 'readout', facing: 'upright', pos: u => [0, -1.05 * body(u), (0.22 + zOff) * body(u)], size: [u => 1.29 * body(u), u => 0.44 * body(u)],
        color: 'secondary', color2: 'primary', color3: light ? 'accent' : 'core', glow: 0,
        p: { minutes: u => Math.round(minutes(u)), future },
      });
    }
    fx.sound('sparkle', { at: leap + 0.12, pitch: 1.34, volume: 0.55 });
    fx.sound('sparkle', { at: back + 0.08, pitch: 0.82, volume: 0.33 });
  };
}

export default defineEffect({
  id: 'ui.clock-flash-forward', title: 'Clock flash forward', category: 'ui',
  use: 'Place above a character receiving a premonition to show three clocks jumping ahead and snapping back to the present.',
  find: {
    en: ['clock faces flashing future time', 'flash forward clock hands', 'glimpse of a later hour', 'time skip preview', 'future time vision'],
    zh: ['钟面闪现未来时间', '时钟指针快进又回拨', '预见未来', '时间跳跃预览'],
  },
  events: ['spell.cast'], timing: 'once', duration, extent: 2.95, extentMax: 4.18,
  kind: 'sweep', objects: ['faces', 'hands', 'readout'],
  params: {
    radius: { default: 1.42, min: 1.1, max: 1.76, about: 'Size of the main clock and its companions.' },
    spacing: { default: 1.21, min: 1.08, max: 1.44, about: 'Horizontal distance to each satellite in clock radii.' },
    satellite: { default: 0.54, min: 0.42, max: 0.66, about: 'Size of the smaller faces relative to the main dial.' },
    start: { default: 610, min: 60, max: 840, about: 'Present time in whole minutes after midnight.' },
    advance: { default: 215, min: 45, max: 340, about: 'Minutes into the future shown during the flash.' },
    hold: { default: 0.64, min: 0.34, max: 0.82, about: 'Seconds the clocks stay at the future time before returning.' },
    rim: { default: 0.082, min: 0.05, max: 0.13, about: 'Thickness of the reflective bezel.' },
    markers: { default: 0.145, min: 0.085, max: 0.2, about: 'Length of the twelve hour marks.' },
    weight: { default: 1, min: 0.74, max: 1.35, about: 'Thickness of the hour and minute hands.' },
  },
  variants: {
    nextHour: { about: 'A quick brass reminder of the same minute one hour later.', speed: 1.25,
      colors: ['#ffca65', '#613356', '#ff8944'], params: { advance: 60, hold: 0.39, rim: 0.12 } },
    prophecy: { about: 'Wide violet dials linger on a vision five hours ahead.', speed: 0.83,
      colors: ['#bd9aff', '#433074', '#64ffd3'], params: { spacing: 1.42, satellite: 0.64, advance: 300, hold: 0.81 } },
    analog: { about: 'A compact cluster of bold hands without the numeric display.', scale: 0.82,
      parts: { readout: { off: true } }, params: { weight: 1.32, markers: 0.19, spacing: 1.11, advance: 145 } },
  },
  build: clocks(false), reduced: clocks(true),
});
