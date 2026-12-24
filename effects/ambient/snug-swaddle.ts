import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { swaddleFold } from '../../shapes/snug-swaddle.ts';

function wrap(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { radius, reach, cinch, pleats, hem, foldTime, lint } = fx.p as Record<
      'radius' | 'reach' | 'cinch' | 'pleats' | 'hem' | 'foldTime' | 'lint', number>;
    const k = 1.65 * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const lean = fx.rand.range(-0.095, 0.095);
    const progress = (u: number) => ease.smooth(clamp01(u));
    const size = (u: number) => k * (0.74 + 0.26 * progress(u / 0.1)) * (1 - progress((u - 0.81) / 0.17));
    const pull = (u: number) => cinch * progress((u - foldTime + 0.045) / 0.115);
    // Leave a moment for the toe pocket to catch before the two sides cross.
    for (const [panel, name, start, length] of [
      [0, 'hood', 0, 1], [1, 'sleeper', 0, 1], [2, 'pocket', 0.04, 0.39],
      [3, 'underFold', 0.25, 0.44], [4, 'overFold', 0.56, 0.44],
    ] as const) {
      const turn = (u: number) => {
        const t = progress((u / foldTime - start) / length);
        return calm ? 0.81 + 0.19 * t : t;
      };
      fx.shape(swaddleFold, {
        name, size, rot: lean, glow: 0,
        color: panel === 1 ? 'core' : panel === 3 || panel === 0 ? 'accent' : 'primary',
        color2: 'secondary', color3: panel === 1 ? 'primary' : 'core',
        p: { panel, radius, reach, pleats, hem, phase: phase + panel, turn, cinch: pull },
      });
    }
    // Tufts shaken free as each corner is pulled over the front of the bundle.
    for (const side of [-1, 1]) {
      fx.field({
        name: 'lint', at: fx.duration * foldTime * (side < 0 ? 0.48 : 0.79),
        count: Math.round(lint * fx.intensity), emit: 0.09, life: [0.24, 0.42], sprite: 'mote',
        from3d: { shape: 'box', w: 0.08*k, h: 0.53*k, d: 0.34*k, at: [side*radius*k, 0.09*k, 0.16*k] },
        speed: [0.22*k, 0.82*k], drag: 2.1, gravity: 0.42*k, dragZ: 1.1,
        size: [0.012*k, 0.026*k], aspect: [1.2, 2.1], spin: [-3, 3], sizeOver: u => Math.sin(Math.PI*u),
        color: ['core', 'accent', 'secondary'], glow: 0.12,
      });
    }
    fx.sound('hit', { at: fx.duration * foldTime, pitch: 1.38, volume: 0.12 });
  };
}

export default defineEffect({
  id: 'ambient.snug-swaddle', title: 'Snug swaddle', category: 'ambient',
  use: 'Center on a resting bundle as the foot of a blanket lifts and both sides fold themselves snugly across it.',
  find: {
    en: ['swaddle wrapping itself tight', 'self folding baby blanket', 'soft cloth tucking in a sleeper', 'swaddling cloth pulling snug', 'wrap a sleeping baby'],
    zh: ['襁褓自动裹紧', '包被自己折叠', '婴儿裹毯', '柔软的布包住宝宝', '掖紧被角'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 2.2, extent: 1.67, extentMax: 1.82,
  kind: 'peel', objects: ['hood', 'sleeper', 'pocket', 'underFold', 'overFold'],
  params: {
    radius: { default: 0.34, min: 0.275, max: 0.39, about: 'Half width of the padded roll before tightening.' },
    reach: { default: 0.51, min: 0.32, max: 0.56, about: 'Length of the loose corners on each side.' },
    cinch: { default: 0.13, min: 0.035, max: 0.22, about: 'Fraction of the width taken up by the last tug.' },
    pleats: { default: 3, min: 1.4, max: 5, about: 'Number of soft gathers across the cloth.' },
    hem: { default: 0.047, min: 0.023, max: 0.08, about: 'Width of the contrasting bound edge.' },
    foldTime: { default: 0.65, min: 0.49, max: 0.73, about: 'Share of the play occupied by the three folds.' },
    lint: { default: 9, min: 3, max: 18, about: 'Cotton fibers released from each lifted corner.' },
  },
  variants: {
    fleece: { about: 'A thick, broad blanket with a deep cuff and very few folds.', params: { radius: 0.39, hem: 0.08, pleats: 1.6, cinch: 0.06 }, colors: ['#e99c7e', '#824057', '#f7ce9f'] },
    muslin: { about: 'A light and finely pleated wrap that draws in quickly.', params: { foldTime: 0.5, hem: 0.025, pleats: 4.9, cinch: 0.2 }, colors: ['#91d7cb', '#31577d', '#c7e9ed'] },
    miniature: { about: 'A small doll blanket with short corners and a slow tuck.', scale: 0.68, params: { reach: 0.33, radius: 0.29, foldTime: 0.73, lint: 4 } },
    ripple: { about: 'A wide lilac blanket with many soft waves that ripple slowly over the sleeping bundle.', speed: 0.75, params: { radius: 0.39, reach: 0.56, cinch: 0.21, pleats: 4.9, hem: 0.04, foldTime: 0.73, lint: 15 }, colors: ['#b9a3e3', '#4b3a7a', '#f2e8ff'] },
  },
  build: wrap(false), reduced: wrap(true),
});
