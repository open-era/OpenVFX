import { defineEffect, ease } from '../../core/index.ts';
import { pullArrow, pullLip, pullShade } from '../../shapes/pull-refresh-dim.ts';

export default defineEffect({
  id: 'screen.pull-refresh-dim',
  title: 'Pull to refresh screen dimming',
  category: 'screen',
  use: "Dim the view during a downward drag by setting handle.set('pull', fraction) from 0 to 1, then call stop() on release.",
  find: {
    en: ['pull to refresh screen dimming', 'drag down to reload', 'overscroll dimmer', 'refresh arrow', 'release to refresh', 'darken screen while pulling'],
    zh: ['下拉刷新屏幕变暗', '下拉刷新遮罩', '松开刷新', '下拉加载', '刷新箭头'],
  },
  events: ['ui.select'],
  timing: 'reactive', duration: 1, attack: 0.12, release: 0.38,
  extent: 1, kind: 'wash', objects: [],
  params: {
    dim: { default: 0.58, min: 0.24, max: 0.85, about: 'Strength of the shade at full pull.' },
    depth: { default: 0.2, min: 0.13, max: 0.34, about: 'Full travel as a fraction of screen height.' },
    spread: { default: 0.56, min: 0.3, max: 1.1, about: 'How far along the top edge the drag stretches.' },
    radius: { default: 0.13, min: 0.09, max: 0.2, about: 'Refresh handle radius in half-screen heights.' },
    weight: { default: 0.105, min: 0.065, max: 0.155, about: 'Thickness of the arrow and the elastic edge.' },
    tint: { default: 0.13, min: 0.04, max: 0.33, about: 'Amount of reflected colour in the shadow.' },
  },
  variants: {
    compact: { about: 'A short pull with a small handle for compact lists.', params: { depth: 0.13, radius: 0.09, spread: 0.34, dim: 0.34 } },
    deep: { about: 'A deep, wide drag with a bolder arrow for a large view.', params: { dim: 0.8, depth: 0.31, spread: 1, radius: 0.18, weight: 0.14 } },
    quiet: { about: 'A softly tinted shade and elastic edge for a view with its own refresh icon.', parts: { handle: { off: true } }, params: { tint: 0.23, dim: 0.46, spread: 0.85 } },
  },
  build(fx) {
    const { dim, depth, spread, radius, weight, tint } = fx.p as Record<'dim' | 'depth' | 'spread' | 'radius' | 'weight' | 'tint', number>;
    const bias = fx.rand.range(-0.075, 0.075);
    const start = fx.rand.range(-0.18, 0.18);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const drop = calm ? 0.24 : depth * 2;
    const release = (u: number) => 1 - ease.smooth(Math.min(1, u / 0.93));
    // End the held drawing as the release begins. Post layers fade in place,
    // so the return stroke needs an explicit clock to carry the handle back up.
    const close = { alpha: () => 0 };
    const paint = { color: 'primary', color2: 'secondary', color3: 'accent' } as const;

    // Without a live finger, demonstrate the pull once and then hold at the threshold.
    const draw = (phase: 'open' | 'hold' | 'return') => {
      const timing = phase === 'return' ? { when: 'stop' as const, dur: 0.38, loop: false }
        : phase === 'open' ? { loop: false, dur: 0.4 } : { at: 0.4, dur: fx.duration };
      const pull = (u: number) => {
        const drag = Math.max(0, Math.min(1, fx.input('pull', phase === 'open' ? ease.smooth(u) : 1)));
        return phase === 'return' ? drag * release(u) : drag;
      };
      const common = { pull: calm ? 1 : pull, drop, bias };
      fx.post(pullShade, {
        ...timing, ...paint, name: 'shade', close,
        alpha: u => Math.min(0.9, dim * k) * pull(u),
        p: { ...common, tint: fx.recoloured('shade') ? 1 : tint },
      });
      fx.post(pullLip, {
        ...timing, ...paint, name: 'edge', close, alpha: u => Math.sqrt(pull(u)),
        p: { ...common, span: spread, weight: weight * 0.1 * k },
      });
      fx.post(pullArrow, {
        ...timing, name: 'handle', close, color: 'primary', color2: 'secondary',
        color3: fx.recoloured('handle') ? 'accent' : 'light',
        alpha: u => ease.out(pull(u)),
        p: { ...common, radius, weight, turn: start },
      });
    };
    draw('open');
    draw('hold');
    draw('return');
    fx.sound('sweep', { volume: 0.18 });
    fx.sound('pop', { when: 'stop', volume: 0.28 });
  },
});
