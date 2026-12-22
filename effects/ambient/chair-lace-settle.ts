import { defineEffect, ease } from '../../core/index.ts';
import { chairLace, parlorChair } from '../../shapes/chair-lace-settle.ts';

export default defineEffect({
  id: 'ambient.chair-lace-settle',
  title: 'Lace settling against a chair back',
  category: 'ambient',
  use: 'Place at the centre of a chair as its lace cover unfurls over the rail and comes to rest against the upholstery.',
  find: {
    en: ['lace settling against chair back', 'lace chair cover', 'antimacassar draping', 'scalloped fabric settling', 'crochet doily on a chair'],
    zh: ['蕾丝布落在椅背上', '椅背巾垂落', '花边布轻轻落下', '钩花椅套'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 2.4,
  extent: 2,
  extentMax: 2.4,
  kind: 'peel',
  objects: ['chair'],
  params: {
    size: { default: 2, min: 1.5, max: 2.4, about: 'Overall half-size of the chair and its lace.' },
    span: { default: 0.54, min: 0.37, max: 0.59, about: 'Half-width of the cloth along the crown.' },
    drop: { default: 0.86, min: 0.55, max: 0.99, about: 'Length of the drape below the crown.' },
    count: { default: 5, min: 3, max: 7, about: 'Scallops and columns of flowers across the cover.' },
    thread: { default: 0.009, min: 0.006, max: 0.015, about: 'Thickness of the yarn in the mesh, flowers and hem.' },
    curl: { default: 0.14, min: 0.035, max: 0.21, about: 'Sideways throw of the loose edge before contact.' },
    settle: { default: 1.48, min: 1.05, max: 1.76, about: 'Seconds for the travelling fold to die away.' },
    rail: { default: 0.055, min: 0.04, max: 0.078, about: 'Thickness of the frame and turned posts.' },
  },
  variants: {
    wedding: { about: 'A long ivory cover slips slowly over a rosewood wedding chair.',
      colors: ['#af704d', '#562332', '#f3c387', '#fff9ec'], params: { drop: 0.98, span: 0.59, count: 6, settle: 1.73 },
      parts: { mesh: { colors: ['#ecd8b6', '#fffaf1', '#e4b369'] } } },
    crochet: { about: 'A short, chunky three-flower crochet cloth lands with very little flutter.',
      params: { count: 3, drop: 0.56, span: 0.42, thread: 0.015, curl: 0.04, settle: 1.12 }, hue: 74 },
    gossamer: { about: 'A fine narrow runner with tiny scallops curls sideways as it unfolds.',
      params: { count: 7, span: 0.38, thread: 0.006, curl: 0.21, drop: 0.95 }, hue: -58, speed: 0.84 },
  },
  build(fx) {
    const { size, span, drop, count, thread, curl, settle, rail } = fx.p as Record<
      'size' | 'span' | 'drop' | 'count' | 'thread' | 'curl' | 'settle' | 'rail', number>;
    const seedFold = fx.rand.next() * Math.PI * 2;
    const calm = fx.reduced ? 1 : 0;
    const radius = size * Math.sqrt(fx.intensity);
    const frame = (u: number) => radius * (1 - ease.smooth(Math.min(1, Math.max(0, (u - 0.77) / 0.21))));
    const progress = (u: number) => Math.min(1.15, u * fx.duration / settle);
    const flutter = (u: number) => (1 - ease.smooth(Math.min(1, progress(u)))) * (calm ? 0.2 : 1);
    const cloth = {
      span, drop, count: Math.round(count), thread, curl, seedFold, calm, rail,
      progress,
    };
    for (const z of [-0.066, -0.044, -0.022, 0]) {
      fx.shape(parlorChair, { name: 'chair', facing: 'upright', pos: u => [0, 0, z * frame(u)], size: frame, dur: fx.duration,
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { rail, part: 0 } });
    }
    for (const z of [0.24, 0.265]) {
      fx.shape(parlorChair, { name: 'chair', facing: 'upright', pos: u => [0, 0, z * frame(u)], size: frame, dur: fx.duration,
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { rail, part: 2 } });
    }
    for (const z of [0.038, 0.076, 0.115, 0.154, 0.192, 0.23, 0.27]) {
      fx.shape(parlorChair, { name: 'chair', facing: 'upright', pos: u => [0, 0, z * frame(u)], size: frame, dur: fx.duration,
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { rail, part: 1 } });
    }
    fx.shape(chairLace, { name: 'mesh', facing: 'upright', pos: u => [0, 0, (0.02 + 0.024 * flutter(u)) * frame(u)], size: frame, dur: fx.duration,
      color: 'primary', color2: 'core', color3: 'accent', glow: 0, p: cloth });
    fx.shape(chairLace, { name: 'embroidery', facing: 'upright', pos: u => [0, 0, (0.031 + 0.024 * flutter(u)) * frame(u)], size: frame, dur: fx.duration,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0, p: { ...cloth, trim: 1 } });
    fx.sound('hit', { at: settle * 0.55, volume: 0.08, pitch: 0.78 });
  },
});
