import { defineEffect, fade, fall, type Fx } from '../../core/index.ts';
import { leatherGlint, leatherGlove, leatherSheen } from '../../shapes/leather-glove-finger-straightens.ts';

type Keys = 'bend' | 'girth' | 'span' | 'straighten' | 'crease' | 'motes' | 'glints' | 'shine';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function pose(fx: Fx<Keys>, calm: boolean) {
  const { bend, girth, span, straighten, crease, motes, glints, shine } =
    fx.p as Record<Keys, number>;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const sizeBase = 1.18 * span * k;
  const start = 0.08;
  const finish = start + straighten;
  const settle = 0.12;
  const exitStart = Math.min(0.87, Math.max(0.82, finish + settle));
  const progress = (u: number) => smooth((u - start) / straighten);
  const relax = (u: number) => smooth((u - finish) / settle);
  const bendAt = (u: number) => bend * (1 - progress(u)) - (calm ? 0 : 0.055) * progress(u) * (1 - relax(u));
  const appear = (u: number) => smooth(u / 0.07);
  const vanish = (u: number) => 1 - smooth((u - exitStart) / (0.985 - exitStart));
  const size = (u: number) => sizeBase * appear(u) * vanish(u);
  const sheenPulse = (u: number) => {
    const rise = smooth((u - start - 0.02) / Math.max(0.05, straighten * 0.3));
    const fall = 1 - smooth((u - finish + 0.01) / Math.max(0.08, exitStart - finish + 0.01));
    return rise * fall;
  };
  const flash = (u: number) => {
    const up = smooth((u - (finish - 0.035)) / 0.05);
    const down = 1 - smooth((u - (finish + 0.015)) / 0.15);
    return up * down;
  };
  const finger = (u: number, frac: number): [number, number] => {
    const b = bendAt(u);
    const th1 = -b;
    const th2 = -b * 1.55;
    const jx = 0.03 + 0.33 * Math.cos(th1);
    const jy = -0.20 + 0.33 * Math.sin(th1);
    const s = size(u);
    return [(jx + 0.285 * frac * Math.cos(th2)) * s, (jy + 0.285 * frac * Math.sin(th2)) * s];
  };
  const knuckle: [number, number] = [0.03 * sizeBase, -0.20 * sizeBase];

  fx.shape(leatherGlove, {
    name: 'glove', dur: D, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
    p: { bend: bendAt, girth, crease },
  });
  fx.shape(leatherSheen, {
    name: 'sheen', dur: D, color: 'core', color2: 'accent', glow: 0.55,
    size: u => 0.30 * sizeBase * shine * sheenPulse(u),
    pos: u => finger(u, 0.28 + 0.44 * progress(u)),
    rot: u => -bendAt(u) * 1.55,
    p: { thick: 0.22, arc: 0.2 },
  });
  fx.sprites({
    name: 'motes', sprite: 'mote', count: Math.max(1, Math.round(motes * fx.intensity)),
    at: (start + straighten * 0.10) * D, emit: straighten * 0.82 * D, life: [0.5, 0.9],
    from: { shape: 'ring', r: 0.14 * sizeBase, at: knuckle }, speed: [0.15, 0.55], gravity: 0.45,
    drag: 1.6, size: [0.03 * span, 0.075 * span], sizeOver: fall(0.25), alphaOver: fade(0.12, 0.5),
    color: ['primary', 'accent', 'core'], glow: 0.45,
  });
  fx.sprites({
    name: 'glints', sprite: 'spark', count: Math.max(1, Math.round(glints * fx.intensity)),
    at: (start + straighten * 0.12) * D, emit: straighten * 0.78 * D, life: [0.26, 0.62],
    from: { shape: 'disc', r: 0.16 * sizeBase, at: knuckle }, speed: [0.16, 0.62], drag: 2.2,
    size: [0.04 * span, 0.082 * span], aspect: [1.5, 2.6], rot: 'radial',
    color: ['core', 'accent', 'primary'], alphaOver: fade(0.12, 0.45), glow: 0.95,
  });
  fx.shape(leatherGlint, {
    name: 'glints', dur: D, color: 'core', color2: 'accent', glow: 0.85,
    size: u => 0.25 * sizeBase * shine * flash(u) * vanish(u),
    pos: u => [0.645 * size(u), -0.20 * size(u)],
    p: { thin: 0.19, coreSize: 0.42 },
  });
  fx.sound('sweep', { at: (start + straighten * 0.12) * D, pitch: 0.62, volume: 0.16 });
  fx.sound('click', { at: (start + straighten * 0.58) * D, pitch: 0.56, volume: 0.2 });
  fx.sound('shimmer', { at: finish * D, pitch: 1.05, volume: 0.22 });
  fx.signal('straight', finish * D);
}

export default defineEffect({
  id: 'ambient.leather-glove-finger-straightens',
  title: 'Leather glove finger slowly straightens',
  category: 'ambient',
  use: 'Place over a gloved hand when one bent leather finger slowly straightens and its creases and sheen settle.',
  find: {
    en: ['leather glove finger slowly straightens', 'bent gloved finger uncurls', 'leather glove finger extends',
      'glove hand creaks straight', 'bent finger straightening'],
    zh: ['皮手套手指缓慢伸直', '弯曲的手套手指展开', '皮手套手指慢慢伸展'],
  },
  events: ['ui.ready', 'spawn'],
  timing: 'once',
  duration: 3.2,
  extent: 1.3,
  extentMax: 1.45,
  kind: 'figure',
  objects: ['glove'],
  params: {
    bend: { default: 1.45, min: 0.55, max: 1.95, about: 'How far the bent finger starts curled down, in radians.' },
    girth: { default: 1, min: 0.8, max: 1.2, about: 'Thickness of the leather hand and its fingers.' },
    span: { default: 1, min: 0.8, max: 1.2, about: 'Overall size of the glove.' },
    straighten: { default: 0.54, min: 0.4, max: 0.66, about: 'Fraction of the play the finger takes to straighten.' },
    crease: { default: 1, min: 0.35, max: 1.5, about: 'Depth of the leather folds at the bending knuckle.' },
    motes: { default: 10, min: 4, max: 20, about: 'Dust motes shaken loose as the finger opens.' },
    glints: { default: 6, min: 2, max: 10, about: 'Small glints that pop along the leather as it pulls taut.' },
    shine: { default: 1, min: 0.5, max: 1.5, about: 'Size and brightness of the glossy sheen and tip glint.' },
  },
  variants: {
    quickFlick: {
      about: 'A quick wrist flick snaps the finger straight with a sharp flash of gloss.',
      speed: 1.4, params: { straighten: 0.4, motes: 4, glints: 10, shine: 1.35, bend: 1.2 },
    },
    oiledHide: {
      about: 'A thick oiled brown hide opens slowly with deep folds and heavy dust.',
      colors: ['#c98a4a', '#5f3a1f', '#ffd9a0'], speed: 0.82,
      params: { girth: 1.18, crease: 1.45, motes: 18, straighten: 0.64, bend: 1.65 },
    },
    frostedGrip: {
      about: 'A pale frosted glove uncurls stiffly and throws cold white glints.',
      colors: ['#a8d8f5', '#2f5d7c', '#eefaff'], speed: 0.9,
      params: { bend: 1.8, straighten: 0.66, glints: 9, shine: 1.25, motes: 6, crease: 1.3 },
    },
    plainOpen: {
      about: 'A worn plain glove opens with only a soft gleam and no sparkles.',
      parts: { glints: { off: true } }, speed: 0.9,
      params: { shine: 0.55, straighten: 0.6, motes: 14, crease: 0.7 },
    },
  },
  build(fx) {
    pose(fx, false);
  },
  reduced(fx) {
    pose(fx, true);
  },
});
