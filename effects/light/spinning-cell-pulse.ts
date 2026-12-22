import { defineEffect, ease, keys } from '../../core/index.ts';
import { ring, disc } from '../../shapes/basic.ts';

const turn = 2 * Math.PI;

function orbit(angle: number, radius: number, z = 0): [number, number, number] {
  return [radius * Math.cos(angle), radius * Math.sin(angle), z];
}

export default defineEffect({
  id: 'light.spinning-cell-pulse',
  title: 'Spinning light cells',
  category: 'light',
  use: 'Center on an activated socket or selected tile to send a pulse through a spinning circle of light cells.',
  find: {
    en: ['spinning cell circle light pulse', 'rotating energy cells', 'segmented pulse ring', 'circular charge indicator'],
    zh: ['旋转光格脉冲', '分段光环', '环形能量格', '旋转充能光圈'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 1.2,
  extent: 1.65,
  extentMax: 2.4,
  kind: 'rings',
  objects: [],
  params: {
    count: { default: 10, min: 6, max: 15, about: 'Number of separate cells around the circle.' },
    radius: { default: 1, min: 0.7, max: 1.4, about: 'Radius of the spinning cell track in units.' },
    turns: { default: 0.85, min: 0.3, max: 1.5, about: 'Clockwise revolutions before the circle settles.' },
    width: { default: 0.25, min: 0.15, max: 0.36, about: 'Radial depth of each cell relative to the track radius.' },
    fill: { default: 0.77, min: 0.48, max: 0.9, about: 'Share of each sector occupied by its light cell.' },
    reach: { default: 1.36, min: 1.12, max: 1.58, about: 'Distance the outward pulse travels in track radii.' },
    nucleus: { default: 0.27, min: 0.15, max: 0.42, about: 'Size of the central charging light relative to the track.' },
  },
  variants: {
    powerUp: { about: 'Six broad golden cells gather around a large charging light.', colors: ['#ffad21', '#e54910', '#fff19c'], params: { count: 6, width: 0.35, nucleus: 0.4, turns: 0.45 } },
    scanner: { about: 'A fine, fast cyan dial for a scan confirmation.', colors: ['#40e6ed', '#2266cc', '#b2ffea'], speed: 1.2, params: { count: 15, fill: 0.55, width: 0.16, turns: 1.3 } },
    beacon: { about: 'A slow violet beacon sends a wide wave past eight closely spaced cells.', colors: ['#c070ff', '#6929d6', '#ff90bd'], speed: 0.78, params: { count: 8, reach: 1.58, fill: 0.89, radius: 1.25 } },
  },
  build(fx) {
    const { count, radius, turns, width, fill, reach, nucleus } = fx.p as Record<'count' | 'radius' | 'turns' | 'width' | 'fill' | 'reach' | 'nucleus', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const step = turn / n;
    const phase = fx.rand.range(0, 1) * turn;
    const open = keys([0, 0], [0.14, 1], [0.69, 1], [0.81, 0.62], [0.89, 0], [1, 0]);
    const beat = keys([0, 0], [0.28, 0], [0.42, 1], [0.61, 0], [1, 0]);
    const track = (u: number) => r * (0.72 + 0.28 * ease.outCubic(Math.min(1, u * 4)) + 0.09 * beat(u));
    const spin = (u: number) => phase - turn * turns * (1 - (1 - u) ** 1.6);

    const chargeSize = keys([0, 0], [0.23, 1.15], [0.43, 0.55], [0.65, 0.73], [0.96, 0], [1, 0]);
    fx.shape(ring, {
      name: 'wave', space: 'ground', pos: [0, 0, 0.015], at: 0.21, dur: 0.74, size: r * (reach + 0.32), color: 'accent', color2: 'primary', glow: 0.65,
      p: { radius: u => (0.13 + (reach - 0.13) * (1 - (1 - u) ** 4)) / (reach + 0.32),
        width: keys([0, 0.11], [0.33, 0.05], [0.6, 0.075], [0.93, 0], [1, 0]) },
      alpha: keys([0, 0], [0.14, 1], [0.62, 0.9], [0.94, 0], [1, 0]),
    });
    const span = fill * (1 - 0.08 * Math.max(0, (n - 10) / 5));
    for (let i = 0; i < n; i++) {
      const lead = i === 0;
      const angle = (s: number, u: number) => spin(u) + step * (i + (0.5 - s) * span);
      const charge = (u: number) => 0.5 + 0.5 * Math.cos(i * step - turn * u);
      fx.ribbon({
        name: 'cells', space: 'ground', dur: 1.1, segments: 12, path: (s, u) => orbit(angle(s, u), track(u), 0.05),
        width: u => r * width * open(u) * (lead ? 1.24 : 0.74 + 0.29 * charge(u) + 0.18 * beat(u)),
        taper: s => 0.78 + 0.22 * Math.sin(Math.PI * s),
        color: lead ? ['accent', 'core'] : ['secondary', 'primary', 'primary'], glow: 0.52,
      });
      fx.ribbon({
        name: 'contacts', space: 'ground', dur: 1.1, segments: 12, path: (s, u) => orbit(angle(0.69 + 0.23 * s, u), track(u), 0.08),
        width: u => r * width * open(u) * (0.38 + 0.35 * charge(u)),
        color: lead ? 'primary' : 'accent', glow: 0.85,
      });
    }
    fx.ribbon({
      name: 'wake', space: 'ground', dur: 1.1, segments: 32, path: (s, u) => orbit(spin(u) + (1 - s) * 2.5, track(u) - r * (0.14 + width * 0.6), 0.04),
      width: u => r * 0.12 * open(u), taper: s => s ** 0.7, color: ['secondary', 'accent', 'core'], glow: 0.9,
    });
    fx.shape(disc, {
      name: 'nucleus', space: 'ground', pos: [0, 0, 0.06], dur: 0.98, size: u => r * nucleus * chargeSize(u),
      color: 'primary', color2: 'core', p: { hole: -0.1 }, glow: 0.8,
    });
    fx.sound('hit', { at: 0.24, volume: 0.28 });
  },
  reduced(fx) {
    const { count, radius, width, fill, nucleus } = fx.p as Record<'count' | 'radius' | 'width' | 'fill' | 'nucleus', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = turn * fx.rand.range(0, 1);
    const n = Math.round(count);
    const breathe = keys([0, 0], [0.25, 0.9], [0.47, 1], [0.7, 0.8], [0.93, 0], [1, 0]);
    for (let i = 0; i < n; i++) {
      fx.ribbon({ name: 'cells', space: 'ground', dur: 1.1, segments: 12, path: s => orbit(phase + turn * (i + s * fill) / n, r, 0.05),
        width: u => r * width * breathe(u), color: ['secondary', 'primary', 'accent'], glow: 0.35 });
    }
    fx.shape(disc, { name: 'nucleus', space: 'ground', pos: [0, 0, 0.06], dur: 1.2, size: u => r * nucleus * breathe(u), p: { hole: -0.1 }, color: 'accent', color2: 'core' });
    fx.sound('hit', { at: 0.24, volume: 0.28 });
  },
});
