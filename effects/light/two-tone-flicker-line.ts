import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Param = 'lines' | 'length' | 'gap' | 'thickness' | 'flicker' | 'stagger' | 'tilt' | 'sparks';

const duration = 1.4;

function flickerLines(fx: Fx<Param>, calm: boolean): void {
  const { lines, length, gap, thickness, flicker, stagger, tilt, sparks } = fx.p;
  const power = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(lines));
  const rate = calm ? flicker * 0.25 : flicker;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const span = Math.min(0.5, stagger * 0.62);
  const each = 0.9 - span;

  for (let i = 0; i < n; i++) {
    const row = (i - (n - 1) / 2) * gap;
    const start = n > 1 ? (i / (n - 1)) * span : 0;
    const phase = fx.rand.next() * 40;
    const odd = i % 2 === 1;
    // On/off by a stepped hash of time: a hard flicker that settles into a steady glow.
    const lit = (u: number): number => {
      const local = clamp01((u - 0.04 - start) / Math.max(0.2, 0.8 - start));
      if (local <= 0 || local >= 1) return 0;
      const settle = clamp01((local - 0.55) / 0.3);
      const step = Math.floor(u * duration * rate * 16 + phase);
      const h = Math.sin(step * 12.9898 + i * 78.233) * 43758.5453;
      const on = h - Math.floor(h) > 0.4 ? 1 : 0.2;
      return on + (1 - on) * settle * settle;
    };
    const end = keys([0, 1], [0.82, 1], [0.97, 0]);
    fx.ribbon({
      name: odd ? 'trackB' : 'trackA',
      at: 0,
      dur: 1,
      head: (u) => { const q = clamp01((u - 0.03 - start) / 0.14); return 1 - (1 - q) * (1 - q); },
      tail: (u) => { const q = clamp01((u - 0.76) / 0.2); return q * q; },
      width: (u) => thickness * power * lit(u) * end(u),
      taper: (s) => 0.35 + 0.65 * Math.sin(clamp01(s) * Math.PI) ** 0.5,
      path: (s) => {
        const x = (s - 0.5) * length;
        return [x * cos - row * sin, x * sin + row * cos];
      },
      color: odd ? ['secondary', 'accent'] : ['primary', 'core'],
      glow: 0.9,
    });
  }

  fx.sprites({
    name: 'sparks', sprite: 'spark', count: Math.round(sparks * fx.intensity), life: [0.18, 0.42], speed: [1, 3.5],
    drag: 4, size: [0.03, 0.07], aspect: [2, 4], color: ['core', 'primary', 'secondary'], glow: 1,
    at: 0.05, dur: 0.6,
  });
  fx.sound('sparkle', { at: 0.04 * duration, pitch: 1.4, volume: 0.3 });
}

export default defineEffect({
  id: 'light.two-tone-flicker-line',
  title: 'Two tone flickering line',
  category: 'light',
  use: 'Center over a track, wire or lane to light a row of lines in two alternating colours that flicker on one after another and settle.',
  find: {
    en: ['two color flickering line', 'sequential flickering track lines', 'flickering light strips', 'alternating color neon lines', 'blinking track lights'],
    zh: ['åŒè‰²é—ªçƒçº¿', 'ä¾æ¬¡é—ªçƒçš„è½¨é“çº¿', 'é—ªçƒç¯å¸¦', 'äº¤æ›¿é¢œè‰²éœ“è™¹çº¿'],
  },
  events: [],
  timing: 'once',
  duration,
  extent: 3.2,
  extentMax: 4.6,
  kind: 'lamprow',
  objects: [],
  params: {
    lines: { default: 4, min: 2, max: 8, about: 'How many parallel lines, alternating between the two colours.' },
    length: { default: 6, min: 3, max: 9, about: 'Length of each line in world units.' },
    gap: { default: 0.5, min: 0.25, max: 0.9, about: 'Distance between neighbouring lines.' },
    thickness: { default: 0.16, min: 0.06, max: 0.3, about: 'Thickness of each line.' },
    flicker: { default: 1, min: 0.3, max: 2.5, about: 'How fast the lines flicker on and off.' },
    stagger: { default: 0.8, min: 0, max: 1, about: 'How much later each line starts than the last (0 for all together).' },
    tilt: { default: 0, min: -0.8, max: 0.8, about: 'Angle of the lines in radians.' },
    sparks: { default: 10, min: 0, max: 30, about: 'Sparks thrown by the lines (0 for none).' },
  },
  variants: {
    strobe: { about: 'Two fast-strobing lines in hot pink and cyan.', colors: ['#ff3fa4', '#35e6ff', '#fff2a8'], params: { lines: 2, flicker: 2.4, stagger: 0.1, thickness: 0.13 } },
    sequence: { about: 'Many thin track lines lighting one after another.', colors: ['#ffc83a', '#3a8dff'], params: { lines: 8, gap: 0.3, thickness: 0.06, stagger: 1, flicker: 0.6, sparks: 0 } },
    slantWire: { about: 'A slow tilted pair of heavy wires with extra sparks.', colors: ['#7dff6a', '#ff7a2a'], params: { lines: 2, tilt: 0.5, flicker: 0.4, thickness: 0.17, sparks: 26 } },
    damperEdge: { about: 'A thin double lip of warm amber and steel-blue light flickering on a raised damper edge.', colors: ['#ffa62e', '#4f8fe0', '#ffe0a0'], glow: 1.3, intensity: 1.15, params: { lines: 2, length: 5.2, gap: 0.34, thickness: 0.16, flicker: 2.2, stagger: 0.05, tilt: 0.15, sparks: 0 } },
  },
  build(fx) { flickerLines(fx, false); },
  reduced(fx) { flickerLines(fx, true); },
});
