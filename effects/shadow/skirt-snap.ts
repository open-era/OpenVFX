import { defineEffect, keys } from '../../core/index.ts';
import { skirtFold } from '../../shapes/skirt-fold.ts';

const duration = 0.86;
const sweep = keys([0, -0.22], [0.24, -0.8], [0.32, -0.9], [0.43, 1], [0.57, -0.29], [0.71, 0.15], [0.9, 0]);
const open = keys([0, 0.28], [0.12, 0.97], [0.32, 0.96], [0.43, 1], [0.66, 0.96], [0.77, 0.61], [0.89, 0]);
const flick = keys([0, 0.6], [0.22, 1], [0.34, 0.34], [0.43, 1], [0.57, 0.48], [0.72, 0.87], [1, 0.6]);

export default defineEffect({
  id: 'shadow.skirt-snap',
  title: 'Flickering skirt shadow',
  category: 'shadow',
  use: 'Place over the hips and thighs as a heavy hit spins a character, snapping the pleated skirt and its trailing shadow sideways.',
  find: {
    en: ['flickering fabric skirt shadow snap', 'skirt hem whip', 'pleated cloth shadow', 'dress swish', 'fluttering hem silhouette'],
    zh: ['裙摆阴影闪动', '百褶裙甩动', '布料投影', '转身裙摆飘动'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 1.48, extentMax: 1.85,
  kind: 'sweep', objects: ['skirt', 'hem'],
  params: {
    size: { default: 1.44, min: 1.05, max: 1.8, about: 'Overall size of the skirt and its cast shadow.' },
    folds: { default: 6, min: 3, max: 10, about: 'Number of gathered pleats across the skirt.' },
    spread: { default: 0.61, min: 0.43, max: 0.69, about: 'How far the skirt flares from the waistband.' },
    swing: { default: 0.2, min: 0.08, max: 0.25, about: 'Sideways throw at the whip of the hem.' },
    ripple: { default: 0.068, min: 0.025, max: 0.103, about: 'Depth of the scallops along the loose edge.' },
    lag: { default: 0.095, min: 0.045, max: 0.17, about: 'Fraction of the turn before the shadow catches up.' },
    cast: { default: 0.18, min: 0.1, max: 0.23, about: 'Distance the shadow flickers below the cloth.' },
    trim: { default: 0.077, min: 0.042, max: 0.115, about: 'Width of the woven border along the hem.' },
  },
  variants: {
    waltz: { about: 'A wide, slow ballroom turn with broad soft folds.', speed: 0.7, params: { folds: 4, spread: 0.69, swing: 0.14, trim: 0.11 } },
    knifePleats: { about: 'Tightly pressed pleats whip across a narrow silhouette.', speed: 1.24, params: { folds: 10, spread: 0.46, swing: 0.25, lag: 0.16 } },
    ghost: { about: 'A lone violet cast shadow flicks beneath an existing costume.', objects: false, colors: ['#694285', '#301c48', '#a880d3'], params: { cast: 0.22, ripple: 0.1 } },
  },
  build(fx) {
    const { size, folds, spread, swing, ripple, lag, cast, trim } = fx.p;
    const reach = size * Math.sqrt(fx.intensity);
    const cut = { folds: Math.round(folds), spread, ripple, trim };
    const drape = { ...cut, swing: (u: number) => swing * sweep(u), wave: (u: number) => 1.45 * sweep(u) };
    const scale = (u: number) => reach * open(u);
    const delayed = (u: number) => sweep(Math.max(0, u - lag));
    // Upright skirt stack: trailing cast shadow behind the pleated cloth and proud stitched hem.
    fx.shape(skirtFold, {
      name: 'shadow', dur: duration, size: scale, pos: [0, 0, -0.16], facing: 'upright', glow: 0,
      color: fx.recoloured('shadow') ? 'primary' : 'dark', color2: 'secondary',
      p: { ...cut, pass: 0, swing: u => swing * delayed(u), wave: u => 1.45 * delayed(u), offset: u => cast * flick(u) },
    });
    for (const z of [-0.04, 0]) {
      fx.shape(skirtFold, {
        name: 'skirt', dur: duration, size: scale, pos: [0, 0, z], facing: 'upright', glow: 0,
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { ...drape, pass: 1 },
      });
    }
    fx.shape(skirtFold, {
      name: 'hem', dur: duration, size: scale, pos: [0, 0, 0.045], facing: 'upright', glow: 0,
      color: 'accent', color2: 'primary', p: { ...drape, pass: 2 },
    });
    fx.sound('whoosh', { at: 0.28 });
  },
  reduced(fx) {
    const { size, folds, spread, ripple, cast, trim } = fx.p;
    const rest = { folds: Math.round(folds), spread, ripple, trim };
    const scale = (u: number) => size * Math.sqrt(fx.intensity) * open(u);
    fx.shape(skirtFold, { name: 'shadow', dur: duration, size: scale, pos: [0, 0, -0.16], facing: 'upright', color: fx.recoloured('shadow') ? 'primary' : 'dark', color2: 'secondary', glow: 0, p: { ...rest, pass: 0, offset: cast } });
    for (const z of [-0.04, 0]) {
      fx.shape(skirtFold, { name: 'skirt', dur: duration, size: scale, pos: [0, 0, z], facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...rest, pass: 1 } });
    }
    fx.shape(skirtFold, { name: 'hem', dur: duration, size: scale, pos: [0, 0, 0.045], facing: 'upright', color: 'accent', color2: 'primary', glow: 0, p: { ...rest, pass: 2 } });
    fx.sound('whoosh', { at: 0.28 });
  },
});
