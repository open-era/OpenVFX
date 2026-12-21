import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { valveCase, valveHeater, valvePools } from '../../shapes/tech-vacuum-tube-shutdown.ts';

const duration = 2.8;

export default defineEffect({
  id: 'tech.vacuum-tube-shutdown',
  title: 'Vacuum tubes dimming sequentially',
  category: 'tech',
  use: 'Place at the middle of a valve rack when the power cuts and each heater goes cold in turn.',
  find: {
    en: ['vacuum tubes dimming sequentially', 'valves going dark one by one', 'amplifier power down', 'thermionic heater cooldown', 'radio tube filaments fading in sequence'],
    zh: ['真空管依次熄灭', '电子管逐个变暗', '胆机断电', '收音机灯丝冷却'],
  },
  events: ['charge.release'],
  timing: 'once', duration, extent: 2.35, center: [0, 0.94], extentMax: 3.45,
  kind: 'glow', objects: ['glass'],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of valves sharing the power supply.' },
    spacing: { default: 1.07, min: 1, max: 1.3, about: 'Distance between socket centres.' },
    radius: { default: 0.43, min: 0.32, max: 0.5, about: 'Half width of each glass envelope.' },
    height: { default: 1.96, min: 1.5, max: 2.45, about: 'Height from the plate to the glass tip.' },
    sweep: { default: 1.38, min: 0.85, max: 1.52, about: 'Seconds from the first power cut to the last.' },
    cooling: { default: 0.52, min: 0.29, max: 0.67, about: 'Seconds for a heater to lose its glow.' },
    spill: { default: 0.63, min: 0.4, max: 0.8, about: 'Reach of the light reflected below each valve.' },
    turns: { default: 4, min: 2, max: 6, about: 'Windings of hot wire inside each anode cage.' },
  },
  variants: {
    stereo: { about: 'Two large amber valves cool slowly in a stereo amplifier.', colors: ['#ff9134', '#924440', '#ffc968'], params: { count: 2, spacing: 1.25, radius: 0.5, height: 2.4, cooling: 0.67, sweep: 0.89 } },
    breaker: { about: 'A tight row of short valves cuts out quickly as a breaker trips.', speed: 1.45, params: { count: 5, spacing: 1, height: 1.56, cooling: 0.31, sweep: 1.1, turns: 2 } },
    laboratory: { about: 'Three slender blue tubes keep a long pool of light on the bench.', colors: ['#49adff', '#4654b9', '#87fafa'], params: { count: 3, height: 2.45, radius: 0.35, spill: 0.8, turns: 5 } },
  },
  build(fx) {
    const { count, spacing, radius, height, sweep, cooling, spill, turns } = fx.p as Record<
      'count' | 'spacing' | 'radius' | 'height' | 'sweep' | 'cooling' | 'spill' | 'turns', number>;
    const n = Math.round(count);
    const power = Math.sqrt(fx.intensity);
    const daylight = fx.look.backdrop === 'light';
    const flat = fx.look.solid > 0;
    const clear = (u: number) => 1 - ease.smooth(clamp01((u - 0.82) / 0.15));
    // One strip on the bench, with a separate pool under each socket.
    const span = (n - 1) * spacing * 0.5 + spill;
    const benchTime = 0.15 + sweep + cooling * 0.82;
    fx.shape(valvePools, {
      name: 'reflection', space: 'ground', dur: benchTime, size: [span, spill * 0.56],
      color: 'secondary', color2: 'accent', glow: 0.36,
      p: { span, spacing, spill, last: n - 1, sweep, cooling, elapsed: u => u * benchTime - 0.15 },
    });
    for (let i = 0; i < n; i++) {
      const order = i / (n - 1);
      const x = (i - (n - 1) / 2) * spacing;
      const half = height * (0.49 + 0.02 * fx.rand.next());
      const cut = 0.15 + order * sweep;
      const phase = fx.rand.next() * 6.28;
      const heat = (u: number) => 1 - ease.smooth(clamp01((duration * u - cut) / cooling));
      const frame = (u: number) => flat ? clear(u) : 1;
      const opacity = (u: number) => flat ? 1 : clear(u);
      fx.mesh({ name: 'filaments', geometry: 'column', pos: [x, radius * 0.12, half * 0.57],
        dur: duration, size: u => half * 0.91 * heat(u), color: 'accent', color2: 'primary', color3: 'core',
        rim: 0.35, emissive: 0.82, fallback: 'none' });
      fx.shape(valveCase, {
        name: 'glass', dur: duration, pos: u => [x, half * frame(u)],
        size: [u => radius * 1.16 * frame(u), u => half * 1.16 * frame(u)], alpha: opacity,
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
        p: { heat: u => power * heat(u), glint: -0.72 + 0.13 * fx.rand.next(), daylight: daylight ? 1 : 0 },
      });
      fx.shape(valveHeater, {
        name: 'filaments', dur: duration, pos: [x, half * 1.02],
        size: [radius * 0.63, half * 0.54], alpha: u => heat(u) > 0 ? 1 : 0,
        color: 'primary', color2: 'accent', color3: 'core', glow: daylight ? 0 : 0.64,
        p: { heat, turns, phase },
      });
      fx.light({ name: 'filaments', dur: duration, pos: [x, half], radius: 1.9 * spill,
        intensity: u => 0.58 * power * heat(u), color: 'primary' });
      fx.sound('zap', { at: cut, pitch: 0.95 - 0.44 * order, volume: 0.12 });
    }
  },
});
