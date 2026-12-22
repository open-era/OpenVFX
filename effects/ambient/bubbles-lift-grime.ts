import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { cleanFilm, grimeCrust } from '../../shapes/bubbles-lift-grime.ts';

type Params = 'count' | 'bubbleSize' | 'spread' | 'rise' | 'clods' | 'flecks' | 'lift' | 'froth';

/** Seconds the play runs: a whole number of drawings at 12 and 15 per second. */
const DURATION = 2.4;

/** Builds both the normal and the calm play so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, bubbleSize, spread, rise, clods, flecks, lift, froth } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next();
  const motion = calm ? 0.45 : 1;
  // The crust is eaten from the middle outward over most of the play; the clods crumble just ahead of the clean front.
  const eat = (u: number): number => clamp01((u - 0.03) / 0.8);
  const clodEat = (u: number): number => clamp01((eat(u) - 0.04) / 0.7);
  const vanish = (u: number): number => 1 - clamp01((u - 0.84) / 0.16);
  const skin = flat ? 'mote' : 'ring';

  // ---- The grime: a flat mottled crust on the surface, with a pale lip where the bubbles are eating in.
  fx.shape(grimeCrust, {
    name: 'grime', space: 'ground', dur: DURATION,
    size: (u) => spread * 1.16 * vanish(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { erode: eat, grain: phase },
  });

  // ---- Clods of grime sitting on the crust, solid in space; they crumble away as the clean patch reaches them.
  fx.mesh({
    name: 'grime', space: 'ground', dur: DURATION,
    geometry: 'chunks',
    count: Math.max(1, Math.round(clods * fx.intensity)),
    size: 0.15 * k,
    radius: spread * 0.62,
    pos: [0, 0.02, 0],
    speed: 0, lift: 0, gravity: 0, spin: 0,
    variation: 0.68,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.35, emissive: 0.03,
    erode: clodEat,
    fallback: 'none',
  });

  // ---- The clean wet patch growing out from under the grime, ringed by froth, then melting away at the end.
  fx.shape(cleanFilm, {
    name: 'clean', space: 'ground', dur: DURATION,
    size: (u) => spread * 1.12 * clamp01((eat(u) - 0.24) / 0.58) * vanish(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { foam: froth * 0.9, froth: 0.5 + 0.5 * froth, grain: phase + 0.37 },
  });

  // ---- Tiny bubbles fizzing off the grime and lifting through the space above it, wobbling as they rise.
  fx.sprites({
    name: 'bubbles', sprite: skin,
    count: Math.round(count * fx.intensity * (calm ? 0.7 : 1)),
    emit: 1.65,
    life: [0.45, 0.75],
    from: { shape: 'box', w: 1.7 * spread, h: 0.14, at: [0, 0.07] },
    dir: Math.PI / 2,
    spread: 0.4,
    speed: [0.35 * rise, 0.7 * rise],
    gravity: -3.2 * rise,
    drag: 1.2,
    wobble: { amp: 0.035 * k * motion, freq: 7 },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.5 * spread + 0.1 * Math.sin(p.u * 6 + p.r[2] * 6.283) * spread,
    size: [bubbleSize * 0.55 * k, bubbleSize * k],
    sizeOver: keys([0, 0], [0.14, 0.8], [0.3, 1], [0.76, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: keys([0, 0], [0.1, 0.9], [0.7, 0.85], [1, 0]),
    glow: 0.75,
  });

  // ---- Flakes of grime loosened and carried up with the bubbles, tumbling as they climb.
  fx.sprites({
    name: 'flecks', sprite: 'shard',
    count: Math.round(flecks * fx.intensity * (calm ? 0.7 : 1)),
    emit: 1.65,
    life: [0.4, 0.75],
    from: { shape: 'box', w: 1.6 * spread, h: 0.12, at: [0, 0.07] },
    dir: Math.PI / 2,
    spread: 0.6,
    speed: [0.3 * lift, 0.6 * lift],
    gravity: -3.4 * lift,
    drag: 1.15,
    rot: [0, Math.PI * 2],
    spin: [1.5 * motion, 5 * motion],
    depthOffset: (p) => (p.r[3] - 0.5) * 1.4 * spread + 0.1 * Math.sin(p.u * 7 + p.r[0] * 6.283) * spread,
    size: [0.06 * k, 0.125 * k],
    sizeOver: keys([0, 0.1], [0.2, 0.85], [0.4, 1], [0.75, 0.85], [1, 0]),
    color: ['secondary', 'primary', 'accent'],
    alphaOver: keys([0, 0], [0.1, 0.95], [0.72, 0.85], [1, 0]),
    glow: 0.12,
  });

  // ---- Suds: short-lived bubbles boiling on the surface itself, where the grime is breaking up.
  fx.sprites({
    name: 'suds', sprite: skin,
    count: Math.round((60 + 140 * froth) * fx.intensity * (calm ? 0.7 : 1)),
    emit: 1.95,
    life: [0.2, 0.45],
    from: { shape: 'box', w: 1.6 * spread, h: 0.12, at: [0, 0.06] },
    dir: Math.PI / 2,
    spread: 0.85,
    speed: [0.04, 0.14],
    gravity: -1.6 * rise,
    drag: 2.6,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.4 * spread,
    size: [bubbleSize * 0.45 * k, bubbleSize * 0.9 * k],
    sizeOver: keys([0, 0.05], [0.2, 0.85], [0.65, 1], [1, 0]),
    color: ['core', 'primary', 'accent'],
    alphaOver: keys([0, 0.12], [0.18, 1], [0.62, 0.85], [1, 0]),
    glow: 0.55,
  });

  fx.sound('bubble', { volume: 0.55 });
  fx.sound('hiss', { at: 0.04, volume: 0.22 });
}

export default defineEffect({
  id: 'ambient.bubbles-lift-grime',
  title: 'Bubbles lifting grime',
  category: 'ambient',
  use: 'Play over a grimy wet surface such as a tile, dish or floor to show tiny fizzing bubbles loosening the grime and lifting it away.',
  find: {
    en: [
      'tiny bubbles lifting grime off', 'bubbles lifting grime', 'effervescent cleaning bubbles',
      'fizz lifting dirt off a surface', 'soap bubbles cleaning a dirty surface',
    ],
    zh: ['小气泡带走污垢', '气泡浮起污渍', '气泡清洁表面', '泡沫去除污垢', '气泡清洁'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.8,
  extentMax: 2.2,
  center: [0, 0.5],
  kind: 'bubbles',
  objects: ['grime'],
  elemental: true,
  params: {
    count: { default: 320, min: 130, max: 520, about: 'Tiny bubbles fizzing up off the grime.' },
    bubbleSize: { default: 0.095, min: 0.06, max: 0.13, about: 'Radius of the largest tiny bubble in units.' },
    spread: { default: 1.05, min: 0.8, max: 1.4, about: 'Radius of the grimy patch the bubbles work on.' },
    rise: { default: 1.45, min: 0.85, max: 2.0, about: 'Height the rising bubbles climb before they pop.' },
    clods: { default: 24, min: 12, max: 40, about: 'Lumps of grime crusting the dirty surface.' },
    flecks: { default: 120, min: 50, max: 220, about: 'Flakes of grime lifted off the surface.' },
    lift: { default: 1.2, min: 0.7, max: 1.75, about: 'Height the lifted grime flakes climb.' },
    froth: { default: 0.6, min: 0.25, max: 1, about: 'Thickness of the frothy suds rim and of the bubbles resting on the surface.' },
  },
  variants: {
    gentleSoak: {
      about: 'A slow, quiet soak: a few tiny bubbles drift up and only a thin scatter of grime lifts.',
      speed: 0.75,
      colors: ['#5fd0ff', '#1e5fa8', '#c8f4ff', '#ffffff'],
      params: { count: 140, bubbleSize: 0.07, spread: 0.95, rise: 1.0, clods: 14, flecks: 55, lift: 0.8, froth: 0.3 },
    },
    scrubFizz: {
      about: 'A vigorous fizz: a dense, tall storm of bubbles strips a broad patch in seconds.',
      speed: 1.25,
      colors: ['#ffd35c', '#e0661f', '#fff2b8', '#ffffff'],
      params: { count: 500, bubbleSize: 0.125, spread: 1.4, rise: 2.0, clods: 38, flecks: 210, lift: 1.75, froth: 0.95 },
    },
    mintSuds: {
      about: 'A cool mint-coloured lather with a thick froth rim and medium bubbles.',
      colors: ['#7ef0d0', '#1f7a6a', '#d8fff4', '#ffffff'],
      params: { count: 330, bubbleSize: 0.11, spread: 1.2, rise: 1.55, flecks: 110, lift: 1.3, froth: 0.95 },
    },
    miniBubbles: {
      about: 'A dense swarm of very tiny bubbles that cleans a narrow, shallow patch.',
      params: { count: 510, bubbleSize: 0.06, spread: 1.15, rise: 1.2, froth: 0.85 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
