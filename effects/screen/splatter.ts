import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { splatterBlots, splatterDrips, splatterDroplets, splatterGloss } from '../../shapes/screen-splatter.ts';

type Param = 'count' | 'size' | 'edge' | 'ragged' | 'droplets' | 'drip' | 'slide' | 'stagger';

const DUR = 2;
const HOLD = 0.5;
const EXTENT = 4;
/** Half-height in effect units at the preview framing (extent with 8% margin), used to scale splats with play scale. */
const UNITS = EXTENT * 1.08;

/**
 * Shared builder for normal and reduced-motion plays. `calm` removes the snappy impact pop, lands all splats gently at
 * once and keeps them nearly still so reduced-motion players still get clear feedback without sudden flashes.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const count = Math.round(fx.p.count);
  const droplets = Math.round(fx.p.droplets);
  const drip = fx.p.drip;
  const k = 0.72 + 0.28 * Math.sqrt(fx.intensity);
  const size = fx.p.size * k;
  const stagger = calm ? 0 : fx.p.stagger;
  const grav = fx.look.gravity;
  const wind = Math.max(-0.5, Math.min(0.5, fx.look.wind * 0.03));
  const scatter = fx.rand.next();
  const base = {
    count,
    size,
    edge: fx.p.edge,
    slide: fx.p.slide,
    stagger,
    hold: HOLD,
    dur: DUR,
    grav,
    wind,
    calm: calm ? 1 : 0,
    units: UNITS,
    scatter,
  };

  // Hold solid through the landing and 0.5 s stick phase, then fade cleanly to zero before the last stepped frame.
  const mainAlpha = calm
    ? keys([0, 0], [0.14, 0.92], [0.52, 0.92], [0.93, 0], [1, 0])
    : keys([0, 1], [0.52, 1], [0.93, 0], [1, 0]);
  const dripAlpha = calm
    ? keys([0, 0], [0.18, 0.9], [0.54, 0.9], [0.93, 0], [1, 0])
    : keys([0, 1], [0.54, 1], [0.93, 0], [1, 0]);

  // Viscous drips drawn beneath the blots so each rivulet emerges seamlessly from the lower edge with no interior seam.
  if (drip > 0) {
    fx.post(splatterDrips, {
      name: 'drips',
      dur: DUR,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: dripAlpha,
      p: { ...base, ragged: fx.p.ragged, drip },
    });
  }

  // Main ragged splat blots near the screen edges, shaded from primary to pooled secondary with wet accent rim.
  fx.post(splatterBlots, {
    name: 'blots',
    dur: DUR,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: mainAlpha,
    p: { ...base, ragged: fx.p.ragged },
  });

  // Flung satellite droplets radiating around each blot.
  if (droplets > 0) {
    fx.post(splatterDroplets, {
      name: 'droplets',
      dur: DUR,
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      alpha: mainAlpha,
      p: { ...base, droplets, ragged: fx.p.ragged },
    });
  }

  // Wet specular highlights and catchlight beads sitting on the blot domes.
  fx.post(splatterGloss, {
    name: 'gloss',
    dur: DUR,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: mainAlpha,
    p: { ...base, ragged: fx.p.ragged },
  });

  if (!calm) {
    fx.feel({ shake: 0.16, zoom: -0.02 });
  }

  fx.sound('pop', { at: 0, pitch: 0.72, volume: 0.85 });
  fx.sound('hit', { at: 0.02, pitch: 0.65, volume: 0.5 });
  if (!calm && count >= 4 && stagger > 0.01) {
    fx.sound('pop', { at: Math.min(0.28, stagger * 2), pitch: 0.9, volume: 0.5 });
  }
}

export default defineEffect({
  id: 'screen.splatter',
  title: 'Screen splatter',
  category: 'screen',
  kind: 'drops',
  objects: [],
  use: 'Mud, paint, goo or ink splashes across the camera lens when the player is hit or enters messy hazards; play anywhere as a screen overlay.',
  find: {
    en: ['screen splatter', 'splatter', 'mud splash', 'paint splat', 'goo on screen', 'ink blot', 'lens splatter', 'slime screen', 'camera splash'],
    zh: ['屏幕飞溅', '溅射', '泥浆溅屏', '颜料飞溅', '墨水遮挡', '粘液溅屏', '镜头污渍'],
  },
  events: ['player.hurt'],
  timing: 'once',
  duration: DUR,
  extent: EXTENT,
  elemental: true,
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of ragged splat blots landing near the screen edges; rounded to a whole number.' },
    size: { default: 1, min: 0.55, max: 1.55, about: 'Overall size of the splat blots, drips and surrounding droplets.' },
    edge: { default: 0.78, min: 0.48, max: 0.94, about: 'How close the splats cling to the outer screen border: lower splatters nearer the centre, higher keeps the middle open.' },
    ragged: { default: 0.75, min: 0.15, max: 1.25, about: 'How spiky and ragged the blot edges are: low gives thick round globs, high flings sharp splash fingers.' },
    droplets: { default: 5, min: 0, max: 6, about: 'Flung satellite droplets radiating around each blot; rounded to a whole number, 0 for none.' },
    drip: { default: 0.34, min: 0, max: 0.7, about: 'Length of viscous drips oozing down from each blot during the hold and slide; 0 for none.' },
    slide: { default: 0.28, min: 0, max: 0.55, about: 'How far the splats slowly slide down the glass after holding for half a second; 0 holds them in place.' },
    stagger: { default: 0.055, min: 0, max: 0.14, about: 'Seconds between each splat hitting the lens: 0 splashes all at once, higher splatters across the screen in quick succession.' },
  },
  variants: {
    mud: {
      about: 'Thick matte mud clods clinging near the outer edges with heavy rounded shapes, short drips and no wet gloss.',
      colors: ['#6b4423', '#3b2412', '#9c6f44'],
      params: { count: 4, size: 1.25, ragged: 0.38, drip: 0.14, slide: 0.08 },
      parts: { gloss: { off: true } },
    },
    slime: {
      about: 'Glossy acidic green goo with long oozing drips that slide slowly down the screen.',
      colors: ['#76e624', '#2d7a14', '#d8ff66'],
      speed: 0.85,
      params: { count: 5, size: 1.15, ragged: 0.35, drip: 0.65, slide: 0.42, droplets: 4 },
    },
    ink: {
      about: 'Dense midnight-violet squid ink blasting closer to the centre with spiky fingers and heavy spray.',
      colors: ['#32215c', '#140c29', '#7f5af0'],
      params: { count: 6, size: 1.22, edge: 0.58, ragged: 1.2, droplets: 6, drip: 0.45, stagger: 0.03 },
    },
    paint: {
      about: 'Vivid multi-colour arcade paint splashing all at once with crisp droplets and no oozing drips.',
      colors: ['#ff2e93', '#22b8ff', '#ffd633'],
      params: { count: 5, size: 1.05, ragged: 0.95, droplets: 6, drip: 0, slide: 0.06, stagger: 0 },
    },
    snow: {
      about: 'White clumps of snow and loose flecks hit the lens and stick in place without dripping.',
      colors: ['#fbfdff', '#bfcedb', '#f0f5f9'],
      params: { count: 6, size: 0.79, edge: 0.69, ragged: 0.43, droplets: 6, drip: 0, slide: 0, stagger: 0.034 },
      parts: { gloss: { off: true } },
    },
    spatter: {
      about: 'A quick, light spray of three small splatters hugging the far screen rim so gameplay stays clear.',
      speed: 1.4,
      params: { count: 3, size: 0.68, edge: 0.9, droplets: 4, drip: 0.16, slide: 0.14 },
    },
    tripleInk: {
      about: 'Three heavy dark ink blots striking the lens one after another in clearly timed separate impacts.',
      colors: ['#1a2a6c', '#070a1f', '#5b8cff'],
      speed: 0.7,
      params: { count: 3, size: 1.45, edge: 0.62, ragged: 1.05, droplets: 6, drip: 0.5, slide: 0.3, stagger: 0.14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
