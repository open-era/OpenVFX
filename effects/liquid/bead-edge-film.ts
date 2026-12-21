import { clamp01, defineEffect, keys } from '../../core/index.ts';
import { beadEdgeFilm } from '../../shapes/bead-edge-film.ts';

const duration = 2.2;
const rim = 0.84;

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function buildFilm(fx: Builder, calm: boolean) {
  const { radius, lobes, bead, bulge, level, ripple, gloss, drops } = fx.p as Record<
    'radius' | 'lobes' | 'bead' | 'bulge' | 'level' | 'ripple' | 'gloss' | 'drops', number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const rot = fx.rand.range(-0.28, 0.28);
  const opening = keys([0, 0], [0.07, 0.86], [0.14, 1], [0.8, 1], [0.88, 0.7], [0.96, 0]);
  const size = (u: number) => (k * radius * opening(u)) / rim;
  const leveling = (u: number) => {
    const t = clamp01((u - 0.16) / (level * 0.78));
    return t * t * (3 - 2 * t);
  };
  const rippleAt = (u: number) => ripple * (1 - leveling(u)) * (calm ? 0.65 : 1);
  const sweepAt = (u: number) => (calm ? 0.46 : 0.08 + 0.92 * clamp01(u / 0.9));
  const surface = { dur: duration, space: 'ground' as const, size, rot };
  const p = { rim, lobes, bulge, bead, smooth: leveling, ripple: rippleAt, phase, sweep: sweepAt, gloss };

  fx.shape(beadEdgeFilm, {
    ...surface, name: 'film', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...p, layer: 0 },
  });
  fx.shape(beadEdgeFilm, {
    ...surface, name: 'gloss', color: 'core', color2: 'accent', color3: 'primary', glow: 0.25,
    p: { ...p, layer: 1 },
  });
  fx.shape(beadEdgeFilm, {
    ...surface, name: 'beads', color: 'core', color2: 'accent', color3: 'primary', glow: 0.12,
    p: { ...p, layer: 2 },
  });

  // Tiny beads squeezed off the rim while it levels, skittering out and vanishing.
  const rimR = k * radius * 0.96;
  fx.field({
    name: 'drops', space: 'ground', at: duration * 0.17, emit: duration * level * 0.72,
    count: Math.round(drops * k * fx.intensity), from: { shape: 'ring', r: rimR },
    sprite: 'mote', size: [0.045 * k, 0.085 * k], life: [0.3, 0.55],
    speed: [(calm ? 0.15 : 0.3) * k, (calm ? 0.5 : 1.0) * k], drag: 3,
    sizeOver: u => 1 - u, alphaOver: u => 1 - u * u,
    color: ['core', 'accent', 'primary'], glow: 0.4,
  });

  fx.sound('water', { at: 0.02, volume: 0.16, pitch: 0.96 });
  fx.sound('drip', { at: duration * (0.2 + 0.2 * level), volume: 0.1, pitch: 1.32 });
}

export default defineEffect({
  id: 'liquid.bead-edge-film',
  title: 'Beaded wet film leveling smooth',
  category: 'liquid',
  use: 'Place on a wet floor or rink where a freshly wetted patch starts with a beaded rim and levels into a smooth glossy film.',
  find: {
    en: ['wet film smoothing', 'beaded edge leveling', 'wet film bead edge', 'water film smoothing out', 'bead edge film levels'],
    zh: ['水膜平滑', '珠状边缘', '湿膜流平', '水珠边缘平滑'],
  },
  events: ['water.splash'],
  timing: 'once', duration,
  extent: 1.3, extentMax: 1.65, kind: 'liquid', objects: [],
  params: {
    radius: { default: 1.12, min: 0.82, max: 1.42, about: 'Radius of the wet patch on the ground.' },
    lobes: { default: 9, min: 5, max: 14, about: 'Number of bead lobes around the rim.' },
    bead: { default: 0.09, min: 0.05, max: 0.13, about: 'Radius of the beads sitting on the edge.' },
    bulge: { default: 0.14, min: 0.06, max: 0.22, about: 'How far the beads push the scalloped rim outward.' },
    level: { default: 0.56, min: 0.28, max: 0.78, about: 'Fraction of the play spent leveling the beaded edge into a smooth film.' },
    ripple: { default: 0.11, min: 0.03, max: 0.2, about: 'Unevenness of the film surface before it levels.' },
    gloss: { default: 1, min: 0.5, max: 1.6, about: 'Width and reach of the glossy sheen across the film.' },
    drops: { default: 14, min: 0, max: 30, about: 'Tiny beads squeezed off the rim as it levels; 0 for none.' },
  },
  variants: {
    quickGlaze: {
      about: 'A fast glossy glaze levels almost at once with a wide smooth sheen and few beads.',
      params: { level: 0.28, lobes: 6, bulge: 0.06, bead: 0.05, ripple: 0.04, gloss: 1.5, drops: 5, radius: 1.2 },
      colors: ['#57b7e8', '#1c4f7a', '#d9f4ff'],
    },
    dewyPuddle: {
      about: 'A fat beaded puddle levels slowly and sheds a spray of dew as it smooths.',
      params: { level: 0.75, lobes: 13, bulge: 0.16, bead: 0.105, ripple: 0.16, gloss: 0.65, drops: 28, radius: 1.32 },
      colors: ['#4cc9a2', '#155a58', '#e8ffb8'],
    },
    thickOil: {
      about: 'A broad warm oil film settles with a narrow sheen and a few heavy beads.',
      params: { radius: 1.38, lobes: 8, ripple: 0.19, bead: 0.07, bulge: 0.07, gloss: 0.6, drops: 10, level: 0.62 },
      colors: ['#d98a2b', '#7a3312', '#ffe9a8'],
    },
  },
  build(fx) { buildFilm(fx, false); },
  reduced(fx) { buildFilm(fx, true); },
});
