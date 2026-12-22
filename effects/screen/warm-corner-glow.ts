import { defineEffect, ease } from '../../core/index.ts';
import { cornerLight, cornerSpill } from '../../shapes/warm-corner-glow.ts';

export default defineEffect({
  id: 'screen.warm-corner-glow',
  title: 'Warm glowing screen corners',
  category: 'screen',
  use: 'Play over the viewport on revival or entering a safe haven to light the four corners without obscuring the action.',
  find: {
    en: ['warm glowing screen corners', 'golden corner bloom', 'soft amber vignette', 'four corner light leaks', 'warm screen edge glow'],
    zh: ['屏幕四角暖光', '金色边角光晕', '暖色暗角', '画面四角发光', '屏幕边缘漏光'],
  },
  events: ['respawn'],
  timing: 'once',
  duration: 2,
  extent: 1,
  kind: 'wash',
  objects: [],
  params: {
    reach: { default: 0.78, min: 0.48, max: 0.91, about: 'Outer spread along each edge as a fraction of half the screen.' },
    bloom: { default: 0.54, min: 0.32, max: 0.8, about: 'Radius of the brighter inner pool relative to the outer glow.' },
    width: { default: 0.085, min: 0.035, max: 0.18, about: 'Breadth of the light streak along each joining edge.' },
    strength: { default: 0.85, min: 0.48, max: 1.2, about: 'Brightness of the corner light against the scene.' },
    rise: { default: 0.26, min: 0.14, max: 0.48, about: 'Fraction of the play before the light reaches full spread.' },
    linger: { default: 0.56, min: 0.5, max: 0.76, about: 'Fraction of the play before the outer light begins to recede.' },
  },
  variants: {
    candlelight: {
      about: 'Small copper pools fade slowly at the corners of a resting scene.',
      colors: ['#ff8c32', '#b52b16', '#ffd373', '#fff4cf'], speed: 0.72,
      params: { reach: 0.5, width: 0.042, rise: 0.42, linger: 0.72 },
    },
    daybreak: {
      about: 'Broad golden light pours in from all four corners for a sunrise reveal.',
      colors: ['#ffbd47', '#fa6330', '#ffed9a', '#fffbe2'],
      params: { reach: 0.91, bloom: 0.77, width: 0.16, strength: 1.08 },
    },
    roseQuartz: {
      about: 'A quick rosy blush without edge streaks marks a gentle recovery.',
      colors: ['#ff6781', '#a94376', '#ffbd9b', '#fff1e8'], speed: 1.45,
      parts: { spill: { off: true } }, params: { rise: 0.16, bloom: 0.66 },
    },
    closingAmber: {
      about: 'Warm amber edge lights snap open wide, then contract toward the corners as they fade.',
      colors: ['#ff8a3d', '#c93f1c', '#ffc66b', '#fff2d2'], speed: 0.75,
      params: { reach: 0.91, bloom: 0.62, width: 0.11, strength: 1.02, rise: 0.14, linger: 0.5 },
    },
  },
  build: lightCorners(false),
  reduced: lightCorners(true),
});

function lightCorners(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return (fx) => {
    const { reach, bloom, width, strength, rise, linger } = fx.p as Record<'reach' | 'bloom' | 'width' | 'strength' | 'rise' | 'linger', number>;
    const bias = fx.rand.range(-0.085, 0.085);
    const level = strength * Math.sqrt(fx.intensity) * (calm ? 0.52 : 1);
    const envelope = (u: number, delay: number) => ease.smooth(Math.max(0, Math.min(1, (u - delay) / rise)))
      * (1 - ease.smooth(Math.max(0, Math.min(1, (u - linger + delay) / (0.97 - linger)))));
    const spread = (u: number) => reach * (calm ? 0.94 : 0.62 + 0.38 * envelope(u, 0));
    const innerRadius = (u: number) => spread(u) * bloom * (calm ? 1 : 0.86 + 0.24 * Math.sin(Math.PI * u));
    const washStyled = fx.recoloured('wash');
    fx.post(cornerLight, {
      name: 'wash', color: washStyled ? 'primary' : 'gold', color2: washStyled ? 'secondary' : 'bad', color3: washStyled ? 'accent' : 'gold',
      alpha: u => Math.min(0.91, level * 0.83) * envelope(u, 0),
      p: { reach: spread, bias, bend: 0.18, heat: 0.4 },
    });
    fx.post(cornerLight, {
      name: 'bloom', color: fx.recoloured('bloom') ? 'accent' : 'gold', color2: fx.recoloured('bloom') ? 'primary' : 'gold', color3: 'core',
      alpha: u => Math.min(0.96, level) * envelope(u, 0.065),
      p: { reach: innerRadius, bias: -bias, bend: 0, heat: 0.92 },
    });
    fx.post(cornerSpill, {
      name: 'spill', color: fx.recoloured('spill') ? 'accent' : 'gold', color2: 'core',
      alpha: u => Math.min(0.88, level * 0.85) * envelope(u, 0.035),
      p: { reach: spread, bias, width: u => width * (calm ? 1 : 0.5 + 0.5 * envelope(u, 0.035)) },
    });
    fx.sound('sparkle', { at: rise * 0.9, volume: 0.24, pitch: 0.86 });
  };
}
