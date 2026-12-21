import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Param = 'count' | 'span' | 'bend' | 'spacing' | 'gauge' | 'pluck' | 'sweep' | 'pulseLength';
const period = 2;
const tau = 2 * Math.PI;

function strings(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { count, span, bend, spacing, gauge, pluck, sweep, pulseLength } = fx.p as Record<Param, number>;
    const n = Math.round(count);
    const soft = fx.look.edge > 0.2;
    const weight = gauge * Math.sqrt(fx.intensity) * (fx.look.theme.pixel > 0 ? 1.25 : 1);
    const gap = spacing / (n - 1);
    const amplitude = pluck * Math.min(1, gap / 0.44);
    const close = {
      size: keys([0, 1], [0.24, 0.84], [0.63, 0], [1, 0]),
      alpha: keys([0, 1], [soft ? 0.16 : 0.54, 1], [0.63, 0], [1, 0]),
    };
    const start = fx.rand.range(0, 1);
    const lean = fx.rand.range(-0.13, 0.13);
    for (let i = 0; i < n; i++) {
      const row = i / (n - 1);
      const offset = (row - 0.5) * spacing;
      const half = span * (0.37 + 0.13 * row);
      const delay = start - i * 0.145;
      const tension = fx.rand.range(0.88, 1.12);
      const phase = (u: number) => (u + delay + 2) % 1;
      // Each pluck passes to the next string. The fixed ends are nodes of both harmonics.
      const zRow = (0.5 - row) * spacing * 0.85;
      const zBow = (0.38 + 0.34 * Math.sin(row * Math.PI)) * bend * 0.52;
      const path = (s: number, u: number): [number, number, number] => {
        const x = 2 * s - 1;
        const arch = 1 - x * x;
        const t = tau * phase(u);
        const wave = amplitude * tension * (calm ? 0.12 : 1) *
          (0.74 * Math.sin(t) + 0.26 * Math.sin(2 * t - tau * s));
        return [
          half * x + lean * arch,
          offset + bend * (arch * (0.85 + 0.15 * row) - 0.45) + wave * arch,
          zRow + (zBow + wave * 0.6) * arch,
        ];
      };
      const body = (u: number) => weight * (1 + (calm ? 0.035 : 0.16) * Math.sin(tau * phase(u)));
      const line = { path, dur: period, close, segments: 18, taper: (s: number) => 0.7 + 0.3 * Math.sin(Math.PI * s) };
      for (const side of [-1, 1]) {
        const [x, y, z] = path(side < 0 ? 0 : 1, 0);
        const radius = (u: number) => weight * (1.15 + 0.25 * row) *
          (1 + (calm ? 0.05 : 0.28) * Math.cos(tau * (phase(u) - (side > 0 ? sweep : 0))));
        fx.ribbon({ name: 'pins', dur: period, close, segments: 2,
          path: (s, u): [number, number, number] => [x, y + (2 * s - 1) * radius(u), z],
          width: u => radius(u) * 1.6, taper: s => 1 - Math.abs(2 * s - 1),
          color: ['secondary', 'accent', 'core'], glow: 0.68 });
      }
      fx.ribbon({ ...line, name: 'aura', width: u => body(u) * (soft ? 3.7 : 1.65),
        color: ['secondary', 'primary', 'secondary'], alpha: soft ? 0.29 : 1, glow: 0.68 });
      fx.ribbon({ ...line, name: 'strings', width: body,
        color: ['accent', 'primary', 'secondary', 'accent'], glow: 0.43 });
      fx.ribbon({ ...line, name: 'filaments', width: u => body(u) * 0.38,
        color: ['primary', 'core', 'accent'], glow: 0.86 });

      // Let the lit segment clear the pin before wrapping around to the other end.
      const center = (u: number) => calm ? 0.5 + 0.09 * Math.sin(tau * delay) :
        (1 + pulseLength) * Math.min(1, phase(u) / sweep) - pulseLength / 2;
      const reach = (u: number) => Math.min(pulseLength, 0.5 + pulseLength / 2 - Math.abs(center(u) - 0.5));
      fx.ribbon({ name: 'pulses', dur: period, close, segments: 8,
        path: (s, u) => path(Math.max(0, center(u) - pulseLength / 2) + s * reach(u), u),
        width: u => body(u) * (calm ? 1.2 : 1.85) * Math.max(0, reach(u) / pulseLength),
        taper: s => Math.sin(Math.PI * s), color: ['accent', 'core', 'core', 'primary'], glow: 0.95 });
    }
    fx.sound('sparkle', { volume: 0.28, pitch: 1.08 });
  };
}

export default defineEffect({
  id: 'light.repeating-string-arcs',
  title: 'Repeating glowing string arcs',
  category: 'light', kind: 'pathpulse', objects: ['pins'],
  use: 'Center these bowed strings on a sustained musical spell to send a ripple of light across them in turn.',
  find: {
    en: ['repeating bent glowing string arcs', 'plucked light strings', 'nested luminous arches', 'looping harp ripples', 'curved filaments pulsing in sequence'],
    zh: ['反复弯曲的发光琴弦', '多重弧形光丝', '琴弦依次振动', '循环弧光波纹'],
  },
  events: ['charge.gather'],
  timing: 'loop', duration: period, release: 0.46, elemental: true,
  extent: 2.25, extentMax: 2.95,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of strings in the fan.' },
    span: { default: 4, min: 2.6, max: 5.4, about: 'Distance between the pins of the outermost string.' },
    bend: { default: 1.12, min: 0.56, max: 1.72, about: 'Height of the outer arch above its pins.' },
    spacing: { default: 1.56, min: 1.14, max: 2.1, about: 'Distance from the bottom row of pins to the top row.' },
    gauge: { default: 0.075, min: 0.05, max: 0.105, about: 'Thickness of each lit string.' },
    pluck: { default: 0.17, min: 0.04, max: 0.27, about: 'How far the vibrating middle of a string bends away from rest.' },
    sweep: { default: 0.78, min: 0.48, max: 1, about: 'Share of a beat spent carrying the pulse from pin to pin.' },
    pulseLength: { default: 0.24, min: 0.14, max: 0.46, about: 'Fraction of a string lit by a passing pulse.' },
  },
  variants: {
    triplet: { about: 'Three bold, deeply arched strings ring out a slow chord.', speed: 0.7,
      params: { count: 3, bend: 1.62, gauge: 0.105, span: 3.2, pulseLength: 0.36 } },
    cascade: { about: 'Seven fine strings pass a quick glissando along a wide fan.', speed: 1.35,
      params: { count: 7, span: 5, spacing: 2.05, gauge: 0.055, sweep: 0.54, pluck: 0.11 } },
    muted: { about: 'A compact bank of taut strings carries long, quiet highlights.', scale: 0.74,
      params: { bend: 0.6, pluck: 0.05, spacing: 1.22, pulseLength: 0.45, sweep: 1 }, parts: { aura: { off: true } } },
    calmArc: { about: 'Three still arcs fan softly with a centered glow that breathes gently, for a calm stationary arc of light.', speed: 0.45,
      reduced: true, intensity: 1.2,
      params: { count: 3, span: 3.2, bend: 1, spacing: 1.14, gauge: 0.105, pluck: 0.04, sweep: 1, pulseLength: 0.46 },
      parts: { pins: { off: true } } },
  },
  build: strings(false),
  reduced: strings(true),
});
