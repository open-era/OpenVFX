import { defineEffect } from '../../core/index.ts';
import { reefDawn } from '../../shapes/reef-sunrise.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function sunrise(fx: Builder, calm: boolean) {
  const { count, height, foliage, spread, rays, sun, passage, ripples } = fx.p as Record<'count' | 'height' | 'foliage' | 'spread' | 'rays' | 'sun' | 'passage' | 'ripples', number>;
  const k = Math.sqrt(fx.intensity);
  const phase = (u: number) => {
    const t = Math.min(1, Math.max(0, (u - 0.1) / passage));
    const f = t * t * (3 - 2 * t);
    return calm ? 0.37 + 0.26 * f : f;
  };
  const size = (u: number) => {
    const t = Math.min(1, u / 0.14, Math.max(0, (0.97 - u) / 0.19));
    return 2.65 * k * t * t * (3 - 2 * t);
  };
  const common = {
    facing: 'upright' as const,
    dur: 4.2, size, glow: 0,
    p: { count: Math.round(count), height, foliage, spread, rays: Math.round(rays), sun, ripples,
      phase, drift: (u: number) => (calm ? 0.18 : 1) * u },
  };
  // Layer the sunrise diorama in Z from distant horizon disc to thick foreground coral fans.
  fx.shape(reefDawn, {
    ...common, pos: u => [0, 0, -0.22 * size(u)], name: 'sun', color: 'gold', color2: 'primary', color3: 'core',
    p: { ...common.p, layer: 0 },
  });
  fx.shape(reefDawn, {
    ...common, pos: u => [0, 0, -0.08 * size(u)], name: 'shafts', color: 'gold', color2: 'accent', color3: 'core',
    p: { ...common.p, layer: 1 },
  });
  fx.shape(reefDawn, {
    ...common, pos: u => [0, 0, -0.02 * size(u)], name: 'ripples', color: 'accent', color2: 'secondary', color3: 'core',
    p: { ...common.p, layer: 2 },
  });
  for (const z of [0.02, 0.042, 0.064, 0.086, 0.108]) {
    fx.shape(reefDawn, {
      ...common, pos: u => [0, 0, z * size(u)], name: 'grove', color: 'secondary', color2: 'primary', color3: 'gold',
      p: { ...common.p, layer: 3 },
    });
  }
  fx.sound('sweep', { at: 0.38 });
}

export default defineEffect({
  id: 'light.reef-sunrise',
  title: 'Sunrise over a reef',
  category: 'light',
  use: 'Centre this over a shallow reef at daybreak to rake the coral tips with the first shafts of sunlight.',
  find: {
    en: ['sunrise glow sweeping underwater reef', 'dawn rays through waves', 'sunlit staghorn coral', 'shallow sea caustics'],
    zh: ['日出辉光扫过水下珊瑚礁', '晨光穿透海面', '海底光束', '珊瑚礁晨曦'],
  },
  events: ['level.start'],
  timing: 'once', duration: 4.2, extent: 2.65,
  kind: 'lightcast', objects: ['grove'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of coral fans across the outcrop.' },
    height: { default: 0.53, min: 0.35, max: 0.79, about: 'Height of the tallest branches above the reef.' },
    foliage: { default: 0, min: 0, max: 1, about: 'Broaden the forks into pointed leaves and turn the sweep downward; 0 keeps bare coral.' },
    spread: { default: 0.36, min: 0.19, max: 0.55, about: 'Half-width of the moving pool of sunlight at the seabed.' },
    rays: { default: 5, min: 3, max: 8, about: 'Number of separate shafts fanning out below the sun.' },
    sun: { default: 0.17, min: 0.11, max: 0.24, about: 'Radius of the rising disc above the ripples.' },
    passage: { default: 0.69, min: 0.46, max: 0.82, about: 'Fraction of the daybreak spent crossing the reef.' },
    ripples: { default: 6, min: 3, max: 10, about: 'Number of broken reflection lines under the sun.' },
  },
  variants: {
    leaves: {
      about: 'Sweep the first light down a stand of broad green leaves at the forest edge.',
      params: { foliage: 1, height: 0.79, count: 4, spread: 0.54, rays: 4 },
      colors: { primary: '#90cf53', secondary: '#12604b', accent: '#ffb431', gold: '#ffdc65' },
      parts: { ripples: { off: true } },
    },
    lagoon: {
      about: 'Scatter turquoise light through many narrow rays over a dense shallow lagoon.',
      params: { count: 7, height: 0.38, rays: 8, spread: 0.53, ripples: 10 },
      colors: ['#27e8cc', '#145a99', '#8bfaff'], speed: 1.25,
    },
    ember: {
      about: 'A low red sun casts three slow amber shafts across tall wine-coloured coral.',
      params: { count: 3, height: 0.73, sun: 0.24, rays: 3, spread: 0.24, passage: 0.8 },
      colors: { primary: '#ff8361', secondary: '#93345e', accent: '#ffb863', gold: '#ffd584' }, speed: 0.78,
    },
    kelp: {
      about: 'Rise through a dense stand of tall olive kelp to the golden dawn waterline as warm sunrise shafts fan across the surface.',
      params: { count: 7, height: 0.79, foliage: 1, spread: 0.42, rays: 7, sun: 0.23, passage: 0.82, ripples: 9 },
      colors: { primary: '#86a84a', secondary: '#0a3b31', accent: '#ffa64d', gold: '#ffd878', core: '#fff0b0' },
      speed: 0.8,
    },
    streetlights: {
      about: 'A row of dark submerged streetlights glows warm amber along the seabed and dims as pale dawn light sweeps through the water.',
      params: { count: 7, height: 0.79, foliage: 0, spread: 0.28, rays: 4, sun: 0.15, passage: 0.82, ripples: 8 },
      colors: { primary: '#04121b', secondary: '#0b2533', accent: '#8fe2f2', gold: '#ffad33', core: '#f2fbff' },
      speed: 0.86,
      parts: { grove: { stretch: [0.7, 1.12], offset: [0, 0.12], brightness: 0.9 } },
    },
  },
  build(fx) { sunrise(fx, false); },
  reduced(fx) { sunrise(fx, true); },
});
