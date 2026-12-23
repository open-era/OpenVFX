import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { beanTable, beanShadow, rollingBean } from '../../shapes/bean-roll.ts';

const duration = 2.2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

export default defineEffect({
  id: 'ambient.bean-roll', category: 'ambient', title: 'Beans rolling across a wooden table',
  use: 'Play at the centre of a kitchen table when a handful of loose beans spills from the left.',
  find: {
    en: ['beans rolling across wooden table', 'loose beans roll and settle', 'coffee beans scattering on wood', 'spilled beans on a tabletop'],
    zh: ['豆子滚过木桌', '咖啡豆滚落散开', '豆子在桌面上滚动'],
  },
  events: ['land'], timing: 'once', duration, extent: 3.2, kind: 'debris', objects: ['table'],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of beans in the handful.' },
    radius: { default: 0.39, min: 0.24, max: 0.43, about: 'Half length of each bean before natural variation.' },
    spread: { default: 1.06, min: 0.56, max: 1.23, about: 'How far the beans fan out across the planks.' },
    travel: { default: 1, min: 0.66, max: 1.08, about: 'Fraction of the usual distance rolled across the table.' },
    rollTime: { default: 1.22, min: 0.86, max: 1.39, about: 'Seconds for the slowest bean to come to rest.' },
    grain: { default: 1, min: 0.55, max: 1.5, about: 'Density of the wood grain around each knot.' },
  },
  variants: {
    espresso: { about: 'Dark roasted coffee beans tumble over a honey oak counter.',
      colors: ['#a0532a', '#431f19', '#ffcc81'], parts: { table: { colors: ['#f8b961', '#aa5326', '#ffdd96'] } }, params: { count: 6, radius: 0.3, grain: 1.3 } },
    kidney: { about: 'Three plump red kidney beans roll slowly apart on pale wood.',
      colors: ['#cf3041', '#550d26', '#ffcd96'], parts: { table: { colors: ['#ffe4af', '#cb8951', '#fff3c5'] } }, params: { radius: 0.43, count: 3, rollTime: 1.38 } },
    quickSpill: { about: 'A fast, tight stream of beans skitters over the game’s own surface.',
      objects: false, params: { count: 6, spread: 0.78, rollTime: 0.91, radius: 0.43 }, speed: 1.18 },
  },
  build(fx) { make(fx); },
  reduced(fx) { make(fx); },
});

function make(fx: Fx): void {
  const { count, radius, spread, travel, rollTime, grain } = fx.p as Record<'count' | 'radius' | 'spread' | 'travel' | 'rollTime' | 'grain', number>;
  const calm = fx.reduced;
  const n = Math.min(6, Math.max(2, Math.round(count * Math.sqrt(fx.intensity))));
  const close = (u: number) => smooth((0.949 - u) / 0.13);
  const open = (u: number) => smooth(u / 0.075) * close(u);
  const offset = fx.rand.range(0, 6.28);
  const timber = ['primary', 'secondary', 'accent'] as const;
  for (const [board, color] of timber.entries()) {
    fx.shape(beanTable, { name: 'table', dur: duration,
      size: [u => 3.05 * open(u), u => 0.45 * 2.04 * open(u)],
      pos: u => [0, ((board - 1) * 0.54 + 0.07) * 2.04 * open(u)],
      color, color2: timber[(board + 1) % 3]!, color3: timber[(board + 2) % 3]!,
      glow: 0, p: { grain, offset, board } });
  }

  // Order the lanes from the back edge to the front, but stagger release and stopping distance independently.
  for (let i = 0; i < n; i++) {
    const lane = 1 - 2 * i / (n - 1);
    const r = radius * fx.rand.range(0.91, 1.12);
    const y = lane * spread + fx.rand.range(-0.075, 0.075);
    const start = -2.16 + fx.rand.range(0, 0.57);
    const target = -0.59 + 2.68 * ((i * 0.618 + 0.3) % 1) + fx.rand.range(-0.12, 0.12);
    const stop = start + (target - start) * travel;
    const distance = (stop - start) * (calm ? 0.26 : 1);
    const delay = 0.12 + (i % 3) * 0.11 + fx.rand.range(0, 0.1);
    const time = rollTime * fx.rand.range(0.81, 1);
    const phase = fx.rand.range(-1.4, 1.4);
    const bend = fx.rand.range(-0.18, 0.18);
    const progress = (u: number) => 1 - (1 - clamp((duration * u - delay) / time)) ** 2;
    const turn = (u: number) => distance * progress(u) / (0.79 * r);
    const x = (u: number) => (stop - distance * (1 - progress(u))) * close(u);
    const row = (u: number) => (y * (calm ? 1 : 0.48 + 0.52 * progress(u)) + bend * Math.sin(Math.PI * progress(u))) * close(u);
    const size = (u: number) => r * smooth((duration * u - delay + 0.06) / 0.16) * smooth((1.92 + 0.045 * (i % 3) - u * duration) / 0.24) * close(u);
    const angle = (u: number) => phase - turn(u) + 0.13 * Math.sin(2 * turn(u));
    fx.shape(beanShadow, { name: 'shadows', dur: duration, pos: u => [x(u) + 0.13*r, row(u) - 0.39*r],
      size: [u => 1.03 * size(u), u => 0.52 * size(u)], color: 'secondary', color2: 'primary',
      alpha: 0.8, glow: 0 });
    fx.shape(rollingBean, { name: 'beans', dur: duration, size, pos: u => [x(u), row(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { angle, side: i % 2 ? 1 : -1, turn: u => phase + 0.65 * turn(u) } });
    if (i < 4) fx.sound('hit', { at: delay + time * 0.13, volume: 0.105, pitch: 1.42 + 0.12 * i });
  }
}
