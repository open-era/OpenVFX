import { defineEffect, clamp01, ease } from '../../core/index.ts';
import { posterPeel } from '../../shapes/dotted-poster-peel.ts';

const duration = 2.4;

export default defineEffect({
  id: 'ui.dotted-poster-peel', title: 'Poster corner with a dotted underside', category: 'ui',
  use: 'Centre on a travel poster when its lower right corner lifts to hint at a hidden message.',
  find: {
    en: ['poster corner reveals dotted underside', 'polka dot paper backing', 'travel print peeling up',
      'folded poster corner', 'page curl with spots on the reverse'],
    zh: ['海报一角卷起露出圆点背面', '波点纸背', '旅行海报翻角', '纸张右下角翘起'],
  },
  timing: 'once', duration, events: ['ui.confirm'], extent: 2, extentMax: 2.6,
  kind: 'sweep', objects: ['poster', 'landscape'],
  params: {
    size: { default: 2, min: 1.35, max: 2.6, about: 'Half-size of the frame around the poster.' },
    reach: { default: 1.08, min: 0.75, max: 1.29, about: 'Length turned back along each paper edge.' },
    curl: { default: 0.29, min: 0.1, max: 0.5, about: 'Roundness of the rolled paper at the crease.' },
    rows: { default: 7, min: 5, max: 10, about: 'Rows of dots printed per unit of unrolled paper.' },
    dotRadius: { default: 0.29, min: 0.19, max: 0.39, about: 'Dot radius as a share of the print spacing.' },
    peelTime: { default: 0.44, min: 0.26, max: 0.62, about: 'Fraction of the play spent lifting the corner.' },
    sun: { default: 0.31, min: 0.18, max: 0.41, about: 'Radius of the sun in the landscape print.' },
  },
  variants: {
    popArt: {
      about: 'A deep turn exposes oversized spots on a bright screen print.',
      colors: ['#f56465', '#281743', '#ffca40', '#fff2cb'], params: { rows: 5, dotRadius: 0.38, reach: 1.28, sun: 0.4 },
    },
    pinDots: {
      about: 'A shallow, stiff fold shows a fine blue pattern on a pocket print.',
      colors: ['#68bccc', '#132b59', '#ffa85c', '#fcf9dc'], params: { size: 1.52, rows: 10, curl: 0.12, reach: 0.87 },
    },
    proof: {
      about: 'A blank proof sheet rolls back slowly to show its printed reverse.',
      parts: { landscape: { off: true } }, params: { curl: 0.48, peelTime: 0.6, reach: 1.2 }, speed: 0.86,
    },
  },
  build(fx) {
    const { size, reach, curl, rows, dotRadius, peelTime, sun } = fx.p as Record<
      'size' | 'reach' | 'curl' | 'rows' | 'dotRadius' | 'peelTime' | 'sun', number>;
    const scale = size * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const turn = (u: number) => ease.smooth(clamp01((u - 0.075) / peelTime));
    const common = {
      dur: duration, glow: 0, rot: fx.rand.range(0.025, 0.087),
      size: (u: number) => scale * ease.outCubic(clamp01(u / 0.12)) * (1 - ease.smooth(clamp01((u - 0.755) / 0.18))),
    };
    const print = {
      reach: (u: number) => reach * (calm ? 0.79 + 0.21 * turn(u) : 0.035 + 0.965 * turn(u)),
      curl: (u: number) => curl * (calm ? 1 : 1.28 - 0.45 * turn(u) + 0.17 * ease.smooth(clamp01((u - peelTime - 0.075) / 0.15))),
      rows: Math.round(rows), dotRadius, sun, phase: fx.rand.range(0, 1),
    };
    fx.shape(posterPeel, { ...common, name: 'poster', color: 'core', color2: 'primary', p: { ...print, face: 0 } });
    fx.shape(posterPeel, { ...common, name: 'landscape', color: 'primary', color2: 'secondary', color3: 'accent', p: { ...print, face: 1 } });
    fx.shape(posterPeel, { ...common, name: 'shadow', color: 'secondary', p: { ...print, face: 2 } });
    fx.shape(posterPeel, { ...common, name: 'reverse', color: 'core', color2: 'primary', color3: 'accent', p: { ...print, face: 3 } });
    const dotInk = fx.look.backdrop === 'light' && fx.look.edge > 0.2 && !fx.recoloured('dots') ? 'primary' : 'secondary';
    fx.shape(posterPeel, { ...common, name: 'dots', color: dotInk, p: { ...print, face: 4 } });
    fx.sound('sweep', { at: duration * (0.075 + peelTime * 0.32), volume: 0.18 });
  },
});
