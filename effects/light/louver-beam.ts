import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { louverOptics } from '../../shapes/louver-beam.ts';

export default defineEffect({
  id: 'light.louver-beam', category: 'light', title: 'Louvers bending a light beam',
  use: 'Place at the pivot of a shutter when its slats tilt to redirect a broad light beam through a puzzle or trap.',
  find: {
    en: ['louvers bending light beam', 'louvres redirecting light', 'tilting shutter slats', 'beam split by venetian blinds', 'angled shafts of light through a grille'],
    zh: ['百叶窗偏转光束', '百叶片转动折光', '穿过百叶窗的光线', '格栅分光', '倾斜的光束'],
  },
  timing: 'once', duration: 2, extent: 2.9, extentMax: 3.8,
  events: ['spell.cast', 'charge.release'], kind: 'lightcast', objects: ['louvers'], elemental: true,
  params: {
    reach: { default: 2.9, min: 1.8, max: 3.8, about: 'Half the span of the shutter and its light in world units.' },
    count: { default: 5, min: 3, max: 7, about: 'Number of gaps that split the incoming shaft into stripes.' },
    height: { default: 0.36, min: 0.26, max: 0.43, about: 'Half-height of the bank of slats relative to the reach.' },
    depth: { default: 0.19, min: 0.125, max: 0.26, about: 'Distance from the hinge to either lip of a slat relative to the reach.' },
    bend: { default: 0.66, min: 0.33, max: 0.91, about: 'Downward turn of the light in radians as the slats pivot.' },
    opening: { default: 0.52, min: 0.32, max: 0.72, about: 'Fraction of the slat spacing filled by each outgoing stripe.' },
    travel: { default: 0.32, min: 0.2, max: 0.46, about: 'Fraction of the play it takes light to cross the shutter and reach full length.' },
  },
  variants: {
    sunBlind: { about: 'Three wide gaps send sloping bars of warm sunlight into a room.', colors: ['#ffb93d', '#9c482b', '#ffdf85', '#fff8c2'], params: { count: 3, opening: 0.71, bend: 0.88, depth: 0.24 }, speed: 0.8 },
    scanner: { about: 'A quick bank of seven fine blue scanner lines turns through a shallow angle.', colors: ['#29c4ff', '#3743ab', '#44f4da'], params: { count: 7, opening: 0.34, bend: 0.36, height: 0.41, travel: 0.22 }, speed: 1.32 },
    skylight: { about: 'A compact high window casts four violet stripes as its shutters open.', colors: ['#b397fe', '#523795', '#ff93d7'], params: { height: 0.27, count: 4, depth: 0.14, bend: 0.76, travel: 0.44 }, scale: 0.78 },
  },
  build(fx) {
    const { reach, count, height, depth, bend, opening, travel } = fx.p as
      Record<'reach' | 'count' | 'height' | 'depth' | 'bend' | 'opening' | 'travel', number>;
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const radius = reach * Math.sqrt(fx.intensity);
    const size = (u: number) => radius * ease.outCubic(clamp01(u / 0.14)) * ease.smooth(clamp01((0.935 - u) / 0.16));
    const turn = (u: number) => {
      const tilt = ease.smooth(clamp01((u - travel * 0.36) / 0.38));
      return bend * (calm ? 0.92 : 0.15 + 0.85 * tilt - 0.14 * ease.smooth(clamp01((u - 0.59) / 0.22)));
    };
    const front = (u: number) => -1.04 + 2.24 * clamp01((u - 0.045) / travel);
    const tail = (u: number) => -1.06 + 2.32 * ease.smooth(clamp01((u - 0.64) / 0.24));
    const p = { count: Math.round(count), height, depth, opening, phase, turn, front, tail, drift: calm ? 0 : 1 };
    const dur = fx.duration;
    fx.shape(louverOptics, { name: 'shaft', dur, size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.34, p });
    fx.shape(louverOptics, { name: 'stripes', dur, size, color: 'accent', color2: 'primary', color3: 'core', glow: 0.48, p: { ...p, pass: 1 } });
    fx.shape(louverOptics, { name: 'louvers', dur, size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...p, pass: 2 } });
    fx.shape(louverOptics, { name: 'glints', dur, size, color: 'core', color2: 'accent', color3: 'primary', glow: 0.7, p: { ...p, pass: 3 } });
    fx.sound('sweep', { at: 0.09, volume: 0.29, pitch: 0.95 });
    fx.sound('sparkle', { at: 0.09 + travel * 0.8, volume: 0.21, pitch: 1.32 });
  },
});
