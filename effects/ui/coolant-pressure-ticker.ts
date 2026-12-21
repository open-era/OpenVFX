import { defineEffect } from '../../core/index.ts';
import { coolantAlarm, coolantFrame, coolantGauge, coolantLegend } from '../../shapes/coolant-pressure-ticker.ts';

export default defineEffect({
  id: 'ui.coolant-pressure-ticker',
  title: 'Coolant pressure warning',
  category: 'ui',
  use: 'Place on an engine console when coolant pressure drops below the safe mark and stop it when the pump recovers.',
  find: {
    en: ['scrolling coolant pressure warning display', 'low coolant pressure alarm', 'engine fault marquee', 'scrolling pressure alert readout'],
    zh: ['冷却液压力过低', '冷却系统压力滚动警报', '发动机故障提示屏', '低压警告灯'],
  },
  events: ['player.lowhealth'],
  timing: 'loop', duration: 4, release: 0.38,
  extent: 3.1, extentMax: 4,
  kind: 'hud', objects: ['housing'],
  params: {
    radius: { default: 3, min: 2.3, max: 3.9, about: 'Half-width of the display including its clearance.' },
    rim: { default: 0.028, min: 0.014, max: 0.055, about: 'Width of the illuminated bevel.' },
    lamp: { default: 0.224, min: 0.16, max: 0.25, about: 'Size of the warning triangle beside the message.' },
    cells: { default: 18, min: 9, max: 26, about: 'Number of segments on the pressure scale.' },
    pressure: { default: 0.26, min: 0.13, max: 0.40, about: 'Mean pressure as a fraction of the scale, below the midpoint safety mark.' },
    dwell: { default: 0.22, min: 0.06, max: 0.46, about: 'Fraction of the cycle that holds the full warning still between scrolls.' },
    pulses: { default: 4, min: 2, max: 7, about: 'Warning lamp beats per complete pass of the message.' },
  },
  variants: {
    emergency: { about: 'A fast amber and red alarm for a nearly empty line.', colors: ['#ff5336', '#93392c', '#ffbd39', '#fff1c4'], params: { pressure: 0.14, lamp: 0.25, pulses: 7, dwell: 0.1 } },
    instrument: { about: 'A fine blue scale and longer reading pause for a diagnostic station.', colors: ['#41ceff', '#225ca6', '#88ffdd', '#f0ffff'], params: { cells: 26, rim: 0.016, pressure: 0.39, dwell: 0.45 } },
    compact: { about: 'A small rugged display with bold rails and fewer pressure cells for a crowded cockpit.', params: { radius: 2.35, cells: 9, rim: 0.05, lamp: 0.19 }, speed: 0.8 },
  },
  build(fx) {
    const { radius, rim, lamp, cells, pressure, dwell, pulses } = fx.p as Record<'radius' | 'rim' | 'lamp' | 'cells' | 'pressure' | 'dwell' | 'pulses', number>;
    const phase = fx.rand.next() * Math.PI * 2;
    const calm = fx.reduced;
    const beat = (u: number) => calm ? 0.6 : 0.5 + 0.5 * Math.cos(u * Math.PI * 2 * Math.round(pulses) + phase);
    const travel = (u: number) => calm ? 0 : Math.min(1, Math.max(0, (u - dwell * 0.5) / (1 - dwell)));
    const level = (u: number) => pressure + (calm ? 0 : 0.054 * Math.sin(4 * Math.PI * u + phase) + 0.019 * Math.sin(10 * Math.PI * u));
    const panel = { size: radius * Math.sqrt(fx.intensity), close: { size: (u: number) => Math.max(0, 1 - u * 1.25) ** 2 } };
    fx.shape(coolantFrame, { ...panel, name: 'housing', color: 'secondary', color2: 'primary', color3: 'accent', p: { rim } });
    fx.shape(coolantAlarm, { ...panel, name: 'warningLamp', color: 'accent', color2: 'core', color3: 'secondary',
      p: { radius: u => lamp * (0.9 + 0.1 * beat(u)), pulse: beat } });
    fx.shape(coolantLegend, { ...panel, name: 'label', color: 'primary', color2: 'accent', color3: 'primary', p: { title: 1 } });
    fx.shape(coolantLegend, { ...panel, name: 'ticker', color: 'core', color2: 'accent', color3: 'primary', p: { travel } });
    fx.shape(coolantGauge, { ...panel, name: 'pressureBar', color: 'secondary', color2: 'accent', color3: 'primary',
      p: { cells: Math.round(cells), level } });
    fx.sound('pop', { at: 0, pitch: 1.55, volume: 0.42 });
    fx.sound('pop', { at: 0.16, pitch: 1.12, volume: 0.36 });
  },
});
