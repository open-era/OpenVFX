import { clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { filmRidges } from '../../shapes/liquid-film-ridges.ts';

type Param = 'radius' | 'depth' | 'ridges' | 'relief' | 'curl' | 'dryTime' | 'gloss' | 'crest' | 'motes' | 'beads';
const duration = 3;

function paint(fx: Fx<Param>, calm: boolean) {
  const { radius, depth, ridges, relief, curl, dryTime, gloss, crest, motes, beads } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const grain = fx.rand.range(0, 9);
  const quiet = fx.rand.range(-0.12, 0.12);
  const dry = (u: number) => 1.12 * ease.inOut(clamp01(u / dryTime));
  const sweep = (u: number) => calm
    ? -0.12 + quiet
    : -1.0 + 2.25 * ease.inOut(clamp01(u / (dryTime * 0.66)));
  const fade = (u: number) => (u <= 0.8 ? 1 : clamp01((0.97 - u) / 0.17));
  const surface = {
    dur: duration, size: [R, R * depth] as const, space: 'ground' as const, alpha: fade,
    p: { dry, ridge: ridges, relief, curl, gloss, sweep, grain, edge: 0.92, crest },
  };
  fx.shape(filmRidges, {
    ...surface, name: 'film', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...surface.p, mode: 0 },
  });
  fx.shape(filmRidges, {
    ...surface, name: 'gleam', color: 'core', color2: 'accent', color3: 'primary',
    p: { ...surface.p, mode: 1 }, glow: fx.look.glow * 0.35,
  });

  // Water beads glisten on the wet film and vanish as the surface dries.
  fx.sprites({
    name: 'beads', sprite: 'mote', count: Math.round(beads * fx.intensity), emit: 0.35, life: [0.5, 1.05],
    from: { shape: 'disc', r: R * 0.62 }, speed: [0, 0.05], drag: 4, space: 'ground',
    size: [0.05 * k, 0.09 * k], aspect: [0.75, 1.1], sizeOver: fall(0.56, ease.in), alphaOver: fall(0.62, ease.out),
    color: ['core', 'primary'], glow: fx.look.glow * 0.5,
  });

  // Specks of vapour lift off the receding wet film as it dries.
  fx.sprites({
    name: 'mist', sprite: 'mote', count: Math.round(motes * fx.intensity), emit: 0.95, life: [0.8, 1.3],
    from: { shape: 'disc', r: R * 0.48 }, dir: Math.PI / 2, spread: 1.7, speed: [0.35, 0.85],
    gravity: -0.7, drag: 0.5, space: 'ground', size: [0.06 * k, 0.115 * k],
    sizeOver: fall(0.65, ease.out), alphaOver: fall(0.6, ease.out),
    color: ['core', 'primary', 'accent'], glow: fx.look.glow * 0.55,
  });

  fx.sound('sweep', { volume: 0.22, pitch: 1.18 });
  fx.sound('pop', { at: duration * dryTime * 0.8, volume: 0.12, pitch: 1.4 });
}

export default defineEffect({
  id: 'liquid.film-drying-ridges',
  title: 'Liquid film drying into ridges',
  category: 'liquid',
  use: 'Place on a wet surface after water, paint or slime settles to show the thin film losing its gloss and buckling into a crust of ridges as it dries.',
  find: {
    en: ['liquid film drying into ridges', 'wet film wrinkling dry', 'evaporating puddle ridges', 'drying paint skin wrinkles', 'thin film drying into wrinkles'],
    zh: ['液膜干成皱脊', '水膜蒸发起皱', '薄膜干成脊纹', '液体晾干起皱'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration,
  extent: 2.35,
  extentMax: 2.65,
  kind: 'creep',
  objects: [],
  params: {
    radius: { default: 1.85, min: 1.1, max: 2.4, about: 'Half-width of the drying film patch in units.' },
    depth: { default: 0.74, min: 0.45, max: 1, about: 'Height of the patch relative to its width.' },
    ridges: { default: 3.6, min: 1.8, max: 7.5, about: 'Density of the ridge network across the film.' },
    relief: { default: 1, min: 0.35, max: 1.45, about: 'Depth of the lighting on the ridges.' },
    curl: { default: 0.75, min: 0.15, max: 1.35, about: 'How wavy and tangled the ridge lines are.' },
    dryTime: { default: 0.72, min: 0.45, max: 0.88, about: 'Fraction of the play by which the film has fully dried into ridges.' },
    gloss: { default: 1, min: 0.45, max: 1.85, about: 'Width of the wet gloss band sweeping across the film.' },
    crest: { default: 1, min: 0.35, max: 1.6, about: 'Width of the bright glints along the ridge crests.' },
    motes: { default: 14, min: 0, max: 24, about: 'Number of evaporating vapour motes rising off the film; 0 for none.' },
    beads: { default: 6, min: 0, max: 14, about: 'Number of water beads glistening on the wet film; 0 for none.' },
  },
  variants: {
    quickDry: {
      about: 'A small teal patch dries quickly into fine tight ridges under a fast gloss pass.',
      colors: ['#8fe3ff', '#1f4e6b', '#e8fbff', '#ffffff'],
      params: { radius: 1.5, ridges: 5.6, dryTime: 0.46, gloss: 0.85, curl: 0.55, motes: 5, beads: 5 },
      speed: 1.35,
    },
    clayCrust: {
      about: 'A wide earthy crust buckles slowly into deep broad ridges with little gloss left.',
      colors: ['#c98a54', '#4a2a1c', '#f2c88c', '#fff4dc'],
      params: { radius: 2.3, depth: 0.85, ridges: 2.1, relief: 1.42, dryTime: 0.86, gloss: 0.5, crest: 0.6, curl: 0.45, motes: 4, beads: 3 },
      speed: 0.82,
    },
    oilySheen: {
      about: 'A violet oil film holds a broad wet sheen while narrow sharp ridges glint across it.',
      colors: ['#b28cff', '#2f1e63', '#ff9ad5', '#fff0ff'],
      params: { ridges: 4.9, curl: 1.15, dryTime: 0.78, gloss: 1.8, crest: 1.45, relief: 1.15, motes: 16, beads: 10 },
      speed: 0.72,
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
