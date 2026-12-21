import { defineEffect } from '../../core/index.ts';
import { silkEnds, silkLoops, silkWrap } from '../../shapes/silk-bow.ts';

function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

const duration = 1.6;

export default defineEffect({
  id: 'celebration.silk-bow-unfurl',
  title: 'Silk bow opening flat',
  category: 'celebration',
  use: 'Place the knot on a gift or prize as its two gathered silk loops unfold into a wide, flat bow.',
  find: {
    en: ['silk bow wings opening flat', 'satin bow unfolds', 'gift ribbon loops spreading apart', 'bow tie unfurl', 'ribbon bow reveal'],
    zh: ['丝绸蝴蝶结两翼展开铺平', '缎带蝴蝶结打开', '礼物丝带展开', '蝴蝶结绽开'],
  },
  events: ['chest.open', 'reward.big'],
  timing: 'once', duration, extent: 1.85, extentMax: 2.25,
  kind: 'peel', objects: ['knot'],
  params: {
    span: { default: 1.8, min: 1.35, max: 2.2, about: 'Reach of each silk wing from the knot.' },
    fullness: { default: 0.31, min: 0.21, max: 0.4, about: 'Depth of the broad fold compared with the wing length.' },
    fold: { default: 1.03, min: 0.55, max: 1.18, about: 'Starting angle of each raised loop in radians.' },
    opening: { default: 0.69, min: 0.38, max: 0.94, about: 'Seconds for both loops to fan out from the knot.' },
    tails: { default: 1.25, min: 0.76, max: 1.72, about: 'Length of the two notched ribbon ends.' },
    spread: { default: 0.57, min: 0.35, max: 0.73, about: 'How far the tails splay to either side beneath the loops.' },
    knotSize: { default: 0.31, min: 0.23, max: 0.44, about: 'Size of the central band gathering both loops.' },
    gloss: { default: 0.8, min: 0.2, max: 1, about: 'Strength of the sliding silk highlights.' },
  },
  variants: {
    rose: {
      about: 'A plump rose satin gift bow with a generous knot and short tails.',
      colors: ['#f64171', '#710932', '#ffb494', '#fff6e1'],
      params: { fullness: 0.4, knotSize: 0.4, tails: 0.87, span: 1.5 },
    },
    formal: {
      about: 'A slender midnight bow tie snaps open without trailing ends.',
      colors: ['#4461cf', '#18163e', '#76a7ff', '#ceeeff'],
      params: { fullness: 0.24, opening: 0.41, fold: 0.72, gloss: 0.53 }, parts: { tails: { off: true } },
    },
    ceremony: {
      about: 'Wide gold loops open slowly over long, sweeping streamers.',
      colors: ['#ffbf37', '#a34818', '#ffe998', '#ffffed'],
      params: { span: 2.16, tails: 1.67, spread: 0.7, opening: 0.91, gloss: 1 },
    },
  },
  build(fx) {
    const { span, fullness, fold, opening, tails, spread, knotSize, gloss } = fx.p as Record<
      'span' | 'fullness' | 'fold' | 'opening' | 'tails' | 'spread' | 'knotSize' | 'gloss', number>;
    const bias = fx.rand.range(-0.048, 0.048);
    const curl = fx.rand.range(0.047, 0.1);
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const size = (u: number) => k * (0.68 + 0.32 * smooth(u / 0.12)) * (1 - smooth((u - 0.74) / 0.23));
    const progress = (u: number) => (u * duration - 0.09) / opening;
    const open = (u: number) => smooth(progress(u));
    // The free ends lag the loops. A shallow recoil lets the silk settle without closing again.
    const recoil = (u: number) => calm ? 0 : Math.sin(Math.PI * smooth((progress(u) - 0.79) / 0.5));
    fx.shape(silkEnds, {
      name: 'tails', size: u => size(u) * tails, color: 'secondary', color2: 'primary', color3: 'accent',
      p: {
        spread: u => spread * ((calm ? 0.91 : 0.57) + (calm ? 0.09 : 0.43) * smooth(progress(u) - 0.15)),
        curl: u => curl + 0.045 * recoil(u), bias, gloss,
      },
    });
    fx.shape(silkLoops, {
      name: 'loops', size: u => size(u) * span, color: 'primary', color2: 'secondary', color3: 'core',
      p: {
        turn: u => fold * (calm ? 0.16 : 1) * (1 - open(u)) - 0.083 * recoil(u),
        reach: u => 0.92 - (calm ? 0.07 : 0.37) * (1 - open(u)) + 0.025 * recoil(u),
        depth: u => fullness * (1 - (calm ? 0.09 : 0.53) * (1 - open(u)) + 0.06 * recoil(u)),
        gleam: u => calm ? 0.57 : 0.18 + 0.63 * smooth(progress(u) * 0.76) - 0.18 * smooth((u - 0.57) / 0.23),
        gloss, bias,
      },
    });
    fx.shape(silkWrap, {
      name: 'knot', size: u => knotSize * size(u) * (1 + 0.09 * recoil(u)), rot: bias * 1.8,
      color: 'accent', color2: 'secondary', color3: 'core', p: { gloss },
    });
    fx.sound('hit', { at: 0.09 + opening * 0.93, volume: 0.13, pitch: 1.6 });
  },
});
