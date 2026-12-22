import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { greyEchoRings } from '../../shapes/grey-echo-rings.ts';

type Param = 'count' | 'radius' | 'width' | 'stagger' | 'veil' | 'polish';

function echoes(fx: Fx<Param>, calm: boolean) {
  const { count, radius, width, stagger, veil, polish } = fx.p;
  const strength = Math.sqrt(fx.intensity);
  const envelope = (u: number) => ease.smooth(Math.min(1, u / (calm ? 0.28 : 0.15)))
    * ease.smooth(Math.min(1, Math.max(0, (0.97 - u) / 0.3)));
  for (const [layer, name] of ['veil', 'wake', 'rings'].entries()) {
    const local = fx.recoloured(name, true);
    const opacity = Math.min(1, strength * (layer === 0 ? veil : 1)) * (calm ? 0.52 : 1);
    fx.post(greyEchoRings, {
      name, color: 'primary', color2: local ? 'primary' : 'secondary', color3: local ? 'primary' : 'accent',
      flash: layer === 2 && !calm,
      alpha: u => opacity * envelope(u),
      p: {
        layer, count: Math.round(count), radius, stagger, polish, width: width * Math.sqrt(strength),
        still: calm ? 1 : 0, tint: fx.recoloured(name) ? 1 : 0,
      },
    });
  }
  fx.sound('sweep', { pitch: 0.65, volume: 0.4 });
  fx.sound('whoosh', { at: fx.duration * stagger, pitch: 0.74, volume: 0.21 });
}

export default defineEffect({
  id: 'screen.grey-echo-rings',
  title: 'Expanding rings on a grey screen',
  category: 'screen',
  kind: 'rings',
  objects: [],
  use: 'Send concentric rings across a grey screen and fade them away when the player loses consciousness.',
  find: {
    en: ['grey screen expanding fading rings', 'gray screen ripples', 'fading concentric circles', 'silver echo rings'],
    zh: ['灰屏扩散圆环', '渐隐同心圆', '银色波纹'],
  },
  events: ['player.death', 'game.over'],
  timing: 'once',
  duration: 3.2,
  extent: 4,
  params: {
    count: { min: 2, default: 4, max: 6, about: 'Number of concentric pulses.' },
    radius: { min: 0.74, default: 1.14, max: 1.55, about: 'Final radius in screen half-heights.' },
    width: { min: 0.024, default: 0.052, max: 0.095, about: 'Thickness of each band at birth.' },
    stagger: { min: 0.22, default: 0.4, max: 0.55, about: 'Fraction of the play between the first and last pulses.' },
    veil: { min: 0.2, default: 0.88, max: 1, about: 'Opacity of the grey screen behind the rings.' },
    polish: { min: 0.1, default: 0.48, max: 1, about: 'Strength of the moving reflections on each rim.' },
  },
  variants: {
    slowMetal: {
      about: 'Broad polished steel rings expand slowly and fade against a slate background.',
      colors: ['#536070', '#243247', '#eff8ff'], speed: 0.52,
      params: { count: 3, width: 0.095, polish: 1, stagger: 0.33, radius: 1 },
    },
    sonar: {
      about: 'Narrow turquoise pulses race across a dark ocean wash.',
      colors: ['#076776', '#041733', '#4effd0'], speed: 1.45,
      params: { count: 6, width: 0.026, radius: 1.46, stagger: 0.53, polish: 0.12 },
    },
    sunrise: {
      about: 'Two soft bands of rose and gold bloom over a translucent dawn sky.',
      colors: ['#da637a', '#5a2846', '#ffdf93'],
      params: { count: 2, width: 0.072, radius: 0.85, veil: 0.48, polish: 0.25 },
    },
    eclipse: {
      about: 'The screen darkens to near black as one dim steel-blue ripple spreads outward.',
      colors: ['#141a26', '#010308', '#52648a'], speed: 0.78,
      params: { count: 3, width: 0.088, radius: 1.42, stagger: 0.34, veil: 1, polish: 0.22 },
    },
  },
  build(fx) { echoes(fx, false); },
  reduced(fx) { echoes(fx, true); },
});
