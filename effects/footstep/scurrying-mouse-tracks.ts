import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import { mouseDustTracks, scurryingMouse } from '../../shapes/scurrying-mouse.ts';

const DURATION = 3.4;
const PAUSE = 0.3;

// The mouse's darting route across the ground: a gentle zigzag, run in quick bursts with short pauses.
const bend = (u: number, phase: number, weave: number) => weave * (0.85 * Math.sin(phase + u * 2.8) + 0.15 * Math.sin(phase * 1.7 + u * 6.2));
const slopeAt = (u: number, phase: number, weave: number, len: number) =>
  weave * (0.85 * 2.8 * Math.cos(phase + u * 2.8) + 0.15 * 6.2 * Math.cos(phase * 1.7 + u * 6.2)) / Math.max(0.2, len);
// How far along the route the mouse is at run fraction r: quick darts, each ending in a short pause.
const dartsU = (r: number, darts: number, pause: number) => {
  const q = Math.min(1, Math.max(0, r)) * darts;
  const k = Math.floor(Math.min(q, darts - 0.0001));
  const f = Math.min(1, Math.max(0, q - k));
  let f2 = Math.min(1, Math.max(0, (f - pause) / Math.max(0.05, 1 - pause)));
  f2 = f2 * f2 * (3 - 2 * f2);
  return Math.min(1, Math.max(0, (k + f2) / darts));
};
// The run fraction at which the mouse reaches route progress u.
const dartsTime = (u: number, darts: number, pause: number) => {
  const qt = Math.min(Math.min(1, Math.max(0, u)) * darts, darts - 0.0001);
  const k = Math.floor(qt);
  const f = qt - k;
  return (k + pause + f * (1 - pause)) / darts;
};
const smooth = (x: number) => x * x * (3 - 2 * x);

export default defineEffect({
  id: 'footstep.scurrying-mouse-tracks',
  title: 'Scurrying mouse dusty tracks',
  category: 'footstep',
  use: 'Play on a dusty floor to show a small mouse darting across in quick bursts, leaving a line of tiny paw prints and dust puffs behind it.',
  find: {
    en: ['scurrying mouse leaves dusty tracks', 'mouse paw prints in dust', 'scurrying mouse dust trail', 'tiny mouse footprints on floor', 'rodent tracks in dust', 'mouse darting across dusty floor'],
    zh: ['老鼠窜过留下灰尘足迹', '疾跑的老鼠脚印', '灰尘里的细小老鼠爪印', '老鼠溜过扬起尘土'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 3.3,
  kind: 'trace',
  objects: [],
  elemental: true,
  params: {
    trail: { default: 3.2, min: 2.4, max: 4.2, about: 'Length of the dusty track the mouse leaves across the floor.' },
    steps: { default: 7, min: 6, max: 12, about: 'Number of paw prints in the track.' },
    weave: { default: 0.62, min: 0.3, max: 0.95, about: 'How far the mouse darts to each side of the track centre.' },
    darts: { default: 4, min: 2, max: 7, about: 'Number of quick darts in the crossing.' },
    crossing: { default: 1.85, min: 1.3, max: 2.3, about: 'Seconds the mouse takes to scurry across.' },
    printSize: { default: 1, min: 0.72, max: 1.3, about: 'Size of each four-toed paw print.' },
    mouseSize: { default: 1, min: 0.72, max: 1.32, about: 'Size of the scurrying mouse silhouette.' },
    spread: { default: 0.17, min: 0.08, max: 0.26, about: 'How far each print sits to its side of the track centre.' },
    linger: { default: 0.65, min: 0.3, max: 1, about: 'Seconds each print holds before its dust settles away.' },
    puffs: { default: 6, min: 1, max: 10, about: 'Dust puffs kicked up at each paw plant.' },
    motes: { default: 28, min: 8, max: 48, about: 'Dust motes floating in the air over the track.' },
  },
  variants: {
    skitter: {
      about: 'A frantic mouse whips through many quick darts, scattering close-set prints and dust.',
      params: { trail: 3.0, steps: 12, weave: 0.88, darts: 7, crossing: 1.35, puffs: 7, motes: 34, linger: 0.45, spread: 0.15 },
    },
    flourTracks: {
      about: 'Pale flour-dusted prints linger bright and crisp behind a slow, calm mouse.',
      colors: ['#f4ecdc', '#4a3a2a', '#ffb84a', '#fffdf5'],
      params: { trail: 2.9, steps: 8, weave: 0.42, darts: 3, crossing: 2.0, printSize: 1.28, mouseSize: 1.05, puffs: 8, motes: 38, linger: 0.95, spread: 0.18 },
    },
    windSwept: {
      about: 'A long dusty trail blows swiftly away behind a mouse racing on a breeze.',
      colors: ['#ffd58a', '#8a5a2c', '#fff3c8', '#fffaf0'],
      wind: 2,
      params: { trail: 4.1, steps: 11, weave: 0.82, darts: 4, crossing: 2.2, printSize: 0.94, mouseSize: 0.9, puffs: 9, motes: 44, linger: 0.32, spread: 0.2 },
    },
    fieldMouse: {
      about: 'A tiny round field mouse takes one short zigzag trail with big soft prints and tall dust puffs.',
      params: { trail: 2.6, steps: 7, weave: 0.5, darts: 3, crossing: 1.5, printSize: 1.22, mouseSize: 1.3, puffs: 8, motes: 18, linger: 0.8, spread: 0.2 },
    },
  },
  build(fx) {
    const { trail, steps, weave, darts, crossing, printSize, mouseSize, spread, linger, puffs, motes } = fx.p as Record<
      'trail' | 'steps' | 'weave' | 'darts' | 'crossing' | 'printSize' | 'mouseSize' | 'spread' | 'linger' | 'puffs' | 'motes',
      number
    >;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(2, Math.round(steps));
    const dartsN = Math.max(1, Math.round(darts));
    const len = Math.max(0.8, trail);
    const halfLen = len / 2;
    const phase = fx.rand.range(0, TAU);
    const runStart = 0.08;
    const printScale = 0.2 * printSize * k;
    const halfW = halfLen + spread + 1.05 * printScale + 0.06;
    const halfH = weave + spread + 1.05 * printScale + 0.06;

    // ---- the track: a line of four-toed paw prints and a mottled dust wake on the ground, timed to the mouse's darts.
    const tail = (u: number) => Math.min(1, Math.max(0, (1 - u) / 0.02));
    fx.shape(mouseDustTracks, {
      name: 'tracks', space: 'ground', dur: DURATION, pos: [0, 0],
      size: [u => halfW * tail(u), u => halfH * tail(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
      p: {
        steps: n, length: len, weave, phase, size: printScale, spread,
        runStart, runDur: crossing, darts: dartsN, pause: PAUSE, linger, dur: DURATION, sunX: 0.6, sunY: 0.8,
      },
    });

    // ---- the scurrying mouse itself: a small running silhouette flat on the ground, darting along the same route.
    const mouseDur = Math.min(DURATION - 0.1, runStart + crossing + 0.26);
    const mouseHalf = 0.8 * mouseSize * k;
    const progressAt = (t: number) => dartsU((t - runStart) / crossing, dartsN, PAUSE);
    const posAt = (t: number): [number, number] => {
      const u = progressAt(t);
      return [-halfLen + len * u, bend(u, phase, weave)];
    };
    const rotAt = (t: number) => {
      const u = progressAt(t);
      return Math.atan2(slopeAt(u, phase, weave, len), 1);
    };
    const legAmp = (t: number) => {
      const r = Math.min(1, Math.max(0, (t - runStart) / crossing));
      const q = r * dartsN;
      const ki = Math.min(Math.floor(q), dartsN - 1);
      const f = Math.min(1, Math.max(0, q - ki));
      const f2 = Math.min(1, Math.max(0, (f - PAUSE) / (1 - PAUSE)));
      return 4 * f2 * (1 - f2);
    };
    const exitStart = Math.min(mouseDur - 0.16, runStart + crossing + 0.02);
    const mouseSizeAt = (u: number) => {
      const t = u * mouseDur;
      const a = smooth(Math.min(1, t / 0.07));
      const b = smooth(Math.min(1, Math.max(0, (mouseDur - t) / Math.max(0.08, mouseDur - exitStart))));
      return mouseHalf * a * b;
    };
    fx.shape(scurryingMouse, {
      name: 'mouse', space: 'ground', dur: mouseDur, at: 0,
      pos: u => posAt(u * mouseDur),
      rot: u => rotAt(u * mouseDur),
      size: mouseSizeAt,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
      p: { stride: u => 0.05 + 1 * legAmp(u * mouseDur), gait: 24, wag: 10, tail: 1, ear: 1 },
    });

    // ---- dust puffs and grit kicked up at each paw plant, lifted above the floor in quick 3D clouds.
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x0 = -halfLen + len * t;
      const y0 = bend(t, phase, weave);
      const heading = Math.atan2(slopeAt(t, phase, weave, len), 1);
      const side = i % 2 === 0 ? 1 : -1;
      const cx = x0 - Math.sin(heading) * side * spread;
      const cy = y0 + Math.cos(heading) * side * spread;
      const birth = runStart + crossing * dartsTime(t, dartsN, PAUSE);
      fx.field({
        name: 'puffs', space: 'ground', sprite: 'puff', at: birth + 0.015, emit: 0.05,
        count: Math.max(1, Math.round(puffs * fx.intensity)),
        life: [0.42, 0.82],
        from3d: { shape: 'sphere', at: [cx, cy, 0.04], r: 0.05 * k },
        dir: heading + Math.PI, spread: 5.6, tilt: 1.0,
        speed: [0.18 * k, 0.55 * k], drag: 2.6, dragZ: 1.8, gravityZ: -0.32,
        size: [0.055 * k, 0.13 * k],
        sizeOver: keys([0, 0.45], [0.3, 1], [0.65, 0.85], [1, 0]),
        alpha: 0.85, alphaOver: fade(0.1, 0.3),
        color: ['primary', 'accent', 'secondary'], glow: 0.35,
      });
      fx.field({
        name: 'grains', space: 'ground', sprite: 'mote', at: birth + 0.01, emit: 0.04,
        count: Math.max(1, Math.round(puffs * 0.9 * fx.intensity)),
        life: [0.22, 0.46],
        from3d: { shape: 'sphere', at: [cx, cy, 0.035], r: 0.04 * k },
        dir: heading + Math.PI, spread: 5.2, tilt: 0.7,
        speed: [0.8 * k, 2.2 * k], drag: 2.2, dragZ: 1.4, gravityZ: -2.6,
        size: [0.024 * k, 0.052 * k],
        sizeOver: u => 1 - u * u,
        color: ['accent', 'core', 'primary'], glow: 0.35,
      });
      fx.sound('step', { at: birth + 0.01, pitch: 1.55 + (i % 2) * 0.12, volume: 0.06 });
    }

    // ---- fine dust motes hanging in a volume above the whole track, drifting and settling over the prints.
    const moteLife = Math.min(1.1, Math.max(0.35, DURATION - 0.15 - (runStart + crossing)));
    fx.field({
      name: 'motes', space: 'ground', sprite: 'mote', at: runStart, emit: crossing,
      count: Math.max(1, Math.round(motes * fx.intensity)),
      life: [moteLife * 0.5, moteLife],
      from3d: { shape: 'box', w: len * 0.9, h: weave * 2 + 0.3, d: 0.65, at: [0, 0, 0.4] },
      dir: 0, spread: 6.28, tilt: 0.9,
      speed: [0.05, 0.25], drag: 1.1, dragZ: 0.9, gravityZ: -0.35,
      flow: { strength: 0.14, z: 0.12, scale: 0.55, scroll: 0.7 },
      size: [0.03 * k, 0.075 * k],
      sizeOver: keys([0, 0.5], [0.35, 1], [1, 0.3]),
      alpha: 1, alphaOver: fade(0.12, 0.28),
      color: ['accent', 'primary', 'secondary'], glow: 0.5,
    });
  },
});
