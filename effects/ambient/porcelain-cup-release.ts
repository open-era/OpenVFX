import { defineEffect, fall } from '../../core/index.ts';
import { chinaGleam, plasterDie, slipCup } from '../../shapes/porcelain-cup-release.ts';

function smooth(t: number) {
  const s = Math.min(1, Math.max(0, t));
  return s * s * (3 - 2 * s);
}

export default defineEffect({
  id: 'ambient.porcelain-cup-release',
  title: 'Porcelain cup lifting from mould',
  category: 'ambient',
  use: 'Play at the mouth of a pottery mould as its halves part and a newly formed porcelain cup lifts clear.',
  find: {
    en: ['porcelain cup lifting from mould', 'ceramic cup released from mold', 'demoulding a teacup', 'slip casting pottery', 'plaster mould opening'],
    zh: ['瓷杯脱模', '从石膏模具中提起瓷杯', '陶瓷注浆成型', '茶杯出模'],
  },
  events: ['spawn', 'ui.confirm'],
  timing: 'once', duration: 2.4,
  extent: 1.98, center: [0, 0.4], extentMax: 2.4,
  kind: 'figure', objects: ['mould'],
  params: {
    lift: { default: 1.72, min: 1.49, max: 2.05, about: 'Vertical travel of the cup from its seat.' },
    split: { default: 0.35, min: 0.12, max: 0.71, about: 'Distance each half slides out from the centre seam.' },
    depth: { default: 1.16, min: 1.05, max: 1.43, about: 'Depth of the plaster block under the lip.' },
    flare: { default: 0.32, min: 0.18, max: 0.45, about: 'Taper of the porcelain from its rim to its foot.' },
    handle: { default: 0.34, min: 0.24, max: 0.49, about: 'Width of the loop handle on the right.' },
    petals: { default: 7, min: 4, max: 11, about: 'Frequency of the painted leaf and scallop pattern.' },
    pull: { default: 0.43, min: 0.3, max: 0.56, about: 'Fraction of the play spent raising the cup.' },
    crumbs: { default: 10, min: 4, max: 22, about: 'Number of plaster flecks freed by the opening seam.' },
  },
  variants: {
    willow: { about: 'A tall blue and white reveal with fine willow brushwork.',
      colors: ['#96c6e3', '#174998', '#6594cb', '#fffcf4'], params: { lift: 2, petals: 10, handle: 0.28, pull: 0.54 } },
    espresso: { about: 'A small straight-sided cup pops out of a shallow mould.',
      scale: 0.74, speed: 1.32, params: { flare: 0.18, depth: 1.06, pull: 0.31, handle: 0.25, petals: 4 } },
    rose: { about: 'A fluted rose teacup with a large handle and a wide parting of the die.',
      colors: ['#ffa6a8', '#9e355e', '#df9653', '#fff6e9'], params: { split: 0.68, flare: 0.45, handle: 0.48, crumbs: 19 } },
  },
  build(fx) {
    const { lift, split, depth, flare, handle, petals, pull, crumbs } = fx.p as
      Record<'lift' | 'split' | 'depth' | 'flare' | 'handle' | 'petals' | 'pull' | 'crumbs', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const phase = fx.rand.range(-1.4, 1.4);
    const drift = fx.rand.range(-0.082, 0.082);
    const size = (u: number) => k * (0.74 + 0.26 * smooth(u / 0.11)) * (1 - smooth((u - 0.79) / 0.18));
    const span = (u: number) => split * smooth((u - 0.105) / 0.24) * (calm ? 0.55 : 1);
    const rise = (u: number) => smooth((u - 0.19) / pull);
    const level = (u: number) => -0.3 + (calm ? 0.47 + (lift - 0.55) * rise(u) : lift * rise(u));
    const shift = (u: number) => calm ? 0 : drift * rise(u);
    // Keep the porcelain between the two lips of the cavity until the foot is clear.
    for (const front of [0, 1]) {
      if (front) {
        fx.shape(slipCup, {
          name: 'cup', size: [u => 1.36 * size(u), u => 0.87 * size(u)],
          pos: u => [(0.19 + shift(u)) * size(u), level(u) * size(u)],
          color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
          p: { flare, handle, petals, phase, shine: u => 0.19 * rise(u) },
        });
      }
      for (const side of [-1, 1]) {
        fx.shape(plasterDie, {
          name: 'mould', size: [u => 0.72 * size(u), u => 0.92 * size(u)],
          pos: u => [side * (0.65 + span(u)) * size(u), -0.59 * size(u)],
          color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
          p: { side, front, depth, shade: rise },
        });
      }
    }
    fx.sprites({
      name: 'plasterDust', at: 0.38, emit: 0.28, count: crumbs * fx.intensity,
      from: { shape: 'box', w: 0.25 * k, h: 0.1 * k, at: [0, -0.32 * k] },
      sprite: 'shard', dir: Math.PI / 2, spread: 3.6, speed: [0.3 * k, (calm ? 0.54 : 1.42) * k],
      life: [0.24, 0.49], gravity: 6.8 * k, spin: [-4, 4], size: [0.027 * k, 0.061 * k],
      sizeOver: fall(1), color: ['core', 'accent', 'secondary'], glow: 0,
    });
    const clear = 0.19 + pull;
    fx.shape(chinaGleam, {
      name: 'glint', at: (clear - 0.044) * 2.4, dur: 0.42, color: 'core', glow: 0.27,
      size: u => k * (calm ? 0.115 : 0.21) * Math.sin(Math.PI * u) ** 2,
      pos: u => {
        const t = clear - 0.044 + u * 0.175;
        return [(shift(t) - 0.63 + 0.14 * u) * size(t), (level(t) + 0.69) * size(t)];
      },
    });
    fx.sound('pop', { at: 0.35, volume: 0.23, pitch: 0.71 });
    fx.sound('sparkle', { at: clear * 2.4, volume: 0.21, pitch: 1.38 });
  },
});
