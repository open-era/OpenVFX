import { defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  hallFloorPools,
  hallLanterns,
  hallRafters,
} from '../../shapes/fire-lantern-hall-night-practice.ts';

type Params =
  | 'size'
  | 'lampCount'
  | 'igniteGap'
  | 'warmTint'
  | 'bloomSize'
  | 'rowWidth'
  | 'hangDrop'
  | 'embers';

const DURATION = 1.8;

/** Clean scale-out ending curve for one-shot layers: holds steady then shrinks solidly to 0 before u = 0.94. */
function exitScale(startOut: number, endOut: number): (u: number) => number {
  return (u) => {
    if (u <= startOut) return 1;
    if (u >= endOut) return 0;
    return 1 - ease.in((u - startOut) / (endOut - startOut));
  };
}

function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size * 1.15;
  const count = Math.round(fx.p.lampCount);
  const igniteGap = fx.p.igniteGap;
  const warmTint = fx.p.warmTint;
  const bloom = fx.p.bloomSize;
  const rowWidth = fx.p.rowWidth;
  const hangDrop = fx.p.hangDrop;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const solid = flat ? 1 : 0;
  const calmFlag = calm ? 1 : 0;

  // Per-play seeded variation so each play gives every lantern its own settled brightness and timber grain.
  const phase = fx.rand.next();

  const introGrow = (u: number): number => (u < 0.07 ? 0.55 + 0.45 * ease.outCubic(u / 0.07) : 1);
  const exit = exitScale(0.78, 0.94);
  const shapeAlpha = flat ? 1 : keys([0, 0.55], [0.06, 1], [0.78, 1], [0.94, 0]);

  const hallW = 1.38 * rowWidth * S;
  const hallH = 1.06 * S;
  const span = 1.96 * rowWidth * S;
  const lanternY = (0.52 - 0.24 * hangDrop - 0.232 * (0.86 + 0.14 * bloom)) * S;
  const floorY = -0.66 * S;

  // Ignition wavefront timing: runs left (entrance) to right (far wall) over 0.08..0.08+0.34*igniteGap of DURATION.
  const ignStart = 0.08;
  const ignSpan = 0.34 * igniteGap;

  // ---- 1. Warm elliptical pools of lamplight opening along the hall floor (`floorPools`)
  const poolW = 1.48 * rowWidth * S;
  const poolH = 0.26 * S;
  fx.shape(hallFloorPools, {
    name: 'floorPools',
    dur: DURATION,
    pos: (u) => [0, floorY * exit(u)],
    size: [(u) => poolW * exit(u), (u) => poolH * exit(u)],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0.12 : 0.65,
    alpha: flat ? 1 : keys([0, 0], [0.08, 1], [0.78, 1], [0.94, 0]),
    p: { count, rowWidth, igniteGap, warmTint, bloom, phase, solid },
  });

  // ---- 2. Timber dojo rafters, corbel brackets, brass hooks & hanging cords (`rafters`)
  fx.shape(hallRafters, {
    name: 'rafters',
    dur: DURATION,
    size: [(u) => hallW * introGrow(u) * exit(u), (u) => hallH * introGrow(u) * exit(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.15,
    alpha: shapeAlpha,
    p: { count, rowWidth, hangDrop, igniteGap, phase, solid },
  });

  // ---- 3. Row of ribbed paper lanterns catching sequentially from entrance to far wall (`lanterns`)
  fx.shape(hallLanterns, {
    name: 'lanterns',
    dur: DURATION,
    size: [(u) => hallW * introGrow(u) * exit(u), (u) => hallH * introGrow(u) * exit(u)],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.62,
    alpha: shapeAlpha,
    p: { count, rowWidth, hangDrop, igniteGap, warmTint, bloom, phase, calm: calmFlag, solid },
  });

  // ---- 4. Travelling flame-ignition light thread racing along the row as each lantern catches (`ignitionArc`)
  const arcAt = DURATION * ignStart * 0.85;
  const arcDur = Math.min(DURATION * 0.72, DURATION * (ignSpan + 0.22));
  const arcCore: Role = fx.recoloured('ignitionArc', true) ? 'primary' : 'core';

  fx.ribbon({
    name: 'ignitionArc',
    at: arcAt,
    dur: arcDur,
    path: (s) => {
      const xStart = (-0.5 + 0.5 / count) * span;
      const xEnd = (0.5 - 0.5 / count) * span;
      const x = xStart + (xEnd - xStart) * s;
      // Graceful slight catenary dip between lantern centres.
      const dip = Math.sin(s * (count - 1) * Math.PI) * 0.055 * S;
      return [x, lanternY - dip];
    },
    head: (u) => ease.outCubic(Math.min(1, u / 0.72)),
    tail: (u) => ease.in(Math.max(0, (u - 0.24) / 0.72)),
    width: (u) => {
      const env = u < 0.12 ? u / 0.12 : u > 0.8 ? Math.max(0, (1 - u) / 0.2) : 1;
      return (0.042 + 0.022 * bloom) * S * env * (flat ? 1.25 : 1.0);
    },
    taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
    color: ['accent', 'primary', arcCore],
    alpha: keys([0, 0], [0.1, 0.94], [0.78, 0.9], [0.96, 0]),
    glow: 0.95,
    segments: 20,
  });

  // Warm hall light rising as the lantern row ignites from entrance to far wall.
  fx.light({
    name: 'ignitionArc',
    at: DURATION * 0.06,
    dur: DURATION * 0.86,
    pos: [0, lanternY],
    color: 'accent',
    intensity: keys([0, 0], [0.22, 0.95 * bloom], [0.68, 0.85 * bloom], [1, 0]),
    radius: (2.2 + 0.8 * rowWidth) * S,
  });

  // ---- 5. Warm ignition embers rising & charred wick sparks falling under real gravity (`embers`)
  // All particles finish cleanly before DURATION = 1.8 s.
  const emberSizeOver = pix ? keys([0, 0.4], [0.2, 1], [0.7, 0.75], [1, 0]) : fall(0.35);
  const emberAlphaOver = pix ? undefined : fade(0.08, 0.36);

  if (fx.p.embers > 0) {
    // Buoyant warm embers lifting from each catching lantern toward the rafters (negative gravity).
    fx.sprites({
      name: 'embers',
      at: DURATION * ignStart,
      emit: DURATION * Math.min(0.62, ignSpan + 0.14),
      sprite: 'mote',
      count: Math.max(4, Math.round(fx.p.embers * 0.58 * k)),
      life: [0.35, 0.68],
      from: { shape: 'line', from: [-span * 0.42, lanternY], to: [span * 0.42, lanternY] },
      dir: Math.PI * 0.5,
      spread: 0.95,
      speed: calm ? [0.25 * S, 0.55 * S] : [0.45 * S, 1.05 * S],
      gravity: -2.4 * S,
      drag: 1.4,
      size: [0.048 * S, 0.086 * S],
      sizeOver: emberSizeOver,
      alphaOver: emberAlphaOver,
      wobble: calm ? undefined : { amp: 0.06 * S, freq: 1.5 },
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });

    // Tiny charred wick sparks flicking downward from the igniting lanterns (real positive gravity for forces-kept & floor-kept).
    fx.sprites({
      name: 'embers',
      at: DURATION * (ignStart + 0.04),
      emit: DURATION * Math.min(0.58, ignSpan + 0.1),
      sprite: 'spark',
      count: Math.max(4, Math.round(fx.p.embers * 0.42 * k)),
      life: [0.32, 0.62],
      from: { shape: 'line', from: [-span * 0.4, lanternY - 0.14 * S], to: [span * 0.4, lanternY - 0.14 * S] },
      dir: -Math.PI * 0.35,
      spread: 1.4,
      speed: calm ? [0.35 * S, 0.75 * S] : [0.65 * S, 1.35 * S],
      gravity: 4.8 * S,
      drag: 1.6,
      size: [0.046 * S, 0.078 * S],
      aspect: pix ? [1, 1.4] : [1.8, 3.0],
      sizeOver: emberSizeOver,
      alphaOver: emberAlphaOver,
      color: ['core', 'primary', 'accent'],
      glow: 0.9,
    });
  }

  // ---- Audio & subtle hall ignition feel
  fx.sound('whoosh', { at: 0.06, pitch: 0.9, volume: 0.42 });
  fx.sound('sparkle', { at: DURATION * (ignStart + 0.04), pitch: 1.15, volume: 0.5 });
  fx.sound('pop', { at: Math.min(1.15, DURATION * (ignStart + ignSpan * 0.85)), pitch: 1.25, volume: 0.48 });

  if (!calm) {
    fx.feel({ at: DURATION * ignStart, zoom: 0.01 });
    fx.feel({ at: Math.min(1.15, DURATION * (ignStart + ignSpan * 0.85)), shake: 0.025 });
  }
}

export default defineEffect({
  id: 'fire.lantern-hall-night-practice',
  title: 'Lantern Hall Night Practice',
  category: 'fire',
  kind: 'lamprow',
  objects: ['rafters', 'lanterns'],
  source: 'lantern-hall-night-practice/lantern-hall-lamp-row-ignition',
  use: 'Trigger across a practice hall, dojo corridor or night courtyard: paper lanterns hung under timber rafters catch light one after another from entrance to far wall, blooming warmly over the floor.',
  find: {
    en: [
      'lantern hall night practice',
      'paper lanterns',
      'lantern row ignition',
      'dojo lanterns',
      'hanging lanterns',
      'rafter lamps',
      'warm bloom',
      'night hall',
      'paper lamp row',
    ],
    zh: ['灯笼夜练堂', '纸灯笼', '灯笼依次点亮', '道场灯笼', '梁下挂灯', '暖光晕染'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  // At max size (1.45 -> S=1.6675), rowWidth (1.45), bloomSize (1.75), hangDrop (1.5) & embers (36), stays within 3.65 units.
  extentMax: 3.65,
  params: {
    size: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Overall scale of the timber rafters and hanging paper lantern row in units; 1.0 fits a hall span.',
    },
    lampCount: {
      default: 5,
      min: 3,
      max: 7,
      about: 'Number of paper lanterns hung along the hall rafters; rounded to a whole number.',
    },
    igniteGap: {
      default: 1.0,
      min: 0.35,
      max: 1.75,
      about: 'Delay between each lantern catching light down the row: 0.35 ripples swiftly, 1.75 paces slowly from door to wall.',
    },
    warmTint: {
      default: 1.0,
      min: 0.25,
      max: 1.85,
      about: 'Richness of the warm accent tint across the paper globes, hanging tassels and floor light pools.',
    },
    bloomSize: {
      default: 1.0,
      min: 0.45,
      max: 1.75,
      about: 'Size and reach of the warm bloom surrounding each lit paper lantern and its floor pool.',
    },
    rowWidth: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Horizontal span of the hanging lantern row under the timber rafters.',
    },
    hangDrop: {
      default: 1.0,
      min: 0.55,
      max: 1.5,
      about: 'Length of the hanging cords dropping each paper lantern down beneath the rafters.',
    },
    embers: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Warm ignition embers and wick sparks released as the lanterns catch down the row; 0 for none.',
    },
  },
  variants: {
    dojoAmber: {
      about: 'Warm cedar rafters and six glowing tangerine rice-paper lanterns catching swiftly across a night practice hall.',
      colors: ['#ff9f1c', '#5c3a21', '#ff5400'],
      params: { lampCount: 6, igniteGap: 0.75, warmTint: 1.5, bloomSize: 1.35, embers: 26 },
    },
    festivalCrimson: {
      about: 'Seven crimson-and-gold lanterns hung low on long cords with wide floor pools and lively sparks.',
      colors: ['#ff3b3b', '#3d1e2b', '#ffd166'],
      params: { lampCount: 7, hangDrop: 1.4, bloomSize: 1.55, warmTint: 1.65, rowWidth: 1.25, embers: 32 },
    },
    quietMoonHall: {
      about: 'Three pale jade-and-ivory paper lanterns lighting slowly in a cool still hall with sparse embers.',
      colors: ['#d9f99d', '#2b3a4a', '#38bdf8'],
      params: { lampCount: 3, igniteGap: 1.6, warmTint: 0.5, bloomSize: 0.8, embers: 6 },
      speed: 0.85,
      volume: 0.6,
    },
    puddleGlow: {
      about: 'Low-hung amber lanterns on a rainy night with wide, soft warm pools spreading across the wet ground below.',
      colors: ['#ffb347', '#1f2d3d', '#7dd3fc'],
      params: { lampCount: 5, igniteGap: 1.2, warmTint: 1.3, bloomSize: 1.7, rowWidth: 1.3, hangDrop: 1.4, embers: 4 },
      speed: 0.9,
    },
    dryPractice: {
      about: 'A clean architectural lantern row check with no embers or ignition thread, showing only rafters, globes and floor pools.',
      colors: ['#fbbf24', '#4b3832', '#fb7185'],
      params: { lampCount: 5, igniteGap: 1.0, bloomSize: 1.15, embers: 0 },
      parts: { embers: { off: true }, ignitionArc: { off: true } },
      volume: 0.5,
      shake: 0,
    },
    emberRain: {
      about: 'Dense orange embers rain down over the hall as every paper lantern blooms alight together beneath them.',
      colors: ['#ff6a1a', '#3a1d10', '#ffd166'],
      params: { lampCount: 6, igniteGap: 0.35, warmTint: 1.7, bloomSize: 1.55, embers: 36 },
      parts: { ignitionArc: { off: true }, embers: { size: 1.3, brightness: 1.2 } },
      density: 1.25,
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
