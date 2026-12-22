import { defineEffect, fall, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { labelPaper, tagPrint, textile } from '../../shapes/flutter-tag.ts';

type Controls = 'swing' | 'curl' | 'length' | 'breadth' | 'folds' | 'depth' | 'wear';

function hang(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p;
  const gust = calm ? 0.18 : Math.min(1.14, Math.sqrt(fx.intensity));
  const start = TAU * fx.rand.next();
  const time = (u: number) => start + u * TAU;
  const close = { size: fall(0.05) };
  const size = 1.65;
  const motion = {
    turn: (u: number) => p.swing * gust * (0.78 * Math.sin(time(u)) + 0.22 * Math.sin(3 * time(u) - 0.6)),
    phase: (u: number) => 3 * time(u),
    curl: p.curl * gust,
    drop: p.length,
    span: p.breadth,
  };

  // The cloth hangs upright at the back; the tag swings out in front of it on its fastener, forward and back.
  const swingZ = (u: number) => size * (0.09 + 0.06 * gust * Math.cos(time(u) - 0.4));
  fx.shape(textile, {
    name: 'fabric', size, close, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    facing: 'upright', pos: [0, 0, -0.05 * size],
    p: { depth: p.depth, pleats: p.folds, drift: u => gust * Math.cos(time(u) + 0.6) },
  });
  fx.shape(labelPaper, {
    name: 'label', size, close, color: 'core', color2: 'primary', color3: 'accent', glow: 0,
    facing: 'upright', pos: u => [0, 0, swingZ(u)],
    p: motion,
  });
  fx.shape(tagPrint, {
    name: 'lettering', size, close, color: 'secondary', color2: 'accent', glow: 0,
    facing: 'upright', pos: u => [0, 0, swingZ(u) + 0.006 * size],
    p: { ...motion, print: u => 1 - p.wear * Math.pow(Math.sin(Math.PI * u), 4) },
  });
  fx.sound('sweep', { pitch: 1.55, volume: 0.23 });
  fx.sound('whoosh', { when: 'stop', pitch: 1.35, volume: 0.17 });
}

export default defineEffect({
  id: 'ambient.flutter-tag',
  title: 'Fluttering paper tag',
  category: 'ambient',
  use: 'Centre on a fabric swatch to show a printed paper tag fluttering from its stitched hem.',
  find: {
    en: ['fluttering paper tag on cloth', 'swinging price label', 'fabric care tag in the wind'],
    zh: ['布料上飘动的纸标签', '摇摆的吊牌', '衣物标签'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 2,
  release: 0.48,
  extent: 1.7,
  kind: 'strips',
  objects: ['fabric'],
  params: {
    swing: { default: 0.36, min: 0.1, max: 0.47, about: 'Angle of the swing around the fastener.' },
    curl: { default: 0.063, min: 0.016, max: 0.085, about: 'Depth of ripples travelling down the paper.' },
    length: { default: 1.17, min: 0.88, max: 1.22, about: 'Distance from eyelet to loose edge.' },
    breadth: { default: 0.33, min: 0.25, max: 0.38, about: 'Width of the paper label.' },
    folds: { default: 3.8, min: 2, max: 7, about: 'Number of pleats across the cloth.' },
    depth: { default: 0.39, min: 0.24, max: 0.44, about: 'Height of the visible cloth above the seam.' },
    wear: { default: 0.16, min: 0, max: 1, about: 'How completely the letters fade each cycle, with 0 for permanent ink.' },
  },
  variants: {
    fadingWords: {
      about: 'The printed word fades away and returns on a slowly swinging parchment tag.',
      colors: { primary: '#c99055', secondary: '#412538', accent: '#ca4931', core: '#ffefc8' },
      params: { wear: 1, swing: 0.24, breadth: 0.38 }, speed: 0.72,
    },
    silk: {
      about: 'A narrow rose label flicks rapidly beneath tightly pleated silk.',
      colors: { primary: '#d9588e', secondary: '#512051', accent: '#ffb94f', core: '#fff4df' },
      params: { folds: 6, breadth: 0.26, swing: 0.47, curl: 0.085 }, speed: 1.28,
    },
    denim: {
      about: 'A short broad ticket hangs stiffly from heavy blue denim.',
      colors: { primary: '#4f9abc', secondary: '#18254c', accent: '#ef8440', core: '#fff3ce' },
      params: { length: 0.91, breadth: 0.37, folds: 2.2, swing: 0.14, curl: 0.02 },
    },
  },
  build(fx) { hang(fx, false); },
  reduced(fx) { hang(fx, true); },
});
