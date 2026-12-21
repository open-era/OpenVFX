import { defineEffect, fall, keys } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';
import { detectorRow } from '../../shapes/detector-row.ts';

export default defineEffect({
  id: 'light.detector-flashes',
  title: 'Diagonal particle detector flashes',
  category: 'light',
  use: 'Place at the middle of a detector to show one particle firing successive sensor rows from lower left to upper right.',
  find: {
    en: ['diagonal particle detector flashes', 'scintillator hits', 'muon track', 'particle crossing sensor array', 'diagonal trail of light pulses'],
    zh: ['粒子探测器斜向闪光', '闪烁体信号', '缪子径迹', '粒子穿过传感器阵列'],
  },
  events: ['hit.light', 'bullet.impact'],
  timing: 'once', duration: 0.96, extent: 2.65, extentMax: 3.9,
  kind: 'lamprow', objects: [], elemental: true,
  params: {
    count: { default: 8, min: 5, max: 11, about: 'Number of sensor rows struck by the particle.' },
    reach: { default: 2.55, min: 1.9, max: 3.3, about: 'Distance from the centre to each end of the track in units.' },
    angle: { default: 0.76, min: 0.5, max: 1.08, about: 'Inclination of the track above horizontal in radians.' },
    transit: { default: 0.36, min: 0.19, max: 0.46, about: 'Seconds between the first and last detection.' },
    persistence: { default: 0.43, min: 0.3, max: 0.47, about: 'Seconds each struck row holds its charge.' },
    rowWidth: { default: 0.68, min: 0.43, max: 0.89, about: 'Half span of the five readout bins in units.' },
    radius: { default: 0.46, min: 0.29, max: 0.63, about: 'Reach of each scintillation and its luminous centre in units.' },
    thickness: { default: 0.19, min: 0.12, max: 0.29, about: 'Height of the readout bars relative to their row width.' },
  },
  variants: {
    cosmicRay: {
      about: 'A steep, fast cosmic ray leaves a long blue ladder of fine hits.',
      colors: ['#34ceff', '#3462db', '#a5ffeb', '#efffff'],
      params: { angle: 1.06, transit: 0.2, count: 11, reach: 3.15, rowWidth: 0.48, radius: 0.34 },
    },
    sparse: {
      about: 'Five large amber pulses mark a shallow pass through widely spaced counters.',
      colors: ['#ffaf28', '#ef542e', '#fff080', '#fff9d6'],
      params: { angle: 0.54, count: 5, radius: 0.61, rowWidth: 0.86, transit: 0.45 },
    },
    phosphor: {
      about: 'A compact green readout holds its charge without the star flashes.',
      colors: ['#51fc95', '#129579', '#dcff68', '#f3ffbb'],
      params: { persistence: 0.47, reach: 1.95, transit: 0.22, thickness: 0.28, count: 6 },
      parts: { flashes: { off: true } },
    },
    dottedCable: {
      about: 'A steep chain of small amber dots climbs like lights running up a cable.',
      colors: ['#ffd447', '#ff7a1f', '#fff4c2', '#ffffff'],
      params: { angle: 1.08, reach: 3.05, transit: 0.3, persistence: 0.47, count: 11, rowWidth: 0.52, radius: 0.52, thickness: 0.22 },
      parts: { flashes: { off: true }, readout: { size: 0.95 } },
    },
  },
  build(fx) {
    const { count, reach, angle, transit, persistence, rowWidth, radius, thickness } = fx.p as Record<
      'count' | 'reach' | 'angle' | 'transit' | 'persistence' | 'rowWidth' | 'radius' | 'thickness', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const flat = fx.look.solid > 0;
    const dx = reach * Math.cos(angle), dy = reach * Math.sin(angle);
    // Leave a gap between rows even on a dense, shallow track at peak charge.
    const rowPitch = 2 * dy / (n - 1);
    const barHeight = Math.min(thickness * (flat ? 1.28 : 1.1), 0.31 * rowPitch / rowWidth);
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      const pos = [dx * (2 * s - 1), dy * (2 * s - 1)] as const;
      const at = calm ? 0 : s * transit;
      const dur = calm ? persistence + transit : persistence;
      const strength = fx.rand.range(0.8, 1.16);
      const span = rowWidth * k * (0.55 + 0.45 * strength);
      const bias = fx.rand.range(-0.21, 0.21);
      const open = calm ? 0.26 : 0.09;
      fx.shape(detectorRow, {
        name: 'readout', pos, at, dur, color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.38,
        size: keys([0, 0.22 * span], [open, span], [0.61, 0.95 * span], [1, 0]),
        p: { thickness: barHeight, bias, charge: keys([0, 0.5], [open, 1.26], [0.56, 1], [1, 0.4]) },
        alpha: flat ? 1 : fall(0.46),
      });
    }
    // Only the live channel carries the optical peak. Its position advances in whole row steps;
    // the previous channels retain their charge independently until their own decay finishes.
    if (!calm) {
      const step = transit / (n - 1);
      const dur = transit + step;
      const channel = (u: number) => Math.min(n - 1, Math.floor(u * n));
      const pos = (u: number) => {
        const t = 2 * channel(u) / (n - 1) - 1;
        return [dx * t, dy * t] as const;
      };
      const peak = keys([0, 0.47], [0.28, 1], [0.72, 0.79], [1, 0.47]);
      const size = (u: number) => radius * k * peak(u * n - channel(u)) * Math.min(1, (1 - u) * n * 2);
      fx.shape(glow, {
        name: 'aura', pos, dur, color: 'primary', glow: 0.8,
        size: u => size(u) * (flat ? 0.72 : 1.83), alpha: 0.58,
      });
      fx.shape(burst, {
        name: 'flashes', pos, dur, color: 'accent', color2: 'core', glow: 0.9,
        size: u => size(u) * 1.48,
        rot: fx.rand.range(0.26, 0.46), p: { spikes: 4, inner: 0.21, jitter: 0.04, sharp: 1.85 },
      });
      fx.shape(disc, {
        name: 'hits', pos, dur, color: 'core', color2: 'accent', glow: 0.72,
        size: u => size(u) * 0.78, p: { hole: -0.2, radius: 0.53, bloom: 0.35 },
      });
    }
    fx.sound('hit', { volume: 0.24, pitch: 1.55 });
    fx.sound('hit', { at: transit, volume: 0.17, pitch: 1.85 });
  },
});
