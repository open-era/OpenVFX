import { defineEffect, keys } from '../../core/index.ts';
import { sawGrip, sawInlay, sawSteel } from '../../shapes/serrated-blade-pulse.ts';

export default defineEffect({
  id: 'arcane.serrated-blade-pulse',
  title: 'Serrated blade pulse',
  category: 'arcane',
  use: 'Center on an enchanted weapon while its attack buff is active to send pulses down the wavy marks on its saw edge.',
  find: {
    en: ['serrated blade pulsing wavy marks', 'sawtooth sword', 'rippling blade markings', 'enchanted knife', 'glowing wavy inlay'],
    zh: ['锯齿刀波纹脉动', '剑身波浪纹', '发光刀纹', '附魔锯齿剑'],
  },
  events: ['buff.attack'],
  timing: 'loop', duration: 2, attack: 0.12, release: 0.4,
  extent: 2.3, extentMax: 2.85,
  kind: 'pathpulse', objects: ['blade', 'hilt'], elemental: true,
  params: {
    length: { default: 4.5, min: 3.2, max: 5.6, about: 'Overall length of the weapon in game units.' },
    breadth: { default: 1, min: 0.78, max: 1.26, about: 'Width of the steel, grip and engraved channel.' },
    teeth: { default: 8, min: 5, max: 12, about: 'Number of teeth between the guard and the point.' },
    bite: { default: 0.125, min: 0.08, max: 0.19, about: 'How far the saw teeth project below the bevel.' },
    bends: { default: 3.6, min: 2, max: 5, about: 'Waves along the twin grooves.' },
    curl: { default: 0.048, min: 0.025, max: 0.064, about: 'Height of a ripple across the steel.' },
    weight: { default: 0.021, min: 0.014, max: 0.029, about: 'Thickness of the luminous cuts.' },
    crest: { default: 0.26, min: 0.16, max: 0.4, about: 'Span of each pulse along the inlay.' },
    beats: { default: 2, min: 1, max: 4, about: 'Pulses from the guard to the tip in two seconds.' },
  },
  variants: {
    cleaver: { about: 'A broad heavy cleaver with five deep teeth and a slow amber surge.',
      colors: ['#dc6531', '#592039', '#ffcb53'], params: { teeth: 5, breadth: 1.26, bite: 0.19, beats: 1, bends: 2.2 } },
    viper: { about: 'A short venomous knife with a quick green ripple over fine teeth.',
      colors: ['#44b669', '#153b44', '#cafb64'], params: { length: 3.3, breadth: 0.83, teeth: 11, bends: 5, beats: 3 } },
    frost: { about: 'Long frost-blue steel with a wide white pulse along shallow cuts.',
      colors: ['#52b8ff', '#222f77', '#a4f6ed'], params: { length: 5.45, bite: 0.085, crest: 0.39, curl: 0.03, weight: 0.027 } },
  },
  build(fx) {
    const { length, breadth, teeth, bite, bends, curl, weight, crest, beats } = fx.p as Record<
      'length' | 'breadth' | 'teeth' | 'bite' | 'bends' | 'curl' | 'weight' | 'crest' | 'beats', number>;
    const shift = fx.rand.range(0, 1);
    const calm = fx.reduced;
    const common = {
      size: length * 0.5 * Math.sqrt(fx.intensity),
      close: { size: keys([0, 1], [0.24, 0.93], [0.7, 0.16], [0.87, 0], [1, 0]) },
    };
    const cuts = {
      breadth, bends, curl, weight, crest,
      phase: (u: number) => shift + (calm ? 0 : u),
      beat: (u: number) => (calm ? 1 : Math.round(beats)) * u + 0.15 * shift,
    };
    fx.shape(sawSteel, { ...common, name: 'blade', color: 'secondary', color2: 'primary', color3: 'accent',
      p: { teeth: Math.round(teeth), bite, breadth } });
    fx.shape(sawGrip, { ...common, name: 'hilt', color: 'secondary', color2: 'primary', color3: 'accent', p: { breadth } });
    fx.shape(sawInlay, { ...common, name: 'grooves', color: 'primary', color2: 'accent', color3: 'secondary', p: cuts });
    fx.shape(sawInlay, { ...common, name: 'pulse', color: 'accent', color2: 'core', glow: 0.42,
      p: { ...cuts, flare: 1 } });
    fx.sound('hit', { volume: 0.22, pitch: 1.35 });
  },
});
