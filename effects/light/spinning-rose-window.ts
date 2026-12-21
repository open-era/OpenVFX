import { defineEffect, ease, TAU } from '../../core/index.ts';
import { roseGlint, roseLights, roseShafts } from '../../shapes/spinning-rose-window.ts';

const smooth = (x: number) => ease.smooth(Math.min(1, Math.max(0, x)));
const flare = (u: number, peak: number, width: number) => smooth(1 - Math.abs(u - peak) / width);

export default defineEffect({
  id: 'light.spinning-rose-window',
  title: 'Rotating stained glass window flares',
  category: 'light',
  use: 'Centre on a shrine or reward as a complete rose window turns through the light and flares at its rim and heart.',
  find: {
    en: ['rotating stained glass window flares', 'spinning rose window', 'cathedral glass sunburst', 'turning glass rosette', 'light through leaded glass', 'radiant chapel window'],
    zh: ['旋转彩绘玻璃窗闪光', '玫瑰窗旋转', '教堂花窗光芒', '彩色玻璃透光', '花窗耀斑'],
  },
  events: ['achievement', 'reward.big', 'level.complete'],
  timing: 'once', duration: 2.4, extent: 2.75, extentMax: 4.15,
  kind: 'glow', objects: ['window'], elemental: true,
  params: {
    radius: { default: 1.55, min: 1.05, max: 2, about: 'Radius of the rotating window in units.' },
    petals: { default: 8, min: 6, max: 12, about: 'Number of pointed panes, rounded to opposite pairs.' },
    lead: { default: 0.014, min: 0.008, max: 0.023, about: 'Half-width of the lead joints relative to the glass radius.' },
    turns: { default: 0.62, min: 0.2, max: 1.1, about: 'Revolutions of the whole window during the play.' },
    reach: { default: 1.68, min: 1.35, max: 2.05, about: 'Reach of the longest shafts in window radii.' },
    spread: { default: 0.19, min: 0.09, max: 0.33, about: 'Width of the rays as a fraction of the angle between panes.' },
    glint: { default: 0.72, min: 0.38, max: 1.02, about: 'Length of the large rim flare in window radii.' },
    crest: { default: 0.62, min: 0.48, max: 0.72, about: 'Fraction of the play when the central jewel flares.' },
  },
  variants: {
    vesper: {
      about: 'A small violet window turns slowly with six broad petals and short rays for a quiet blessing.',
      colors: ['#a869ef', '#463795', '#f3979e', '#fff4df'], params: { radius: 1.12, petals: 6, turns: 0.23, reach: 1.38, glint: 0.42 },
    },
    highNoon: {
      about: 'A large amber and lapis window casts long, narrow beams for a triumphant reveal.',
      colors: ['#ffb043', '#2040ab', '#ec555a', '#fff8d3'], params: { radius: 1.84, petals: 12, lead: 0.01, reach: 1.96, spread: 0.12, glint: 0.98 },
    },
    seaStar: {
      about: 'Strong seams and a quick turn send broad turquoise shafts out of a ten-point sea star.',
      colors: ['#05bdce', '#254488', '#8eeca2', '#edfffa'], params: { petals: 10, lead: 0.021, turns: 1.04, spread: 0.32, crest: 0.5 },
    },
  },
  build(fx) {
    const { radius, petals, lead, turns, reach, spread, glint, crest } = fx.p as Record<
      'radius' | 'petals' | 'lead' | 'turns' | 'reach' | 'spread' | 'glint' | 'crest', number>;
    const n = 2 * Math.round(petals / 2);
    const start = fx.rand.next() * TAU;
    const grain = fx.rand.next() * 12;
    const k = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const size = (u: number) => k * smooth(u / 0.13) * (1 - smooth((u - 0.76) / 0.21));
    const spin = (u: number) => start + (calm ? 0 : turns * TAU * (0.37 * u + 0.63 * ease.smooth(u)));
    const sun = (u: number) => calm ? 0.32 : 0.68 * flare(u, 0.25, 0.19) + flare(u, crest, 0.205);
    const dur = fx.duration;

    fx.shape(roseShafts, {
      name: 'sunbeams', dur, color: 'primary', color2: 'accent', color3: 'core', glow: 0.8,
      size: u => size(u) * (1.1 + (reach - 1.1) * (0.27 + 0.73 * sun(u))), p: { count: n, spread, angle: spin },
    });
    fx.shape(roseLights, {
      name: 'window', dur, rot: spin, size: u => 1.12 * size(u), color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { count: n, lead, grain, sun: u => 0.72 - spin(u), heat: sun },
    });

    // Keep each reflection on its own piece of glass as the wheel turns beneath the light.
    for (let i = 0; i < 3; i++) {
      const offset = Math.round(i * n / 3) * TAU / n;
      const peak = [0.25, crest - 0.09, crest + 0.09][i]!;
      const span = (u: number) => size(u) * glint * (calm ? 0.27 : 0.14 + 0.86 * flare(u, peak, 0.175));
      fx.shape(roseGlint, {
        name: 'rimFlares', dur, color: 'core', color2: i === 1 ? 'accent' : 'primary', glow: 0.9,
        pos: u => [0.87 * size(u) * Math.cos(spin(u) + offset), 0.87 * size(u) * Math.sin(spin(u) + offset)],
        rot: 0.17, size: [span, u => 0.72 * span(u)], p: { taper: 0.14 },
      });
    }
    const heart = (u: number) => size(u) * glint * (calm ? 0.38 : 0.19 + 1.15 * flare(u, crest, 0.185));
    fx.shape(roseGlint, {
      name: 'heart', dur, color: 'core', color2: 'accent', glow: 1,
      size: [heart, u => 0.54 * heart(u)], rot: -0.12, p: { taper: 0.17 },
    });
    fx.sound('shimmer', { at: 0.12, volume: 0.46 });
    fx.sound('chime', { at: dur * crest, volume: 0.66 });
  },
});
