import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { paleDrain } from '../../shapes/pale-pigment-drain.ts';

type Param = 'strength' | 'depth' | 'ripples' | 'width' | 'travel' | 'pigment';

function drain(fx: Fx<Param>, calm: boolean) {
  const { strength, depth, ripples, width, travel, pigment } = fx.p;
  const amount = Math.min(1, Math.sqrt(fx.intensity) * strength) * (calm ? 0.32 : 1);
  const advance = (u: number) => ease.smooth(Math.min(1, u / travel));
  const envelope = (u: number) => amount * ease.smooth(Math.min(1, u / (calm ? 0.3 : 0.16)))
    * ease.smooth(Math.min(1, Math.max(0, (0.97 - u) / (calm ? 0.34 : 0.23))));
  const common = { depth, ripples, width, level: advance, still: calm ? 1 : 0 };

  // In reduced motion the entire pool settles to grey together.
  for (const [layer, name] of ['pigment', 'wash', 'waterline'].entries()) {
    const local = fx.recoloured(name, true);
    fx.post(paleDrain, {
      name, color: 'primary', color2: local ? 'primary' : 'secondary', color3: local ? 'primary' : 'accent',
      alpha: u => envelope(u) * (layer === 0 ? pigment : 1),
      p: { ...common, layer, local: local ? 1 : 0 },
    });
  }
  fx.sound('sweep', { at: 0, pitch: 0.67, volume: 0.5 });
  fx.sound('whoosh', { at: fx.duration * 0.74, pitch: 0.8, volume: 0.26 });
}

export default defineEffect({
  id: 'screen.pale-pigment-drain',
  title: 'Color draining to pale grey',
  category: 'screen',
  kind: 'wash',
  objects: [],
  use: 'Wash the screen in color and let it drain down to a pale grey veil as a memory fades.',
  find: {
    en: ['color draining to pale grey', 'colour draining to pale gray', 'fading pigment', 'washed out screen', 'bleach to grey'],
    zh: ['色彩褪成浅灰', '颜色流失', '画面褪色', '灰白滤镜'],
  },
  events: ['player.death', 'game.over'],
  timing: 'once',
  duration: 3.6,
  extent: 4,
  elemental: true,
  params: {
    strength: { min: 0.4, default: 0.82, max: 1, about: 'Opacity of the wash and the pool beneath it.' },
    depth: { min: 0.04, default: 0.22, max: 0.42, about: 'Depth of the scallops in the retreating pool.' },
    ripples: { min: 2, default: 6, max: 12, about: 'Number of waves across a square view.' },
    width: { min: 0.025, default: 0.09, max: 0.2, about: 'Thickness of the band of gathered pigment.' },
    travel: { min: 0.38, default: 0.63, max: 0.75, about: 'Fraction of the play spent draining the pool.' },
    pigment: { min: 0.25, default: 0.72, max: 1, about: 'Richness of the color before it drains.' },
  },
  variants: {
    dusk: {
      about: 'Lavender sky and peach evening light drain slowly into grey.',
      colors: ['#ad77bb', '#504474', '#ffad70'],
      params: { depth: 0.06, ripples: 2, width: 0.17, travel: 0.75 }, speed: 0.76,
    },
    tide: {
      about: 'A deep scalloped tide of turquoise leaves silvery foam behind.',
      colors: ['#1dbbb7', '#174978', '#a4eee5'],
      params: { depth: 0.42, width: 0.05, ripples: 4, pigment: 0.94 },
    },
    ink: {
      about: 'Dark purple ink drains quickly in narrow streaks.',
      colors: ['#593d81', '#211e40', '#935eab'],
      params: { ripples: 12, travel: 0.4, width: 0.04, depth: 0.35 }, speed: 1.2,
    },
    blueFlash: {
      about: 'A bright white flash washes swiftly down into vivid electric blue before fading out.',
      colors: ['#ffffff', '#f2f8ff', '#ffffff'],
      parts: {
        wash: { colors: '#0080ff' },
        waterline: { colors: '#a8dcff' },
      },
      params: { strength: 1, pigment: 1, depth: 0.04, ripples: 2, width: 0.2, travel: 0.62 },
      speed: 3,
    },
    hazeInversion: {
      about: 'A pale silver haze turns to charcoal from the top of the screen down.',
      colors: ['#f3f6fa', '#e3eaf0', '#fffef8'],
      parts: {
        wash: { colors: '#272c38' },
        waterline: { off: true },
      },
      params: { strength: 0.97, pigment: 0.68, depth: 0.08, ripples: 2, travel: 0.74 },
    },
    goldToSilver: {
      about: 'A warm gold landscape wash drains down into cool silver and grey.',
      colors: ['#ffd700', '#c0c0c0', '#fff0a8'],
      params: { depth: 0.14, ripples: 5, width: 0.11, travel: 0.68, pigment: 0.9 },
      speed: 0.95,
    },
    stormWipe: {
      about: 'A stormy grey weather front sweeps downward across the screen as a map wipe.',
      colors: ['#7f858c', '#363b42', '#cbd0d6'],
      parts: {
        pigment: { off: true },
        wash: { colors: '#4d535b' },
      },
      params: { strength: 0.94, depth: 0.15, ripples: 4, width: 0.1, travel: 0.72 },
      speed: 1.7,
    },
  },
  build(fx) { drain(fx, false); },
  reduced(fx) { drain(fx, true); },
});
