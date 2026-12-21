import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { inkDropPool, inkWeaveThreads, wovenFabric } from '../../shapes/ink-threads.ts';

type Params =
  | 'reach'
  | 'threads'
  | 'creepSpeed'
  | 'branch'
  | 'weave'
  | 'clothSize'
  | 'threadWidth'
  | 'wander'
  | 'soak'
  | 'splatter';

type Pt = [number, number];

const DURATION = 2.8;
const EXIT_START = 0.82;
const EXIT_END = 0.98;
const RETRACT_AT = 0.84;

/** Quick settle in at the start of the play. */
function enterK(u: number): number {
  return 0.90 + 0.10 * ease.outCubic(clamp01(u / 0.10));
}

/** Clean collapse of the swatch, its threads and its ink before the play ends, in every theme. */
function exitK(u: number): number {
  return 1 - ease.inCubic(clamp01((u - EXIT_START) / (EXIT_END - EXIT_START)));
}

/** Soft-theme fade that follows the same window; flat themes keep alpha 1 and rely on the size collapse. */
const softEnv = keys([0, 0], [0.06, 1], [0.86, 1], [1, 0]);
const widthEnv = keys([0, 0], [0.04, 1], [0.86, 1], [0.98, 0], [1, 0]);

/** Sample a polyline path at s in 0..1. */
function samplePath(pts: readonly Pt[], s: number): Pt {
  const last = Math.max(0, pts.length - 1);
  const f = clamp01(s) * last;
  const i = Math.min(last, Math.floor(f));
  const a = pts[i] ?? [0, 0];
  const b = pts[i + 1] ?? a;
  const t = f - i;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Keep a strand inside the cloth swatch by scaling it towards the drop if it would leave the edge. */
function clampPath(pts: Pt[], halfW: number, halfH: number): Pt[] {
  let mx = 1e-5;
  let my = 1e-5;
  for (const p of pts) {
    mx = Math.max(mx, Math.abs(p[0]));
    my = Math.max(my, Math.abs(p[1]));
  }
  const sc = Math.min(1, (0.93 * halfW) / mx, (0.93 * halfH) / my);
  if (sc >= 0.999) return pts;
  return pts.map((p): Pt => [p[0] * sc, p[1] * sc]);
}

/** A crawling strand that starts near the drop, runs along a yarn and turns onto crossing yarns. */
function buildStrand(
  fx: Fx<Params>,
  start: Pt,
  ang0: number,
  r0: number,
  length: number,
  turn1: { at: number; bend: number },
  turn2: { at: number; bend: number } | null,
  wander: number,
): Pt[] {
  const steps = 22;
  const p1 = fx.rand.range(0, TAU);
  const p2 = fx.rand.range(0, TAU);
  const wAmp = 0.08 + 0.26 * wander;
  const pts: Pt[] = [];
  let x = start[0] + Math.cos(ang0) * r0;
  let y = start[1] + Math.sin(ang0) * r0;
  pts.push([x, y]);
  const ds = length / steps;
  for (let j = 1; j <= steps; j += 1) {
    const s = j / steps;
    const k1 = ease.smooth(clamp01((s - turn1.at) / 0.55));
    const k2 = turn2 ? ease.smooth(clamp01((s - turn2.at) / 0.55)) : 0;
    const wig = wAmp * (0.62 * Math.sin(s * 5.5 + p1) + 0.38 * Math.sin(s * 9.5 + p2));
    const th = ang0 + turn1.bend * k1 + (turn2 ? turn2.bend * k2 : 0) + wig;
    x += Math.cos(th) * ds;
    y += Math.sin(th) * ds;
    pts.push([x, y]);
  }
  return pts;
}

function buildInkThreads(fx: Fx<Params>, calm: boolean): void {
  const P = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const phase = fx.rand.angle();
  const tilt = fx.rand.range(-0.045, 0.045);
  const weave = P.weave;
  const wander = P.wander * (calm ? 0.45 : 1);
  const quadBase = (P.clothSize * k) / 0.82;
  const halfW = P.clothSize * k;
  const halfH = (0.7 / 0.82) * P.clothSize * k;
  const maxReach = P.reach * k;
  const alphaCurve = flat ? 1 : softEnv;
  const sizeCurve = (u: number): number => quadBase * enterK(u) * exitK(u);
  const creepTime = Math.max(1.15, Math.min(2.05, 2.0 / Math.max(0.3, P.creepSpeed))) * (calm ? 0.55 : 1);
  const growCurve = (u: number): number => ease.out(clamp01(((calm ? 0.5 : 1) * u * DURATION - 0.06) / creepTime));

  // 1. Woven cloth swatch (object part: switches off cleanly with objects: false).
  fx.shape(wovenFabric, {
    name: 'fabric',
    at: 0,
    dur: DURATION,
    size: sizeCurve,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: alphaCurve,
    glow: 0,
    p: { phase, tilt, weave, wander, drape: 0.6 },
  });

  // 2. Thin ink capillaries wicking along the weave yarns from the drop at the centre.
  const inkRecol = fx.recoloured('inkThreads');
  const inkA: Role = inkRecol ? 'primary' : 'ink';
  const inkB: Role = inkRecol ? 'secondary' : 'dark';
  const inkC: Role = inkRecol ? 'accent' : 'ink';
  const density = clamp01(0.1 + 0.38 * P.branch) * (calm ? 0.8 : 1);
  fx.shape(inkWeaveThreads, {
    name: 'inkThreads',
    at: 0,
    dur: DURATION,
    size: sizeCurve,
    color: inkA,
    color2: inkB,
    color3: inkC,
    alpha: alphaCurve,
    glow: 0,
    p: {
      phase,
      tilt,
      weave,
      wander,
      reach: maxReach,
      grow: growCurve,
      density,
      width: P.threadWidth,
      soak: P.soak,
    },
  });

  // 3. Hero ink strands creeping outward as ribbons, with side forks that sprout as the ink passes.
  const tendRecol = fx.recoloured('tendrils');
  const ribbonColor: readonly Role[] = tendRecol ? ['secondary', 'primary', 'accent'] : ['dark', 'ink', 'ink'];
  const yarns = 11 + 12 * weave;
  const pitchUnits = quadBase / yarns;
  const baseWidth = pitchUnits * (0.26 + 0.8 * P.threadWidth) * (pixel ? 1.15 : 1);
  const nThreads = Math.max(2, Math.round(P.threads));
  const strandCount = calm ? Math.max(1, Math.round(nThreads * 0.6)) : nThreads;
  const baseAngle = fx.rand.angle();
  const forkP1 = clamp01(0.15 + 0.55 * P.branch);
  const forkP2 = clamp01(0.03 + 0.25 * P.branch);

  const addRibbon = (pts: Pt[], widthMul: number, at: number, dur: number, growTime: number, retractStart: number): void => {
    fx.ribbon({
      name: 'tendrils',
      at,
      dur,
      segments: 14,
      path: (s, u) => {
        const pt = samplePath(pts, s);
        const e = exitK((at + u * dur) / DURATION);
        return [pt[0] * e, pt[1] * e];
      },
      head: (u) => {
        const g = ease.out(clamp01((u * dur) / growTime));
        if (u <= retractStart) return g;
        const r = ease.inCubic(clamp01((u - retractStart) / Math.max(0.03, 0.92 - retractStart)));
        return g * (1 - r);
      },
      width: (u) => baseWidth * widthMul * widthEnv(u),
      taper: (s) => (1 - 0.92 * s) * (0.35 + 0.65 * Math.min(1, s * 5)),
      color: ribbonColor,
      alpha: 1,
      glow: 0,
    });
  };

  for (let i = 0; i < strandCount; i += 1) {
    const ang = baseAngle + (i / strandCount) * TAU + fx.rand.range(-0.24, 0.24);
    const r0 = fx.rand.range(0.05, 0.14) * k;
    const len = maxReach * fx.rand.range(0.72, 1.0);
    const b1 = fx.rand.sign() * fx.rand.range(0.3, 1.05);
    const t1 = fx.rand.range(0.05, 0.4);
    const delay = fx.rand.range(0, 0.22);
    const widthMul = fx.rand.range(0.82, 1.18);
    const pts = clampPath(buildStrand(fx, [0, 0], ang, r0, len, { at: t1, bend: b1 }, null, wander), halfW, halfH);
    const at = 0.06 + delay;
    const dur = DURATION - at;
    const growTime = Math.max(0.3, creepTime * (len / Math.max(maxReach, 0.25)) * 0.92);
    const retractStart = clamp01((RETRACT_AT * DURATION - at) / dur);
    addRibbon(pts, widthMul, at, dur, growTime, retractStart);

    // Forks branching off the main strand as the ink passes their anchor.
    const nForks = (fx.rand.range(0, 1) < forkP1 ? 1 : 0) + (fx.rand.range(0, 1) < forkP2 ? 1 : 0);
    for (let j = 0; j < nForks; j += 1) {
      const s0 = fx.rand.range(0.28, 0.7);
      const anchor = samplePath(pts, s0);
      const prev = samplePath(pts, Math.max(0, s0 - 0.04));
      const next = samplePath(pts, Math.min(1, s0 + 0.04));
      const tangent = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
      const forkAng = tangent + fx.rand.sign() * fx.rand.range(0.45, 0.95);
      const forkLen = Math.max(0.2 * k, len * fx.rand.range(0.32, 0.56));
      const forkBend = fx.rand.sign() * fx.rand.range(0.25, 0.7) * (fx.rand.range(0, 1) < 0.5 ? 1 : 0);
      const forkPts = clampPath(
        buildStrand(fx, anchor, forkAng, 0, forkLen, { at: 0.15, bend: forkBend }, null, wander * 0.85),
        halfW,
        halfH,
      );
      const tArrive = growTime * (1 - Math.sqrt(Math.max(0, 1 - s0)));
      const forkAt = Math.max(at + 0.03, Math.min(at + tArrive - 0.02, DURATION * 0.7));
      const forkDur = DURATION - forkAt;
      const forkGrow = Math.max(0.28, creepTime * (forkLen / Math.max(maxReach, 0.25)) * 0.85);
      const forkRetract = clamp01((RETRACT_AT * DURATION - forkAt) / forkDur);
      addRibbon(forkPts, widthMul * fx.rand.range(0.62, 0.86), forkAt, forkDur, Math.min(forkGrow, forkDur * 0.8), forkRetract);
    }
  }

  // 4. The glossy ink bead at the drop point.
  const poolRecol = fx.recoloured('inkPool');
  const poolColor: Role = poolRecol ? 'primary' : 'ink';
  const poolColor2: Role = poolRecol ? 'secondary' : 'dark';
  const poolColor3: Role = poolRecol ? 'core' : 'light';
  const poolQuad = 0.72 * k;
  const poolBase = (0.09 + 0.09 * P.soak) * k;
  const poolAt = 0.02;
  const poolDur = DURATION - poolAt;
  fx.shape(inkDropPool, {
    name: 'inkPool',
    at: poolAt,
    dur: poolDur,
    size: poolQuad,
    color: poolColor,
    color2: poolColor2,
    color3: poolColor3,
    alpha: flat ? 1 : softEnv,
    glow: 0,
    p: {
      phase,
      tilt,
      radius: (u) => {
        const t = poolAt + u * poolDur;
        const open = ease.outCubic(clamp01(t / 0.14));
        const shrink = 1 - ease.inCubic(clamp01((t - EXIT_START * DURATION) / ((EXIT_END - EXIT_START) * DURATION)));
        return poolBase * open * shrink;
      },
      gloss: (u) => 0.78 * (1 - 0.5 * ease.out(clamp01(u * 1.2))),
    },
  });

  // 5. A few tiny ink droplets flicked off as the drop lands.
  const dropCount = Math.round(P.splatter * fx.intensity * (calm ? 0.5 : 1));
  if (dropCount >= 1) {
    const dropRecol = fx.recoloured('droplets');
    fx.sprites({
      name: 'droplets',
      sprite: 'mote',
      at: 0.04,
      emit: 0.035,
      count: dropCount,
      life: [0.20, 0.38],
      from: { shape: 'disc', r: 0.05 * k },
      speed: [0.55 * k, 1.55 * k],
      drag: 3.4,
      gravity: 5.0,
      size: [0.032, 0.058],
      sizeOver: fall(0.22),
      alphaOver: fade(0.05, 0.4),
      color: dropRecol ? ['primary', 'secondary', 'accent'] : ['ink', 'dark', 'ink'],
      glow: 0,
    });
  }

  // 6. Soft sounds: the wet drop touching cloth, then the threads wicking out.
  fx.sound('drip', { at: 0.045, volume: 0.55, pitch: 1.15 });
  fx.sound('sweep', { at: 0.12, volume: 0.26, pitch: 0.74 });
}

export default defineEffect({
  id: 'liquid.ink-threads',
  title: 'Ink Threads Creeping Across Fabric',
  category: 'liquid',
  use: 'Play when dark ink drops onto a fabric swatch and thin ink threads creep outward along the woven yarns, branching across the cloth.',
  find: {
    en: [
      'ink threads creeping across fabric',
      'ink wicking through cloth',
      'ink creeping on woven cloth',
      'thin dark ink strands on linen',
      'ink creeping along yarns',
      'ink stain threads in fabric',
    ],
    zh: ['墨线在布料上蔓延', '墨水沿布纹爬开', '布面墨丝蔓延', '墨迹沿织物渗透'],
  },
  events: ['item.drop', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  extentMax: 2.55,
  kind: 'branch',
  objects: ['fabric'],
  params: {
    reach: {
      default: 1.35,
      min: 0.6,
      max: 1.7,
      about: 'How far from the ink drop the creeping threads wick across the cloth, in units.',
    },
    threads: {
      default: 7,
      min: 2,
      max: 12,
      about: 'How many main ink threads creep out from the drop. Rounded to a whole number.',
    },
    creepSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.65,
      about: 'How briskly the ink threads crawl outward across the fabric.',
    },
    branch: {
      default: 0.62,
      min: 0.15,
      max: 1.0,
      about: 'How readily the ink forks into side strands and extra capillaries along the weave.',
    },
    weave: {
      default: 0.62,
      min: 0.25,
      max: 1.0,
      about: 'How finely woven the cloth is, from loose coarse yarns to a tight fine weave.',
    },
    clothSize: {
      default: 1.65,
      min: 1.35,
      max: 2.05,
      about: 'Half-width of the fabric swatch, in units.',
    },
    threadWidth: {
      default: 0.6,
      min: 0.3,
      max: 1.0,
      about: 'Thickness of the dark ink threads and capillaries as a share of the yarn pitch.',
    },
    wander: {
      default: 0.55,
      min: 0.1,
      max: 1.0,
      about: 'How much the ink threads wander and kink off the straight cloth yarns.',
    },
    soak: {
      default: 0.6,
      min: 0.15,
      max: 1.0,
      about: 'Size of the central ink bead and strength of the damp halo beside the threads.',
    },
    splatter: {
      default: 8,
      min: 0,
      max: 16,
      about: 'How many tiny ink droplets flick off as the drop lands; 0 for none. Rounded to a whole number.',
    },
  },
  variants: {
    indigo: {
      about: 'Deep indigo ink creeps in slow, fine threads through pale linen.',
      colors: ['#2952a3', '#0e1d47', '#5eb8e6', '#edf2f7'],
      params: { creepSpeed: 0.72, wander: 0.7, threadWidth: 0.42, reach: 1.05 },
    },
    crimson: {
      about: 'Vermilion ink runs thicker and faster, flicking bright red droplets off the cloth.',
      colors: ['#c81e2b', '#520810', '#ff6e54', '#f6e7d4'],
      params: { creepSpeed: 1.35, threadWidth: 0.72, splatter: 16, branch: 0.82 },
    },
    looseWeave: {
      about: 'Coarse burlap cloth with wide wandering threads and a heavy dark soak.',
      colors: ['#b08a4f', '#6b4a2a', '#e2c48a', '#f5ecd8'],
      params: { weave: 0.25, wander: 1.0, threadWidth: 0.78, soak: 0.95, threads: 8, clothSize: 1.85 },
    },
    quickCreep: {
      about: 'A brisk, compact spread of fine threads with no droplets, for a fast cue.',
      colors: ['#3b4259', '#141724', '#8596bd', '#d8e2f5'],
      scale: 0.85,
      params: { creepSpeed: 1.6, reach: 0.72, threads: 5, splatter: 0, branch: 0.4 },
      parts: { droplets: { off: true } },
    },
    inkOnly: {
      about: 'The creeping ink threads alone with the fabric switched off, ready to lay over a game cloth.',
      colors: ['#5b9bd5', '#1f3f73', '#a8d8ff', '#f0f8ff'],
      params: { threads: 8, reach: 1.02, branch: 0.72 },
      parts: { fabric: { off: true } },
    },
    fineDense: {
      about: 'A tight, fine cloth crossed by a dense network of dark ink capillaries.',
      colors: ['#2e3550', '#111524', '#6f7fa8', '#e6ecf8'],
      params: { weave: 1.0, branch: 1.0, threads: 9, soak: 0.4, reach: 1.1, clothSize: 1.8 },
    },
  },
  build(fx) {
    buildInkThreads(fx, false);
  },
  reduced(fx) {
    buildInkThreads(fx, true);
  },
});
