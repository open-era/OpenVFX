import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Particle } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { sawDisc } from '../../shapes/tech-disc.ts';

type Param = 'radius' | 'spin' | 'teeth' | 'sparks' | 'fan' | 'throw' | 'wakeLength' | 'embers';

/** One turn of the loop: a whole number of drawings at 12 and 15 a second, and of the disc's revolutions. */
const PERIOD = 1;
const RELEASE = 1;
const TAU = Math.PI * 2;
/** Where the disc grinds: just in front of the origin, on the floor line. */
const CONTACT = 0.02;

export default defineEffect({
  id: 'tech.robot-battles',
  title: 'Grinding disc',
  category: 'tech',
  kind: 'spray',
  objects: ['disc'],
  use: 'A robot\'s spinning disc weapon grinds along the floor. Play it where the disc meets the floor, facing +x; stop it when the disc stops. Move the effect and the sparks stay behind as a wake.',
  find: {
    en: ['grinder', 'saw disc', 'spinning blade', 'sparks wake', 'robot fighter', 'arena combat', 'disc spinner', 'grinding sparks', 'circular saw'],
    zh: ['圆锯', '旋转刀盘', '火花', '机器人格斗', '擂台', '砂轮'],
  },
  events: ['slide', 'buff.attack'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  extent: 3,
  center: [-1.5, 1],
  extentMax: 7.4,
  params: {
    radius: { default: 0.7, min: 0.3, max: 1.1, about: 'Radius of the spinning disc, in units; it sits on the floor with its rim touching it.' },
    spin: { default: 5, min: 2, max: 12, about: 'Turns of the disc a second; rounded to a whole number so the loop has no jump. Fast spins smear into a ring.' },
    teeth: { default: 10, min: 4, max: 16, about: 'How many teeth stand on the rim; rounded to a whole number.' },
    sparks: { default: 110, min: 15, max: 240, about: 'Sparks thrown a second from where the disc meets the floor.' },
    fan: { default: 0.8, min: 0.3, max: 1.5, about: 'Width in radians of the fan the sparks leave in: narrow is a tight jet, wide a spray.' },
    throw: { default: 5, min: 2.5, max: 9, about: 'How fast the sparks are thrown back, in units a second: how far the fan reaches.' },
    wakeLength: { default: 3, min: 1, max: 6, about: 'Length of the bright wake along the floor behind the disc, in units.' },
    embers: { default: 14, min: 0, max: 40, about: 'Embers a second that drift and sink behind the disc; 0 for none.' },
  },
  variants: {
    forge: {
      about: 'Molten orange sparks and a long glowing wake, as from a steel disc on hot metal.',
      colors: { primary: '#ff8a1e', secondary: '#c2410c', accent: '#ffd23a', core: '#fff1c8' }, params: { wakeLength: 4.5, sparks: 100 },
    },
    plasma: {
      about: 'A blue plasma cutter: a tight, fast jet of cold sparks and a short wake.',
      colors: ['#58d6ff', '#2457ff', '#e6fbff'], params: { fan: 0.4, throw: 8, wakeLength: 1.8, spin: 9 },
    },
    heavy: {
      about: 'A huge slow disc with a wide shower of heavy sparks and a long wake.',
      scale: 1.5, speed: 0.8, params: { radius: 0.8, spin: 3, teeth: 7, sparks: 120, fan: 1.2, wakeLength: 5 },
    },
    airTrail: {
      about: 'A fast spinning silver disc leaves a faint streak of air along its trailing edge.',
      colors: { primary: '#7798aa', secondary: '#94b5c9', accent: '#def5ff', core: '#f6fcff' },
      glow: 0.28, params: { radius: 0.84, spin: 9, teeth: 14, wakeLength: 3.6, embers: 0 },
      parts: {
        sparks: { off: true }, flare: { off: true }, light: { off: true },
        wake: { size: 0.32, colors: { secondary: '#384d60', accent: '#567387', primary: '#7798aa', core: '#9cbdcb' } },
      },
    },
    dying: {
      about: 'A worn-out disc, a few weak sparks and no wake.',
      params: { spin: 2, sparks: 18, throw: 3, embers: 4 }, parts: { wake: { off: true } },
    },
    gemGrind: {
      about: 'A broad fine-grit lapidary wheel spins fast and throws jewel-bright diamond sparks, for cutting a gem into facets.',
      colors: ['#4dffd2', '#1b8f80', '#e3fff8', '#ffffff'],
      glow: 1.2,
      params: { radius: 0.95, spin: 9, teeth: 16, sparks: 160, fan: 0.8, throw: 4.6, wakeLength: 1.7, embers: 32 },
      shapes: { spark: 'diamond', mote: 'diamond' },
      parts: {
        sparks: { size: 1.5 }, embers: { size: 1.5 },
        flare: { size: 1.35, colors: { primary: '#8affe0', secondary: '#27b89a', accent: '#ffffff', core: '#ffffff' } },
      },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const R = fx.p.radius;
    const turns = Math.round(fx.p.spin);
    const L = fx.p.wakeLength;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const throwFast = fx.p.throw;
    // The disc: centre one radius above the floor so its rim touches it. A sustained disc keeps its size; it shrinks shut at
    // the stop. The quad leaves room for the teeth.
    const Q = 1.15 * R / 0.8;
    const blur = Math.min(0.7, Math.max(0, (turns - 6) / 8));
    fx.shape(sawDisc, {
      name: 'disc', pos: [0, R + CONTACT], size: Q, color: 'secondary', color2: 'accent', color3: 'core', alpha: 1, glow: 0.1,
      p: { radius: 0.8, teeth: Math.round(fx.p.teeth), depth: 0.2, holes: 5, angle: (u) => -TAU * turns * u, blur },
      close: { size: ramp(1, 0, ease.in) },
    });

    // The wake: a bright band along the floor behind the disc, hot at the disc and cooling to its tail, with a flicker that
    // repeats every period.
    const wake = (u: number): number => 0.9 + 0.1 * Math.sin(TAU * 3 * u);
    fx.ribbon({
      name: 'wake', path: (s) => [-L * (1 - s), 0.05 + 0.03 * Math.sin(s * 11)], head: 1, tail: 0,
      width: (u) => (pix ? 0.36 : soft ? 0.3 : 0.38) * wake(u), taper: (s) => s ** 0.8, color: ['secondary', 'accent', 'primary', 'core'],
      alpha: soft ? 0.85 : 1, glow: 1, segments: 24, close: { size: keys([0, 1], [0.8, 0.2], [1, 0]), alpha: keys([0, 1], [0.7, 0.4], [0.9, 0], [1, 0]) },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'wake', space: 'ground', pos: [-L / 2, 0.02], size: [L / 2 + 0.3, 0.45], color: 'primary', color2: 'secondary', glow: 1,
        alpha: (u) => 0.35 * wake(u), p: { power: 1.8 }, close: { size: ramp(1, 0, ease.in) },
      });
    }

    // Where the disc bites: a small hot flare on the floor.
    fx.shape(glow, {
      name: 'flare', pos: [CONTACT, 0.1], size: (u) => 0.45 * (1 + 0.15 * Math.sin(TAU * 6 * u)) * Math.sqrt(R / 0.7), color: 'core', color2: 'primary', glow: 1,
      alpha: 0.8, p: { power: 1.6 }, close: { size: ramp(1, 0, ease.in) },
    });

    // The fan of sparks: thrown back and up from the contact point, falling in arcs behind as the wake. They stay where they
    // are born when the effect moves, so a moving disc leaves them behind it.
    const aim = Math.PI - 0.55;
    const heat = (p: Particle): void => {
      // Sparks launched fastest are brightest; the slow ones are already cooling.
      p.size *= 0.8 + 0.4 * p.r[1];
    };
    fx.sprites({
      name: 'sparks', sprite: 'spark', rate: fx.p.sparks * n, life: [0.25, 0.55], from: { shape: 'point', at: [CONTACT, 0.06] },
      dir: aim, spread: fx.p.fan, speed: [0.45 * throwFast, throwFast], gravity: 10, drag: 0.6, size: pix ? [0.07, 0.11] : soft ? [0.055, 0.1] : [0.09, 0.14],
      aspect: pix ? [1, 1.4] : soft ? [2.5, 5] : [1.2, 2], sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]), alphaOver: pix ? undefined : fade(0, 0.35),
      color: ['core', 'primary', 'accent', 'secondary'], glow: 1, world: true, each: heat, close: { size: keys([0, 1], [0.4, 0]) },
    });
    // A few bright chips thrown up and forward over the disc.
    fx.sprites({
      name: 'sparks', sprite: 'spark', rate: 0.15 * fx.p.sparks * n, life: [0.3, 0.55], from: { shape: 'point', at: [CONTACT, 0.06] },
      dir: 1.1, spread: 0.7, speed: [0.5 * throwFast, 0.8 * throwFast], gravity: 9, drag: 0.5, size: pix ? [0.07, 0.1] : [0.05, 0.085],
      aspect: pix || !soft ? [1, 1.5] : [2, 3.5], sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]), alphaOver: pix ? undefined : fade(0, 0.35),
      color: ['core', 'accent', 'primary'], glow: 1, world: true, close: { size: keys([0, 1], [0.4, 0]) },
    });

    // Embers: slow motes that hang in the air behind the disc and sink.
    if (fx.p.embers >= 1) {
      fx.sprites({
        name: 'embers', sprite: 'mote', rate: fx.p.embers * n, life: [0.7, PERIOD], from: { shape: 'box', w: 0.5, h: 0.12, at: [-0.4, 0.12] },
        dir: Math.PI, spread: 1.4, speed: [0.3, 1.2], gravity: -0.6, drag: 1.2, size: pix ? [0.07, 0.1] : [0.05, 0.09], sizeOver: bump(0.25),
        color: ['primary', 'secondary', 'accent'], glow: 1, world: true, close: { size: keys([0, 1], [0.4, 0]) },
      });
    }

    fx.light({ name: 'light', pos: [-0.2, 0.3], color: 'primary', radius: 3.2, intensity: (u) => 1.1 + 0.25 * Math.sin(TAU * 5 * u) });
    fx.sound('slash', { volume: 0.5, loop: true });
  },
});
