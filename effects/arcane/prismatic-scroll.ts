import { defineEffect } from '../../core/index.ts';
import { scrollLeaf, scrollLights, scrollRolls, scrollSign } from '../../shapes/prismatic-scroll.ts';

const duration = 2.4;

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t*t*(3 - 2*t);
}

function unfold(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const p = fx.p;
  const unit = 2 * Math.sqrt(fx.intensity);
  const start = fx.rand.range(0, 1);
  const envelope = (u: number) => smooth(u / 0.105) * smooth((0.96 - u) / 0.16);
  const size = (u: number) => unit * envelope(u);
  const reach = (u: number) => {
    const open = smooth((u - 0.045) / p.unroll!) * smooth((0.865 - u) / 0.19);
    const amount = calm ? 0.78 + 0.22*open : open;
    return p.roll! + (p.length! - p.roll!) * amount;
  };
  const phase = (u: number) => start + u * p.cycles! * (calm ? 0.28 : 1);
  const page = { span: p.width!, reach };
  fx.shape(scrollLeaf, {
    name: 'parchment', facing: 'upright', pos: u => [0, 0, -0.024 * size(u)],
    dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0, p: { ...page, phase, bow: p.bow! },
  });
  fx.shape(scrollLeaf, {
    name: 'parchment', facing: 'upright', pos: [0, 0, 0],
    dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0, p: { ...page, phase, bow: p.bow! },
  });
  fx.shape(scrollSign, {
    name: 'inscription', facing: 'upright', pos: u => [0, 0, 0.048 * size(u)],
    dur: duration, size, color: 'secondary', color2: 'core', glow: 0,
    p: { ...page, roll: p.roll!, seal: p.seal! },
  });
  for (const slice of [-0.85, -0.45, 0, 0.45, 0.85]) {
    fx.shape(scrollRolls, {
      name: 'rollers', facing: 'upright', pos: u => [0, 0, slice * p.roll! * size(u)],
      dur: duration, size, color: 'secondary', color2: 'core', color3: 'accent',
      glow: 0, p: { ...page, roll: p.roll! },
    });
  }
  fx.shape(scrollLights, {
    name: 'lights', facing: 'floor', pos: [0, 0, 0],
    dur: duration, size: u => unit * 1.19 * smooth(u / 0.19) * smooth((0.98-u) / 0.23),
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.44,
    p: {
      radius: p.radius!, count: Math.round(p.count!), spark: p.spark!, phase,
      turn: u => 2*Math.PI * (start + (calm ? 0.045 : p.turns!) * u),
    },
  });
  fx.sound('whoosh');
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: duration * (p.unroll! + 0.045) });
}

export default defineEffect({
  id: 'arcane.prismatic-scroll',
  title: 'Unrolling color-shifting scroll',
  category: 'arcane',
  use: 'Play at the center of a newly learned spell or quest to open a scroll washed in changing colors.',
  find: {
    en: ['unrolling color shifting scroll', 'magic parchment unfurls', 'iridescent spell scroll', 'open enchanted manuscript'],
    zh: ['变色卷轴展开', '魔法卷轴', '彩光羊皮纸', '展开法术卷轴'],
  },
  events: ['pickup.coin'],
  timing: 'once', duration, extent: 2.4, extentMax: 2.4,
  kind: 'peel', objects: ['parchment', 'rollers'],
  elemental: true,
  params: {
    width: { default: 0.49, min: 0.38, max: 0.63, about: 'Half width of the parchment between the spindle caps.' },
    length: { default: 0.66, min: 0.48, max: 0.78, about: 'How far the rollers travel from the center.' },
    roll: { default: 0.087, min: 0.065, max: 0.13, about: 'Thickness of the paper wound on each spindle.' },
    bow: { default: 0.042, min: 0.012, max: 0.085, about: 'How much the margins curl inward.' },
    seal: { default: 0.215, min: 0.14, max: 0.27, about: 'Radius of the star and its diamond frame.' },
    unroll: { default: 0.35, min: 0.19, max: 0.52, about: 'Fraction of the play spent opening the scroll.' },
    cycles: { default: 1.55, min: 0.55, max: 2.7, about: 'Color cycles washing over the sheet and lights.' },
    count: { default: 6, min: 3, max: 10, about: 'Number of lights circling the scroll.' },
    radius: { default: 0.8, min: 0.64, max: 0.86, about: 'Radius of the orbit around the inscription.' },
    spark: { default: 0.043, min: 0.03, max: 0.074, about: 'Size of each light and its curved wake.' },
    turns: { default: 0.88, min: 0.3, max: 1.75, about: 'Revolutions made by the circling lights.' },
  },
  variants: {
    hiddenScroll: {
      about: 'Cyan glints circle the two glowing rolled edges of an otherwise invisible scroll.',
      parts: { parchment: { off: true }, inscription: { off: true } },
      colors: ['#00bcd9', '#006e92', '#00faff', '#49ffff'],
      params: { width: 0.49, length: 0.61, roll: 0.082, unroll: 0.32, count: 4, radius: 0.64, spark: 0.03, turns: 0.42 },
    },
    circlingLights: {
      about: 'Use the orbit of color-shifting lights alone to encircle a target.',
      parts: { parchment: { off: true }, rollers: { off: true }, inscription: { off: true } },
      params: { spark: 0.073, radius: 0.69, turns: 1.35, count: 7, cycles: 2.4 },
      colors: ['#34e9ff', '#885aff', '#ff519c', '#fff291'],
    },
    royalDecree: {
      about: 'A wide, slowly opening gold and crimson proclamation announces a reward.',
      colors: ['#ffc862', '#8c332e', '#ffecab', '#fff7dc'],
      params: { width: 0.62, length: 0.52, cycles: 0.6, roll: 0.116, unroll: 0.5, count: 4 },
    },
    frostRune: {
      about: 'A slim ice-blue scroll snaps open with a large rune for a frost spell.',
      colors: ['#55d8fa', '#3753af', '#aefff1', '#ffffff'],
      params: { width: 0.39, length: 0.76, unroll: 0.2, seal: 0.26, count: 9, bow: 0.025 },
      speed: 1.24,
    },
  },
  build(fx) { unfold(fx, false); },
  reduced(fx) { unfold(fx, true); },
});
