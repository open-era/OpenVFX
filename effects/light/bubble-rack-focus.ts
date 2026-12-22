import { defineEffect, fade } from '../../core/index.ts';
import { bubbleFocus } from '../../shapes/bubble-focus.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function bubbles(fx: Builder, calm: boolean) {
  const { count, radius, spread, width, drift, blur, pull } = fx.p as Record<'count' | 'radius' | 'spread' | 'width' | 'drift' | 'blur' | 'pull', number>;
  const size = 2.4 * Math.sqrt(fx.intensity);
  const names = ['farRings', 'middleRings', 'nearRings'];
  const paints = ['secondary', 'primary', 'accent'] as const;
  for (let plane = 0; plane < 3; plane++) {
    // Rack through the three depths without moving the bubble centres toward the camera.
    const sharpness = (u: number) => {
      const depth = Math.min(2, Math.max(0, (u - 0.16) * 2 / pull));
      const distance = plane - depth;
      return calm ? 0.65 + 0.2 * Math.cos(distance) : Math.exp(-3 * distance * distance);
    };
    fx.shape(bubbleFocus, {
      name: names[plane], dur: 2, size, facing: 'upright',
      pos: [0, 0, (plane - 1) * 0.36 * size],
      color: paints[plane]!, color2: 'core', color3: paints[(plane + 1) % 3]!,
      glow: 0.48, alpha: fx.look.solid > 0 ? 1 : fade(0.14, 0.22),
      p: {
        plane, count: Math.round(count), radius, spread, breadth: width, focus: sharpness,
        drift: calm ? 0 : drift, blur,
      },
    });
  }
  fx.sound('chime' as Parameters<typeof fx.sound>[0]);
}

export default defineEffect({
  id: 'light.bubble-rack-focus',
  title: 'Bubble rack focus',
  category: 'light',
  use: 'Place over a reveal to pull focus from distant beads of light to large luminous bubble rims.',
  find: {
    en: ['bright bubble rings shifting focus', 'bubble bokeh', 'rack focus', 'glowing soap bubbles', 'depth of field circles'],
    zh: ['明亮的气泡光圈变焦', '散景光斑', '焦点切换', '发光泡泡', '景深光圈'],
  },
  events: ['pickup.coin'],
  timing: 'once', duration: 2, elemental: true,
  extent: 2.4, extentMax: 2.4, kind: 'rings', objects: [],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of bubbles at each depth.' },
    radius: { default: 1, min: 0.72, max: 1.12, about: 'Scale of the hollow bubbles.' },
    spread: { default: 0.91, min: 0.68, max: 1, about: 'Separation between the bubble centres.' },
    width: { default: 1, min: 0.72, max: 1.65, about: 'Thickness of the bright film at each rim.' },
    drift: { default: 1, min: 0.2, max: 1.8, about: 'How far the three planes turn past one another.' },
    blur: { default: 1, min: 0.4, max: 1.3, about: 'Spread of light around out-of-focus rings.' },
    pull: { default: 0.56, min: 0.32, max: 0.74, about: 'Fraction of the play spent shifting focus from far to near.' },
  },
  variants: {
    champagne: { about: 'Many fine gold bubbles catch the light for a celebration.', colors: ['#ffd670', '#f98144', '#fff1a8'], params: { count: 5, radius: 0.75, width: 1.4 } },
    dream: { about: 'Wide lavender halos turn slowly through a dream reveal.', colors: ['#bc88ff', '#717af7', '#ff99df'], speed: 0.7, params: { blur: 1.3, drift: 0.3, pull: 0.72 } },
    closeUp: { about: 'A quick shift to a few large, tightly grouped bubbles frames a pickup.', speed: 1.5, params: { spread: 0.73, radius: 1.1, count: 2, pull: 0.34 } },
  },
  build(fx) { bubbles(fx, false); },
  reduced(fx) { bubbles(fx, true); },
});
