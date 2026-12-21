import { defineEffect } from '../../core/index.ts';
import { brushPass } from '../../shapes/brush-pass.ts';

const duration = 2.4;

function draw(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { count, length, width, spacing, bend, grain, tempo } = fx.p as Record<'count' | 'length' | 'width' | 'spacing' | 'bend' | 'grain' | 'tempo', number>;
  const rows = Math.round(count);
  const k = Math.sqrt(fx.intensity);
  const beat = tempo / rows;
  for (let i = 0; i < rows; i++) {
    const part = i === 0 ? 'firstLine' : i === rows - 1 ? 'lastLine' : 'middleLines';
    const seed = fx.rand.range(0, 1);
    const offset = (rows - 1) / 2 - i;
    const start = i * beat;
    const end = duration - 0.12 - 0.045 * (rows - 1 - i);
    const life = end - start;
    const weight = width * k * (1 + (seed - 0.5) * 0.2);
    const reach = length * k * (i === rows - 1 ? 1 : 0.75 + 0.19 * seed);
    const settle = (u: number) => {
      const left = Math.max(0, Math.min(1, (1 - u) * life / 0.4));
      return left * left * (3 - 2 * left);
    };
    const posX = (seed - 0.5) * length * 0.12 * k;
    const posY = offset * spacing * k;
    const posZ = -offset * spacing * 0.52 * k + (seed - 0.5) * 0.12 * k;
    const rowBend = bend * (i % 2 ? -0.65 : 1);
    const slant = 0.15 + (seed - 0.5) * 0.35;
    const phase = seed * 6.28;
    const bowZ = (0.24 + 0.08 * (seed - 0.5)) * k * (i % 2 ? -1 : 1);
    const sweep = (u: number) => {
      const t = Math.min(1, u * life / (beat * 0.86));
      return t * (1.5 - 0.5 * t);
    };
    const head = calm ? 1 : sweep;
    fx.shape(brushPass, {
      name: part, at: start, dur: life,
      pos: [posX, posY, posZ],
      facing: 'upright',
      size: [reach * 0.55, weight],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: settle,
      p: {
        head,
        pressure: u => settle(u) * (calm ? sweep(u) : 1),
        seed, bend: rowBend, grain,
        slant,
        pigment: fx.recoloured(part) ? 1 : 0,
      },
    });
    // Matching 3D wet-ink trace curving off the upright stroke plane as the brush sweeps.
    fx.ribbon({
      name: part, at: start, dur: life, segments: 24,
      head, tail: 0,
      width: u => weight * 0.15 * settle(u) * (calm ? sweep(u) : 1),
      taper: s => Math.sin(Math.PI * s) ** 0.5 * (1 - 0.45 * s * s),
      color: ['secondary', 'primary', 'accent'],
      alpha: u => 0.42 * settle(u),
      glow: 0,
      path: s => {
        const t = 0.03 + 0.96 * s;
        const bow = rowBend * Math.sin(t * Math.PI) + 0.04 * Math.sin(t * 10 + phase);
        return [
          posX + (t - 0.5) * reach,
          posY + (bow + slant * (t - 0.5)) * weight,
          posZ + bowZ * Math.sin(Math.PI * t),
        ];
      },
    });
    fx.sound('whoosh', { at: start, volume: 0.19, pitch: 1.15 + seed * 0.35 });
  }
}

export default defineEffect({
  id: 'ambient.sequential-brush-lines',
  title: 'Sequential ink brush lines',
  category: 'ambient',
  use: 'Centre on a page or title to paint a stack of black brush lines one stroke at a time.',
  find: {
    en: ['black brush lines draw sequentially', 'ink strokes one by one', 'dry brush horizontal lines', 'calligraphy stroke order'],
    zh: ['黑色毛笔线条依次画出', '水墨横线逐笔书写', '飞白笔触'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 2.1, extentMax: 2.9,
  kind: 'trace', objects: [],
  params: {
    count: { default: 3, min: 3, max: 5, about: 'Number of strokes painted from top to bottom.' },
    length: { default: 3.3, min: 2, max: 4.5, about: 'Length of the longest stroke in units.' },
    width: { default: 0.37, min: 0.22, max: 0.5, about: 'Width of a loaded brush before the bristles lift.' },
    spacing: { default: 0.79, min: 0.65, max: 1.06, about: 'Distance between adjacent stroke centres.' },
    bend: { default: 0.16, min: -0.23, max: 0.25, about: 'Signed bow of the brush path in brush widths.' },
    grain: { default: 1, min: 0.3, max: 1.6, about: 'Separation of bristles as the paint runs dry.' },
    tempo: { default: 1.48, min: 0.94, max: 1.78, about: 'Seconds spent painting the full set of lines.' },
  },
  variants: {
    grillMarks: {
      about: 'Five parallel grill marks sear into place one at a time.',
      colors: ['#231007', '#562609', '#934917'],
      params: { count: 5, length: 4.1, width: 0.25, spacing: 0.65, bend: 0, grain: 0.3, tempo: 1.28 },
      parts: { firstLine: { size: 0.85 }, lastLine: { size: 0.72 } },
    },
    jetBlack: { about: 'A heavy black ink load for bold strokes on pale paper.', colors: ['#050507', '#24252b', '#858b91'], params: { width: 0.48, grain: 0.54 } },
    fineHatch: { about: 'Five quick thin strokes for hatching a sketch.', params: { count: 5, width: 0.23, spacing: 0.65, tempo: 1.2 }, speed: 1.25 },
    vermilion: { about: 'Two shades of red and a gold edge for a ceremonial flourish.', colors: ['#a51619', '#e54021', '#ffbb50'], params: { length: 2.65, bend: -0.22, grain: 1.48 }, speed: 0.84 },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
