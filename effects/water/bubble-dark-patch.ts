import { defineEffect, ease } from '../../core/index.ts';
import { soapBlackFilm, soapReflections, soapSkin } from '../../shapes/bubble-dark-patch.ts';

// The bubble body is a solid sphere turned on the up axis: a lathe profile of radius 0.94 (the film's own
// radius in its quad), so the solid matches the film circle it carries. Its centre floats above the floor by
// BUBBLE_LIFT, compensated by `center` so the flat 2D projection keeps the bubble where it always was. The
// solid sits a hair higher (BUBBLE_BODY) because flat hosts foreshorten a ground solid's height by cos 30 deg.
const BUBBLE_RADIUS = 0.94;
const BUBBLE_LIFT = 1.7;
const BUBBLE_BODY = 1.77;
const BUBBLE_PROFILE: readonly (readonly [number, number])[] = Array.from({ length: 11 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 10;
  if (i === 0 || i === 10) return [0, i ? BUBBLE_RADIUS : -BUBBLE_RADIUS] as const;
  return [Number((BUBBLE_RADIUS * Math.cos(a)).toFixed(4)), Number((BUBBLE_RADIUS * Math.sin(a)).toFixed(4))] as const;
});
const BUBBLE_SOLID = { kind: 'lathe' as const, profile: BUBBLE_PROFILE, segments: 28 };

export default defineEffect({
  id: 'water.bubble-dark-patch',
  title: 'Dark patch spreading across a bubble',
  category: 'water',
  use: 'Play at the centre of a soap bubble as its film thins and a dark patch spreads over the curved surface.',
  find: {
    en: ['dark patch spreading across bubble', 'soap bubble thinning', 'black spot growing on bubble film', 'draining soap film'],
    zh: ['肥皂泡上的暗斑扩散', '泡泡表面变黑', '皂膜变薄', '气泡黑斑蔓延'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.4, extent: 1.48, extentMax: 2.1, center: [0, 1.7],
  kind: 'creep', objects: ['shell', 'reflections'], elemental: true,
  params: {
    radius: { default: 1.32, min: 0.85, max: 1.86, about: 'Bubble radius in effect units.' },
    reach: { default: 1.32, min: 0.72, max: 1.64, about: 'Final distance across the film in chords of one bubble radius.' },
    spreadTime: { default: 0.7, min: 0.4, max: 0.83, about: 'Fraction of the play spent spreading the patch.' },
    angle: { default: -0.44, min: -2.7, max: 2.7, about: 'Direction of the first spot in radians from the crown.' },
    curl: { default: 0.082, min: 0.01, max: 0.15, about: 'Depth of the folds along the advancing boundary.' },
    rim: { default: 0.14, min: 0.07, max: 0.24, about: 'Width of the coloured shell at the silhouette.' },
    border: { default: 0.11, min: 0.055, max: 0.22, about: 'Width of the wet fringe around the growing patch.' },
    shine: { default: 1, min: 0.65, max: 1.34, about: 'Size of the curved reflections on the skin.' },
  },
  variants: {
    pinhole: { about: 'A small slow stain held near the crown of a delicate bubble.', params: { reach: 0.74, angle: 0.1, rim: 0.08, spreadTime: 0.82 }, scale: 0.8 },
    undertow: { about: 'A blue-black surge climbs from the bottom through a wide turquoise fringe.', colors: ['#45ceec', '#3243a5', '#72ffd1'], params: { angle: 2.68, border: 0.2, reach: 1.53, curl: 0.14 } },
    amber: { about: 'A gilded bubble darkens quickly from one side.', colors: ['#fdd870', '#a34039', '#ff9052'], params: { angle: 1.66, spreadTime: 0.44, rim: 0.21, shine: 1.23 }, speed: 1.25 },
  },
  build(fx) {
    const { radius, reach, spreadTime, angle, curl, rim, border, shine } = fx.p as Record<
      'radius' | 'reach' | 'spreadTime' | 'angle' | 'curl' | 'rim' | 'border' | 'shine', number>;
    const phase = fx.rand.angle();
    const tilt = 0.63 + 0.18 * fx.rand.next();
    const calm = fx.reduced;
    // Flat themes have no see-through paint: the solid body is drawn whole there instead of glassy.
    const flatTheme = fx.look.solid > 0;
    const size = (u: number) => {
      const open = ease.outCubic(Math.min(1, u / 0.115));
      const close = Math.min(1, Math.max(0, (0.98 - u) / 0.21));
      return radius / 0.94 * Math.sqrt(fx.intensity) * (0.68 + 0.32 * open) * close * close * (3 - 2 * close);
    };
    const spread = (u: number) => {
      const t = Math.min(1, Math.max(0, (u - 0.08) / spreadTime));
      return t * t * (3 - 2 * t);
    };
    fx.mesh({
      name: 'shell', geometry: BUBBLE_SOLID, size, dur: 2.4, pos: [0, 0, BUBBLE_BODY],
      color: 'dark', color2: 'dark', color3: 'primary', rim: 0.85, emissive: 0.06, alpha: flatTheme ? 1 : 0.5,
      fallback: 'none',
    });
    fx.shape(soapSkin, {
      name: 'shell', size, dur: 2.4, pos: [0, BUBBLE_LIFT, 0], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { rim, phase, drain: (u) => calm ? 0 : spread(u) },
    });
    fx.shape(soapBlackFilm, {
      name: 'patch', size, dur: 2.4, rot: angle, pos: [0, BUBBLE_LIFT, 0.025], facing: 'upright',
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { reach: (u) => 0.045 + (reach - 0.045) * spread(u), tilt, phase, curl: calm ? curl * 0.4 : curl,
        border, tone: fx.recoloured('patch') ? 0.55 : 0.12 },
    });
    fx.shape(soapReflections, {
      name: 'reflections', size, dur: 2.4, pos: [0, BUBBLE_LIFT, 0.05], facing: 'upright',
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.12,
      p: { shine }, rot: (u) => calm ? 0 : 0.11 * spread(u),
    });
    fx.sound('pop', { at: 2.05, pitch: 0.85, volume: 0.35 });
  },
});
