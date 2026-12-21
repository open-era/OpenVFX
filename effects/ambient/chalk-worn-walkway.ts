import { clamp01, defineEffect, ease, fall, fade, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { chalkFringe, chalkWalkway } from '../../shapes/chalk-worn-walkway.ts';

type Control = 'reach' | 'width' | 'wear' | 'fray' | 'grain' | 'stroke' | 'hold' | 'dust' | 'flakes';

const DURATION = 2.8;
const UP = Math.PI / 2;
const STATIONS = [
  { at: -0.58, during: 'stroke' as const },
  { at: -0.08, during: 'stroke' as const },
  { at: 0.42, during: 'stroke' as const },
  { at: -0.26, during: 'wear' as const },
  { at: 0.3, during: 'wear' as const },
];

export default defineEffect({
  id: 'ambient.chalk-worn-walkway',
  title: 'Worn chalk walkway',
  category: 'ambient',
  use: 'Place on the ground where a scene needs a worn chalk walkway stripe laid down and wearing away, its frayed edges spilling chalk dust.',
  find: {
    en: ['worn chalk walkway', 'chalk path frayed edges', 'faded chalk footpath', 'chalk stripe on the ground', 'worn chalk path'],
    zh: ['磨损的粉笔步道', '粉笔步道毛边', '褪色粉笔小路', '地面粉笔路径'],
  },
  events: ['level.start', 'checkpoint', 'footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 3.9,
  kind: 'trace',
  objects: [],
  params: {
    reach: { default: 2, min: 1.2, max: 3, about: 'Half the walkway length from the centre out to each end.' },
    width: { default: 0.34, min: 0.16, max: 0.56, about: 'Half-width of the chalk band across the ground.' },
    wear: { default: 0.46, min: 0.05, max: 0.95, about: 'How worn through the chalk is, from 0.05 nearly whole to 0.95 heavily scuffed with gaps.' },
    fray: { default: 0.55, min: 0.15, max: 1, about: 'How ragged the edges are and how far the powder fringe spills out.' },
    grain: { default: 0.6, min: 0.15, max: 0.95, about: 'Roughness of the chalk grain on the band and on the crumbs.' },
    stroke: { default: 0.82, min: 0.45, max: 1, about: 'Seconds the chalk stroke takes to lay the walkway from one end to the other.' },
    hold: { default: 0.62, min: 0.3, max: 0.95, about: 'Seconds the worn walkway stands before it wears away.' },
    dust: { default: 250, min: 30, max: 480, about: 'Chalk dust motes lifting and drifting off the walkway.' },
    flakes: { default: 18, min: 4, max: 32, about: 'Chalk chips breaking off the frayed edges.' },
  },
  variants: {
    fresh: {
      about: 'A crisp newly laid chalk walkway with tight edges and only light wear.',
      params: { wear: 0.1, fray: 0.24, dust: 70, flakes: 6, grain: 0.42, hold: 0.52 },
      colors: ['#efe9d8', '#a7a292', '#ffffff'],
    },
    swept: {
      about: 'A heavily worn walkway with wide frayed edges, loose powder and drifting dust.',
      params: { wear: 0.92, fray: 0.96, dust: 320, flakes: 26, grain: 0.88, hold: 0.84 },
      colors: ['#d9c9a8', '#8f7f68', '#f7ecd2'],
    },
    broad: {
      about: 'A short, wide walkway laid quickly, with a thick band and wide fringe.',
      params: { reach: 1.4, width: 0.54, stroke: 0.5, fray: 0.7, dust: 190, flakes: 18 },
      colors: ['#b8e4ff', '#4f7fbf', '#f2fbff'],
    },
  },
  build(fx) {
    const { reach, width, wear, fray, grain, stroke, hold, dust, flakes } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const R = reach * k;
    const W = width * k;
    const halfX = R + 0.14;
    const halfY = W * 2.4;

    // Timing: lay the band, let the worn band stand, then wear it away from tail to head.
    const lay = Math.min(1, Math.max(0.45, stroke));
    const holdEnd = lay + Math.min(0.95, Math.max(0.3, hold));
    const fadeEnd = Math.min(DURATION - 0.22, holdEnd + 0.78);
    const fadeSpan = Math.max(0.18, fadeEnd - holdEnd);
    const shapeDur = Math.max(0.3, fadeEnd);
    const erodeAt = (t: number): number => clamp01((t - holdEnd) / fadeSpan);
    const headAt = (t: number): number => -halfX + (R + halfX) * ease.outCubic(clamp01(t / lay));
    const tailAt = (t: number): number => -R + 2 * R * ease.inOut(clamp01((t - holdEnd) / fadeSpan));
    const strokeAtX = (x: number): number => {
      const f = clamp01((x + halfX) / (R + halfX));
      return lay * (1 - Math.cbrt(Math.max(0, 1 - f)));
    };
    const fxAtX = (x: number): number => {
      // Inverse of the ease.inOut tail sweep.
      const f = clamp01((x + R) / (2 * R));
      return holdEnd + fadeSpan * (f < 0.5 ? Math.sqrt(f * 0.5) : 1 - Math.sqrt((1 - f) * 0.5));
    };

    // 1. Frayed powder fringe along both edges, drawn first so the band sits on top.
    fx.shape(chalkFringe, {
      name: 'fringe',
      space: 'ground',
      dur: shapeDur,
      size: [halfX, halfY],
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      glow: 0,
      p: {
        bw: W,
        fray,
        erode: (u) => erodeAt(u * shapeDur),
        head: (u) => headAt(u * shapeDur),
        tail: (u) => tailAt(u * shapeDur),
      },
    });

    // 2. The main chalk walkway band on the ground: laid from tail to head, worn in patches, then worn away.
    fx.shape(chalkWalkway, {
      name: 'walkway',
      space: 'ground',
      dur: shapeDur,
      size: [halfX, halfY],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: 0,
      p: {
        bw: W,
        wear,
        fray,
        grain,
        erode: (u) => erodeAt(u * shapeDur),
        head: (u) => headAt(u * shapeDur),
        tail: (u) => tailAt(u * shapeDur),
      },
    });

    // 3. Chalk dust motes lifting off the band and the frayed edges, then settling.
    fx.field({
      name: 'dust',
      space: 'ground',
      at: 0.04,
      emit: lay * 0.92,
      count: Math.max(1, Math.round(dust * fx.intensity)),
      sprite: 'mote',
      life: [0.7, 1.35],
      from3d: { shape: 'box', at: [0, 0, 0.03], w: 2 * R * 0.98, h: 2 * W * 2.4, d: 0.08 },
      tilt: 0.9,
      speed: [0.15, 0.7],
      gravity: 0.08,
      gravityZ: -0.5,
      drag: 1.5,
      dragZ: 1.4,
      size: [0.024, 0.078],
      sizeOver: fall(0.22),
      color: ['core', 'primary', 'secondary'],
      alphaOver: fade(0.1, 0.42),
      glow: 0.42,
      flow: { strength: 0.36, scale: 0.45, scroll: 0.6, z: 0.12 },
    });

    // 4. Chalk chips breaking off the frayed edges as the stroke passes and as the band wears away.
    const perStation = Math.max(1, Math.round((flakes * fx.intensity) / STATIONS.length));
    const chipR = Math.max(0.045, W * 0.24);
    for (let i = 0; i < STATIONS.length; i += 1) {
      const station = STATIONS[i]!;
      const px = station.at * R;
      const rawStart = station.during === 'stroke'
        ? Math.max(0.02, strokeAtX(px))
        : Math.min(DURATION - 0.9, fxAtX(px) + 0.02);
      const chipDur = 0.86;
      const chipStart = Math.min(DURATION - chipDur - 0.16, rawStart);
      fx.mesh({
        name: 'flakes',
        geometry: 'chunks',
        at: chipStart,
        dur: chipDur,
        count: perStation,
        pos: [px, 0, 0.035],
        radius: W * (0.9 + 0.25 * station.at),
        size: (u) => chipR * (0.6 + 0.4 * (1 - u)),
        speed: 0.36 * k,
        lift: 1.15 * k,
        gravity: 6.2,
        drag: 0.9,
        spin: 7,
        variation: 0.42,
        color: 'primary',
        color2: 'secondary',
        color3: 'core',
        rim: 0.65,
        emissive: 0.22,
        erode: keys([0, 0], [0.52, 0], [0.94, 1], [1, 1]),
        alpha: 1,
        fallback: {
          shape: disc,
          spec: {
            at: chipStart,
            dur: chipDur,
            pos: [px, 0],
            size: (u: number) => chipR * 2.1 * (0.7 + 0.3 * (1 - u)),
            color: 'primary',
            color2: 'secondary',
            alpha: keys([0, 0], [0.08, 1], [0.6, 0.85], [0.92, 0], [1, 0]),
            p: { radius: 0.7, hole: -0.1, bloom: 0 },
          },
        },
      });
    }

    // Sounds: the dry sweeping stroke and a soft crumbling hiss as it wears.
    fx.sound('sweep', { at: 0.04, pitch: 1.14, volume: 0.32 });
    fx.sound('step', { at: Math.min(lay * 0.55, 0.7), pitch: 1.3, volume: 0.18 });
    fx.sound('hiss', { at: holdEnd, pitch: 1.12, volume: 0.16 });
  },
});
