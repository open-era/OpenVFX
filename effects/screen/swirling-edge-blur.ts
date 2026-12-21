import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { shutterTrails, softOrbit, turningShutter } from '../../shapes/swirling-edge-blur.ts';

function pulse(u: number, onset: number, rise: number, end: number) {
  return ease.smooth(clamp01((u - onset) / rise)) * ease.smooth(clamp01((end - u) / 0.58));
}

const shutter = (calm: boolean) => (fx: Fx) => {
  const { reach, blur, twist, spin, trails, tint } = fx.p as Record<
    'reach' | 'blur' | 'twist' | 'spin' | 'trails' | 'tint', number>;
  const phase = fx.rand.angle();
  const k = Math.sqrt(fx.intensity);
  const light = Math.min(1.16, k * tint) * (calm ? 0.68 : 1);
  const angle = (u: number) => phase + (calm ? 0 : spin * ease.out(u));
  const lens = { reach, blur, twist, phase: angle };

  // The painted wake carries the same silhouette without scene access.
  if (!calm) {
    fx.post(turningShutter, {
      name: 'edgeBlur', fallback: 'none',
      p: { reach, phase: u => 3 * angle(u), sweep: u => blur * Math.min(1.4, k) * pulse(u, 0, 0.17, 0.94) },
    });
  }
  fx.post(softOrbit, {
    name: 'edgeBlur', color: 'primary', color2: 'secondary', color3: 'accent',
    p: lens, alpha: u => light * pulse(u, 0, 0.21, 0.97),
  });
  fx.post(shutterTrails, {
    name: 'sweep', color: 'accent', color2: 'primary', color3: 'secondary',
    p: { ...lens, count: Math.round(trails) },
    alpha: u => light * pulse(u, 0.025, 0.17, 0.87),
  });
  fx.post(shutterTrails, {
    name: 'afterimage', color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...lens, count: Math.round(trails) + 3, phase: u => angle(u) - 0.45,
      twist: twist * 0.81, blur: blur * 0.58 },
    alpha: u => 0.73 * light * pulse(u, 0.09, 0.21, 0.96),
  });
  fx.sound('sweep', { volume: 0.32, pitch: 0.87 });
};

export default defineEffect({
  id: 'screen.swirling-edge-blur', title: 'Swirling screen edge blur', category: 'screen',
  kind: 'wash', objects: [], timing: 'once', duration: 1.15, extent: 1, needs: ['scene-image'],
  use: 'Play over the view during a dizzy spell or teleport to spin the picture out of focus at the edges while keeping the centre sharp.',
  find: {
    en: ['swirling screen edge blur', 'peripheral spin blur', 'dizzy vision', 'rotational motion blur', 'spiral vignette', 'vertigo lens'],
    zh: ['屏幕边缘旋转模糊', '眩晕视野', '周边旋涡', '旋转拖影', '螺旋暗角'],
  },
  events: ['teleport.out', 'hit.heavy'],
  params: {
    reach: { default: 0.48, min: 0.28, max: 0.72, about: 'Fraction of the half-frame swept into the blur from each edge.' },
    blur: { default: 0.17, min: 0.06, max: 0.29, about: 'Angular shutter span in radians, widening both the image smear and its light trails.' },
    twist: { default: 1.5, min: 0.76, max: 2.7, about: 'Curl of the light trails as they wind towards the centre.' },
    spin: { default: 2.9, min: 1.1, max: 4.8, about: 'Radians the coloured wake travels before coming to rest.' },
    trails: { default: 6, min: 3, max: 11, about: 'Number of broad highlights carried around the perimeter.' },
    tint: { default: 0.86, min: 0.38, max: 1.15, about: 'Colour density in the rotating lens and its afterimage.' },
  },
  variants: {
    dazed: { about: 'A slow, wide lavender smear creeps inward during a dizzy spell.',
      params: { reach: 0.7, spin: 1.45, trails: 4, blur: 0.26 }, speed: 0.68, colors: ['#ad90ff', '#52368e', '#ffaccf'] },
    quickTurn: { about: 'A tight, fast turn leaves fine pale streaks at the very edge of the frame.',
      params: { reach: 0.3, trails: 10, blur: 0.095, twist: 0.86 }, speed: 1.55, colors: ['#91d4ef', '#3876ac', '#fff6d1'] },
    undertow: { about: 'Deep teal spirals curl tightly around the eye as a strong current catches the viewer.',
      params: { twist: 2.65, spin: 4.2, tint: 1.08, trails: 5 }, colors: ['#17cbb6', '#164078', '#b3ffcf'] },
  },
  build: shutter(false), reduced: shutter(true),
});
