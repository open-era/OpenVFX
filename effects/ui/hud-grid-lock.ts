import { defineEffect } from '../../core/index.ts';
import type { EffectDef } from '../../core/types.ts';

const duration = 1.25;

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function makeGrid(motion: number): EffectDef['build'] {
  return function build(fx) {
    const { steps, radius, height, travel, length, stroke, lockTime, bracket } = fx.p as Record<
      'steps' | 'radius' | 'height' | 'travel' | 'length' | 'stroke' | 'lockTime' | 'bracket', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(steps);
    const dx = radius / n;
    const dy = height;
    const weight = k * stroke * (1 + 0.13 * fx.look.solid);
    const arrival = lockTime / duration;
    const exit = (u: number) => 1 - smooth((u - 0.73) / 0.21);
    const open = (u: number) => smooth(u / 0.11);
    const click = (u: number) => smooth((u - arrival + 0.07) / 0.07) * (1 - smooth((u - arrival) / 0.14));
    const line = { dur: duration, segments: 2, taper: () => 1, head: 1, tail: 0,
      alpha: (u: number) => 1 - smooth((u - 0.79) / 0.16) };

    // Rule in the guides from the centre; pull them back before the ticks let go.
    for (const vertical of [false, true]) {
      const count = vertical ? n : 1;
      for (let i = -count; i <= count; i++) {
        const span = vertical ? height : radius;
        const offset = i * (vertical ? dx : dy);
        const start = Math.abs(i) * 0.026;
        const reach = (u: number) => smooth((u - start) / (arrival * 0.82)) * (1 - smooth((u - 0.63) / 0.19));
        fx.ribbon({ ...line, name: 'grid', color: 'secondary', glow: 0.18,
          width: u => weight * 0.54 * reach(u),
          path: (s, u) => {
            const along = (2 * s - 1) * (span + length * 0.45) * reach(u);
            return vertical ? [offset * k, along * k] : [along * k, offset * k];
          },
        });
      }
    }

    // The two halves of each cross come from opposite rails. Outside columns dock first.
    for (let col = -n; col <= n; col++) {
      for (let row = -1; row <= 1; row++) {
        const x = col * dx, y = row * dy;
        const rank = (Math.abs(col) / n + Math.abs(row)) / 2;
        const dock = arrival * (1 - 0.36 * rank);
        const start = fx.rand.range(0.005, 0.09);
        const sign = fx.rand.range(-1, 1) < 0 ? -1 : 1;
        const slip = travel * motion * fx.rand.range(0.56, 1);
        const half = Math.min(length, dx * 0.32, dy * 0.32) * (row === 0 || col === 0 ? 1 : 0.78);
        for (const vertical of [false, true]) {
          const side = vertical ? (row || sign) : (col === 0 ? -sign : Math.sign(col));
          const delta = (u: number) => {
            const t = (u - start) / (dock - start);
            return side * slip * (1 - smooth(t) - 0.095 * Math.sin(Math.PI * smooth((t - 0.77) / 0.23)));
          };
          const appear = (u: number) => smooth((u - start) / 0.075);
          const hold = (u: number) => 1 - smooth((u - 0.79 + 0.1 * rank) / 0.16);
          const seat = (u: number) => 1 - smooth(Math.abs(u - dock) / 0.075);
          fx.ribbon({ ...line, name: vertical ? 'uprights' : 'ticks', color: vertical ? 'accent' : 'primary', glow: 0.48,
            width: u => weight * appear(u) * hold(u) * (1 + 0.45 * seat(u)),
            path: (s, u) => {
              const d = (2 * s - 1) * half * hold(u) * (1 + 0.32 * seat(u)) + delta(u);
              return vertical ? [x * k, (y + d) * k] : [(x + d) * k, y * k];
            },
          });
        }
      }
    }

    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      for (const vertical of [false, true]) {
        fx.ribbon({ ...line, name: 'brackets', color: vertical ? 'secondary' : 'primary', glow: 0.32,
          width: u => weight * 1.22 * open(u) * exit(u),
          path: (s, u) => {
            const gap = 0.16 + length + motion * travel * 0.58 * (1 - smooth(u / arrival));
            const arm = bracket * open(u) * exit(u) * s - stroke * 0.5;
            return [sx * k * (radius + gap - (vertical ? 0 : arm)), sy * k * (height + gap - (vertical ? arm : 0))];
          },
        });
      }
      fx.ribbon({ ...line, name: 'lock', color: 'core', glow: 0.65,
        width: u => weight * 0.87 * smooth((u - arrival + 0.085) / 0.085) * exit(u),
        path: (s, u) => {
          const r = k * Math.min(dx, dy) * (0.41 + motion * 0.11 * click(u)) * exit(u);
          return [sx * r * s, sy * r * (1 - s)];
        },
      });
    }
    fx.signal('locked', lockTime);
    fx.sound('hit', { at: lockTime, pitch: 1.9, volume: 0.23 });
  };
}

export default defineEffect({
  id: 'ui.hud-grid-lock',
  title: 'HUD ticks locking into grid',
  category: 'ui',
  use: 'Centre on a target or placement preview when the HUD snaps its calibration marks to a grid.',
  find: {
    en: ['hud ticks locking into grid', 'targeting grid snap', 'calibration tick marks', 'crosshair lattice alignment', 'scanner lock on'],
    zh: ['抬头显示刻度锁定网格', '瞄准网格对齐', '扫描锁定', '刻度吸附', '准星校准'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 2.1, extentMax: 2.85,
  kind: 'hud', objects: [],
  params: {
    steps: { default: 2, min: 1, max: 3, about: 'Columns of ticks on each side of the centre column.' },
    radius: { default: 1.35, min: 1.05, max: 1.8, about: 'Distance from the target to either outer column.' },
    height: { default: 0.82, min: 0.55, max: 1.35, about: 'Distance from the centre row to the top and bottom guides.' },
    travel: { default: 0.52, min: 0.18, max: 0.8, about: 'How far the loose ticks slide along their rails before locking.' },
    length: { default: 0.155, min: 0.095, max: 0.235, about: 'Half-length of each tick, capped to leave space between neighbours.' },
    stroke: { default: 0.082, min: 0.055, max: 0.105, about: 'Line weight of the ticks and matching frame.' },
    lockTime: { default: 0.56, min: 0.38, max: 0.76, about: 'Seconds before the last pair of ticks meet and the diamond closes.' },
    bracket: { default: 0.34, min: 0.17, max: 0.56, about: 'Length of each corner arm around the grid.' },
  },
  variants: {
    compact: { about: 'A quick three-column lock for a small placement cursor.', scale: 0.72, speed: 1.32, params: { steps: 1, radius: 1.05, height: 0.72, travel: 0.26, stroke: 0.085 } },
    survey: { about: 'A wide seven-column survey overlay that calibrates slowly.', colors: ['#42e8db', '#287cbd', '#ffcc56'], params: { steps: 3, radius: 1.8, height: 0.66, lockTime: 0.74, length: 0.12 } },
    pinpoint: { about: 'A tall amber sight with bold marks and no guide lines for busy backgrounds.', colors: ['#ffac38', '#ff6644', '#ffed9b'], params: { radius: 1.1, height: 1.32, stroke: 0.09, bracket: 0.48 }, parts: { grid: { off: true } } },
    dockAlarm: { about: 'A red alert grid whose ticks streak far along their rails before snapping shut, for a docking-warning alarm.', colors: ['#ff3b30', '#ffb020', '#fff3c4'], glow: 1.7, speed: 1.36, params: { travel: 0.8, lockTime: 0.46, radius: 1.5, height: 0.9, stroke: 0.1, bracket: 0.48 } },
  },
  build: makeGrid(1),
  reduced: makeGrid(0.12),
});
