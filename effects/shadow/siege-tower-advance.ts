import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { siegeRoad, towerCast } from '../../shapes/siege-tower-advance.ts';

export default defineEffect({
  id: 'shadow.siege-tower-advance',
  title: 'Advancing siege tower shadow',
  category: 'shadow',
  use: 'Place on the road ahead of a siege engine to send its long, wheeled shadow across the ground from left to right.',
  find: {
    en: ['shadow of advancing siege tower', 'moving siege tower shadow', 'rolling battlement silhouette', 'medieval assault tower cast shadow', 'siege engine passing over cobbles'],
    zh: ['攻城塔推进时的影子', '移动的攻城楼阴影', '攻城车投影', '攻城塔掠过石板路'],
  },
  events: ['attack.heavy'], timing: 'once', duration: 3.6,
  extent: 3.25, extentMax: 4.3, kind: 'shadow', objects: ['paving'],
  params: {
    travel: { default: 3.1, min: 1.8, max: 4.2, about: 'Ground distance covered by the rolling shadow.' },
    reach: { default: 2.25, min: 1.65, max: 2.65, about: 'Half length of the cast from wheels to flag.' },
    span: { default: 1.78, min: 1.4, max: 2.08, about: 'Width across the projecting fighting platform.' },
    slant: { default: 0.44, min: 0.14, max: 0.58, about: 'Shear of the projection towards the advancing edge.' },
    teeth: { default: 4, min: 3, max: 6, about: 'Number of merlons along the top of the parapet.' },
    timber: { default: 0.054, min: 0.035, max: 0.075, about: 'Thickness of the legs and crossed timber braces.' },
    wheel: { default: 0.152, min: 0.118, max: 0.19, about: 'Wheel radius as a fraction of the shadow span.' },
    banner: { default: 0.58, min: 0.34, max: 0.82, about: 'Length of the forked pennant trailing behind the mast.' },
    courses: { default: 8, min: 5, max: 12, about: 'Number of stones across half the lit roadway.' },
  },
  variants: {
    dawn: { about: 'A long oblique projection moves slowly across warm sandstone.', colors: ['#e89e62', '#b67661', '#ffe3a1'], params: { reach: 2.65, slant: 0.58, span: 1.52, banner: 0.81 }, speed: 0.78 },
    ironclad: { about: 'A squat, heavy six-tooth tower rolls on broad wheels over large blue slabs.', colors: ['#87adce', '#75809d', '#bfdced'], params: { wheel: 0.19, timber: 0.074, teeth: 6, span: 2.08, reach: 1.78, courses: 5 } },
    sortie: { about: 'A light three-tooth tower races straight down a narrow lane.', params: { travel: 4.2, slant: 0.16, span: 1.4, teeth: 3, timber: 0.041, banner: 0.4, courses: 11 }, speed: 1.45 },
  },
  build(fx) {
    const { travel, reach, span, slant, teeth, timber, wheel, banner, courses } = fx.p as Record<
      'travel' | 'reach' | 'span' | 'slant' | 'teeth' | 'timber' | 'wheel' | 'banner' | 'courses', number>;
    const phase = fx.rand.angle();
    const size = Math.sqrt(fx.intensity);
    const distance = travel * (fx.reduced ? 0.32 : 1);
    const open = (u: number) => ease.smooth(clamp01(u / 0.085)) * ease.smooth(clamp01((0.985-u) / 0.105));
    const entry = (u: number) => ease.smooth(clamp01((u-0.045)/0.16));
    const exit = (u: number) => ease.smooth(clamp01((u-0.765)/0.16));
    const advance = (u: number) => distance * (0.74*u + 0.26*ease.smooth(u) - 0.5);
    const roll = (u: number) => advance(u) / (wheel * span);
    const sway = (u: number) => fx.reduced ? 0 : 0.014 * Math.sin(roll(u)*2 + phase);
    fx.shape(siegeRoad, {
      name: 'paving', space: 'ground', glow: 0,
      size: [u => size*(0.5*travel + 0.93*span)*open(u), u => size*reach*1.26*open(u)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      // Crop the lit patch without pulling the stones along with its edges.
      p: { seed: phase, courses: u => Math.max(0.01, Math.round(courses)*open(u)), sunlight: fx.reduced ? 0.53 : 1 },
    });
    for (const [section, name] of ['frame', 'wheels', 'pennant'].entries()) {
      fx.shape(towerCast, {
        name, space: 'ground', glow: 0, color: 'secondary', color2: 'primary', color3: 'accent',
        pos: u => [size*advance(u)*(fx.reduced ? open(u) : 1), 0],
        size: [u => size*span*open(u), u => size*reach*open(u)],
        p: {
          section, skew: u => slant+sway(u), teeth: Math.round(teeth), timber, wheel,
          roll, cloth: banner, wave: u => phase + TAU*u*(fx.reduced ? 0.35 : 3.5),
          left: fx.reduced ? -1 : u => 1-2*entry(u), right: fx.reduced ? 1 : u => 1-2*exit(u),
          tone: fx.recoloured(name) ? 0.42 : 0.16,
        },
      });
    }
    fx.sound('hit', { at: 0.43, volume: 0.24, pitch: 0.58 });
    fx.sound('hit', { at: 1.73, volume: 0.32, pitch: 0.49 });
    fx.sound('hit', { at: 2.96, volume: 0.19, pitch: 0.55 });
  },
});
