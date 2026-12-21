import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { clothEdge } from '../../shapes/fading-cloth-border.ts';

type Param = 'radius' | 'depth' | 'folds' | 'curl' | 'flutter' | 'fringe' | 'hold' | 'ground';

function drape(fx: Fx<Param>, calm: boolean) {
  const { radius, depth, folds, curl, flutter, fringe, hold, ground } = fx.p;
  const scale = radius * Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const sides = ['top', 'left', 'bottom', 'right'] as const;
  for (let i = 0; i < sides.length; ++i) {
    const start = hold + i * 0.032;
    fx.shape(clothEdge, {
      name: sides[i], size: scale, rot: i * Math.PI / 2,
      space: ground > 0.5 ? 'ground' : 'view',
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: flat ? 1 : keys([0, 1], [start, 1], [0.74, 0.32], [0.93, 0]),
      p: {
        depth, folds, fringe, phase: fx.rand.angle(), motion: calm ? flutter * 0.1 : flutter,
        loose: ground,
        curl: keys([0, 0.45 * curl], [start, 0.6 * curl], [0.67, curl]),
        retreat: keys([0, 0], [start, 0], [0.74, 0.83], [0.94, 1.7]),
      },
    });
  }
  fx.sound('sweep', { at: hold * fx.duration, volume: 0.36, pitch: 0.85 });
}

export default defineEffect({
  id: 'ambient.fading-cloth-border',
  title: 'Fading cloth border',
  category: 'ambient',
  use: 'Place over the centre of a reveal to let a pleated fabric frame curl back and fade away.',
  find: {
    en: ['fading cloth border', 'pleated silk frame', 'curled fabric hem', 'vanishing curtain trim'],
    zh: ['渐隐布边框', '丝绸边框', '卷边布料', '消散的布帘'],
  },
  events: ['level.start', 'spawn'],
  timing: 'once',
  duration: 1.6,
  extent: 2.2,
  extentMax: 3,
  kind: 'peel',
  objects: ['top', 'left', 'bottom', 'right'],
  params: {
    radius: { default: 2.1, min: 1.1, max: 2.9, about: 'Half the span of the fabric frame.' },
    depth: { default: 0.34, min: 0.24, max: 0.52, about: 'How far the fabric extends inward.' },
    folds: { default: 5, min: 2, max: 9, about: 'Number of pleats along each side.' },
    curl: { default: 0.11, min: 0.045, max: 0.2, about: 'Width of the rolled underside.' },
    flutter: { default: 1, min: 0.1, max: 2.1, about: 'Speed of ripples passing along the fabric.' },
    fringe: { default: 0.028, min: 0.005, max: 0.08, about: 'Length of loose threads on the inner edge.' },
    hold: { default: 0.22, min: 0.06, max: 0.45, about: 'Fraction of the play before the hems start to withdraw.' },
    ground: { default: 0, min: 0, max: 1, about: 'Loosen the corners and above half lay the frame flat on the ground.' },
  },
  variants: {
    streetCurl: {
      about: 'Place on a street after a performance to curl and fade a loose red cloth on the ground.',
      colors: ['#da453d', '#701934', '#ffbd66'],
      params: { ground: 1, depth: 0.5, folds: 3, curl: 0.2, flutter: 1.6 },
      parts: {
        left: { off: true }, right: { off: true }, bottom: { off: true },
        top: { offset: [0, -1.38] },
      },
    },
    brocade: {
      about: 'A broad wine velvet border edged in gold for a formal reveal.',
      colors: ['#9e2059', '#390f42', '#ffc563'],
      params: { depth: 0.46, folds: 7, curl: 0.14, hold: 0.38, flutter: 0.36 },
      speed: 0.78,
    },
    gauze: {
      about: 'A narrow fluttering blue fringe for a quick frost reveal.',
      colors: ['#b9f7ff', '#356994', '#519bef'],
      params: { depth: 0.25, folds: 4, fringe: 0.07, hold: 0.09, curl: 0.055 },
      speed: 1.35,
    },
    shiverTremor: {
      about: 'A tight, rapidly rippling pale frame that shivers with a tremor as it fades out.',
      colors: ['#d8ecff', '#537291', '#9bc8f0'],
      params: { depth: 0.24, folds: 9, curl: 0.05, flutter: 2.1, fringe: 0.01, hold: 0.08 },
      speed: 1.75,
    },
    silkDye: {
      about: 'A pale silk border whose deep hem dye drains into bare cloth as it slowly curls and fades.',
      colors: ['#faf0dc', '#6a94b0', '#1f4a86'],
      params: { depth: 0.46, folds: 7, curl: 0.18, flutter: 0.18, fringe: 0.006, hold: 0.45 },
      speed: 0.72,
    },
  },
  build(fx) { drape(fx, false); },
  reduced(fx) { drape(fx, true); },
});
