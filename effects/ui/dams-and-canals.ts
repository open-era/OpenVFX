import { bump, defineEffect, keys } from '../../core/index.ts';
import { damApron, damCurtains, damGates } from '../../shapes/ui-dams.ts';

/** Seconds of play. The gates lift one after another, hold, close one after another, and the last water lands before the end. */
const DURATION = 2.4;
/** Half-size of the picture in units: the dam's face is 8.4 wide and 4.8 high, and the shapes' uv spans it. */
const W = 4.2;
const H = 2.4;
/** Where the sill and the foot of the apron sit, in units (the shapes' YS and YB times H). */
const SILL = 0.18 * H;
const FOOT = -0.93 * H;

export default defineEffect({
  id: 'ui.dams-and-canals',
  title: 'Gate fan',
  category: 'ui',
  use: 'A release or unlock moment on a dam, canal or reservoir panel: sluice gates lifting in turn and the water pouring down into one white apron. Play it centred on the dam face; it ends by itself.',
  find: {
    en: ['dam', 'gate fan', 'spillway', 'sluice', 'floodgate', 'waterfall', 'water release', 'canal lock', 'reservoir', 'overflow'],
    zh: ['水坝', '泄洪', '闸门', '溢洪道', '瀑布', '水闸', '放水'],
  },
  events: ['ui.ready', 'level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 4.3,
  elemental: true,
  params: {
    gates: { default: 5, min: 3, max: 7, about: 'How many gates stand along the dam. Rounded to a whole number.' },
    opening: { default: 0.85, min: 0.3, max: 1, about: 'How far each gate lifts, which also sets how thick the sheet of water is: 0.3 a thin trickle, 1 a full torrent.' },
    jetAngle: { default: 0.5, min: 0, max: 1, about: 'How far the falling sheets lean outward and widen: 0 drops them straight down, 1 fans them wide until they run together.' },
    stagger: { default: 0.5, min: 0.1, max: 1, about: 'How far apart the gates start, as a share of the play: 0.1 nearly together, 1 a slow ripple from one end to the other.' },
    streaks: { default: 1, min: 0.4, max: 2.2, about: 'How many white streaks run down each sheet: few is glassy water, many is churned white.' },
    flow: { default: 1, min: 0.5, max: 2, about: 'How fast the streaks run down the sheets and the foam boils.' },
    foam: { default: 1, min: 0.5, max: 1.6, about: 'How high the white apron stands at the foot of the dam, and the mist above it.' },
    spray: { default: 22, min: 0, max: 40, about: 'How many puffs of mist leap off the apron; 0 for none.' },
    drops: { default: 18, min: 4, max: 40, about: 'How many loose drops fall out of the sheets.' },
  },
  variants: {
    torrent: {
      about: 'A flood release: seven gates wide open, thick fanned sheets and a tall roaring apron.',
      params: { gates: 7, opening: 1, jetAngle: 0.9, foam: 1.5, spray: 38, drops: 32, flow: 1.5 },
      shake: 2,
    },
    trickle: {
      about: 'A gentle seep: three gates barely open, thin straight sheets and a low apron.',
      params: { gates: 3, opening: 0.35, jetAngle: 0.1, foam: 0.6, spray: 4, drops: 6, streaks: 0.6 },
      speed: 0.8,
    },
    toxic: {
      about: 'A chemical discharge: green sheets with bright yellow bubbles in a thick, slow apron.',
      colors: { primary: '#3fb515', secondary: '#1f6a14', accent: '#f2ff4d', core: '#e8ffc4' },
      params: { flow: 0.6, foam: 1.3, streaks: 1.5 },
    },
    glacier: {
      about: 'Meltwater off a glacier: icy blue sheets with pale streaks, fast and tight, with a fine mist.',
      colors: ['#7fd6ff', '#2e6fc9', '#d9f6ff', '#ffffff'],
      params: { jetAngle: 0.25, flow: 1.7, streaks: 1.8, spray: 30, drops: 10 },
    },
    slow: {
      about: 'A slow ceremonial release: the gates lift in a long ripple and the water falls at half speed.',
      speed: 0.6,
      params: { stagger: 1, jetAngle: 0.8, flow: 0.6 },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const sheetShape = {
      n: Math.round(fx.p.gates), open: fx.p.opening, stag: fx.p.stagger, fan: fx.p.jetAngle, flow: fx.p.flow,
    };
    // Every shape fills the same picture, in a quad of W by H units: water first, then the apron over its foot, then the
    // dam over the top of the water.
    const frame = [W, H] as const;
    // The picture comes and goes over a few frames (a flat theme shrinks it, a soft one fades it); by then the gates are
    // shut and the last water has landed.
    const present = keys([0, 0], [0.03, 1], [0.97, 1], [1, 0]);

    fx.shape(damCurtains, {
      name: 'curtains', pos: [0, 0, -0.04], facing: 'upright', size: frame, color: 'primary', color2: 'core', color3: 'accent', glow: 0.5, alpha: present,
      p: { ...sheetShape, streak: fx.p.streaks, width: 1 },
    });
    fx.shape(damApron, {
      name: 'apron', pos: [0, 0, 0.08], facing: 'upright', size: frame, color: 'primary', color2: 'core', color3: 'accent', glow: 0.4, alpha: present,
      p: { ...sheetShape, foam: fx.p.foam, width: 1 },
    });
    fx.shape(damGates, {
      name: 'gates', pos: [0, 0, 0.03], facing: 'upright', size: frame, color: 'secondary', color2: 'accent', glow: 0.6, alpha: keys([0, 0], [0.03, 1], [0.92, 1], [1, 0]),
      p: { n: sheetShape.n, open: sheetShape.open, stag: sheetShape.stag },
    });

    // Loose drops thrown off the sheets, falling through the game's gravity and fanned in depth.
    fx.sprites({
      name: 'drops', sprite: 'mote', at: 0.25, count: fx.p.drops * n, emit: 1.1, life: [0.5, 0.8],
      from: { shape: 'box', w: 0.62 * W, h: 0.5, at: [0, SILL - 0.1] }, dir: -Math.PI / 2, spread: 0.5, speed: [0.3, 1.1], gravity: 9,
      depthOffset: (p) => 0.06 + (p.r[3] - 0.5) * 0.9 * Math.min(1, p.u * 2),
      size: [0.05, 0.09], sizeOver: keys([0, 1], [0.8, 0.9], [1, 0]), color: ['core', 'primary', 'accent'], glow: 0.8,
    });
    // Mist leaping off the apron where the water lands: it climbs, spreads in depth and hangs, then falls back.
    const apronTop = FOOT + 0.34 * H * fx.p.foam;
    fx.sprites({
      name: 'spray', sprite: 'puff', at: 0.4, count: fx.p.spray * n, emit: 1, life: [0.45, 0.7],
      from: { shape: 'line', from: [-0.64 * W, apronTop], to: [0.64 * W, apronTop] }, dir: Math.PI / 2, spread: 1, speed: [1, 2.6], gravity: 3.5, drag: 0.8,
      depthOffset: (p) => 0.14 + (p.r[3] - 0.25) * 1.45 * Math.min(1, p.u * 1.6),
      size: [0.18, 0.34], sizeOver: keys([0, 0.5], [0.4, 1.15], [0.85, 0.8], [1, 0]), rot: [0, 6.28], color: ['core', 'accent', 'primary', 'core'],
      alphaOver: bump(0.25), alpha: 0.85, glow: 0.4,
    });

    fx.light({ name: 'light', pos: [0, -1.2], color: 'primary', radius: 6, intensity: keys([0, 0], [0.25, 0.9], [0.8, 0.9], [1, 0]) });
    fx.feel({ at: 0.5, shake: 0.08 });
    fx.sound('whoosh', { at: 0.1, volume: 0.7 });
    fx.sound('rain', { at: 0.45, volume: 0.5, pitch: 0.8 });
  },
});
