import { defineEffect, keys, TAU } from '../../core/index.ts';
import { rnaBase, rnaReader } from '../../shapes/rna-triplet-scan.ts';

export default defineEffect({
  id: 'ui.rna-triplet-scan',
  title: 'Scrolling RNA triplets',
  category: 'ui',
  use: 'Center this on a research readout to light up each group of three letters as the RNA strand scrolls past.',
  find: {
    en: ['scrolling RNA triplets light up', 'codon scanner', 'highlight three bases at a time', 'moving mRNA strand'],
    zh: ['滚动的RNA三联体依次点亮', '密码子扫描', '信使核糖核酸链', '每三个碱基高亮'],
  },
  events: ['ui.target'],
  timing: 'loop', duration: 4, release: 0.44, attack: 0.12,
  extent: 3.15, extentMax: 3.85, elemental: true,
  kind: 'sweep', objects: ['strand', 'bases'],
  params: {
    span: { default: 2.86, min: 2.15, max: 3.55, about: 'Half the visible length of the strand.' },
    spacing: { default: 0.55, min: 0.46, max: 0.65, about: 'Distance between letters in one triplet.' },
    count: { default: 5, min: 4, max: 7, about: 'Number of triplets read per cycle, rounded to a whole group.' },
    bend: { default: 0.26, min: 0.04, max: 0.52, about: 'Depth of the wave in the single backbone.' },
    width: { default: 0.083, min: 0.045, max: 0.16, about: 'Thickness of the backbone.' },
    dwell: { default: 0.38, min: 0.12, max: 0.64, about: 'Share of each step spent holding the lit triplet in place.' },
    focus: { default: 1.15, min: 0.85, max: 1.34, about: 'Magnification of the three letters under the reader.' },
  },
  variants: {
    pocket: { about: 'A short, close view with oversized letters for a small panel.', params: { span: 2.15, spacing: 0.65, focus: 1.32 }, scale: 0.8 },
    rapid: { about: 'A long, almost straight ticker for a fast scan.', params: { span: 3.5, count: 7, bend: 0.05, spacing: 0.47, dwell: 0.14 }, hue: 85 },
    ripple: { about: 'A slow undulating strand with pronounced pauses at the reader.', params: { bend: 0.5, count: 4, width: 0.135, dwell: 0.59 }, speed: 0.72, hue: -75 },
  },
  build(fx) {
    const { span, spacing, count, bend, width, dwell, focus } = fx.p as Record<
      'span' | 'spacing' | 'count' | 'bend' | 'width' | 'dwell' | 'focus', number>;
    const groups = Math.round(count);
    const step = spacing * 3.42;
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const close = { size: keys([0, 1], [0.3, 0.73], [0.76, 0]) };
    const smooth = (v: number) => {
      const t = Math.min(1, Math.max(0, v));
      return t * t * (3 - 2 * t);
    };
    // Read, glide one group, settle. Recycle the hidden triplets outside the tapered ends.
    const scroll = (u: number) => {
      if (calm) return 0;
      const t = u * groups;
      return Math.floor(t) + smooth((t % 1 - dwell) / (1 - dwell));
    };
    const spine = (x: number, u: number) => -0.76 * spacing + bend * Math.sin(1.42 * x + phase + (calm ? 0 : u * TAU)) * (0.28 + 0.72 * smooth(Math.abs(x) / step));
    // Helix depth along z that arches forward beneath the reader and winds away across both flanks.
    const spineZ = (x: number, u: number) => {
      const waveZ = (0.42 + bend * 0.72) * Math.cos(1.42 * x + phase + (calm ? 0 : u * TAU)) * smooth(Math.abs(x) / step);
      const archZ = 0.28 * (1 - Math.min(1, (x / (span || 1)) ** 2));
      return waveZ + archZ;
    };
    const taper = (x: number) => smooth((span - Math.abs(x)) / (spacing * 0.84));
    const power = (u: number) => calm ? 0.8 + 0.13 * Math.cos(TAU * u) : 1 - 0.72 * Math.sin(Math.PI * scroll(u)) ** 2;
    const soft = fx.look.edge > 0.2;
    // Straddle the reading triplet between a rear and front scanner bracket.
    fx.shape(rnaReader, {
      name: 'reader', size: [spacing * 1.95, spacing * 1.95], facing: 'upright',
      pos: u => [0, spine(0, u) + spacing * (0.2 + 0.89 * focus), 0.14], color: 'primary', color2: 'accent',
      alpha: soft ? 0.52 : 1, glow: 0,
      p: { power: u => power(u) * Math.sqrt(fx.intensity) }, close,
    });
    fx.shape(rnaReader, {
      name: 'reader', size: [spacing * 1.95, spacing * 1.95], facing: 'upright',
      pos: u => [0, spine(0, u) + spacing * (0.2 + 0.89 * focus), 0.42], color: 'primary', color2: 'accent',
      p: { power: u => power(u) * Math.sqrt(fx.intensity) }, glow: 0.52, close,
    });
    fx.ribbon({
      name: 'strand', width: width * Math.sqrt(fx.intensity), color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
      path: (s, u) => {
        const x = (2 * s - 1) * span;
        return [x, spine(x, u), spineZ(x, u)];
      },
      taper: s => taper((2 * s - 1) * span), glow: 0.34,
      close: { size: close.size, alpha: keys([0, 1], [0.48, 1], [0.74, 0]) },
    });
    const letters = Array.from({ length: groups * 3 }, () => fx.rand.int(4));
    // The short tape can appear on both sides at once. Repeat its letters, never the scan light.
    const margin = Math.ceil(span / step + 0.5);
    for (let i = -margin; i <= groups + margin; i++) {
      const center = (u: number) => (i - scroll(u)) * step;
      const lit = (u: number) => smooth(1 - Math.abs(center(u)) / (step * 0.85)) * power(u);
      for (let j = 0; j < 3; j++) {
        const x = (u: number) => center(u) + (j - 1) * spacing;
        const radius = (u: number) => spacing * (0.42 + (0.5 * focus - 0.42) * lit(u)) * taper(x(u));
        fx.shape(rnaBase, {
          name: 'bases', facing: 'upright',
          pos: u => [x(u), spine(x(u), u) + 1.448 * radius(u), spineZ(x(u), u)],
          size: [u => Math.min(0.56 * spacing, radius(u)), u => 2.2 * radius(u)],
          color: 'primary', color2: j === 1 ? 'accent' : 'secondary', color3: 'core',
          p: { letter: letters[((i + groups) % groups) * 3 + j]!, lit, weight: fx.look.theme.pixel ? 1.2 : 1 }, close,
        });
      }
    }
    fx.sound('pop', { volume: 0.26, pitch: 1.35 });
  },
});
