import { defineEffect, ease } from '../../core/index.ts';
import { stretchWeave } from '../../shapes/stretch-weave.ts';

function stepBetween(u: number, a: number, b: number) {
  return ease.smooth(Math.max(0, Math.min(1, (u - a) / (b - a))));
}

export default defineEffect({
  id: 'ambient.fabric-stretch-release', category: 'ambient', title: 'Fabric stretching taut then relaxing',
  use: 'Centre on a length of slack cloth when its ends are pulled apart, held taut and let go again.',
  find: {
    en: ['fabric stretching taut then relaxing', 'stretch cloth then release', 'loose folds returning', 'pull a scarf tight and let it sag', 'drape going slack after tension'],
    zh: ['布料拉紧后放松', '织物绷直再松弛', '布条拉伸回弹', '松手后布料重新垂下', '褶皱拉平后恢复'],
  },
  events: ['hit.light'], timing: 'once', duration: 2.4, extent: 2.2, extentMax: 2.9,
  kind: 'deform', objects: ['cloth'],
  params: {
    span: { default: 2.2, min: 1.6, max: 2.9, about: 'Half span of the stretched textile in units.' },
    depth: { default: 0.34, min: 0.21, max: 0.43, about: 'Half height of the relaxed panel relative to its span.' },
    travel: { default: 0.36, min: 0.18, max: 0.48, about: 'Fraction of the span taken up as the ends move together.' },
    sag: { default: 0.44, min: 0.22, max: 0.56, about: 'Bow at the centre of the slack cloth relative to its span.' },
    folds: { default: 4, min: 2, max: 7, about: 'Number of loose gathers across the hanging material.' },
    release: { default: 0.46, min: 0.36, max: 0.56, about: 'Fraction of the play at which the ends are let go.' },
    border: { default: 0.22, min: 0.14, max: 0.36, about: 'Depth of each woven stripe as a share of the half height.' },
    stitches: { default: 18, min: 9, max: 28, about: 'Running stitches along each long edge.' },
  },
  variants: {
    sash: { about: 'A narrow silk sash pulls out quickly and ripples into fine folds.', colors: ['#c83857', '#5d173e', '#ffbe65'], speed: 1.22, params: { depth: 0.22, folds: 6, travel: 0.47, release: 0.37 } },
    canvas: { about: 'A heavy canvas sheet holds flat longer before settling in broad folds.', colors: ['#dec592', '#735044', '#975636'], speed: 0.82, params: { depth: 0.43, travel: 0.23, folds: 2, sag: 0.29, release: 0.55, stitches: 11 } },
    hammock: { about: 'A wide striped hammock sinks into a deep cradle between its ends.', colors: ['#28ad9e', '#193e60', '#ffdd88'], params: { span: 2.75, sag: 0.56, border: 0.35, depth: 0.28, folds: 3 } },
  },
  build(fx) {
    const { span, depth, travel, sag, folds, release, border, stitches } = fx.p as Record<
      'span' | 'depth' | 'travel' | 'sag' | 'folds' | 'release' | 'border' | 'stitches', number>;
    const calm = fx.reduced;
    const radius = span * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const bias = fx.rand.range(-0.15, 0.15);
    const tension = (u: number) => stepBetween(u, 0.085, 0.295) * (1 - stepBetween(u, release, release + 0.21));
    // The middle is the last place to straighten and the last to feel the release.
    const slack = (u: number) => (1 - tension(u)) * (calm ? 0.53 : 1);
    const bounce = (u: number) => {
      const t = Math.max(0, u - release - 0.19);
      return calm ? 0 : Math.sin(35 * t) * Math.exp(-13 * t);
    };
    const shut = (u: number) => stepBetween(u, 0.825, 0.985);
    const size = [
      (u: number) => radius * (1 - travel * (slack(u) + 0.2 * bounce(u))) * (1 - shut(u) ** 2),
      (u: number) => radius * (1 - shut(u)),
    ] as const;
    const layer = { size, dur: fx.duration, glow: 0 };
    const p = {
      phase, bias, sag, depth, border, folds: Math.round(folds), stitches: Math.round(stitches),
      endSlack: slack, midSlack: (u: number) => slack(u - (calm ? 0 : 0.035)) + 0.18 * bounce(u),
      roll: (u: number) => (calm ? 0 : stepBetween(u, release, release + 0.28) + bounce(u)),
    };
    fx.shape(stretchWeave, { ...layer, name: 'cloth', pos: [0, 0, 0], facing: 'upright', color: 'primary', color2: 'secondary', color3: 'core', p: { ...p, layer: 0 } });
    fx.shape(stretchWeave, { ...layer, name: 'gathers', pos: [0, 0, 0.025], facing: 'upright', color: 'secondary', color2: 'primary', color3: 'core', p: { ...p, layer: 1 } });
    fx.shape(stretchWeave, { ...layer, name: 'stripes', pos: [0, 0, 0.045], facing: 'upright', color: 'accent', color2: 'secondary', color3: 'primary', p: { ...p, layer: 2 } });
    fx.shape(stretchWeave, { ...layer, name: 'stitching', pos: [0, 0, 0.065], facing: 'upright', color: 'core', color2: 'secondary', p: { ...p, layer: 3 } });
    fx.sound('hit', { at: 0.3 * fx.duration, volume: 0.12, pitch: 1.22 });
    fx.sound('wind', { at: release * fx.duration, volume: 0.15, pitch: 1.42 });
  },
});
