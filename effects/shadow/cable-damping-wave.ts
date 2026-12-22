import { clamp01, defineEffect, TAU, type Fx } from '../../core/index.ts';

type Controls = 'span' | 'gauge' | 'sag' | 'amplitude' | 'cycles' | 'travel' | 'crest' | 'damping';
const duration = 1.5;
const smooth = (t: number) => clamp01(t) ** 2 * (3 - 2 * clamp01(t));

function build(fx: Fx<Controls>) {
  const { span, gauge, sag, amplitude, cycles, travel, crest, damping } = fx.p as Record<Controls, number>;
  const phase = fx.rand.range(0, TAU);
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const close = (u: number) => smooth((0.95 - u) / 0.19);
  const size = (u: number) => gauge * k * smooth(u / 0.075) * close(u);
  const front = (u: number) => calm ? 0.52 : clamp01((u - 0.065) / travel);
  const pressure = (u: number) => smooth(u / 0.12) * smooth((travel + 0.12 - u) / 0.12);

  // Each point whips around a resting catenary bowed forward in depth, silencing as the front reaches it.
  const bow = 0.14 * span;
  const path = (s: number, u: number): [number, number, number] => {
    const live = smooth((s - front(u) + 0.018) / damping);
    const theta = TAU * (cycles * s + (calm ? 0 : 2.15 * u)) + phase;
    const amp = amplitude * k * live * (calm ? 0.16 : 1) * Math.sin(Math.PI * s);
    const y = amp * Math.sin(theta) - 4 * sag * s * (1 - s);
    const z = amp * 0.65 * Math.cos(theta) + 4 * bow * s * (1 - s);
    return [span * (s - 0.5), y, z];
  };
  const shift = (dz: number, dy = 0) => (s: number, u: number): [number, number, number] => {
    const [x, y, z] = path(s, u);
    return [x, y + dy, z + dz];
  };
  const line = { dur: duration, path, segments: 96, tail: 0, head: 1, taper: () => 1, alpha: close, glow: 0 };
  fx.ribbon({ ...line, path: shift(-0.02), name: 'jacket', width: u => 1.25 * size(u), color: 'secondary' });
  fx.ribbon({ ...line, name: 'conductor', width: size, color: 'primary' });
  fx.ribbon({ ...line, path: shift(0.015), name: 'conductor', width: u => 0.4 * size(u), color: 'accent', glow: 0.35 });

  // Keep a thin coloured bevel on the spent side so the shadow reads against a dark scene.
  const shadow = fx.recoloured('wake') ? 'secondary' : 'dark';
  fx.ribbon({ ...line, path: shift(0.024), name: 'wake', segments: 24, head: front, width: u => 1.06 * size(u), color: shadow });
  fx.ribbon({ ...line, name: 'wake', segments: 24, head: front, width: u => 0.21 * size(u), color: 'secondary',
    path: (s, u) => {
      const [x, y, z] = path(s, u);
      return [x, y + 0.29 * size(u), z + 0.032];
    } });

  // Curved compression fronts bow around the wire in 3D, the smaller echo trailing the first.
  for (const echo of [0, 1]) {
    const swell = (u: number) => pressure(u) * smooth((front(u) * span + 0.04) / (crest * (0.58 + echo * 0.48)));
    const arc = (s: number, u: number): [number, number, number] => {
      const [x, y, z] = path(front(u), u);
      const v = 2 * s - 1;
      const r = crest * k * swell(u);
      return [x - r * (0.45 * echo + 0.53 * v * v), y + r * v * (1 - 0.35 * echo), z + 0.04 + r * 0.58 * (1 - v * v)];
    };
    const wave = { ...line, name: 'wave', path: arc, segments: 24, taper: (s: number) => Math.sin(Math.PI * s) ** 0.7 };
    fx.ribbon({ ...wave, width: u => (2.03 - echo * 0.79) * size(u) * swell(u),
      color: echo ? 'secondary' : ['accent', 'primary', 'accent'], glow: 0.18 });
    fx.ribbon({ ...wave, path: (s, u) => { const [x, y, z] = arc(s, u); return [x, y, z + 0.02]; },
      width: u => (1.32 - echo * 0.6) * size(u) * swell(u),
      color: fx.recoloured('wave') ? 'primary' : 'dark' });
  }

  for (const side of [-1, 1]) {
    const end = side * span * 0.5;
    for (const band of [0, 1]) {
      fx.ribbon({ ...line, name: 'sockets', segments: 8, color: band ? 'accent' : 'secondary',
        path: (s, u) => [end + side * size(u) * (0.82 * band - 0.48), (s - 0.5) * size(u) * (1.75 + band * 0.64),
          size(u) * (0.45 + 0.25 * band) * Math.sin(Math.PI * s)],
        width: u => size(u) * (band ? 0.77 : 1.28), taper: s => 0.86 + 0.14 * Math.sin(Math.PI * s) });
    }
  }
  fx.sound('sweep', { at: 0.06, volume: 0.36 });
  fx.sound('hit', { at: duration * (0.065 + travel), volume: 0.19 });
}

export default defineEffect({
  id: 'shadow.cable-damping-wave', title: 'Cable damping wave', category: 'shadow',
  use: 'Centre between cable sockets when a travelling shadow silences a vibrating power line from left to right.',
  find: {
    en: ['darkening wave dampening cable', 'cable damping wave', 'shadow stops a vibrating wire', 'power line going dark', 'tether vibration dies away'],
    zh: ['暗波沿电缆传播', '电缆减振', '绳索振动衰减', '电线逐渐变暗'],
  },
  events: ['charge.release'], timing: 'once', duration, extent: 2.95, extentMax: 3.8,
  kind: 'cord', objects: ['jacket', 'conductor', 'sockets'],
  params: {
    span: { default: 5.1, min: 3.9, max: 6.6, about: 'Distance between the cable sockets.' },
    gauge: { default: 0.21, min: 0.14, max: 0.29, about: 'Thickness of the live conductor.' },
    sag: { default: 0.32, min: 0.03, max: 0.74, about: 'Drop at the centre of the quiet cable.' },
    amplitude: { default: 0.63, min: 0.24, max: 0.87, about: 'Peak excursion before damping.' },
    cycles: { default: 2.1, min: 1.15, max: 2.9, about: 'Number of ripples along the live span.' },
    travel: { default: 0.66, min: 0.46, max: 0.75, about: 'Fraction of the play needed to cross the cable.' },
    crest: { default: 0.82, min: 0.48, max: 1.09, about: 'Height of the shadow crest above the cable.' },
    damping: { default: 0.17, min: 0.09, max: 0.4, about: 'Fraction of the cable over which vibration subsides ahead of the shadow.' },
  },
  variants: {
    tripwire: { about: 'A thin taut filament falls silent in a quick sweep.', speed: 1.25, params: { gauge: 0.15, sag: 0.04, cycles: 2.8, travel: 0.48, crest: 0.52 } },
    powerBus: { about: 'A heavy power cable loses its charge in a slow broad surge.', speed: 0.8, params: { span: 6, gauge: 0.29, sag: 0.7, cycles: 1.2, damping: 0.36, crest: 1.04 } },
    softMute: { about: 'A low tremor settles gently along a short slack cord.', params: { span: 4.1, sag: 0.56, amplitude: 0.26, travel: 0.74, damping: 0.39, crest: 0.55 } },
  },
  build, reduced: build,
});
