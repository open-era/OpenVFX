// Source: galaxies/density-wave-sweep
import { defineEffect, ease, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { galaxyDisk } from '../../shapes/ambient-galaxy.ts';

type Param = 'radius' | 'arms' | 'pitch' | 'spin' | 'bar' | 'width' | 'stars' | 'tail' | 'lanes' | 'crest' | 'sweeps' | 'inner';

// Six seconds, a multiple of 1/3 s: a whole number of drawings in the stepped themes, so the loop never stutters.
const PERIOD = 6;
// Seconds the galaxy takes to close after stop().
const RELEASE = 1.2;
// The disc's radius inside its quad: the rest is room for the arms' glow.
const DISC = 0.85;

/** The standing galaxy shrinks shut over the release. */
const shut = ramp(1, 0, ease.inCubic);

function galaxy(fx: Fx<Param>, calm: boolean): void {
  const R = fx.p.radius;
  const quad = R / DISC;
  const soft = fx.look.edge > 0.2;
  const spin = calm ? 0 : Math.round(fx.p.spin);
  const arms = Math.round(fx.p.arms);
  const sweeps = Math.round(fx.p.sweeps);
  const phase = fx.rand.next();
  const spiral = { radius: DISC, lane: fx.p.lanes, stars: fx.p.stars, arms, pitch: fx.p.pitch, spin, phase, bar: fx.p.bar, width: fx.p.width, sweeps, tail: fx.p.tail, inner: fx.p.inner };
  const layer = (name: string, mode: number, c0: 'primary' | 'accent' | 'secondary' | 'core', c1: 'secondary' | 'core' | 'accent', glowLevel: number, alpha: number): void => {
    fx.shape(galaxyDisk, {
      name, size: quad, color: c0, color2: c1, glow: glowLevel, alpha, p: { ...spiral, mode }, close: { size: shut },
    });
  };

  // A faint haze behind the disc, on soft themes only.
  if (soft) {
    fx.shape(glow, {
      name: 'arms', size: quad * 1.05, color: 'secondary', color2: 'primary', glow: 1, alpha: 0.28,
      p: { power: 1.8 }, close: { alpha: ramp(1, 0) },
    });
  }
  layer('arms', 0, 'primary', 'secondary', 0.75, soft ? 0.9 : 1);
  layer('lanes', 1, 'accent', 'core', 0.1, soft ? fx.p.lanes : 1);
  layer('crest', 2, 'secondary', 'core', 1, soft ? Math.min(1, fx.p.crest) : 1);
  if (fx.p.crest > 1 && soft) layer('crest', 2, 'secondary', 'core', 1, fx.p.crest - 1);
  layer('core', 3, 'core', 'accent', 0.9, 1);

  // The stars of the disc, turning with it, each twinkling.
  layer('stars', 4, 'core', 'secondary', 1, 1);
  fx.sound('rise', { volume: 0.25, loop: true });
}

export default defineEffect({
  id: 'ambient.galaxies',
  title: 'Galaxy density wave',
  category: 'ambient',
  kind: 'sky',
  objects: [],
  use: 'A slowly turning barred spiral galaxy where a bright crest of young stars slides in along each arm into dust lanes. A background piece for a star map, a menu or a space scene: play it at the middle of the galaxy.',
  find: {
    en: ['galaxy', 'spiral galaxy', 'density wave', 'milky way', 'star map', 'space background', 'barred spiral', 'nebula'],
    zh: ['星系', '螺旋星系', '密度波', '银河', '星空背景'],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.1,
  // Largest disc: the arms reach 3 units from the middle.
  extentMax: 3.2,
  elemental: true,
  params: {
    radius: { default: 1.7, min: 0.8, max: 3, about: 'Radius of the galaxy disc in units.' },
    arms: { default: 2, min: 2, max: 4, about: 'How many spiral arms: two is the grand design of a barred spiral, four is a busy one.' },
    pitch: { default: 0.32, min: 0.18, max: 0.7, about: 'How open the arms are: low winds them tight around the bar, high throws them wide.' },
    spin: { default: 1, min: -2, max: 2, about: 'Whole turns of the galaxy every six seconds: negative turns it the other way, 0 holds it still.' },
    bar: { default: 0.26, min: 0.12, max: 0.42, about: 'Length of the bar through the middle, as a share of the radius.' },
    width: { default: 1, min: 0.6, max: 1.8, about: 'How thick the arms and lanes are.' },
    stars: { default: 0.25, min: 0.08, max: 0.6, about: 'How dense the stars of the disc are, as the share of places that hold one: sparse or dense.' },
    tail: { default: 0.4, min: 0.15, max: 0.8, about: 'How far behind the crest its glow trails before it fades into the lanes, as a share of the radius.' },
    lanes: { default: 0.85, min: 0.2, max: 1, about: 'How strong the warm dust lanes are along the arms.' },
    crest: { default: 1, min: 0.4, max: 1.6, about: 'How bright the crest of young stars is: above 1 it saturates to white.' },
    sweeps: { default: 1, min: 1, max: 2, about: 'How many times the crest makes its trip in along the arm every six seconds.' },
    inner: { default: 0.3, min: 0.2, max: 0.5, about: 'Where the crest stops and fades, as a share of the radius: the dense inner ring.' },
  },
  variants: {
    blue: {
      about: 'A cold young galaxy: blue-white arms, a pale crest and faint violet lanes.',
      colors: { primary: '#5fb4ff', secondary: '#9a7bff', accent: '#c58bff', core: '#e8f4ff' }, params: { crest: 1.4, stars: 0.5 },
    },
    amber: {
      about: 'An old warm galaxy: golden arms, a pale crest and rust dust lanes.',
      colors: { primary: '#ffb24a', secondary: '#ff7a3a', accent: '#c9482b', core: '#fff0c8' }, params: { lanes: 1, crest: 0.7 },
    },
    whirl: {
      about: 'A tight fast whirl: four thin arms racing round the bar.',
      params: { arms: 4, pitch: 0.2, spin: 2, width: 0.7, sweeps: 2 },
    },
    drift: {
      about: 'A big slow open galaxy with wide arms and a sparse starfield.',
      scale: 1.3, speed: 0.6, params: { pitch: 0.6, width: 1.5, stars: 0.1 },
    },
    starMap: {
      about: 'A dense spinning star chart: two crisp thin arms packed with bright stars over a pale blue and gold field.',
      colors: { primary: '#8fd4ff', secondary: '#5f7dff', accent: '#ffd27a', core: '#ffffff' }, params: { arms: 2, pitch: 0.5, spin: 2, width: 0.7, stars: 0.6, lanes: 0.25, crest: 1, sweeps: 1 },
    },
  },
  build(fx) {
    galaxy(fx, false);
  },
  reduced(fx) {
    galaxy(fx, true);
  },
});
