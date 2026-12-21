import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { iceEscarpment, iceLightFoot } from '../../shapes/ice-wall-sunfall.ts';

type Controls = 'width' | 'height' | 'folds' | 'relief' | 'slope' | 'band' | 'travel' | 'crystals';
const duration = 3.2;
const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

function illuminate(fx: Fx) {
  const { width, height, folds, relief, slope, band, travel, crystals } = fx.p as Record<Controls, number>;
  const grain = fx.rand.range(1, 15);
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const base = height * 0.89;
  const progress = (u: number) => Math.max(0, Math.min(1, (u * duration - 0.24) / travel));
  const front = (u: number) => (calm ? 0.36 : 1.08) - (calm ? 0.88 : 2.52) * progress(u);
  const entry = (u: number) => smooth(u * duration / 0.45);
  const exit = (u: number) => smooth((duration * (1 - u) - 0.12) / 0.66);
  const ice = { grain, folds, relief, slope, entry, exit };
  const finish = (u: number) => smooth((duration * (1 - u) - 0.05) / 0.19);
  const wall = { pos: [0, base], size: [(u: number) => width * finish(u), (u: number) => height * finish(u)], dur: duration } as const;
  const cold = fx.look.solid > 0 && !fx.recoloured('wall');
  // Shadow faces, broad clear panes, then the frosted lips of the fractures.
  fx.shape(iceEscarpment, { ...wall, name: 'wall', color: cold ? 'accent' : 'secondary', color2: cold ? 'secondary' : 'primary', glow: 0, p: ice });
  fx.shape(iceEscarpment, { ...wall, name: 'wall', color: cold ? 'accent' : 'primary', color2: 'secondary', glow: 0, p: { ...ice, face: 1 } });
  fx.shape(iceEscarpment, { ...wall, name: 'wall', color: fx.recoloured('wall') ? 'accent' : 'core', color3: cold ? 'accent' : 'primary', glow: 0, p: { ...ice, face: 2 } });
  fx.shape(iceEscarpment, { ...wall, name: 'sunlight', color: 'gold', color2: 'core', color3: 'accent', glow: 0.25,
    p: { ...ice, sun: 1, front, band: band * k * (calm ? 1.48 : 1) } });

  // Floating ice powder only catches the sun as its plane crosses each depth.
  for (let i = 0; i < 5; i++) {
    const phase = (i + 0.85) / 6.3;
    const at = 0.24 + travel * phase;
    const x = fx.rand.range(-0.42, 0.42);
    const z = fx.rand.range(0.09, 0.5) * relief;
    const y = front(at / duration) - x * slope + 0.44 * z;
    fx.field({ name: 'iceDust', sprite: 'flare', at, count: crystals * fx.intensity, emit: 0.17,
      from3d: { shape: 'box', at: [x * width, base + y * height, z * height], w: 0.94 * width, h: height * band, d: 0.34 * height },
      life: [0.23, 0.48], speed: calm ? 0.025 : [0.06, 0.32], drag: 1.5, gravity: 0.76, dragZ: 0.8,
      size: [0.047, 0.112], sizeOver: u => Math.sin(Math.PI * u), color: ['gold', 'core', 'accent'], glow: 0.68 });
  }
  const at = 0.24 + travel * 0.61;
  const footprint = (u: number) => smooth(u / 0.36) * smooth((1 - u) / 0.48);
  fx.shape(iceLightFoot, { name: 'reflection', space: 'ground', at, dur: 2.96 - at,
    size: [u => width * footprint(u), u => height * band * 1.25 * footprint(u)],
    color: 'gold', color2: 'core', p: { grain, folds }, glow: 0.38 });
  fx.sound('shimmer', { at: 0.24, volume: 0.24, pitch: 1.14 });
}

export default defineEffect({
  id: 'light.ice-wall-sunfall', title: 'Sunlight sliding down ice walls', category: 'light',
  use: 'Place at the foot of a frozen cliff as the morning sun reaches down from the crest to the snow below.',
  find: {
    en: ['sunlight sliding down ice walls', 'sunlit glacier face', 'dawn sweeping down a frozen cliff', 'moving band of sunlight on ice', 'golden light on ice ridges'],
    zh: ['阳光沿冰墙滑落', '晨光掠过冰崖', '冰川上的金色光带', '冰壁反射阳光'],
  },
  events: ['spell.cast'], timing: 'once', duration, kind: 'sweep', objects: ['wall'],
  center: [0, 1.85], extent: 2.6, extentMax: 3.4,
  params: {
    width: { default: 2.45, min: 1.55, max: 3.2, about: 'Half width of the ice face and its footprint.' },
    height: { default: 2.05, min: 1.55, max: 2.53, about: 'Half height of the cliff above its foot.' },
    folds: { default: 7, min: 4, max: 12, about: 'Number of long prisms across the ice.' },
    relief: { default: 0.71, min: 0.24, max: 1.16, about: 'Depth of the ridges that bend the leading edge of the light.' },
    slope: { default: 0.23, min: -0.36, max: 0.42, about: 'Slope of the incoming sheet of light across the cliff.' },
    band: { default: 0.19, min: 0.095, max: 0.33, about: 'Half thickness of the sunlit strip as a fraction of half height.' },
    travel: { default: 2.14, min: 1.6, max: 2.42, about: 'Seconds for sunlight to descend from above the crest to below the foot.' },
    crystals: { default: 8, min: 3, max: 16, about: 'Ice grains catching the light at each elevation.' },
  },
  variants: {
    alpenglow: { about: 'A broad rose sunset lingers on deep blue ice.', colors: ['#67bcde', '#353475', '#c6edff', '#fff4db'],
      parts: { sunlight: { colors: ['#ff9274', '#ffc28a', '#fff6c1'] }, reflection: { colors: '#ff9777' } }, params: { band: 0.32, travel: 2.41, folds: 5 } },
    crevasse: { about: 'A thin shaft of daylight descends a narrow, deeply fluted crevasse.',
      params: { width: 1.58, height: 2.48, folds: 9, band: 0.105, relief: 1.13, slope: -0.32, crystals: 4 } },
    sunbreak: { about: 'A quick bright sweep scatters glitter across a low shelf of ice.',
      params: { width: 3.12, height: 1.57, travel: 1.63, folds: 11, slope: 0.05, crystals: 15 }, speed: 1.2 },
  },
  build: illuminate, reduced: illuminate,
});
