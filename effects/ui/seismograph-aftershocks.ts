import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { seismicScale } from '../../shapes/seismic-scale.ts';

export default defineEffect({
  id: 'ui.seismograph-aftershocks',
  title: 'Seismograph with aftershock counter',
  category: 'ui',
  use: 'Place on the HUD when an earthquake hits to chart the main shock and count the smaller tremors that follow.',
  find: {
    en: ['seismograph spikes and aftershock counter', 'earthquake monitor', 'seismic waveform', 'seismogram', 'tremor count'],
    zh: ['地震仪波形和余震计数器', '地震监测', '地震波记录', '余震次数'],
  },
  events: ['hit.heavy', 'ui.ready'],
  timing: 'once', duration: 3.6, extent: 2.65, extentMax: 3.2,
  kind: 'hud', objects: [], needs: ['text'],
  params: {
    span: { default: 2.4, min: 2, max: 2.95, about: 'Half the width of the recording strip.' },
    count: { default: 3, min: 1, max: 5, about: 'Number of aftershocks following the initial quake.' },
    amplitude: { default: 0.93, min: 0.48, max: 1.04, about: 'Height of the strongest excursion from the baseline.' },
    width: { default: 0.065, min: 0.04, max: 0.095, about: 'Stroke width of the recorded signal.' },
    sweep: { default: 0.77, min: 0.56, max: 0.84, about: 'Fraction of the play spent recording rather than holding the result.' },
    divisions: { default: 12, min: 6, max: 20, about: 'Time divisions across the graticule.' },
    digits: { default: 0.5, min: 0.36, max: 0.63, about: 'Cap height of the aftershock tally.' },
  },
  variants: {
    swarm: { about: 'Five closely spaced tremors on a wide, finely divided scale.', params: { count: 5, span: 2.95, divisions: 20, width: 0.05 }, hue: 105 },
    loneEcho: { about: 'A single heavy aftershock with a bold tally and coarse divisions.', params: { count: 1, width: 0.095, divisions: 6, digits: 0.63, amplitude: 1.04 }, hue: -85 },
    pocket: { about: 'A quick compact readout without the scale for a crowded HUD.', scale: 0.76, parts: { scale: { off: true } }, params: { sweep: 0.56, amplitude: 0.6, count: 2 } },
  },
  build(fx) {
    const { span, count, amplitude, width, sweep, divisions, digits } = fx.p as Record<
      'span' | 'count' | 'amplitude' | 'width' | 'sweep' | 'divisions' | 'digits', number>;
    const n = Math.round(count);
    const duration = fx.duration;
    const phase = fx.rand.angle();
    const weight = Math.pow(fx.intensity, 0.3);
    const open = keys([0, 0], [0.06, 1], [0.87, 1], [0.98, 0]);
    const front = (u: number) => clamp01((u - 0.035) / sweep);
    const x = (s: number) => (2 * s - 1) * span * 0.9;
    const base = -0.28;
    const shocks = Array.from({ length: n + 1 }, (_, i) => ({
      peak: i === 0 ? 0.152 : (n === 1 ? 0.64 : 0.39 + 0.46 * (i - 1) / (n - 1)) + fx.rand.range(-0.012, 0.012),
      gain: i === 0 ? 1 : (0.84 - 0.43 * i / n) * fx.rand.range(0.92, 1.08),
      breadth: i === 0 ? 0.044 : Math.min(0.038, 0.125 / n) * fx.rand.range(0.93, 1.05),
    }));
    // Each impulse has a short precursor and rings down on the far side of its crest.
    const y = (s: number) => {
      let signal = 0.032 * Math.sin(137 * s + phase) + 0.017 * Math.sin(254 * s - phase);
      for (const shock of shocks) {
        const t = (s - shock.peak) / shock.breadth;
        if (t >= -1.6 && t <= 4.7) {
          signal += shock.gain * Math.cos(6.1 * t) * Math.exp(t < 0 ? 2.9 * t : -0.79 * t);
        }
      }
      return base + amplitude * signal;
    };
    fx.shape(seismicScale, {
      name: 'scale', dur: duration, pos: [0, base], size: [span, u => 1.25 * open(u)],
      color: 'secondary', color2: 'accent', p: { divisions: Math.round(divisions) },
    });
    const recording = {
      name: 'trace', dur: duration, segments: 224, head: front, taper: () => 1,
      tail: (u: number) => ease.inOut(clamp01((u - 0.88) / 0.1)),
      alpha: keys([0, 1], [0.93, 1], [0.98, 0]),
      path: (s: number, u: number) => [x(s), base + (y(s) - base) * open(u)] as const,
    };
    fx.ribbon({ ...recording, width: u => (width + 0.048) * weight * open(u), color: 'secondary' });
    fx.ribbon({ ...recording, width: u => width * weight * open(u),
      color: ['primary', 'core', 'primary', 'primary'], glow: 0.24 });
    if (!fx.reduced) {
      fx.shape(disc, {
        name: 'stylus', dur: duration, pos: u => [x(front(u)), base + (y(front(u)) - base) * open(u)],
        size: u => 0.22 * weight * open(u), color: 'accent', color2: 'core',
        p: { radius: 0.49, hole: -0.1 }, glow: 0.42,
      });
    }
    fx.text({ name: 'caption', text: 'AFTERSHOCKS', dur: duration, color: 'primary',
      pos: [-0.27 * span, 1.3], size: u => 0.173 * span * open(u) });
    for (let i = 0; i <= n; i++) {
      const peak = shocks[i]!.peak;
      const strike = 0.035 + sweep * peak;
      const start = i === 0 ? 0 : strike;
      const end = i === n ? 1 : 0.035 + sweep * shocks[i + 1]!.peak;
      const age = (u: number) => start + u * (end - start);
      fx.text({
        name: 'counter', text: `0${i}`, at: start * duration, dur: (end - start) * duration,
        pos: [0.69 * span, 1.3], color: 'accent',
        size: u => digits * open(age(u)) * (fx.reduced || !i ? 1 : 1 + 0.16 * (1 - ease.outCubic(clamp01((age(u) - start) * 20)))),
      });
      if (i > 0) {
        const ageFromStrike = (u: number) => strike + (1 - strike) * u;
        fx.shape(disc, { name: 'markers', at: strike * duration, dur: (1 - strike) * duration,
          pos: u => [x(peak), base - 1.08 * open(ageFromStrike(u))], size: u => 0.175 * open(ageFromStrike(u)),
          color: 'accent', color2: 'accent', p: { radius: 0.49, hole: -0.1 } });
      }
      fx.sound('hit', { at: strike * duration, volume: 0.36 * shocks[i]!.gain, pitch: 0.7 + i * 0.12 });
    }
  },
});
