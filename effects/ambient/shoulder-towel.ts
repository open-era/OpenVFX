import { defineEffect } from '../../core/index.ts';
import { towelEnds, towelRoll, towelWearer } from '../../shapes/shoulder-towel.ts';

function smooth(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u*u*(3 - 2*u);
}

export default defineEffect({
  id: 'ambient.shoulder-towel',
  title: 'Fluffy towel settling around shoulders',
  category: 'ambient',
  use: 'Play at the base of the neck after a swim or during a rest to lay a soft towel over both shoulders.',
  find: {
    en: ['fluffy towel settling around shoulders', 'bath towel draped around neck', 'terry cloth hanging ends', 'post swim towel wrap', 'gym towel on shoulders'],
    zh: ['蓬松的毛巾落在肩上', '浴巾披肩', '脖子上搭着毛巾', '运动毛巾两端垂下'],
  },
  events: ['pickup.item'], timing: 'once', duration: 1.8, extent: 1.36, extentMax: 1.5,
  kind: 'strips', objects: ['wearer'],
  params: {
    length: { default: 1, min: 0.78, max: 1.12, about: 'Length of the hanging towel from shoulder to hem.' },
    loft: { default: 1, min: 0.77, max: 1.19, about: 'Thickness of the terry roll and the folded ends.' },
    folds: { default: 2.6, min: 1.4, max: 4.2, about: 'Number of lengthwise folds across each panel.' },
    lift: { default: 0.19, min: 0.08, max: 0.26, about: 'Height above the shoulders at the start of the wrap.' },
    settle: { default: 0.34, min: 0.23, max: 0.46, about: 'Fraction of the play before the roll meets the neck.' },
    swing: { default: 0.11, min: 0.035, max: 0.18, about: 'Sideways travel of the loose hems as they settle.' },
  },
  variants: {
    spa: { about: 'A thick, mint bath sheet settles slowly after a soak.', speed: 0.8, colors: ['#a6ebdb', '#34777b', '#fff8d4'], params: { loft: 1.18, length: 1.1, swing: 0.045, settle: 0.42 } },
    courtside: { about: 'A short red sports towel drops briskly with a lively kick at the ends.', speed: 1.22, colors: ['#ff6858', '#7c2645', '#fff2cd'], params: { loft: 0.8, length: 0.8, swing: 0.17, settle: 0.25 } },
    linen: { about: 'A thin lavender wrap with fine folds and no woven stripes.', colors: ['#c5bdff', '#635486', '#f3ecff'], parts: { borders: { off: true } }, params: { folds: 4, length: 1.08, loft: 0.84, lift: 0.16 } },
  },
  build(fx) {
    const { length, loft, folds, lift, settle, swing } = fx.p as Record<'length' | 'loft' | 'folds' | 'lift' | 'settle' | 'swing', number>;
    const phase = fx.rand.next()*7;
    const bias = (fx.rand.next() - 0.5)*0.084;
    const motion = fx.reduced ? 0.2 : 1;
    const scale = Math.sqrt(fx.intensity);
    const size = (u: number) => scale*(1 - smooth((u - 0.74)/0.245));
    const contact = (u: number) => smooth(u/settle);
    const lag = (u: number) => smooth((u - 0.07)/(settle + 0.062));
    const rebound = (u: number) => {
      const t = Math.max(0, u - settle);
      return Math.sin(t*31)*Math.exp(-10*t)*motion;
    };
    const rise = (u: number) => size(u)*(lift*motion*(1 - contact(u)) - 0.042*rebound(u));
    // 3D-first: the wearer and towel stand upright in space on separate depth planes. The collar roll
    // lies behind the shoulders, the body plate sits at the chest, and the two hanging ends fall proud
    // of the chest: they swing forward in z while lifted, then drop back onto the shoulders as they settle.
    const plane = (z: number) => z * scale;
    const zCollar = (u: number) => plane(-0.22 + 0.10*motion*(1 - contact(u)));
    const zWearer = plane(-0.10);
    const zTowel = (u: number) => plane(0.08 + 0.22*motion*(1 - contact(u)) + 0.03*rebound(u));
    const zBorders = (u: number) => zTowel(u) + plane(0.018);
    const collarPos = (u: number): [number, number, number] => [0, rise(u), zCollar(u)];
    const towelPos = (u: number): [number, number, number] => [0, rise(u), zTowel(u)];
    const borderPos = (u: number): [number, number, number] => [0, rise(u), zBorders(u)];
    const base = { dur: fx.duration, size, glow: 0 };
    const spread = (u: number) => (1 - contact(u))*motion;
    const thickness = (u: number) => loft*(1 + 0.093*rebound(u));
    fx.shape(towelRoll, {
      ...base, name: 'collar', pos: collarPos, facing: 'upright', color: 'secondary', color2: 'primary', color3: 'core',
      p: { loft: thickness, spread, phase },
    });
    fx.shape(towelWearer, {
      ...base, name: 'wearer', pos: [0, 0, zWearer], facing: 'upright', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { dip: u => 0.033*rebound(u) },
    });
    const drape = {
      phase, folds, spread, loft: thickness,
      reach: (u: number) => length*(1 - 0.24*motion*(1 - lag(u)) + 0.034*rebound(u - 0.06)),
      stagger: (u: number) => bias + 0.054*motion*(1 - lag(u)) + 0.029*rebound(u - 0.08),
      swing: (u: number) => swing*motion*(1 - lag(u)) - swing*rebound(u - 0.025),
    };
    fx.shape(towelEnds, {
      ...base, name: 'towel', pos: towelPos, facing: 'upright', color: 'primary', color2: 'secondary', color3: 'core', p: drape,
    });
    fx.shape(towelEnds, {
      ...base, name: 'borders', pos: borderPos, facing: 'upright', color: 'accent', color2: 'secondary', color3: 'primary', p: { ...drape, trim: 1 },
    });
    fx.sound('hit', { at: settle*fx.duration, pitch: 0.65, volume: 0.085 });
  },
});
