import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { sampleBank, sampleDrop, sampleStrip, sensorCase } from '../../shapes/droplet-readout.ts';

const duration = 1.9;

export default defineEffect({
  id: 'ui.droplet-readout',
  title: 'Droplet readings panel turns green',
  category: 'ui',
  use: 'Center on a sensor display when a liquid sample is measured and the reading passes inspection.',
  find: {
    en: ['droplet readings panel turns green', 'droplet sensor readout', 'water sample test passed', 'moisture gauge confirmation', 'liquid analysis success'],
    zh: ['水滴读数面板变绿', '水滴传感器', '水质检测通过', '湿度仪表确认', '液体样本分析成功'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 2.4, extentMax: 3.2,
  kind: 'hud', objects: ['panel'],
  params: {
    radius: { default: 2.35, min: 1.4, max: 3.1, about: 'Half width of the instrument including the edge margin.' },
    steps: { default: 8, min: 4, max: 12, about: 'Number of sample columns and acquisition segments.' },
    sampleTime: { default: 0.82, min: 0.48, max: 1.03, about: 'Seconds from opening to the full sample.' },
    dropSize: { default: 0.218, min: 0.15, max: 0.238, about: 'Radius of the droplet relative to the display half width.' },
    amplitude: { default: 0.88, min: 0.55, max: 0.97, about: 'Height of the measured columns above the strip.' },
    rim: { default: 0.049, min: 0.026, max: 0.078, about: 'Thickness of the status bezel.' },
    thickness: { default: 0.079, min: 0.045, max: 0.124, about: 'Height of the progress segments.' },
  },
  variants: {
    quickTest: { about: 'A small four-sample indicator for a quick spot check.', params: { steps: 4, radius: 1.55, sampleTime: 0.5, thickness: 0.11 }, speed: 1.25 },
    laboratory: { about: 'A large, fine-rimmed instrument that takes a longer series of readings.', params: { steps: 12, radius: 2.95, rim: 0.03, sampleTime: 1.02, dropSize: 0.18 } },
    fieldKit: { about: 'A reinforced meter with a bold drop and broad progress lights.', params: { steps: 5, rim: 0.077, thickness: 0.12, dropSize: 0.235, amplitude: 0.63 }, stretch: [0.9, 1.15] },
  },
  build(fx) {
    const { radius, steps, sampleTime, dropSize, amplitude, rim, thickness } = fx.p as Record<
      'radius' | 'steps' | 'sampleTime' | 'dropSize' | 'amplitude' | 'rim' | 'thickness', number>;
    const seed = fx.rand.range(0, 6.28);
    const quiet = fx.reduced;
    const count = Math.round(steps);
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * ease.outCubic(clamp01(u / 0.14))
      * (1 - ease.smooth(clamp01((u - 0.74) / 0.19)));
    const progress = (u: number) => clamp01((u * duration - 0.12) / (sampleTime - 0.12));
    const level = (u: number) => 0.12 + 0.88 * progress(u);
    const phase = (u: number) => progress(u) * (quiet ? 0.7 : 7.6);
    const lock = (u: number) => ease.smooth(clamp01((u * duration - sampleTime) / 0.27));
    const scan = (u: number) => 2.1 * lock(u) - 1.05;
    const ready = (u: number) => ease.smooth(clamp01((u * duration - sampleTime - 0.02) / 0.16));
    fx.shape(sensorCase, { name: 'panel', dur: duration, size, color: 'secondary', color2: 'accent', color3: 'good', glow: 0,
      p: { scan, rim } });
    fx.shape(sampleDrop, { name: 'droplet', dur: duration, size, color: 'primary', color2: 'core', color3: 'good', glow: 0,
      p: { radius: dropSize, level, ready, phase: u => seed + phase(u) } });
    fx.shape(sampleBank, { name: 'readings', dur: duration, size, color: 'accent', color2: 'core', color3: 'good', glow: 0,
      p: { steps: count, amplitude, seed, phase, scan } });
    fx.shape(sampleStrip, { name: 'progress', dur: duration, size, color: 'primary', color2: 'secondary', color3: 'good', glow: 0,
      p: { steps: count, level, scan, thickness } });
    fx.signal('passed', sampleTime + 0.27);
    fx.sound('hit', { at: sampleTime + 0.27, pitch: 1.75, volume: 0.19 });
  },
});
