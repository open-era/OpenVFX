import { bump, defineEffect, fade, keys } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { iceStair, iceStairRings } from '../../shapes/ice-stair.ts';
import { solidRing } from '../../shapes/solid.ts';

const UP = Math.PI / 2;
/** Seconds the whole play takes: 4 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon). */
const DURATION = 4;
/** The share of the play each tread takes to form from light, and the pause before the stair starts to leave. */
const FORM = 0.15;
const HOLD = 0.1;
/** The stair leaves from the top down over SWEEP of the play, each tread taking LEAVE. */
const SWEEP = 0.1;
const LEAVE = 0.08;
/** How long a tread's ring spreads, as a share of the play. */
const RING = 0.12;
/** Clear space above and below the treads inside their quad, in units, so no light is cut off by its edge. */
const MAR = 0.15;

export default defineEffect({
  id: 'ice.ice-kingdoms',
  title: 'Stair of light',
  category: 'ice',
  kind: 'growth',
  objects: [],
  use: 'A frozen palace opens a way up: a spiral stair grows out of pale light in a courtyard and each tread rings as it locks. Place it at the foot of the stair, on the ground, when a route opens.',
  find: {
    en: ['ice stair', 'spiral staircase', 'stairs of light', 'frozen palace', 'ice castle', 'winter stairs', 'crystal staircase', 'build stairs', 'light bridge', 'ice tower'],
    zh: ['冰梯', '螺旋楼梯', '光之阶梯', '冰宫', '冰雪城堡', '水晶阶梯'],
  },
  events: ['checkpoint', 'level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 3.2,
  // The foot is at the origin and the stair climbs from it, so the square that holds it all is centred on its middle.
  center: [0, 1.5],
  // A 6 unit stair of 1.8 unit radius reaches 6 up and 1.8 out (the shafts and the frost add a little more).
  extentMax: 5.2,
  elemental: true,
  source: 'ice-kingdoms/stair-grown-from-light',
  params: {
    steps: { default: 12, min: 6, max: 20, about: 'Treads in the stair. Rounded to a whole number.' },
    height: { default: 3.6, min: 2, max: 6, about: 'Height of the stair in units; a character is about 1 unit tall.' },
    radius: { default: 1.1, min: 0.7, max: 1.8, about: 'How far the treads reach out from the middle of the stair, in units.' },
    turns: { default: 1.25, min: 0.5, max: 2.5, about: 'Turns the stair makes from the foot to the top; 0.5 is half a turn.' },
    rise: { default: 1.4, min: 0.7, max: 2, about: 'Seconds the stair takes to grow, first tread to last; it holds, then leaves, in the rest of the play.' },
    thick: { default: 0.62, min: 0.35, max: 0.8, about: 'How thick each tread is, as a share of the height of one step.' },
    shafts: { default: 18, min: 0, max: 40, about: 'Shafts of light that stream up as the stair grows; 0 for none.' },
    chime: { default: 1, min: 0, max: 1.6, about: 'Size of the ring each tread gives as it locks, as a share of the usual size; 0 for no rings.' },
    frost: { default: 14, min: 0, max: 40, about: 'Specks of frost that drift down once the stair has locked; 0 for none.' },
  },
  variants: {
    palace: {
      about: 'A palace stair: tall and wide, a gentle half-turn of many treads in cold white and blue.',
      colors: ['#bfe6ff', '#6aa8ff', '#ffffff'], params: { steps: 18, height: 5, radius: 1.5, turns: 0.8, thick: 0.45 },
    },
    tower: {
      about: 'A tight watchtower stair: narrow treads wound three times round a tall stem, with few shafts.',
      params: { steps: 20, height: 5.5, radius: 0.8, turns: 2.5, thick: 0.75, shafts: 6 },
    },
    aurora: {
      about: 'A northern-lights stair: green and violet light, a quick growth and heavy frost.',
      colors: ['#5dffb0', '#9b6bff', '#e8fff4'], params: { rise: 0.8, frost: 36, shafts: 32, chime: 1.4 },
    },
    stub: {
      about: 'A short step-stool of a stair: a few broad treads with no shafts and no frost.',
      scale: 0.8, params: { steps: 6, height: 2, radius: 1.4, turns: 0.5, thick: 0.8, shafts: 0, frost: 0 },
    },
    quiet: {
      about: 'A hushed stair: slow to grow, with no rings and no frost, only the treads and the light.',
      params: { rise: 2, chime: 0, frost: 0, shafts: 10 },
    },
    puddle: {
      about: 'A flooded causeway: a low, broad stair of shallow watery treads that spreads in wide ripples as each step locks.',
      colors: ['#3ec8e8', '#0d5f86', '#f4ffff'],
      params: { steps: 9, height: 2.4, radius: 1.8, turns: 0.5, rise: 1.4, thick: 0.42, shafts: 0, chime: 1.6, frost: 0 },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const steps = Math.round(fx.p.steps);
    const H = fx.p.height;
    const R = fx.p.radius;
    const rh = H / steps;
    const grow = Math.min(0.5, fx.p.rise / DURATION);
    const exit = grow + FORM + HOLD;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    // The treads and their rings are whole-play layers: they end by shrinking tread by tread inside the shader, and the
    // alpha only closes the quad after that, when nothing is left in it.
    const kept = keys([0, 1], [0.95, 1], [1, 0]);
    const tread = { steps, rise: rh, mar: MAR, turn: (fx.p.turns * 2 * Math.PI) / steps, rad: R, grow, dt: FORM, exit, sweep: SWEEP, de: LEAVE };
    const reach = R + 0.55;

    // The courtyard: the ring of light on the flagstones draws in to the foot of the stair as it grows, then rests.
    if (flat) {
      fx.shape(solidRing, {
        name: 'courtyard', space: 'ground', dur: DURATION, size: 1.5 * R + 0.6, color: 'accent', color2: 'core', color3: 'secondary', glow: 0,
        p: {
          radius: keys([0, 0.7], [grow, 0.45], [exit, 0.45], [exit + SWEEP + LEAVE, 0.8]),
          width: keys([0, 0], [0.03, 0.06 * chunk], [exit, 0.06 * chunk], [exit + 0.06, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'courtyard', space: 'ground', dur: DURATION, size: 1.5 * R + 0.6, color: 'accent', color2: 'core', color3: 'secondary', glow: 0.8,
        alpha: keys([0, 0], [0.03, 0.7], [exit, 0.55], [exit + SWEEP + LEAVE, 0], [1, 0]),
        p: { radius: keys([0, 0.7], [grow, 0.45], [exit, 0.45], [exit + SWEEP + LEAVE, 0.8]), width: 0.05, bloom: 0.8 },
      });
      fx.shape(glow, {
        name: 'courtyard', space: 'ground', dur: DURATION, size: 1.1 * R + 0.4, color: 'secondary', color2: 'primary', glow: 1,
        alpha: keys([0, 0], [grow, 0.5], [exit, 0.4], [exit + SWEEP + LEAVE, 0], [1, 0]), p: { power: 1.5 },
      });
    }

    // The stair itself and the ring each tread gives.
    fx.shape(iceStair, {
      name: 'stair', dur: DURATION, pos: [0, H / 2], size: [reach, H / 2 + MAR], color: 'primary', color2: 'core', color3: 'secondary',
      alpha: kept, p: { ...tread, thick: Math.min(0.85, fx.p.thick * Math.min(1.3, chunk)) },
    });
    fx.shape(iceStairRings, {
      name: 'rings', dur: DURATION, pos: [0, H / 2], size: [reach + 0.5 * fx.p.chime + 0.3, H / 2 + MAR], color: 'accent', color2: 'core',
      alpha: kept, p: { ...tread, ringd: RING, rr: Math.max(0.01, 0.8 * fx.p.chime * Math.max(0.6, R)) },
    });

    // Shafts of light stream up across the courtyard while the stair grows, and are gone as it hardens.
    fx.sprites({
      name: 'shafts', sprite: 'spark', count: fx.p.shafts * n, emit: grow * DURATION + 0.3, life: [0.6, 1],
      from: { shape: 'box', w: 2 * R + 0.8, h: 0.3 }, dir: UP, spread: 0.1, speed: [H, H * 1.7], drag: 1.2,
      size: pix ? [0.06, 0.09] : [0.05, 0.09], aspect: pix ? [1, 1] : [5, 11], sizeOver: keys([0, 0.4], [0.25, 1], [1, 0]),
      alphaOver: pix ? undefined : fade(0.2, 0.5), color: ['accent', 'core', 'primary'], glow: 1,
    });

    // Frost glitter drifts down off the stair once it stands. Light, so wind and a game's gravity carry it.
    fx.sprites({
      name: 'frost', sprite: 'mote', count: fx.p.frost * n, at: grow * DURATION, emit: 1, life: [1, 1.6],
      from: { shape: 'box', w: 2 * R, h: H * 0.8, at: [0, H * 0.5] }, speed: [0, 0.2], gravity: 0.35, drag: 0.8, wobble: { amp: 0.1, freq: 1 },
      size: [0.05, 0.09], sizeOver: pix ? keys([0, 1], [0.7, 1], [1, 0]) : bump(0.3), alphaOver: pix ? undefined : fade(0.15, 0.5),
      color: ['accent', 'core', 'primary'], glow: 1,
    });

    fx.light({ name: 'light', pos: [0, H * 0.5], color: 'primary', radius: H + R, intensity: keys([0, 0], [grow, 0.9], [exit, 0.7], [exit + SWEEP + LEAVE, 0]) });

    // A rise of sound as it grows, and a chime as every few treads lock, climbing in pitch.
    fx.sound('rise', { volume: 0.4 });
    const every = Math.max(1, Math.ceil(steps / 6));
    for (let i = every - 1; i < steps; i += every) {
      fx.sound('sparkle', { at: (((i / Math.max(steps - 1, 1)) * grow + FORM) * DURATION), pitch: 0.9 + 0.5 * (i / steps), volume: 0.5 });
    }
  },
});
