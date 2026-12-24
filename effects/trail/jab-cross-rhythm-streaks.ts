import { bump, clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import {
  boxingGloveHead,
  jabBeatRail,
  jabStreakLadder,
} from '../../shapes/trail-jab-cross-rhythm-streaks.ts';

type Param = 'ladderRungs' | 'trailLife' | 'glowTint' | 'reach' | 'ladderHeight' | 'streakWidth' | 'sparks';

// Two-second combination loop: 30 frames at 15 fps (toon), 24 at 12 fps (pixel) — crisp rhythmic timing.
const PERIOD = 2;
const OPEN = 0.22;
const RELEASE = 0.50;

/**
 * Shared builder for the shadowboxing jab ladder. `calm` is the reduced-motion version: the stepped ladder of hanging
 * streaks stays calmly visible with a steady glove silhouette and gentle chalk specks, keeping all sounds and clarity.
 */
function buildJabLadder(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const { ladderRungs, trailLife, glowTint, reach, ladderHeight, streakWidth, sparks } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const rungs = Math.max(3, Math.min(7, Math.round(ladderRungs)));
  const phase = calm ? 0.18 : fx.rand.next();

  // Quad framing: guard rail sits at -0.74, extended cross reaches +0.74, vertical ladder spans [-0.62, +0.62].
  const quadW = (reach * 0.5 * k) / 0.74;
  const quadH = (ladderHeight * 0.5 * k) / 0.62;

  // Helper returning which rung (0..rungs-1) is currently punching and its local progress inside its beat slot.
  const beatState = (u: number): { idx: number; localU: number; cy: number; xStart: number; xFull: number } => {
    const uLoop = ((u + phase) % 1 + 1) % 1;
    const slots = rungs + 0.55;
    const raw = uLoop * slots;
    const idx = Math.min(rungs - 1, Math.floor(raw));
    const localU = clamp01(raw - idx);
    const cy = (-0.62 + ((idx + 0.5) / rungs) * 1.24) * quadH;
    const isCross = idx % 2 === 1 ? 1 : 0;
    const xStart = -0.64 * quadW;
    const xFull = lerp(0.56, 0.74, isCross) * quadW;
    return { idx, localU, cy, xStart, xFull };
  };

  // Sequenced release: active ribbon and glove close cleanly by e = 0.28 before the rail & ladder shrink shut by e = 0.56.
  const closeScale = keys([0, 1], [0.22, 1], [0.56, 0], [1, 0]);
  const closeAlpha = flat ? 1 : keys([0, 1], [0.34, 1], [0.58, 0], [1, 0]);
  const introPhase = (u: number): number => phase + (u - 1) * (OPEN / PERIOD);
  const introOpen = (u: number): number => 0.28 + 0.72 * ease.outCubic(u);

  // 1. Vertical guard stance & beat-pip rail along the left (-x) shoulder line.
  fx.shape(jabBeatRail, {
    name: 'beatRail',
    loop: false,
    dur: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('beatRail') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.45 : 0,
    p: { rungs, life: trailLife, phase: introPhase, calm: calm ? 1 : 0, open: introOpen },
    close: { size: closeScale, alpha: closeAlpha },
  });
  fx.shape(jabBeatRail, {
    name: 'beatRail',
    at: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('beatRail') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.45 : 0,
    p: { rungs, life: trailLife, phase, calm: calm ? 1 : 0, open: 1 },
    close: { size: closeScale, alpha: closeAlpha },
  });

  // 2. Stacked ladder of hanging jab-and-cross punch streaks snapping out sequentially and dissolving cleanly.
  fx.shape(jabStreakLadder, {
    name: 'jabLadder',
    loop: false,
    dur: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('jabLadder') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.88 : 0,
    p: { rungs, life: trailLife, glow: glowTint, width: streakWidth, phase: introPhase, calm: calm ? 1 : 0, open: introOpen },
    close: { size: closeScale, alpha: closeAlpha },
  });
  fx.shape(jabStreakLadder, {
    name: 'jabLadder',
    at: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('jabLadder') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.88 : 0,
    p: { rungs, life: trailLife, glow: glowTint, width: streakWidth, phase, calm: calm ? 1 : 0, open: 1 },
    close: { size: closeScale, alpha: closeAlpha },
  });

  // 3. Live whip-ribbon tracing the active punch snapping out on each beat.
  const activeW = (flat ? 0.082 : 0.068) * streakWidth * k;
  fx.ribbon({
    name: 'activeJab',
    at: OPEN,
    path: (s, u) => {
      if (calm) {
        const cy = (-0.62 + ((Math.floor(rungs * 0.5) + 0.5) / rungs) * 1.24) * quadH;
        return [lerp(-0.62 * quadW, 0.62 * quadW, s), cy];
      }
      const b = beatState(u);
      const ext = ease.outExpo(clamp01(b.localU / 0.32));
      const xHead = lerp(b.xStart + 0.1 * quadW, b.xFull, ext);
      const xTail = lerp(b.xStart, b.xFull - 0.18 * quadW, ease.in(clamp01((b.localU - 0.18) / 0.6)));
      return [lerp(xTail, xHead, s), b.cy];
    },
    width: (u) => {
      if (calm) return activeW * 0.72;
      const b = beatState(u);
      // Taper cleanly to 0 before the next beat jumps to the next rung so the ribbon never streaks vertically.
      const env = Math.min(clamp01(b.localU / 0.06), clamp01((0.78 - b.localU) / 0.24));
      return activeW * env;
    },
    taper: (s) => 0.22 + 0.78 * Math.sin(s * Math.PI * 0.75),
    color: own('activeJab') ? ['secondary', 'primary', 'primary'] : ['primary', 'accent', 'core'],
    alpha: flat ? 1 : 0.94,
    glow: soft ? Math.min(1, 0.65 + 0.28 * glowTint) : 0.25,
    segments: 16,
    close: { size: keys([0, 1], [0.28, 0]), alpha: keys([0, 1], [0.28, 1], [0.30, 0], [1, 0]) },
  });

  // 4. Stylized boxing glove snapping rapidly out to the front tip of the active jab/cross rung.
  const gloveSize = (0.33 + 0.08 * Math.min(1.4, streakWidth)) * k;
  const glovePos = (u: number): [number, number] => {
    if (calm) {
      const cy = (-0.62 + ((Math.floor(rungs * 0.5) + 0.5) / rungs) * 1.24) * quadH;
      return [0.64 * quadW, cy];
    }
    const b = beatState(u);
    const out = ease.outExpo(clamp01(b.localU / 0.28));
    const back = ease.inOut(clamp01((b.localU - 0.45) / 0.42));
    const reachT = out * (1 - 0.62 * back);
    return [lerp(b.xStart + 0.14 * quadW, b.xFull, reachT), b.cy];
  };
  fx.shape(boxingGloveHead, {
    name: 'gloveFlash',
    at: OPEN,
    pos: glovePos,
    size: [gloveSize * 1.24, gloveSize],
    color: 'primary',
    color2: 'secondary',
    color3: hot('gloveFlash'),
    alpha: 1,
    glow: soft ? 0.55 : 0,
    p: {
      snap: (u) => (calm ? 0.75 : clamp01(1.2 - beatState(u).localU * 1.4)),
      open: 1,
    },
    close: { size: keys([0, 1], [0.30, 0]), alpha: flat ? 1 : keys([0, 1], [0.24, 1], [0.32, 0], [1, 0]) },
  });

  // 5. Crisp knuckle-snap air-pop ring synced to the exact extension moment on each rung over the full 2 s loop.
  const ringSlice = 0.14;
  fx.shape(flat ? solidRing : ring, {
    name: 'snapRing',
    at: OPEN,
    pos: (u) => {
      if (calm) {
        const cy = (-0.62 + ((Math.floor(rungs * 0.5) + 0.5) / rungs) * 1.24) * quadH;
        return [0.70 * quadW, cy];
      }
      const b = beatState(u);
      return [b.xFull + 0.08 * quadW, b.cy];
    },
    size: (u) => {
      if (calm) return (0.34 + 0.12 * glowTint) * k;
      const b = beatState(u);
      const t = (b.localU - 0.14) / (ringSlice * (rungs + 0.55));
      return t >= 0 && t <= 1 ? (0.36 + 0.14 * glowTint) * k : 0;
    },
    color: own('snapRing') ? 'primary' : 'accent',
    color2: hot('snapRing'),
    alpha: (u) => {
      if (flat) return 1;
      if (calm) return 0.55;
      const b = beatState(u);
      const t = (b.localU - 0.14) / (ringSlice * (rungs + 0.55));
      return t >= 0 && t <= 1 ? clamp01(1 - t) * 0.92 : 0;
    },
    glow: soft ? 0.88 : 0,
    p: {
      radius: (u) => {
        if (calm) return 0.72;
        const b = beatState(u);
        const t = clamp01((b.localU - 0.14) / (ringSlice * (rungs + 0.55)));
        return lerp(0.22, 0.90, ease.outCubic(t));
      },
      width: (u) => {
        if (calm) return 0.08;
        const b = beatState(u);
        const t = clamp01((b.localU - 0.14) / (ringSlice * (rungs + 0.55)));
        return lerp(0.18, flat ? 0 : 0.02, ease.out(t));
      },
    },
    close: { size: keys([0, 1], [0.24, 0]) },
  });

  fx.light({
    name: 'snapRing',
    color: 'accent',
    intensity: (u) => (calm ? 0.8 : 0.65 + 0.55 * Math.max(0, 1 - beatState(u).localU * 2.2)) * Math.min(1.5, 0.55 + 0.55 * glowTint),
    radius: (1.8 + quadW * 0.95) * k,
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });

  // 6. Chalk and air-snap sparks flicking forward off the knuckles along +x and arcing down under real gravity.
  // Longest life (0.5 s) divides PERIOD (2 s) cleanly so the stream wraps seamlessly.
  if (sparks >= 1) {
    fx.sprites({
      name: 'snapSparks',
      sprite: 'spark',
      rate: sparks * (calm ? 0.5 : 1) * fx.intensity,
      life: [0.28, 0.5],
      from: { shape: 'line', from: [0.58 * quadW, -0.52 * quadH], to: [0.58 * quadW, 0.52 * quadH] },
      dir: 0,
      spread: 0.95,
      speed: calm ? [0.5 * k, 1.2 * k] : [1.4 * k, 3.4 * k],
      drag: 3.4,
      // Real downward gravity arcs gym chalk & air sparks cleanly toward the floor; gravity: 0 flattens their flight.
      gravity: 7.2 * k,
      size: [0.048 * k, 0.082 * k],
      aspect: flat ? [1.4, 2.2] : [2.0, 3.8],
      sizeOver: keys([0, 0.95], [0.66, 0.9], [1, 0]),
      alphaOver: flat ? 1 : bump(0.28),
      color: own('snapSparks') ? ['primary', 'secondary'] : [hot('snapSparks'), 'accent', 'primary'],
      glow: soft ? 0.9 : 0,
      close: { size: keys([0, 1], [0.30, 0]) },
    });
  }

  // Rhythmic shadowboxing punch snaps & quiet end-of-round pop.
  fx.sound('whoosh', { at: 0.04, pitch: 1.15, volume: 0.58 });
  fx.sound('slash', { at: 0.56, pitch: 0.95, volume: 0.52 });
  fx.sound('whoosh', { at: 1.06, pitch: 1.22, volume: 0.54 });
  fx.sound('pop', { when: 'stop', pitch: 0.94, volume: 0.5 });
  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.05 });
    fx.feel({ at: 0.56, shake: 0.06 });
  }
}

export default defineEffect({
  id: 'trail.jab-cross-rhythm-streaks',
  title: 'Jab Cross Rhythm Streaks',
  category: 'trail',
  kind: 'trail',
  objects: [],
  use: 'A shadowboxing combination snaps out along +x, stacking glowing jab-and-cross streaks into a rhythmic rising ladder that dissolves and repeats.',
  find: {
    en: ['jab cross rhythm streaks', 'boxing jab trail', 'shadowbox ladder', 'punch streaks', 'combo trails', 'boxing glove flash', 'martial rhythm'],
    zh: ['刺拳直拳节奏拖尾', '拳击刺拳轨迹', '空击拳梯', '连击光痕', '拳套残影', '出拳拖尾'],
  },
  events: ['buff.speed', 'graze', 'buff.attack'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0.22,
  release: RELEASE,
  extent: 2.2,
  // At reach 3.7, ladderHeight 2.7 and sparks 32, the glove, snap rings and sparks stay inside 3.4 units.
  extentMax: 3.45,
  elemental: true,
  source: 'jab-cross-rhythm-streaks/shadowbox-jab-ladder',
  params: {
    ladderRungs: { default: 5, min: 3, max: 7, about: 'Number of jab-and-cross streaks stacked in the rhythm ladder per 2 s cycle; rounded to a whole number.' },
    trailLife: { default: 0.68, min: 0.28, max: 0.94, about: 'How long each hanging jab streak lingers in the air as a share of the cycle before dissolving.' },
    glowTint: { default: 1, min: 0.25, max: 1.85, about: 'Intensity and bloom spread of the bright afterglow wrapping each hanging punch streak.' },
    reach: { default: 2.55, min: 1.65, max: 3.7, about: 'Forward horizontal reach of the jab and cross streaks in units.' },
    ladderHeight: { default: 1.85, min: 1.15, max: 2.7, about: 'Vertical height spanned by the stacked combination rungs in units.' },
    streakWidth: { default: 1, min: 0.45, max: 1.8, about: 'Thickness of the hanging punch streaks, active jab whip and glove flash.' },
    sparks: { default: 14, min: 0, max: 32, about: 'Rate of chalk and air-snap sparks flicking off the knuckles per second; 0 for none.' },
  },
  variants: {
    gymChalk: {
      about: 'Classic empty-gym shadowboxing: crimson leather gloves snapping chalk-white streaks with crisp sparks.',
      colors: ['#e63946', '#5e1420', '#ffe8d6', '#ffffff'],
      params: { ladderRungs: 5, trailLife: 0.66, glowTint: 1.25, sparks: 20 },
    },
    southpawFlurry: {
      about: 'A rapid seven-punch electric-cyan flurry with long lingering streaks and luminous neon afterglow.',
      colors: ['#38d9ff', '#163f8c', '#c7f9ff', '#ffffff'],
      params: { ladderRungs: 7, trailLife: 0.88, glowTint: 1.68, reach: 3.3, streakWidth: 1.35 },
    },
    heavyCross: {
      about: 'Three wide golden powerhouse crosses snapping deep with thick glowing trails and heavy punch feel.',
      colors: ['#ffb703', '#7a3500', '#fff1a8', '#ffffff'],
      params: { ladderRungs: 3, streakWidth: 1.65, reach: 3.4, glowTint: 1.5, sparks: 26 },
      shake: 1.8,
    },
    cleanShadow: {
      about: 'A minimalist four-rung shadowboxing drill with crisp thin trails, quick fade and zero knuckle sparks.',
      params: { ladderRungs: 4, trailLife: 0.34, streakWidth: 0.62, glowTint: 0.6, sparks: 0 },
      parts: { snapRing: { off: true } },
    },
  },
  build(fx) {
    buildJabLadder(fx, false);
  },
  reduced(fx) {
    buildJabLadder(fx, true);
  },
});
