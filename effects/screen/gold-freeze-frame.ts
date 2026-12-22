import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { stillTint, stillRays, stillGate } from '../../shapes/gold-freeze-frame.ts';

type Params = 'freeze' | 'tint' | 'rays' | 'reach' | 'border' | 'feather';
const duration = 0.88;

function expose(fx: Fx<Params>, calm: boolean): void {
  const { freeze, tint, rays, reach, border, feather } = fx.p;
  const light = Math.min(1.25, Math.sqrt(fx.intensity));
  const release = freeze / duration;
  const opening = calm ? 0.15 : 0.045;
  const clear = (u: number) => ease.out(Math.max(0, Math.min(1, (u - release) / (0.95 - release))));
  const palette = (name: string) => fx.recoloured(name)
    ? { color: 'primary', color2: 'secondary', color3: 'accent' } as const
    : { color: 'gold', color2: 'gold', color3: 'core' } as const;

  // The host holds the action while the overlay clock continues to run.
  fx.feel({ hitstop: Math.round(freeze * 1000) });
  fx.signal('resume', freeze);
  fx.sound('heavy', { pitch: 0.78, volume: 0.56 });
  fx.sound('sweep', { at: freeze, pitch: 1.34, volume: 0.5 });

  fx.post(stillTint, {
    name: 'tint', dur: duration, flash: !calm, ...palette('tint'),
    alpha: keys([0, 0], [opening, 1], [release, 1], [0.93, 0]),
    p: { depth: tint * light * (calm ? 0.44 : 1), feather, open: calm ? 0 : clear },
  });
  fx.post(stillRays, {
    name: 'rays', dur: duration, flash: !calm, ...palette('rays'),
    alpha: keys([0, 0], [opening, 0.85], [release, 0.85], [0.84, 0]),
    p: {
      count: Math.round(rays), reach: reach * (calm ? 0.5 : 1),
      open: calm ? 0 : clear, strength: Math.min(1, light) * (calm ? 0.55 : 1),
    },
  });
  fx.post(stillGate, {
    name: 'frame', dur: duration, ...palette('frame'),
    alpha: keys([0, 0], [opening, 1], [release, 1], [0.72, 0]),
    p: { width: border, slide: calm ? 0 : clear },
  });
}

export default defineEffect({
  id: 'screen.gold-freeze-frame',
  title: 'Gold freeze frame',
  category: 'screen',
  use: 'Play across the screen on a decisive hit and honor the hit-stop cue while the gold frame holds, then let color return from the center.',
  find: {
    en: ['gold freeze frame color return', 'freeze frame', 'golden hit stop', 'finishing blow pause', 'gold impact still', 'color restoration'],
    zh: ['金色定格', '画面定格', '打击停顿', '恢复色彩', '终结一击'],
  },
  events: ['hit.crit', 'hit.heavy'],
  timing: 'once',
  duration,
  extent: 4,
  kind: 'wash',
  objects: [],
  params: {
    freeze: { default: 0.26, min: 0.16, max: 0.42, about: 'Seconds of hit-stop before the original colors begin to return.' },
    tint: { default: 0.44, min: 0.18, max: 0.65, about: 'Depth of the golden tint over the paused action.' },
    rays: { default: 44, min: 14, max: 72, about: 'Number of tapered streaks frozen around the frame.' },
    reach: { default: 0.58, min: 0.28, max: 0.8, about: 'Fraction of the way to the center reached by the longest streaks.' },
    border: { default: 1, min: 0.55, max: 2, about: 'Weight of the corner brackets and pause bars.' },
    feather: { default: 0.18, min: 0.05, max: 0.44, about: 'Softness of the moving boundary between gold and restored color.' },
  },
  variants: {
    freezeFrame: {
      about: 'A silver still with quiet edges for a dramatic pause on an important pose.',
      colors: ['#c6cfda', '#445264', '#fafafa'],
      params: { freeze: 0.4, tint: 0.34, rays: 16, reach: 0.31, border: 1.5 },
    },
    knockout: {
      about: 'A crimson snap with dense long lines for a knockout.',
      colors: ['#ff5237', '#6d1539', '#ffdf79'],
      params: { freeze: 0.17, rays: 66, reach: 0.79, feather: 0.07 },
      parts: { frame: { off: true } },
    },
    rewind: {
      about: 'A cool violet hold with a wide soft release for a replay.',
      colors: ['#8a6cef', '#362074', '#77faff'],
      params: { freeze: 0.34, feather: 0.42, border: 1.8, tint: 0.52 },
      parts: { rays: { off: true } },
    },
    wickerFlash: {
      about: 'A warm straw-brown flash that snaps bright and then locks the frame for a woven doll hit.',
      colors: ['#d9a45b', '#6b4226', '#fff1cf'],
      params: { freeze: 0.3, tint: 0.52, rays: 38, reach: 0.62, border: 1.5, feather: 0.12 },
    },
  },
  build(fx) { expose(fx, false); },
  reduced(fx) { expose(fx, true); },
});
