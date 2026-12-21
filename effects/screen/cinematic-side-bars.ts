import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { sideMatte, sideFillet } from '../../shapes/cinematic-side-bars.ts';

type Param = 'width' | 'entrance' | 'release' | 'tint' | 'trim' | 'reflection';

function build(fx: Fx<Param>) {
  const { width, entrance, release, tint, trim, reflection } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const height = fx.rand.range(-0.54, 0.54);
  const strength = Math.sqrt(fx.intensity);
  const travel = (u: number) => ease.smooth(Math.max(0, Math.min(1, u / entrance, (0.96 - u) / release)));
  // In reduced motion the mattes dissolve at their final positions instead of moving across the shot.
  const reach = (u: number) => 2 * width * (calm ? 1 : travel(u));
  const visible = (u: number) => calm ? travel(u) : Math.min(1, travel(u) * 8);
  const thickness = trim * strength;
  const edge = (u: number) => visible(u) * Math.min(1, reach(u) / (3 * thickness));
  fx.post(sideMatte, {
    name: 'bars', color: 'primary', color2: 'secondary', color3: 'accent', alpha: visible,
    p: { reach, tint: fx.recoloured('bars') ? 1 : tint, shoulder: reflection },
  });
  fx.post(sideFillet, {
    name: 'trim', color: fx.recoloured('trim', true) ? 'primary' : 'accent', color2: 'secondary',
    alpha: u => edge(u) * Math.min(1, 0.62 * strength),
    p: { reach, thickness, span: 3 },
  });
  fx.post(sideFillet, {
    name: 'glint', color: 'primary', color2: 'accent',
    alpha: u => edge(u) * (calm ? 0.4 : 1 - 0.7 * travel(u)),
    p: { reach, thickness: thickness * 1.7, center: u => calm ? height : height * (2 * travel(u) - 1), span: reflection * 1.6 },
  });
  fx.signal('framed', fx.duration * entrance);
  fx.sound('sweep', { volume: 0.55, pitch: 0.86 });
  fx.sound('sweep', { at: (0.96 - release) * fx.duration, volume: 0.36, pitch: 1.14 });
}

export default defineEffect({
  id: 'screen.cinematic-side-bars',
  title: 'Cinematic side bars',
  category: 'screen',
  use: 'Slide vertical bars inward from both screen edges to frame a close-up, hold the shot, then restore the full view.',
  find: {
    en: ['vertical cinematic bars slide inward', 'pillarbox transition', 'cutscene side bars', 'narrow the frame', 'cinematic vertical black bars'],
    zh: ['电影竖黑边', '左右黑边向内滑动', '过场动画收窄画面', '左右遮幅'],
  },
  events: ['scene.change', 'level.start'],
  timing: 'once', duration: 2, extent: 4,
  kind: 'transition', objects: [],
  params: {
    width: { default: 0.2, min: 0.07, max: 0.42, about: 'Fraction of the screen covered by each bar when the frame settles.' },
    entrance: { default: 0.32, min: 0.16, max: 0.5, about: 'Fraction of the shot spent sliding inward.' },
    release: { default: 0.23, min: 0.14, max: 0.36, about: 'Fraction of the shot spent restoring the full view.' },
    tint: { default: 0.14, min: 0.03, max: 0.7, about: 'Brightness of the themed matte; a custom palette paints it at full strength.' },
    trim: { default: 0.019, min: 0.004, max: 0.055, about: 'Width of each inner rule as a fraction of half the viewport width.' },
    reflection: { default: 0.28, min: 0.1, max: 0.8, about: 'Fraction of each bar catching edge light, also stretching the glint along the trim.' },
  },
  variants: {
    silentFilm: { about: 'Deep unlined mattes slowly crop a wide shot to a narrower portrait.', params: { width: 0.3, tint: 0.03, entrance: 0.42 }, parts: { trim: { off: true }, glint: { off: true } }, speed: 0.75 },
    standoff: { about: 'Two broad wine-red shutters snap in around a duel, leaving a narrow slit edged in brass.', colors: ['#421021', '#110810', '#e7aa57'], params: { width: 0.4, entrance: 0.17, trim: 0.028 } },
    viewfinder: { about: 'A quick, shallow crop with icy borders for a camera insert.', colors: ['#133552', '#060e1e', '#71e4fa'], params: { width: 0.1, trim: 0.035, reflection: 0.55 }, speed: 1.45 },
  },
  build,
  reduced: build,
});
