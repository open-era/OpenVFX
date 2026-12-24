import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { overrunFlame, tailpipeTip } from '../../shapes/vehicle-exhaust-overrun-pops.ts';

type Param =
  | 'popCount'
  | 'popGap'
  | 'emberSize'
  | 'flameLength'
  | 'pipeSize'
  | 'sparkCount'
  | 'sparkSpread'
  | 'smoke';

// 2 seconds: whole number of frames at 15 fps (30) and 12 fps (24), so stepped themes loop cleanly.
const PERIOD = 2;
const RELEASE = 0.45;

/** Clean shrink-shut curve over the release when the overrun settles out. */
function closeSnap(e: number): number {
  if (e < 0.14) return 1 + 0.05 * ease.out(e / 0.14);
  return 1.05 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.56)));
}

/**
 * Compute the accelerating-and-softening pop ladder schedule inside one period (0..1):
 * each pop arrives a little sooner and softer than the last as the engine revs fall, while spanning most of the cycle.
 */
function buildLadder(count: number, gapScale: number): readonly { at: number; amp: number; dur: number }[] {
  const n = Math.max(2, Math.min(6, Math.round(count)));
  const pops: { at: number; amp: number; dur: number }[] = [];
  // Normalize geometric decreasing gaps so the ladder naturally tightens across the cycle, scaled by popGap.
  const weights: number[] = [];
  let sumW = 0;
  for (let i = 0; i < n; i += 1) {
    const w = 0.82 ** i;
    weights.push(w);
    sumW += w;
  }
  const span = Math.min(0.84, Math.max(0.32, 0.62 * Math.max(0.45, Math.min(1.65, gapScale))));
  let t = 0.03;
  for (let i = 0; i < n; i += 1) {
    const frac = i / Math.max(1, n - 1);
    const amp = 1 - 0.46 * frac;
    const dur = Math.max(0.18, 0.34 - 0.1 * frac);
    pops.push({ at: Math.min(0.86, t), amp, dur });
    t += (span * (weights[i] ?? 1)) / Math.max(sumW, 1e-4);
  }
  return pops;
}

/** Evaluate the combined overrun pop envelope (0..1) at period time u in 0..1, wrapping smoothly across period seam. */
function ladderEnvelope(pops: readonly { at: number; amp: number; dur: number }[], u: number): number {
  let peak = 0;
  for (let i = 0; i < pops.length; i += 1) {
    const p = pops[i];
    if (p) {
      let delta = u - p.at;
      if (delta < 0) delta += 1;
      const local = delta / p.dur;
      if (local > 0 && local < 1) {
        const env = local < 0.18 ? ease.outCubic(local / 0.18) : 1 - ease.out((local - 0.18) / 0.82);
        peak = Math.max(peak, p.amp * env);
      }
    }
  }
  return peak;
}

/**
 * Exhaust overrun pop ladder. `calm` is the reduced-motion version: softer sustained tailpipe glow and gentle falling
 * ember drift without sharp strobe flashes or camera jolt.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  // Reactive live input `revs` (0.25..1.5, default 1) lets a game scale pop intensity as engine revs drop.
  const revs = Math.max(0.25, Math.min(1.5, fx.input('revs', 1)));
  const popN = Math.round(fx.p.popCount);
  const gap = fx.p.popGap;
  const emberMul = fx.p.emberSize;
  const flameLen = fx.p.flameLength * (0.75 + 0.25 * revs);
  const pipeS = fx.p.pipeSize;
  const sparkRate = fx.p.sparkCount * fx.intensity * (0.6 + 0.4 * revs);
  const spread = fx.p.sparkSpread;
  const smokeRate = fx.p.smoke * fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  // When a game recolours one part on its own, paint its hot highlight with `primary` so a single colour given to
  // that part never washes out to white (or dark ink on a light backdrop).
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const ladder = buildLadder(popN, gap);
  const closeScale = flat ? (e: number) => (closeSnap(e) < 0.24 ? 0 : closeSnap(e)) : closeSnap;
  const shrinkClose = { size: keys([0, 1], [0.3, 0]) };
  const mouthX = 0.04 * pipeS;

  // ---- 1. Curling exhaust haze puffs (drawn BEHIND flame & sparks so smoke trails cleanly from the jet tip).
  if (fx.p.smoke >= 1) {
    const puffScale = (0.72 + 0.22 * pipeS) / Math.sqrt(fx.look.chunk);
    const puffSizeOver = flat
      ? keys([0, 0.28], [0.22, 1], [0.74, 0.82], [1, 0])
      : keys([0, 0.42], [0.28, 1.05], [0.85, 1.3], [1, 0.9]);
    fx.sprites({
      name: 'exhaustHaze',
      sprite: 'puff',
      rate: smokeRate,
      life: [0.5, 1.0],
      from: { shape: 'disc', r: 0.16 * pipeS, at: [mouthX + 0.45 * flameLen, 0] },
      dir: 0.12,
      spread: Math.min(1.0, spread * 0.72),
      speed: calm ? [1.2, 2.3] : [2.0, 3.9],
      gravity: calm ? -1.0 : -2.2,
      drag: 2.5,
      size: [0.15 * puffScale, 0.28 * puffScale],
      sizeOver: puffSizeOver,
      rot: [0, 6.28],
      spin: [-1.1, 1.1],
      wobble: { amp: 0.09, freq: 1.5 },
      color: own('exhaustHaze') ? ['primary', 'secondary'] : ['secondary', 'primary'],
      alpha: flat ? 1 : 0.62,
      alphaOver: flat ? undefined : fade(0.14, 0.42),
      glow: soft ? 0.22 : 0,
      close: shrinkClose,
    });
  }

  // Soft diffuser glare bloom behind the tailpipe mouth on soft-edged themes.
  if (soft) {
    fx.shape(glow, {
      name: 'popFlame',
      pos: [mouthX + 0.45 * flameLen, 0],
      size: [0.95 * flameLen, 0.68 * flameLen],
      color: 'accent',
      color2: hot('popFlame'),
      alpha: (u) => (calm ? 0.3 : 0.25 + 0.55 * ladderEnvelope(ladder, u)),
      glow: 1,
      p: { power: 1.8 },
      close: { alpha: keys([0, 1], [0.45, 0]) },
    });
  }

  // ---- 2. Exhaust tailpipe mouth: anchored at (-0.28, 0), inner bore heating up on every overrun pop.
  fx.shape(tailpipeTip, {
    name: 'tailpipe',
    pos: [-0.28 * pipeS, 0],
    size: 0.74 * pipeS * k,
    color: own('tailpipe') ? 'primary' : 'secondary',
    color2: 'primary',
    color3: hot('tailpipe'),
    glow: soft ? 0.35 : 0,
    p: {
      heat: (u) => (calm ? 0.5 + 0.22 * Math.sin(u * Math.PI * 2) : 0.32 + 0.68 * ladderEnvelope(ladder, u)),
      bloom: soft ? 0.65 : 0,
    },
    close: { size: closeScale },
  });

  // ---- 3. Directional overrun backfire flame tongue pulsing fiercely on each bang of the pop ladder.
  const flameQuad = flameLen * 1.08 * k;
  const flameCenterX = mouthX + flameQuad * 0.64;
  fx.shape(overrunFlame, {
    name: 'popFlame',
    pos: [flameCenterX, 0],
    size: [flameQuad, flameQuad * 0.68],
    color: 'primary',
    color2: own('popFlame') ? 'secondary' : 'accent',
    color3: hot('popFlame'),
    alpha: flat ? 1 : (u) => (calm ? 0.72 : clamp01(0.45 + 0.6 * ladderEnvelope(ladder, u))),
    glow: soft ? 0.92 : 0,
    p: {
      reach: (u) => (calm ? 0.48 + 0.16 * Math.sin(u * Math.PI * 2) : 0.24 + 0.76 * ladderEnvelope(ladder, u)),
      width: 0.78 + 0.35 * pipeS,
      phase: (u) => u * popN,
      bloom: soft ? 0.85 : 0,
    },
    // Snap flame reach back to 0 cleanly into the pipe mouth before the tailpipe finishes closing.
    close: { size: closeScale, p: { reach: keys([0, 1], [0.28, 0]) } },
  });

  // ---- 4. Oval exhaust pressure shock rings racing out along +x on the sharpest bangs of the ladder.
  const ringPops = ladder.slice(0, Math.min(3, ladder.length));
  ringPops.forEach((p, idx) => {
    const startSec = p.at * PERIOD;
    const ringDur = Math.min(0.36, p.dur * PERIOD * 0.95);
    const travel = (0.75 + 0.52 * flameLen) * p.amp;
    const rx = (0.3 + 0.25 * pipeS) * (0.75 + 0.25 * p.amp) * k;
    const ry = (0.62 + 0.38 * pipeS) * (0.75 + 0.25 * p.amp) * k;

    if (flat) {
      fx.shape(solidRing, {
        name: 'shockRings',
        at: startSec,
        dur: PERIOD,
        pos: (u) => {
          const local = clamp01((u * PERIOD) / ringDur);
          return [mouthX + 0.15 + travel * ease.outCubic(local), 0];
        },
        size: [rx, ry],
        color: own('shockRings') ? 'primary' : 'accent',
        color2: hot('shockRings'),
        glow: 0,
        p: {
          radius: (u) => 0.22 + 0.7 * ease.outCubic(clamp01((u * PERIOD) / ringDur)),
          width: (u) => {
            const local = (u * PERIOD) / ringDur;
            if (local >= 0.88) return 0;
            return (0.2 - 0.03 * idx) * (1 - local / 0.88);
          },
        },
        close: { size: keys([0, 1], [0.28, 0]) },
      });
    } else {
      fx.shape(ring, {
        name: 'shockRings',
        at: startSec,
        dur: PERIOD,
        pos: (u) => {
          const local = clamp01((u * PERIOD) / ringDur);
          return [mouthX + 0.15 + travel * ease.outCubic(local), 0];
        },
        size: [rx * 1.12, ry * 1.12],
        color: own('shockRings') ? 'primary' : 'accent',
        color2: hot('shockRings'),
        alpha: (u) => {
          const local = (u * PERIOD) / ringDur;
          if (local >= 1) return 0;
          return (0.88 - 0.14 * idx) * (1 - ease.out(local));
        },
        glow: 0.9,
        p: {
          radius: (u) => (0.2 + 0.72 * ease.outCubic(clamp01((u * PERIOD) / ringDur))) / 1.12,
          width: (u) => (0.17 - 0.14 * ease.out(clamp01((u * PERIOD) / ringDur))) / 1.12,
          bloom: 0.75,
        },
        close: { size: keys([0, 1], [0.28, 0]) },
      });
    }
  });

  // ---- 5. Sharp exhaust sparks & glowing carbon embers blasting out along +x and arcing down under real gravity.
  const sparkSpeed = (calm ? 2.6 : 5.2) * (0.7 + 0.24 * flameLen);

  // Continuous reactive spark jet (max life 0.5 s divides PERIOD = 2 s cleanly for seamless looping).
  fx.sprites({
    name: 'popSparks',
    sprite: 'spark',
    rate: sparkRate * 0.68,
    life: [0.26, 0.5],
    from: { shape: 'line', from: [mouthX, -0.1 * pipeS], to: [mouthX + 0.18, 0.1 * pipeS] },
    dir: 0,
    spread,
    speed: [sparkSpeed * 0.56, sparkSpeed * 1.18],
    gravity: calm ? 3.5 : 7.4,
    drag: 2.4,
    rot: 'velocity',
    size: [0.055 * emberMul, 0.092 * emberMul],
    aspect: pix ? [1.2, 1.8] : [2.3, 4.2],
    sizeOver: keys([0, 0.65], [0.16, 1], [0.75, 0.76], [1, 0]),
    alphaOver: flat ? undefined : fade(0.05, 0.32),
    color: own('popSparks') ? ['primary', 'secondary'] : ['core', 'accent', 'primary'],
    glow: soft ? 0.95 : 0.25,
    close: shrinkClose,
  });

  // Glowing carbon ember chips kicked out of the exhaust bore, dropping harder under gravity.
  fx.sprites({
    name: 'popSparks',
    sprite: 'shard',
    rate: sparkRate * 0.38,
    life: [0.28, 0.5],
    from: { shape: 'disc', r: 0.12 * pipeS, at: [mouthX + 0.08, 0] },
    dir: 0,
    spread: spread * 0.85,
    speed: [sparkSpeed * 0.44, sparkSpeed * 0.95],
    gravity: calm ? 4.8 : 9.6,
    drag: 1.9,
    rot: [0, 6.28],
    spin: [-6, 6],
    size: [0.062 * emberMul, 0.105 * emberMul],
    aspect: [1.1, 1.65],
    sizeOver: keys([0, 0.78], [0.18, 1], [0.76, 0.8], [1, 0]),
    alphaOver: flat ? undefined : fade(0.06, 0.3),
    color: own('popSparks') ? ['primary', 'secondary'] : ['primary', 'secondary'],
    glow: soft ? 0.68 : 0,
    close: shrinkClose,
  });

  // ---- 6. Final trailing soft sputter pop when stop() ends the overrun ladder.
  fx.sprites({
    name: 'popSparks',
    when: 'stop',
    sprite: 'spark',
    count: Math.max(5, Math.round(fx.p.sparkCount * 0.45 * fx.intensity)),
    emit: 0.05,
    life: [0.18, 0.3],
    from: { shape: 'disc', r: 0.1 * pipeS, at: [mouthX, 0] },
    dir: 0,
    spread: spread * 0.9,
    speed: calm ? [1.5, 2.8] : [2.6, 4.8],
    gravity: 7.5,
    drag: 2.8,
    rot: 'velocity',
    size: [0.054 * emberMul, 0.092 * emberMul],
    aspect: pix ? [1.2, 1.7] : [2.1, 3.8],
    sizeOver: keys([0, 0.6], [0.2, 1], [0.76, 0.74], [1, 0]),
    alphaOver: flat ? undefined : fade(0.05, 0.32),
    color: own('popSparks') ? ['primary', 'secondary'] : ['core', 'accent', 'primary'],
    glow: soft ? 0.95 : 0.25,
  });

  // ---- 7. Diffuser underbody bounce light, subtle overrun jolt and crisp pop-ladder audio.
  fx.light({
    name: 'pipeLight',
    pos: [mouthX + 0.45 * flameLen, 0],
    color: 'primary',
    intensity: (u) => (calm ? 0.65 : 0.42 + 1.45 * ladderEnvelope(ladder, u)),
    radius: (2.2 + flameLen * 1.6) * k,
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });

  fx.feel(calm ? { hitstop: 0 } : { shake: 0.12 });
  fx.sound('hit', { loop: false, volume: 0.62 });
  fx.sound('pop', { loop: true, volume: 0.48 });
  fx.sound('pop', { when: 'stop', volume: 0.35 });
}

export default defineEffect({
  id: 'vehicle.exhaust-overrun-pops',
  title: 'Exhaust Overrun Pops',
  category: 'vehicle',
  kind: 'flame',
  objects: ['tailpipe'],
  use: 'A motorsport car lifts off the throttle at the end of a straight: the tailpipe fires a reactive ladder of sharp overrun flame pops, pressure shock rings and arcing sparks that fade as revs drop. Place at the tailpipe pointing along +x.',
  find: {
    en: ['exhaust pops', 'overrun bangs', 'backfire', 'tailpipe flame', 'anti-lag', 'rally exhaust', 'exhaust sparks', 'lift-off pop'],
    zh: ['排气放炮', '回火放炮', '排气管火焰', '收油回火', '赛车尾焰', '偏时点火'],
  },
  events: ['fire.burn', 'slide'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.04,
  extent: 2.05,
  center: [0.75, 0],
  extentMax: 4.3,
  elemental: true,
  source: 'exhaust-overrun-pops/lift-off-overrun-pop-ladder',
  params: {
    popCount: {
      default: 4,
      min: 2,
      max: 6,
      about: 'Number of overrun bangs in each lift-off pop ladder cycle; rounded to a whole number.',
    },
    popGap: {
      default: 1.0,
      min: 0.45,
      max: 1.65,
      about: 'Spacing between successive pops in the ladder: 0.45 is a rapid crackle, 1.65 spaces the bangs wider.',
    },
    emberSize: {
      default: 1.0,
      min: 0.5,
      max: 1.85,
      about: 'Size of the glowing carbon embers and spark streaks blasted from the tailpipe.',
    },
    flameLength: {
      default: 1.55,
      min: 0.8,
      max: 2.35,
      about: 'Forward reach of the supersonic overrun backfire flame tongue in units.',
    },
    pipeSize: {
      default: 1.0,
      min: 0.6,
      max: 1.65,
      about: 'Scale of the metallic exhaust tailpipe mouth and its glowing inner bore.',
    },
    sparkCount: {
      default: 26,
      min: 8,
      max: 52,
      about: 'Exhaust sparks and carbon embers blasted out per second during overrun.',
    },
    sparkSpread: {
      default: 0.72,
      min: 0.25,
      max: 1.45,
      about: 'Angular spread of the exhaust spark cone in radians: 0.25 is a tight jet, 1.45 a wide scatter.',
    },
    smoke: {
      default: 9,
      min: 0,
      max: 22,
      about: 'Curling exhaust haze puffs drifting out of the tailpipe per second; 0 for none.',
    },
  },
  variants: {
    rallyAntiLag: {
      about: 'A fierce rally anti-lag cannon: blazing orange-and-cyan pops firing six times in rapid succession with dense sparks.',
      colors: ['#ff8826', '#7a2210', '#4ce0ff'],
      params: { popCount: 6, popGap: 0.55, flameLength: 2.1, sparkCount: 44, emberSize: 1.35 },
    },
    titaniumBlue: {
      about: 'A lean high-revving track GT overrun: razor-sharp cobalt-cyan flame tongue, tight spark jet and no exhaust smoke.',
      colors: ['#47b8ff', '#1b3578', '#b5f4ff'],
      params: { flameLength: 1.8, sparkSpread: 0.35, popCount: 5, smoke: 0 },
      parts: { exhaustHaze: { off: true } },
    },
    streetBurble: {
      about: 'A subtle low-rev street exhaust burble: compact pipe, spaced three-pop cadence, small embers and gentle haze.',
      colors: ['#ffae47', '#663a24', '#ffe59e'],
      scale: 0.78,
      speed: 0.85,
      params: { popCount: 3, popGap: 1.45, flameLength: 0.95, sparkCount: 14, emberSize: 0.7 },
    },
    nitromethane: {
      about: 'An explosive magenta-gold drag-strip afterburn: towering shock-diamond flame and wide spray of giant embers.',
      colors: ['#ff47b5', '#5c146e', '#ffeb5c'],
      speed: 1.2,
      params: { flameLength: 2.2, emberSize: 1.65, sparkSpread: 1.25, sparkCount: 40, popCount: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
