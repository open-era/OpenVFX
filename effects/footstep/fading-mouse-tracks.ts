import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import { mouseStrawPrints, strawLitter } from '../../shapes/straw-mouse-tracks.ts';

const DURATION = 2.8;
const RUN_START = 0.06;

// A small mouse scurries across a loose bed of straw: paired paw prints press into the mat as it passes, the straw in
// its trail flattens and parts, then springs back upright and closes over the fading prints while chaff and dust settle.
export default defineEffect({
  id: 'footstep.fading-mouse-tracks',
  title: 'Fading mouse tracks in straw',
  category: 'footstep',
  use: 'Play on a straw-covered floor when a small mouse scurries across and leaves tiny paw tracks that fade as the crushed straw springs back.',
  find: {
    en: ['fading mouse tracks through straw', 'mouse paw prints in straw', 'tiny mouse tracks fading away', 'straw settling over mouse footprints', 'small paw prints pressed in straw'],
    zh: ['稻草上渐渐消失的老鼠足迹', '穿过稻草的老鼠脚印', '草堆里渐隐的鼠迹', '稻草压出的小爪印', '稻草回弹盖住老鼠脚印'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.2,
  kind: 'trace',
  objects: ['straw'],
  elemental: true,
  params: {
    steps: { default: 6, min: 4, max: 9, about: 'Number of paired paw-print stations along the trail.' },
    trail: { default: 2.6, min: 1.8, max: 4, about: 'Length of the trail the mouse leaves across the straw.' },
    weave: { default: 0.45, min: 0.2, max: 0.85, about: 'How far the trail wanders to each side of its centre, in game units.' },
    printSize: { default: 1, min: 0.75, max: 1.3, about: 'Size of each paired paw print.' },
    spread: { default: 0.28, min: 0.16, max: 0.4, about: 'How far apart the left and right print of a station sit.' },
    strawSize: { default: 1, min: 0.75, max: 1.35, about: 'Size of the straw stalks in the mat.' },
    walk: { default: 1, min: 0.75, max: 1.15, about: 'Seconds the mouse takes from the first print to the last.' },
    linger: { default: 0.5, min: 0.25, max: 0.6, about: 'Seconds each print and flattened stalk holds before it starts to recover.' },
    spring: { default: 0.78, min: 0.5, max: 0.85, about: 'Seconds the straw takes to spring back and the print to fade.' },
    chaff: { default: 7, min: 2, max: 12, about: 'Straw flecks kicked up at each paw plant.' },
    puffs: { default: 4, min: 1, max: 8, about: 'Little puffs of crushed straw dust lifted at each plant.' },
    motes: { default: 26, min: 8, max: 44, about: 'Chaff and dust motes drifting over the straw.' },
  },
  variants: {
    dryField: {
      about: 'A slow hop through brittle golden straw leaves broad prints that linger a long while.',
      colors: ['#f0c06a', '#9a6b2e', '#fff0b8', '#fffce8'],
      params: { steps: 5, trail: 2.9, weave: 0.62, printSize: 1.18, spread: 0.34, strawSize: 1.2, walk: 1.12, linger: 0.58, spring: 0.82, chaff: 9, puffs: 5, motes: 34 },
    },
    quickScurry: {
      about: 'A frantic dash leaves many close-set small prints that the straw closes over almost at once.',
      speed: 1.15,
      params: { steps: 9, trail: 2.4, weave: 0.34, printSize: 0.82, spread: 0.2, strawSize: 0.85, walk: 0.78, linger: 0.28, spring: 0.52, chaff: 10, puffs: 4, motes: 30 },
    },
    deepBed: {
      about: 'A thick bed of long straw closes slowly over a single wide crossing, with little loose chaff.',
      colors: ['#e8b25c', '#7d5222', '#ffe28a', '#fff8dc'],
      params: { steps: 6, trail: 3.0, weave: 0.5, printSize: 1.1, spread: 0.32, strawSize: 1.3, walk: 1.08, linger: 0.55, spring: 0.84, chaff: 4, puffs: 3, motes: 18 },
    },
    dustedStraw: {
      about: 'A dusty scurry kicks up a cloud of chaff and motes from pale straw over tiny hurried prints.',
      colors: ['#e6d7a8', '#8a7a4e', '#fff6cc', '#ffffff'],
      params: { steps: 8, trail: 2.7, weave: 0.58, printSize: 0.86, spread: 0.2, strawSize: 0.95, walk: 0.9, linger: 0.35, spring: 0.62, chaff: 12, puffs: 8, motes: 44 },
    },
  },
  build(fx) {
    const { steps, trail, weave, printSize, spread, strawSize, walk, linger, spring, chaff, puffs, motes } = fx.p as Record<
      'steps' | 'trail' | 'weave' | 'printSize' | 'spread' | 'strawSize' | 'walk' | 'linger' | 'spring' | 'chaff' | 'puffs' | 'motes',
      number
    >;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(2, Math.round(steps));
    const len = Math.max(0.8, trail);
    const halfL = len / 2;
    const phase = fx.rand.range(0, TAU);
    const printBase = 0.25 * printSize * k;
    const cell = 0.34 * strawSize * k;
    const corridor = spread + 0.16;
    const finish = RUN_START + walk + linger + spring;
    const fadeStart = Math.max(0.5, Math.min(finish - 0.05, DURATION - 0.5)) / DURATION;

    // Quad margins: the prints' footprint plus a little loose straw around it.
    const halfWp = halfL + spread + 0.4;
    const halfHp = weave + spread + 0.38;
    const halfWs = halfWp + 0.24;
    const halfHs = halfHp + 0.24;
    // The last sliver collapses the empty quad so nothing lingers in the final frame.
    const tail = (u: number) => clamp01((1 - u) / 0.03);

    // Stations along the same meander the ground shapes draw.
    const stations: { x: number; y: number; heading: number; birth: number }[] = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const y0 = weave * Math.sin(phase + t * 3.6);
      const slope = (weave * 3.6 * Math.cos(phase + t * 3.6)) / len;
      stations.push({ x: -halfL + len * t, y: y0, heading: Math.atan2(slope, 1), birth: RUN_START + walk * t });
    }

    // ---- the straw mat, drawn first so the pressed prints sit over it; the corridor flattens and springs back over time.
    fx.shape(strawLitter, {
      name: 'straw', space: 'ground', dur: DURATION, pos: [0, 0],
      size: [u => halfWs * (0.9 + 0.1 * Math.min(1, u * 14)) * tail(u), u => halfHs * (0.9 + 0.1 * Math.min(1, u * 14)) * tail(u)],
      alpha: keys([0, 0], [0.03, 1], [fadeStart, 1], [1, 0]),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04,
      p: { trail: len, weave, phase, cell, walk, linger, spring, runStart: RUN_START, corridor },
    });

    // ---- the trail of paired mouse paw prints in the straw, timed to the run along the same meander.
    fx.shape(mouseStrawPrints, {
      name: 'prints', space: 'ground', dur: DURATION, pos: [0, 0],
      size: [u => halfWp * tail(u), u => halfHp * tail(u)],
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0.06,
      p: { steps: n, trail: len, weave, phase, printSize: printBase, spread, walk, linger, spring, dur: DURATION, runStart: RUN_START, sunX: 0.6, sunY: 0.8 },
    });

    // ---- straw flecks and crushed dust kicked up at each paw plant, lifted above the floor and falling back.
    for (const s of stations) {
      fx.field({
        name: 'chaff', space: 'ground', sprite: 'shard', at: s.birth + 0.02, emit: 0.05,
        count: Math.max(1, Math.round(chaff * fx.intensity)),
        life: [0.28, 0.58],
        from3d: { shape: 'box', w: 0.12, h: spread * 2 + 0.12, d: 0.03, at: [s.x, s.y, 0.04] },
        dir: s.heading + Math.PI, spread: 5.2, tilt: 0.78,
        speed: [0.5 * k, 1.7 * k], drag: 2.8, dragZ: 1.6, gravityZ: -3.8,
        size: [0.026 * k, 0.06 * k], aspect: [1.8, 3.2], spin: [-12, 12],
        sizeOver: u => 1 - u * u,
        color: ['accent', 'core', 'primary'], glow: 0.16,
      });
      fx.field({
        name: 'puffs', space: 'ground', sprite: 'puff', at: s.birth + 0.015, emit: 0.05,
        count: Math.max(1, Math.round(puffs * fx.intensity)),
        life: [0.34, 0.68],
        from3d: { shape: 'sphere', at: [s.x, s.y, 0.05], r: 0.08 * k },
        dir: s.heading + Math.PI, spread: 5.4, tilt: 0.95,
        speed: [0.16 * k, 0.46 * k], drag: 2.4, dragZ: 1.5, gravityZ: -0.26,
        size: [0.055 * k, 0.125 * k],
        sizeOver: keys([0, 0.45], [0.3, 1], [0.68, 0.85], [1, 0]),
        alpha: 0.75, alphaOver: fade(0.1, 0.32),
        color: ['primary', 'secondary', 'accent'], glow: 0.1,
      });
      fx.sound('step', { at: s.birth + 0.01, pitch: 1.72 + (Math.round(s.x * 100) % 2) * 0.1, volume: 0.05 });
    }

    // ---- chaff and fine dust hanging in the air over the straw patch, drifting and settling while the trail closes.
    fx.field({
      name: 'motes', space: 'ground', sprite: 'mote', at: 0.08, emit: 1.35,
      count: Math.max(1, Math.round(motes * fx.intensity)),
      life: [0.5, 0.95],
      from3d: { shape: 'box', w: len * 0.95, h: (weave + 0.45) * 2, d: 0.55, at: [0, 0, 0.34] },
      dir: 0, spread: 6.28, tilt: 0.9,
      speed: [0.04, 0.22], drag: 1, dragZ: 0.8, gravityZ: -0.28,
      flow: { strength: 0.12, z: 0.1, scale: 0.5, scroll: 0.7 },
      size: [0.026 * k, 0.06 * k],
      sizeOver: keys([0, 0.5], [0.3, 1], [1, 0.35]),
      alpha: 1, alphaOver: fade(0.12, 0.26),
      color: ['accent', 'primary', 'secondary'], glow: 0.45,
    });
  },
});
