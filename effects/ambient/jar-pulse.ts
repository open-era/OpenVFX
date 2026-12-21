import { defineEffect, keys, TAU } from '../../core/index.ts';
import { jarGlass, jarGleam } from '../../shapes/jar-pulse.ts';

export default defineEffect({
  id: 'ambient.jar-pulse',
  title: 'Faint flashes in jars',
  category: 'ambient',
  use: 'Place at the middle of a shelf to make captured lights blink softly in a repeating rhythm inside sealed jars.',
  find: {
    en: ['rhythmic faint flash in jars', 'firefly jars', 'pulsing glass jars', 'soft blinking lights in bottles', 'bottled starlight'],
    zh: ['罐中微光有节奏地闪烁', '萤火虫玻璃罐', '瓶中闪光', '微光脉动'],
  },
  events: ['ambient.dust'],
  kind: 'lamprow', objects: ['jars'], elemental: true,
  timing: 'loop', duration: 4, release: 0.48,
  extent: 2.4, extentMax: 2.9,
  params: {
    count: { default: 3, min: 1, max: 3, about: 'Number of jars across the shelf.' },
    spacing: { default: 1.45, min: 1.23, max: 1.78, about: 'Distance between the centres of neighbouring jars.' },
    height: { default: 1, min: 0.78, max: 1.12, about: 'Size of the jars and the lights they hold.' },
    beats: { default: 3, min: 1, max: 5, about: 'Number of flashes per jar every four seconds.' },
    stagger: { default: 0.15, min: 0, max: 0.4, about: 'Fraction of a beat between neighbours, with zero for unison.' },
    radius: { default: 0.53, min: 0.33, max: 0.68, about: 'Reach of the luminous bloom inside the glass.' },
    drift: { default: 0.12, min: 0.025, max: 0.21, about: 'Wander of each light about its resting point.' },
  },
  variants: {
    nightlight: { about: 'One slow honey-coloured jar for a bedside light.', colors: ['#ffbc40', '#bc551e', '#ffe58c'], params: { count: 1, beats: 1, height: 1.12, radius: 0.65 } },
    twins: { about: 'A pair of cool lights that answer each other across the shelf.', colors: ['#48d4ff', '#5541a9', '#87fae2'], params: { count: 2, stagger: 0.4, spacing: 1.68, beats: 4 } },
    chorus: { about: 'Three small spring-green jars blink together like a signal.', colors: ['#a9ff73', '#198964', '#fff69a'], params: { height: 0.8, spacing: 1.25, beats: 5, stagger: 0, drift: 0.035 } },
    glazedRow: { about: 'Three glazed pottery jars whose bright reflections pass from one jar to the next along the shelf.', colors: ['#ffe6bf', '#c06a32', '#f7b573'], params: { count: 3, spacing: 1.5, height: 1, beats: 2, stagger: 0.4, radius: 0.34, drift: 0.035 }, parts: { pulse: { off: true }, glints: { size: 1.65, glow: 1.3, brightness: 1.2 }, jars: { brightness: 1.08, saturation: 1.15 } } },
  },
  build(fx) {
    const { count, spacing, height, beats, stagger, radius, drift } = fx.p as Record<'count' | 'spacing' | 'height' | 'beats' | 'stagger' | 'radius' | 'drift', number>;
    const n = Math.round(count);
    const close = { size: keys([0, 1], [0.16, 0.92], [0.7, 0], [1, 0]) };
    const strength = Math.min(1.16, Math.sqrt(fx.intensity));
    for (let i = 0; i < n; i++) {
      const index = i - (n - 1) / 2;
      const h = height * (1 - Math.abs(index) * 0.16);
      const x = spacing * index;
      const y = 0.815 * (h - height);
      const phase = fx.rand.range(0, TAU);
      const beat = (u: number) => (0.5 + 0.5 * Math.cos(TAU * (Math.round(beats) * u - i * stagger - 0.12))) ** 4;
      const centre = (u: number): [number, number] => [x + h * drift * Math.sin(TAU * u + phase), y + h * (drift * Math.cos(TAU * 2 * u + phase) - 0.1)];
      fx.shape(jarGlass, {
        name: 'jars', pos: [x, y], size: h, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { shine: beat },
      });
      fx.shape(jarGleam, {
        name: 'pulse', pos: centre, close, size: u => h * radius * (0.48 + 0.52 * beat(u)) * strength,
        color: 'primary', color2: 'accent', color3: 'core', glow: 0.48,
        p: { beat },
      });
      for (const side of [-1, 1]) {
        const a = fx.rand.range(0, TAU);
        const echo = (u: number) => beat(u - 0.035);
        fx.shape(jarGleam, {
          name: 'glints', close, pos: u => [x + h * side * (0.24 + 0.08 * Math.sin(TAU * u + a)), y + h * (side * 0.29 - 0.13 + drift * 0.65 * Math.cos(TAU * u + a))],
          size: u => h * (0.09 + 0.068 * echo(u)) * strength, rot: a,
          color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.28, p: { beat: echo },
        });
      }
    }
    fx.sound('sparkle', { volume: 0.09 });
  },
});
