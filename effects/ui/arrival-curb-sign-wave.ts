import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { curbPlacard } from '../../shapes/ui-arrival-curb-sign-wave.ts';

type Params =
  | 'riseSpeed'
  | 'cardTilt'
  | 'letterGlow'
  | 'cardSize'
  | 'liftHeight'
  | 'waveCycles'
  | 'arcWidth'
  | 'sparkCount';

const UP = Math.PI / 2;
// Total one-shot greeting wave duration in seconds.
const DUR = 1.6;
// Barrier crowd height where the placard lifts from.
const BARRIER_Y = -0.62;
// Extra quad margin for soft rings so outer glow never clips against quad borders.
const RING_ROOM = 1.25;

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const rSpeed = fx.p.riseSpeed;
  const tiltMax = calm ? fx.p.cardTilt * 0.25 : fx.p.cardTilt;
  const lGlow = fx.p.letterGlow;
  const cSize = fx.p.cardSize;
  const lift = fx.p.liftHeight;
  const cycles = fx.p.waveCycles;
  const k = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;

  const hot: Role = onLight ? 'accent' : 'core';
  const sparkPaint: readonly Role[] = onLight ? ['accent', 'primary'] : ['core', 'accent'];
  const confettiPaint: readonly Role[] = ['accent', 'primary', 'secondary'];
  const arcPaint: readonly Role[] = onLight ? ['secondary', 'accent', 'primary'] : ['secondary', 'accent', 'core'];

  // Subtle per-play hand direction so different seeds wave starting left or right.
  const waveDir = fx.rand.next() > 0.5 ? 1 : -1;
  const shiftX = (fx.rand.next() - 0.5) * 0.14;

  // Rise-hold-lower vertical envelope: brisk lift scaled by `riseSpeed`, cheerful hold wave, then lowers flat.
  const riseEnd = clamp01(0.28 / rSpeed);
  const lowerStart = 0.72;
  const cardDur = DUR * 0.93;
  const liftAt = (u: number): number => {
    const up = ease.outBack(clamp01(u / Math.max(riseEnd, 0.1)));
    const down = 1 - ease.inCubic(clamp01((u - lowerStart) / 0.24));
    return up * down;
  };
  const waveAngle = (u: number): number => {
    const active = clamp01((u - riseEnd * 0.5) / 0.14) * (1 - clamp01((u - lowerStart) / 0.18));
    return waveDir * tiltMax * Math.sin((u - riseEnd * 0.4) * Math.PI * 2 * cycles) * active;
  };

  // Flat themes scale cleanly to zero at both ends so zero semi-transparent ghosts or pixel checkers appear.
  const flatScale = (u: number): number => {
    const enter = 0.3 + 0.7 * ease.outCubic(clamp01(u / 0.1));
    const leave = 1 - ease.inCubic(clamp01((u - 0.76) / 0.18));
    const s = enter * leave;
    return flat && s < 0.28 ? 0 : s;
  };
  const softFade = keys([0, 0], [0.06, 1], [0.76, 1], [0.95, 0], [1, 0]);
  const peakAt = Math.min(0.65, Math.max(0.16, riseEnd * cardDur));
  const peakY = BARRIER_Y + 0.18 * cSize + lift;

  // ---- 1. Warm overhead curb-lamp glow behind the raised placard (soft themes only) ----
  if (soft) {
    fx.shape(glow, {
      name: 'curbGlow', dur: DUR * 0.9,
      pos: (u) => [shiftX, BARRIER_Y + 0.22 * cSize + lift * liftAt(u)],
      size: [1.35 * cSize, 1.05 * cSize],
      color: 'accent', color2: hot, glow: 0.9,
      alpha: (u) => (0.18 + 0.1 * Math.min(lGlow, 1.8)) * softFade(u),
      p: { power: 1.9 },
    });
  }

  // ---- 2. Welcoming curb-light ping ring pulsing out as the placard reaches full height ----
  const ringDur = Math.min(DUR - 0.16 - peakAt, 0.42);
  const ringSize = 1.05 * cSize;
  const ringFlatW = Math.max(0.085 * chunk, pix ? 0.11 / Math.max(ringSize, 0.4) : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'pingRing', at: peakAt, dur: ringDur, pos: [shiftX, peakY],
      size: ringSize, color: 'accent', color2: 'primary', glow: 0,
      p: { radius: ramp(0.28, 0.94, ease.outCubic), width: ramp(ringFlatW, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'pingRing', at: peakAt, dur: ringDur, pos: [shiftX, peakY],
      size: ringSize * RING_ROOM, color: 'accent', color2: hot, glow: 1,
      alpha: keys([0, 0], [0.14, 0.88], [0.78, 0], [1, 0]),
      p: {
        radius: ramp(0.26 / RING_ROOM, 0.94 / RING_ROOM, ease.outCubic),
        width: ramp(0.14 / RING_ROOM, 0.032 / RING_ROOM, ease.out),
        bloom: 0.8,
      },
    });
  }

  // ---- 3. Curved motion-wave swooshes flanking the left & right edges as the placard tilts ----
  const arcW = fx.p.arcWidth;
  if (arcW > 0) {
    const arcAt = Math.max(0.08, peakAt * 0.72);
    const arcDur = Math.min(DUR - 0.24 - arcAt, 0.82);
    for (const side of [-1, 1] as const) {
      fx.ribbon({
        name: 'waveArcs', at: arcAt, dur: arcDur,
        path: (s, u) => {
          const arcR = 1.02 * cSize;
          const baseA = side > 0 ? 0.12 : Math.PI - 0.12;
          const tiltNow = waveAngle(clamp01((arcAt + u * arcDur) / cardDur));
          const a = baseA + (s - 0.5) * 1.1 + tiltNow * 0.8;
          const cy = BARRIER_Y + 0.18 * cSize + lift * liftAt(clamp01((arcAt + u * arcDur) / cardDur));
          return [shiftX + Math.cos(a) * arcR, cy + Math.sin(a) * arcR * 0.78];
        },
        head: (u) => ease.outCubic(clamp01(u / 0.35)),
        tail: (u) => ease.inCubic(clamp01((u - 0.54) / 0.44)),
        width: (u) => 0.15 * arcW * cSize * keys([0, 0], [0.16, 1], [0.72, 0.78], [0.95, 0], [1, 0])(u),
        taper: (s) => Math.sin(s * Math.PI),
        color: arcPaint,
        alpha: 0.92,
        glow: soft ? 0.92 : 0,
        segments: 16,
      });
    }
  }

  // ---- 4. The rising and waving cardboard arrival placard ----
  fx.shape(curbPlacard, {
    name: 'placard', dur: cardDur,
    pos: (u) => [
      shiftX + Math.sin(waveAngle(u)) * 0.14 * cSize,
      BARRIER_Y + 0.16 * cSize + lift * liftAt(u),
    ],
    size: (u) => cSize * (flat ? flatScale(u) : 0.86 + 0.14 * ease.outBack(clamp01(u / 0.14))),
    rot: waveAngle,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.52 : 0,
    alpha: flat ? 1 : softFade,
    p: {
      glow: lGlow,
      sweep: (u) => Math.sin(u * Math.PI * 2 * Math.max(1, cycles * 0.75)),
      bloom: soft ? 0.85 : 0,
    },
  });

  // ---- 5. Curb-light edge sparkles & sticker glints popping off the waving corners ----
  const sparkN = Math.round(fx.p.sparkCount * k);
  if (sparkN > 0) {
    const sLife = Math.min(0.42, Math.max(0.22, DUR - 0.18 - peakAt));
    fx.sprites({
      name: 'glints', at: peakAt, sprite: 'flare', count: sparkN, emit: 0.38,
      life: [sLife * 0.55, sLife],
      from: { shape: 'box', w: 1.45 * cSize, h: 0.75 * cSize, at: [shiftX, peakY + 0.14 * cSize] },
      dir: UP, spread: 1.8, speed: [0.9, 2.1], gravity: 4.2, drag: 2.2,
      size: [0.08 * Math.sqrt(lGlow), 0.135 * Math.sqrt(lGlow)],
      sizeOver: pix ? keys([0, 0.55], [0.22, 1], [0.75, 0.7], [1, 0]) : keys([0, 0.4], [0.18, 1], [1, 0]),
      rot: [-0.4, 0.4], spin: calm ? 0 : [-4, 4],
      alpha: pix ? 1 : 0.96, alphaOver: pix ? undefined : fade(0.06, 0.42),
      color: sparkPaint, glow: soft ? 1 : 0,
    });
  }

  // ---- 6. Warm curb-lamp motes lifting off the barrier and drifting gently down ----
  // Uses real downward gravity so a game's gravity/wind/floor options steer the motes naturally.
  const moteN = Math.max(8, Math.round((12 + 8 * lGlow) * k));
  fx.sprites({
    name: 'motes', at: 0.06, sprite: 'mote', count: moteN, emit: 0.52,
    life: [0.48, 0.76],
    from: { shape: 'box', w: 1.55 * cSize, h: 0.4 * cSize, at: [shiftX, BARRIER_Y + 0.25 * cSize + lift * 0.55] },
    dir: UP, spread: 1.2, speed: [0.75, 1.55], gravity: 2.8, drag: 1.5,
    wobble: calm ? undefined : { amp: 0.14, freq: 1.5 },
    size: [0.052, 0.092],
    sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.75, 0.75], [1, 0]) : keys([0, 0.35], [0.2, 1], [0.78, 0.7], [1, 0]),
    alpha: pix ? 1 : 0.9, alphaOver: pix ? undefined : fade(0.1, 0.42),
    color: confettiPaint, glow: soft ? 0.78 : 0,
  });

  // ---- 7. Warm curb light, subtle lift feel and friendly arrival chimes ----
  fx.light({
    name: 'light', dur: DUR * 0.9,
    pos: [shiftX, peakY], color: 'primary',
    intensity: (u) => (0.65 + 0.3 * lGlow) * softFade(u),
    radius: 2.6 * cSize + 0.7,
  });
  fx.feel({ shake: 0.05, zoom: 0.015 });
  fx.sound('rise', { at: 0.02, volume: 0.48 });
  fx.sound('sparkle', { at: peakAt, volume: 0.55 });
  fx.sound('whoosh', { at: lowerStart * cardDur, volume: 0.35 });
}

export default defineEffect({
  id: 'ui.arrival-curb-sign-wave',
  title: 'Arrival Curb Sign Wave',
  category: 'ui',
  kind: 'jolt',
  objects: ['placard'],
  source: 'arrival-curb-sign-wave/curb-placard-rise',
  use: 'A hand-lettered arrival placard lifts above the barrier, waves cheerfully from side to side in warm curb light and lowers back flat. Play it for greetings, NPC callouts, pickup notifications or arrival cues.',
  find: {
    en: [
      'arrival sign', 'welcome placard', 'sign wave', 'curb sign', 'greeting card', 'pickup sign',
      'handwritten sign', 'npc callout', 'reunion wave', 'airport sign', 'placard rise',
    ],
    zh: ['接机牌', '欢迎牌', '挥手标牌', '抵达提示', '手写牌', '问候', '提示牌'],
  },
  events: ['ui.ready', 'ui.confirm', 'checkpoint'],
  timing: 'once',
  duration: DUR,
  attack: 0.14,
  extent: 2.3,
  center: [0, 0.15],
  extentMax: 3.6,
  elemental: true,
  params: {
    riseSpeed: { default: 1, min: 0.55, max: 1.75, about: 'How briskly the arrival placard lifts above the crowd barrier into view.' },
    cardTilt: { default: 0.24, min: 0.05, max: 0.48, about: 'Side-to-side wave tilt angle of the placard in radians.' },
    letterGlow: { default: 1, min: 0.3, max: 2, about: 'Strength of the curb-light edge sheen and luminous marker letter highlight.' },
    cardSize: { default: 1.32, min: 0.75, max: 1.75, about: 'Scale of the welcome placard, its grip stick and wave rings.' },
    liftHeight: { default: 0.85, min: 0.35, max: 1.5, about: 'How high the placard rises above the barrier before waving and lowering, in units.' },
    waveCycles: { default: 2, min: 1, max: 3.5, about: 'How many cheerful side-to-side tilts the placard makes while held up.' },
    arcWidth: { default: 1, min: 0, max: 2, about: 'Width of the curved wave-motion swooshes flanking the tilting corners; 0 for none.' },
    sparkCount: { default: 18, min: 0, max: 44, about: 'Curb-light glints and celebratory sparkles popping off the waving card; 0 for none.' },
  },
  variants: {
    amberCurb: {
      about: 'A warm evening airport pickup sign catching amber curb lamps over cream cardboard and dark ink.',
      colors: ['#ffe3a8', '#5c3416', '#ff9d2e'],
      glow: 1.2,
      params: { letterGlow: 1.55, cardTilt: 0.28, sparkCount: 28 },
    },
    neonVIP: {
      about: 'A bright cyan-and-magenta chauffeur tablet sign waving briskly with luminous edge arcs.',
      colors: ['#4af2ff', '#1b2b6b', '#ff47c2'],
      speed: 1.25,
      params: { riseSpeed: 1.45, letterGlow: 1.8, arcWidth: 1.65 },
    },
    eagerWave: {
      about: 'An enthusiastic oversized reunion wave with wide side-to-side tilt, high lift and bursts of glints.',
      colors: ['#ffd84a', '#a6381c', '#7aff6b'],
      params: { cardSize: 1.5, cardTilt: 0.44, waveCycles: 3.2, sparkCount: 40 },
    },
    quietHold: {
      about: 'A calm, steady welcome card held upright with minimal sway and no arcs or sparkles.',
      colors: ['#d4e4f2', '#3a4b5c', '#82c4ff'],
      speed: 0.8,
      params: { cardTilt: 0.08, waveCycles: 1, arcWidth: 0, sparkCount: 0 },
    },
    compactTag: {
      about: 'A small, quick pickup badge popping up briskly for a crowded queue.',
      speed: 1.3,
      params: { cardSize: 0.78, liftHeight: 0.5, sparkCount: 12 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
