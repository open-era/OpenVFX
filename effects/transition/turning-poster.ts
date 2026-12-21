import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { posterFace, posterWall } from '../../shapes/turning-poster.ts';

type Param = 'height' | 'breadth' | 'turn' | 'blendTime' | 'margin' | 'sun' | 'varnish';
const smooth = (t: number) => ease.smooth(clamp01(t));

const buildPoster = (calm: boolean) => (fx: Fx<Param>) => {
  const { height, breadth, turn, blendTime, margin, sun, varnish } = fx.p as Record<Param, number>;
  const offset = fx.rand.range(-0.065, 0.065);
  const lamp = fx.rand.range(-0.36, 0.36);
  const visible = (u: number) => smooth((Math.min(u, 1 - u) - 0.052) / 0.21);
  const matte = calm ? 0.44 : 1;
  const face = {
    height, breadth, border: margin, sun, offset,
    yaw: (u: number) => calm ? 0 : turn * (2 * smooth((u - 0.16) / 0.68) - 1),
    dissolve: (u: number) => smooth(0.5 + (u - 0.5) / blendTime),
    matte,
    gleam: calm ? 0 : Math.min(0.75, varnish * Math.sqrt(fx.intensity)),
  };
  const colors = { color: 'primary', color2: 'secondary', color3: 'accent' } as const;
  fx.post(posterWall, { name: 'wall', ...colors, p: { lamp, matte },
    alpha: u => smooth((Math.min(u, 1 - u) - 0.035) / 0.29) });
  fx.post(posterFace, { name: 'shadow', ...colors, alpha: u => 0.66 * visible(u), p: { ...face, layer: 0 } });
  fx.post(posterFace, { name: 'print', ...colors, alpha: visible, p: { ...face, layer: 1 } });
  fx.post(posterFace, { name: 'paper', color: 'core', color2: 'accent', color3: 'primary',
    alpha: visible, p: { ...face, layer: 2 } });
  fx.signal('covered', fx.duration * 0.5);
  fx.sound('sweep', { at: fx.duration * 0.19, volume: 0.43, pitch: 0.86 });
};

export default defineEffect({
  id: 'transition.turning-poster', title: 'Turning poster image crossfade', category: 'transition',
  use: 'Play across the screen to dissolve a mountain print into a moonlit sailboat as the poster turns, swapping scenes on covered.',
  find: {
    en: ['turning poster image crossfade', 'rotating print dissolve', 'poster picture transition', 'lenticular picture change', 'mountains to sailboat'],
    zh: ['转动海报画面渐变', '海报图片交叉淡化', '旋转海报转场', '山景变帆船'],
  },
  events: ['scene.change', 'level.start', 'level.complete'],
  timing: 'transition', duration: 1.8, extent: 4, kind: 'transition', objects: [],
  params: {
    height: { default: 0.76, min: 0.48, max: 0.79, about: 'Face-on poster height as a share of the short side of the screen.' },
    breadth: { default: 0.74, min: 0.61, max: 0.94, about: 'Width of the print relative to its height.' },
    turn: { default: 0.94, min: 0.32, max: 1.08, about: 'Angle in radians on either side of the face-on view.' },
    blendTime: { default: 0.33, min: 0.13, max: 0.62, about: 'Share of the transition spent dissolving between the two prints.' },
    margin: { default: 0.063, min: 0.024, max: 0.125, about: 'Width of the paper border relative to half the poster height.' },
    sun: { default: 0.254, min: 0.15, max: 0.3, about: 'Radius of the printed sun and corresponding size of the moon.' },
    varnish: { default: 0.24, min: 0.04, max: 0.6, about: 'Strength of the reflection crossing the varnished paper.' },
  },
  variants: {
    postcard: { about: 'A small, broad print with a thick souvenir border and a slow dissolve.', params: { height: 0.56, breadth: 0.93, margin: 0.12, blendTime: 0.56 } },
    matinee: { about: 'Warm inks and a big sun on matte paper for a leisurely afternoon change.', colors: ['#e77445', '#363154', '#ffe18f'], speed: 0.8, params: { sun: 0.3, turn: 0.44, varnish: 0.05 } },
    gloss: { about: 'A quick, steep turn with a narrow border and a bright reflection.', speed: 1.28, params: { turn: 1.08, margin: 0.03, varnish: 0.56, blendTime: 0.17, breadth: 0.64 } },
  },
  build: buildPoster(false),
  reduced: buildPoster(true),
});
