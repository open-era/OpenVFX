// A draped grand piano at night: a cloth cover slides off to the right, drops and settles in a heap on the floor,
// uncovering the piano under a crescent moon and its slanting beam. Dust drifts through the moonlight and notes lift
// from the opened keyboard. Ground layers (shadow, moon pool, fallen heap) keep the scene on the floor; the drifting
// motes are emitted in 3D around the piano.
import { defineEffect, ease, keys } from '../../core/index.ts';
import {
  moonBeam, moonCrescent, moonlitPiano, moonPool, moonShadow, noteSwarm, pianoCoverCloth, pianoCoverHeap,
} from '../../shapes/moonlit-piano.ts';

type Params = 'pianoSize' | 'slipTime' | 'slide' | 'moonSize' | 'pool' | 'motes' | 'notes' | 'folds';

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export default defineEffect({
  id: 'ambient.moonlit-piano',
  title: 'Slipping cover reveals a moonlit piano',
  category: 'ambient',
  use: 'Place at the foot of a draped grand piano when a cloth cover slips off to reveal it playing under the moon.',
  find: {
    en: ['slipping cover reveals moonlit piano', 'piano cover slides off', 'draped grand piano unveiled', 'sheet slips off piano', 'moonlit piano reveal', 'night piano under a dust cover'],
    zh: ['琴罩滑落露出月光钢琴', '掀开琴罩', '月光下的钢琴', '揭开盖布', '夜色钢琴显现'],
  },
  events: ['spawn', 'achievement', 'chest.open'],
  timing: 'once',
  duration: 3.2,
  extent: 2.3,
  extentMax: 3.3,
  center: [0.40, 0.73],
  elemental: true,
  kind: 'peel',
  objects: ['piano'],
  params: {
    pianoSize: { default: 1, min: 0.8, max: 1.22, about: 'Size of the grand piano and its draped cover.' },
    slipTime: { default: 1.12, min: 0.72, max: 1.62, about: 'Seconds the cover takes to slip off the piano.' },
    slide: { default: 1.22, min: 0.86, max: 1.62, about: 'How far the cover slides to the right, in piano widths.' },
    moonSize: { default: 0.44, min: 0.3, max: 0.58, about: 'Radius of the crescent moon in units.' },
    pool: { default: 1, min: 0.68, max: 1.32, about: 'Reach of the moonlit pool and its rays on the floor.' },
    motes: { default: 64, min: 18, max: 120, about: 'Dust motes drifting in the moonlight and shaken off the cover.' },
    notes: { default: 6, min: 2, max: 8, about: 'Number of notes lifting from the opened keyboard.' },
    folds: { default: 6, min: 3, max: 10, about: 'Number of cloth folds pressed into the cover and the fallen heap.' },
  },
  variants: {
    slowSilver: {
      about: 'A slow silver sheet slides away beneath a bright moon while a long trail of notes drifts up.',
      colors: ['#a9d2ff', '#243a86', '#c9b8ff', '#f2fbff'],
      params: { slipTime: 1.55, slide: 1.45, moonSize: 0.54, motes: 96, notes: 8, folds: 5 },
    },
    velvet: {
      about: 'A heavy burgundy velvet cover drops fast in warm golden moonlight with fewer notes.',
      colors: ['#c2244a', '#3d1024', '#ffcf6b', '#fff6dc'],
      params: { slipTime: 0.74, slide: 1.05, folds: 9, notes: 5, motes: 40, moonSize: 0.48 },
    },
    quickPeek: {
      about: 'A small piano is uncovered in one quick tug with only a handful of notes.',
      speed: 1.25,
      params: { pianoSize: 0.82, slipTime: 0.74, slide: 0.92, notes: 3, motes: 28, moonSize: 0.34, pool: 0.8, folds: 4 },
    },
    grandBallad: {
      about: 'A wide grand piano sings under a big moon with a long wash of notes and a wide floor pool.',
      colors: ['#c9f0e6', '#1f4b57', '#ffe0a8', '#f9fff6'],
      params: { pianoSize: 1.2, notes: 8, moonSize: 0.56, pool: 1.28, slide: 1.55, slipTime: 1.35, motes: 110, folds: 8 },
    },
  },
  build(fx) {
    const { pianoSize, slipTime, slide, moonSize, pool, motes, notes, folds } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    // Billboards (piano, cloth, moon, notes) sit at true scale; ground layers share the same scale so the foot
    // contact, shadow and fallen heap stay aligned with the piano as pianoSize changes.
    const S = pianoSize * k;
    const dur = fx.duration;
    const phase = fx.rand.angle();
    const tilt = fx.rand.range(-0.07, 0.07);
    const tSlip = 0.26;
    const tReveal = tSlip + slipTime * 0.55;
    const tNotes = tSlip + slipTime * 0.45;
    const notesDur = Math.max(0.8, dur - tNotes - 0.18);

    // Shared envelopes.
    const moonOut = (u: number): number => 1 - ease.smooth(clamp01((u * dur - (dur - 0.55)) / 0.42));
    const fadeIn = (u: number): number => ease.smooth(clamp01(u * dur / 0.42));
    const slipT = (u: number): number => clamp01((u * dur - tSlip) / slipTime);
    const slipX = (u: number): number => {
      const t = slipT(u);
      return slide * S * (0.16 * t + 0.84 * t * t);
    };
    const slipY = (u: number): number => {
      const t = slipT(u);
      const drop = clamp01((t - 0.35) / 0.65);
      return -0.72 * S * drop * drop;
    };
    const clothRot = (u: number): number => {
      const t = slipT(u);
      return tilt - 0.38 * t * t + 0.08 * t;
    };
    const clothScale = (u: number): number => 1 - 0.46 * ease.inCubic(slipT(u));
    const clothAlpha = (u: number): number => 1 - ease.smooth(clamp01((slipT(u) - 0.80) / 0.20));
    const heapGrow = (u: number): number => ease.outCubic(clamp01((u * dur - tReveal - 0.10) / Math.max(0.24, slipTime * 0.40)));
    const heapSettle = (u: number): number => ease.smooth(clamp01((u * dur - tReveal - 0.08) / Math.max(0.34, slipTime * 0.68)));
    const heapAlpha = (u: number): number => {
      const t = u * dur;
      return ease.smooth(clamp01((t - tReveal - 0.06) / 0.20)) * (1 - ease.smooth(clamp01((t - (dur - 0.52)) / 0.40)));
    };
    const revealPulse = (u: number): number => ease.outCubic(clamp01((u * dur - tReveal + 0.10) / Math.max(0.34, slipTime * 0.55)));
    const sweep = (u: number): number => clamp01((u * dur - tReveal + 0.12) / Math.max(0.5, slipTime * 0.9));

    // 1. The moonlit pool on the floor, with its fan of rays and drifting ripples.
    fx.shape(moonPool, {
      name: 'moonPool', space: 'ground', pos: [0.10 * S, 0], size: [1.42 * S * pool, 1.42 * S * pool],
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: (u) => fadeIn(u) * moonOut(u), glow: 0.25,
      p: { fan: Math.round(7), phase: (u) => phase + u * 1.15, ripple: 1, lit: (u) => 0.32 + 0.68 * revealPulse(u) },
    });

    // 2. Cast shadows on the floor: the piano's shadow, the cover's shadow sliding across it and the heap's shadow.
    fx.shape(moonShadow, {
      name: 'shadow', space: 'ground', pos: [0.91 * S, 0], size: [1.82 * S, 0.85 * S],
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: keys([0, 0], [0.08, 1], [0.84, 1], [0.97, 0]), glow: 0,
      p: { slip: (u) => ease.in(slipT(u)), heap: (u) => heapGrow(u), slide },
    });

    // 3. A slanted fan of moonlight rays from the moon down onto the piano.
    fx.shape(moonBeam, {
      name: 'moonlight', pos: [-0.42 * S, 1.56 * S], size: [0.86 * S, 1.02 * S], rot: 0.83,
      color: 'primary', color2: 'core', color3: 'secondary',
      alpha: (u) => ease.smooth(clamp01((u * dur - 0.10) / Math.max(0.35, slipTime * 0.55))) * moonOut(u),
      glow: 0.36, p: { width: 1, phase, glow: 1 },
    });

    // 4. The crescent moon high at the left, its glow breathing slowly.
    fx.shape(moonCrescent, {
      name: 'moonlight', pos: [-1.00 * S, 2.16 * S], size: 1.613 * moonSize * k, rot: -0.32 + 0.05 * Math.sin(phase),
      color: 'core', color2: 'accent', color3: 'primary',
      alpha: (u) => fadeIn(u) * moonOut(u), glow: 0.42,
      p: { cut: 0.34 + 0.02 * Math.sin(phase), glow: 1, phase: (u) => 0.45 + 0.30 * Math.sin(u * dur * 2.1 + phase) },
    });

    // 5. The grand piano, sitting on the floor behind the cover until the cloth slides away.
    fx.shape(moonlitPiano, {
      name: 'piano', pos: [0, 0.96 * S], size: [1.30 * S, 1.14 * S],
      color: 'secondary', color2: 'primary', color3: 'core',
      alpha: moonOut, glow: 0.12,
      p: {
        keys: Math.round(9),
        shine: (u) => 0.25 + 0.75 * ease.smooth(clamp01((u * dur - tSlip * 0.5) / Math.max(0.4, slipTime * 0.55))),
        phase: (u) => -0.25 + 1.4 * sweep(u),
      },
    });

    // 6. The cloth cover: draped over the piano, then sliding right, tilting, dropping and collapsing as it lands.
    fx.shape(pianoCoverCloth, {
      name: 'cover', pos: (u) => [slipX(u), 0.96 * S + slipY(u)], rot: clothRot,
      size: [(u) => 1.30 * S * clothScale(u), (u) => 1.14 * S * clothScale(u)],
      color: 'accent', color2: 'primary', color3: 'secondary',
      alpha: clothAlpha, glow: 0.10,
      p: { folds: Math.round(folds), flutter: (u) => 1 + 0.45 * slipT(u), phase: (u) => phase + slipT(u) * 1.5 },
    });

    // 7. The fallen heap of cloth lying on the floor where the sheet lands, spreading and settling into folds.
    fx.shape(pianoCoverHeap, {
      name: 'cover', space: 'ground', pos: [(slide + 0.30) * S, -0.02 * S], rot: -0.18 + 0.06 * Math.sin(phase),
      size: [(u) => 0.90 * S * (0.25 + 0.75 * heapGrow(u)), (u) => 0.90 * S * (0.25 + 0.75 * heapGrow(u))],
      color: 'accent', color2: 'primary', color3: 'secondary',
      alpha: heapAlpha, glow: 0.08,
      p: { folds: Math.round(folds), settle: heapSettle, phase: (u) => phase + 0.4 * heapSettle(u) },
    });

    // 8. Moonlit dust: a spatial cloud drifting through the shaft, emitted from a 3D box around the piano.
    fx.field({
      name: 'dust', sprite: 'mote', count: Math.round(motes * fx.intensity),
      at: 0.40, emit: Math.min(1.0, dur - 0.40 - 1.15), life: [0.5, 1.0],
      from3d: { shape: 'box', w: 2.35 * S, h: 1.4 * S, d: 1.05 * S, at: [-0.10 * S, 1.28 * S, 0] },
      speed: [0.03, 0.18], gravity: -0.06, drag: 0.45,
      flow: { strength: 0.14, scale: 0.8, scroll: 0.4, z: 0.10 },
      size: [0.022 * k, 0.060 * k],
      sizeOver: keys([0, 0.5], [0.22, 1], [0.7, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.82,
    });

    // 9. Dust shaken loose from the cloth as it slips, in a spatial puff around the slipping cover.
    fx.sprites({
      name: 'dust', sprite: 'puff', at: tSlip + 0.04, emit: Math.max(0.2, slipTime * 0.74),
      count: Math.round(motes * 0.22 * fx.intensity), life: [0.45, 0.92],
      from: { shape: 'box', w: 1.85 * S, h: 1.25 * S, at: [0.35 * S, 1.0 * S] },
      flight: { from3d: { shape: 'sphere', at: [0.35 * S, 1.0 * S, 0.05], r: 0.5 * S }, tilt: 0.55, dragZ: 1.7 },
      spread: 1.4, speed: [0.14 * k, 0.6 * k], gravity: 0.55, drag: 1.8,
      size: [0.045 * k, 0.10 * k],
      sizeOver: keys([0, 0.55], [0.25, 1], [0.7, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 0.82], [0.65, 0.58], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.45,
    });

    // 10. Notes lifting in arcs from the keyboard once it is uncovered.
    fx.shape(noteSwarm, {
      name: 'notes', at: tNotes, dur: notesDur, pos: [-0.30 * S, 1.68 * S], size: [1.15 * S, 1.05 * S],
      color: 'core', color2: 'accent', color3: 'primary',
      alpha: keys([0, 0], [0.08, 1], [0.84, 1], [1, 0]), glow: 0.28,
      p: { count: Math.round(notes), rise: (u) => u, sway: 1, phase },
    });

    // Sounds: the cloth slip, its landing, and the moonlit shimmer with two soft notes.
    fx.sound('whoosh', { at: tSlip, pitch: 0.85 / Math.max(0.8, slipTime), volume: 0.26 });
    fx.sound('hit', { at: tSlip + slipTime * 0.82, pitch: 0.62, volume: 0.16 });
    fx.sound('shimmer', { at: tReveal, pitch: 0.9, volume: 0.3 });
    fx.sound('chime', { at: tReveal + 0.3, pitch: 0.85, volume: 0.34 });
    fx.sound('chime', { at: tReveal + 0.62, pitch: 1.0, volume: 0.26 });
    fx.signal('reveal', tReveal);
  },
});
