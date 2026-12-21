import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { pressFrame, ramRod, stepBlade } from '../../shapes/hydraulic-step-blade.ts';

type Params =
  | 'steps'
  | 'lift'
  | 'bladeWidth'
  | 'dwell'
  | 'force'
  | 'ringReach'
  | 'sparks'
  | 'dust'
  | 'bevel';

const DUR = 3.1;
const LEAD = 0.12;
const TAIL_START = 2.42;
const HOLD_END = 2.66;
const FADE_END = 3.0;
const BH = 0.58;
const EDGE_MIN = 0.035;
const FRAME_Y = 1.26;

/** Shared builder so the plain and reduced-motion versions stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    steps: stepsRaw,
    lift,
    bladeWidth: bw,
    dwell,
    force,
    ringReach,
    sparks: sparkN,
    dust: dustN,
    bevel,
  } = fx.p as Record<Params, number>;
  const n = Math.max(2, Math.min(5, Math.round(stepsRaw)));
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const coarse = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next();
  const jitter = fx.rand.range(0.94, 1.06);
  const cycle = (TAIL_START - LEAD) / n;
  const dropDur = Math.max(0.08, cycle * (1 - clamp01(dwell)));
  const impacts: number[] = [];
  for (let i = 0; i < n; i += 1) impacts.push(LEAD + i * cycle + dropDur);
  const travel = Math.max(0.1, lift - EDGE_MIN);
  const edgeAfter = (i: number): number => lift - (i / n) * travel;

  const edgeAt = (t: number): number => {
    if (t <= LEAD) return lift;
    const i = Math.min(n - 1, Math.floor((t - LEAD) / cycle));
    const s = LEAD + i * cycle;
    const e = impacts[i] as number;
    const y0 = edgeAfter(i);
    const y1 = edgeAfter(i + 1);
    if (t < s) return y0;
    if (t < e) {
      const p = clamp01((t - s) / dropDur);
      return y0 + (y1 - y0) * (calm ? ease.inOut(p) : ease.inCubic(p));
    }
    if (calm) return y1;
    const dt = t - e;
    return y1 + 0.026 * Math.exp(-dt * 13) * Math.sin(clamp01(dt / 0.18) * Math.PI);
  };

  const pressureAt = (t: number): number => {
    const wobble = 0.012 * Math.sin(t * 41 + phase * TAU);
    if (t <= LEAD) return clamp01(0.30 + 0.1 * (t / LEAD));
    if (t >= TAIL_START) {
      if (t < HOLD_END) return clamp01(0.46 - 0.18 * clamp01((t - TAIL_START) / (HOLD_END - TAIL_START)));
      return clamp01(0.28 * (1 - clamp01((t - HOLD_END) / 0.26)));
    }
    const i = Math.min(n - 1, Math.floor((t - LEAD) / cycle));
    const s = LEAD + i * cycle;
    const e = impacts[i] as number;
    const nextS = i === n - 1 ? TAIL_START : LEAD + (i + 1) * cycle;
    if (t < e) {
      const p = clamp01((t - s) / dropDur);
      const low = i === 0 ? 0.34 : 0.68;
      return clamp01(low + (0.98 - low) * ease.in(p) + wobble);
    }
    const since = t - e;
    const drop = 0.56 * ease.outCubic(clamp01(since / 0.14));
    const span = Math.max(0.08, nextS - e - 0.14);
    const climb = (i === n - 1 ? 0.0 : 0.24) * ease.inOut(clamp01((since - 0.14) / span));
    return clamp01(1.0 - drop + climb + wobble * 1.4);
  };

  const surgeAt = (t: number): number => {
    let s = 0;
    for (let i = 0; i < n; i += 1) {
      const dt = t - (impacts[i] as number);
      if (dt >= 0 && dt < 0.34) s = Math.max(s, (1 - dt / 0.34) ** 2);
    }
    return s;
  };

  const openAt = (t: number): number => {
    if (t < HOLD_END) return 1;
    return 1 - ease.inCubic(clamp01((t - HOLD_END) / (FADE_END - HOLD_END)));
  };

  const glintAt = (t: number): number => {
    if (calm) return 9;
    let g = 9;
    for (let i = 0; i < n; i += 1) {
      const s = LEAD + i * cycle;
      const e = impacts[i] as number;
      if (t >= s - 0.02 && t <= e + 0.05) {
        const p = clamp01((t - s) / dropDur);
        g = -1.35 + 2.7 * p + (phase - 0.5) * 0.35;
      }
    }
    return g;
  };

  const tOf = (u: number): number => u * FADE_END;
  const rodBot = (t: number): number => edgeAt(t) + BH;
  const rodTop = 2.30;
  const rodPosY = (u: number): Vec2 => {
    const t = tOf(u);
    return [0, (openAt(t) * (rodTop + rodBot(t) - 0.16)) / 2];
  };
  const rodHalfH = (u: number): number => {
    const t = tOf(u);
    return Math.max(0.02, (openAt(t) * (rodTop - rodBot(t) + 0.16)) / 2);
  };
  const bladePos = (u: number): Vec2 => [0, edgeAt(tOf(u)) + BH / 2];
  const frameHalfX = bw + 0.78;
  const frameHalfY = 1.98;
  const bladeHalfX = bw + 0.10;
  const bladeHalfY = BH / 2 + 0.06;

  // ---- 1. piston rod (the moving ram stem that stretches from the cylinder down to the blade clamp)
  fx.shape(ramRod, {
    name: 'rod',
    dur: FADE_END,
    pos: rodPosY,
    size: [0.30, rodHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.25 : 0,
    p: {
      bot: (u) => rodBot(tOf(u)),
      cy: (u) => rodPosY(u)[1],
      open: (u) => openAt(tOf(u)),
      surge: (u) => surgeAt(tOf(u)),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. press frame (anvil base, guide columns, crosshead, hydraulic cylinder and pressure gauge)
  fx.shape(pressFrame, {
    name: 'frame',
    dur: FADE_END,
    pos: [0, FRAME_Y],
    size: [frameHalfX, frameHalfY],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.35 : 0,
    p: {
      bw,
      cy: FRAME_Y,
      open: (u) => openAt(tOf(u)),
      pressure: (u) => pressureAt(tOf(u)),
      surge: (u) => surgeAt(tOf(u)),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. shear blade stepping down in increments and finally settling on the anvil
  fx.shape(stepBlade, {
    name: 'blade',
    dur: FADE_END,
    pos: bladePos,
    size: [bladeHalfX, bladeHalfY],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.4 : 0,
    p: {
      bw,
      bh: BH,
      cy: (u) => bladePos(u)[1],
      bevel,
      glint: (u) => glintAt(tOf(u)),
      hot: (u) => clamp01(surgeAt(tOf(u)) * 1.1),
      open: (u) => openAt(tOf(u)),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. cuts, shocks, dust, vents and sparks at every stroke
  for (let i = 0; i < n; i += 1) {
    const at = impacts[i] as number;
    const ringSeed = fx.rand.range(0.94, 1.06);
    const ringR = ringReach * ringSeed * (0.82 + 0.22 * force) * k;
    const quadHalf = ringR / 0.92;
    const ringW = (coarse ? 0.20 : 0.15) * (0.6 + 0.4 * force);

    if (flat) {
      fx.shape(solidRing, {
        name: 'shock',
        space: 'ground',
        at,
        dur: 0.44,
        pos: [0, 0.03],
        size: quadHalf,
        color: 'accent',
        color2: 'core',
        p: {
          radius: ramp(0.10, 0.92, ease.outCubic),
          width: keys([0, ringW], [0.3, ringW * 0.8], [0.82, 0], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'shock',
        space: 'ground',
        at,
        dur: 0.44,
        pos: [0, 0.03],
        size: quadHalf,
        color: 'accent',
        color2: 'core',
        alpha: keys([0, 0.92], [0.35, 0.72], [0.9, 0], [1, 0]),
        glow: 0.85,
        p: {
          radius: ramp(0.10, 0.92, ease.outCubic),
          width: ramp(ringW, 0.02, ease.outCubic),
        },
      });
    }

    const dustCount = Math.max(1, Math.round(dustN * fx.intensity * (0.75 + 0.25 * force) * 0.75));
    const dustSpeed = (calm ? 0.55 : 1) * k * (0.7 + 0.3 * force);
    fx.sprites({
      name: 'dust',
      at,
      emit: 0.06,
      sprite: 'puff',
      count: dustCount,
      life: [0.32, 0.55],
      from: { shape: 'line', from: [-bw * 0.95, 0.10], to: [bw * 0.95, 0.10] },
      dir: Math.PI / 2,
      spread: 1.65,
      speed: [0.8 * dustSpeed, 2.0 * dustSpeed],
      gravity: 1.0,
      drag: 2.8,
      size: coarse ? [0.07, 0.12] : [0.075, 0.14],
      sizeOver: ramp(0.55, 1.45, ease.out),
      rot: [0, TAU],
      spin: calm ? 0 : [-1.5, 1.5],
      color: ['secondary', 'primary'],
      alpha: flat ? 0.9 : 0.45,
      alphaOver: fade(0.12, 0.5),
      glow: soft ? 0.2 : 0,
    });

    const ventY = edgeAt(at) + BH + 0.10;
    const steamCount = Math.max(1, Math.round(2.4 * fx.intensity * (0.6 + 0.4 * force)));
    const steamSpeed = (calm ? 0.6 : 1) * k;
    fx.sprites({
      name: 'steam',
      at: at + 0.03,
      emit: 0.10,
      sprite: 'puff',
      count: steamCount,
      life: [0.34, 0.58],
      from: { shape: 'line', from: [-0.26, ventY], to: [0.26, ventY] },
      dir: Math.PI / 2,
      spread: 1.1,
      speed: [0.4 * steamSpeed, 0.95 * steamSpeed],
      gravity: -1.8,
      drag: 2.0,
      size: coarse ? [0.075, 0.12] : [0.085, 0.145],
      sizeOver: ramp(0.6, 1.55, ease.out),
      rot: [0, TAU],
      spin: calm ? 0 : [-1.2, 1.2],
      color: ['accent', 'primary'],
      alpha: flat ? 0.9 : 0.52,
      alphaOver: fade(0.14, 0.5),
      glow: soft ? 0.3 : 0,
    });

    const edgeX = bw * 0.86;
    const sparkCount = Math.max(1, Math.round(sparkN * fx.intensity * (0.7 + 0.3 * force)));
    const sparkSpeed = (calm ? 0.6 : 1) * k * (0.8 + 0.25 * force) * jitter;
    fx.sprites({
      name: 'sparks',
      at,
      emit: 0.05,
      sprite: 'spark',
      count: sparkCount,
      life: [0.18, 0.38],
      from: { shape: 'line', from: [-edgeX, 0.05], to: [edgeX, 0.05] },
      dir: Math.PI / 2,
      spread: 1.45,
      speed: [1.6 * sparkSpeed, 3.4 * sparkSpeed],
      gravity: 8.5,
      drag: 3.8,
      size: coarse ? [0.055, 0.085] : [0.048, 0.085],
      aspect: coarse ? [1, 1.35] : [1.6, 3.0],
      sizeOver: fall(0.35, ease.out),
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 0.95 : 0.92,
      alphaOver: fall(0.45),
      glow: soft ? 0.9 : 0,
    });

    fx.sound('heavy', {
      at,
      volume: Math.min(1, (calm ? 0.62 : 0.8) * (0.55 + 0.4 * force)),
      pitch: 0.72 + (n > 1 ? 0.04 * (i / (n - 1)) : 0),
    });
    fx.sound('hiss', { at: at + 0.03, volume: 0.18 * (0.6 + 0.4 * force), pitch: 1.12 });
    if (!calm) {
      fx.feel({ at, shake: Math.min(0.5, 0.11 * force + 0.02), hitstop: Math.round(20 * Math.min(1.4, force)), zoom: 0.018 });
    } else {
      fx.feel({ at, hitstop: 18 });
    }
  }

  // ---- 5. release: pressure vents out as the press settles
  fx.sound('hiss', { at: TAIL_START, volume: 0.26 * (0.6 + 0.4 * force), pitch: 0.82 });
}

export default defineEffect({
  id: 'tech.hydraulic-step-blade',
  title: 'Stepped hydraulic blade',
  category: 'tech',
  use: 'Play at the foot of a hydraulic shear or press when its powered blade must step down in bites, pausing between strokes.',
  find: {
    en: [
      'hydraulic blade lowering in increments',
      'stepped hydraulic blade',
      'incremental shear blade',
      'hydraulic press step down',
      'stepped guillotine press',
      'hydraulic cutting blade',
      'incremental press stroke',
    ],
    zh: ['液压刀逐步下降', '分段下压刀片', '液压剪切刀', '递增行程刀片', '液压闸刀下压', '液压机分段下刀'],
  },
  events: ['hit.heavy', 'land.heavy'],
  timing: 'once',
  duration: DUR,
  extent: 2.25,
  extentMax: 2.9,
  center: [0, 1.0],
  kind: 'sweep',
  objects: ['frame', 'rod', 'blade'],
  elemental: true,
  params: {
    steps: { default: 3, min: 2, max: 5, about: 'Number of discrete lowering strokes before the blade settles; rounded to a whole number.' },
    lift: { default: 1.25, min: 0.85, max: 1.45, about: 'Starting height of the blade edge above the anvil, in units.' },
    bladeWidth: { default: 0.82, min: 0.55, max: 1.05, about: 'Half-width of the shear blade and press frame, in units.' },
    dwell: { default: 0.58, min: 0.38, max: 0.74, about: 'Share of each stroke spent holding still between the drop and the next one.' },
    force: { default: 1, min: 0.6, max: 1.4, about: 'Weight of each impact: shock ring size, spark throw, camera shake and sound volume.' },
    ringReach: { default: 1.0, min: 0.65, max: 1.55, about: 'Radius of the dust shock ring spreading from the cut line at each stroke, in units.' },
    sparks: { default: 12, min: 4, max: 26, about: 'Metal sparks thrown from the cut line at each stroke.' },
    dust: { default: 8, min: 2, max: 16, about: 'Dust puffs kicked out from the blade sides at each stroke.' },
    bevel: { default: 0.16, min: 0.08, max: 0.26, about: 'Depth of the sharpened bevel along the cutting edge, in units.' },
  },
  variants: {
    quickSlam: {
      about: 'Two hard fast bites with heavy sparks and a hard shake.',
      colors: ['#38e1ff', '#1b4c78', '#f2fbff'],
      speed: 1.15,
      params: { steps: 2, dwell: 0.40, force: 1.35, lift: 1.38, sparks: 18 },
    },
    slowCreep: {
      about: 'Five slow measured bites with a long pause between each, amber press.',
      colors: ['#ffae38', '#6b3a1c', '#fff0b3'],
      speed: 0.85,
      params: { steps: 5, dwell: 0.72, force: 0.8, lift: 1.15, sparks: 8, dust: 5 },
    },
    miniPress: {
      about: 'A compact bench press stamping three tidy notches.',
      colors: ['#48e898', '#23543f', '#ccffdf'],
      scale: 0.72,
      volume: 0.7,
      params: { bladeWidth: 0.60, lift: 0.95, steps: 3, dwell: 0.5, force: 0.85, sparks: 10, dust: 6 },
    },
    megaCrusher: {
      about: 'A massive four-bite shear slamming down with wide dust rings and heavy shake.',
      colors: ['#ff3b9a', '#59236b', '#ffe066'],
      volume: 1.2,
      shake: 1.4,
      params: { bladeWidth: 1.0, lift: 1.42, steps: 4, dwell: 0.62, force: 1.35, ringReach: 1.45, sparks: 22, dust: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
