import { bump, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { cardFanBracket, saveLedgerCard } from '../../shapes/ui-save-slot-card-stack.ts';

type Params =
  | 'fanAngle'
  | 'cardGap'
  | 'spreadSpeed'
  | 'cardCount'
  | 'cardScale'
  | 'arcLift'
  | 'glints'
  | 'dust';

const DURATION = 1.4;
const UP = Math.PI / 2;

/** Compute a card's fanned [x, y] position and rotation along the shallow UI arc for progress p in 0..1. */
function fanPose(
  offset: number,
  maxOff: number,
  gap: number,
  fanAngle: number,
  arcLift: number,
  p: number,
): { x: number; y: number; rot: number } {
  const norm = maxOff > 0 ? offset / maxOff : 0;
  // Subtle deck thickness shift when squared (p = 0), unrolling smoothly into the wide shallow fan arc.
  const deckShiftX = offset * 0.025 * (1 - p);
  const deckShiftY = -Math.abs(offset) * 0.018 * (1 - p);
  const x = deckShiftX + offset * gap * p;
  const y = -0.14 + deckShiftY + arcLift * (1 - norm * norm * 0.92) * p;
  const rot = -norm * fanAngle * 0.5 * p;
  return { x, y, rot };
}

/** Both normal and reduced-motion versions share one builder; `calm` keeps motion gentle and low-tilt. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.max(3, Math.min(7, Math.round(fx.p.cardCount)));
  const gap = fx.p.cardGap;
  const fanAngle = calm ? fx.p.fanAngle * 0.35 : fx.p.fanAngle;
  const speed = fx.p.spreadSpeed;
  const scale = fx.p.cardScale;
  const arcLift = calm ? fx.p.arcLift * 0.45 : fx.p.arcLift;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();

  // Card half-size in units (heroic 4:5 ledger card proportion so thumbnails read clearly even at 96 px).
  const cw = 0.58 * scale;
  const ch = 0.69 * scale;
  const half = (count - 1) / 2;
  const maxOff = Math.max(half, 1);

  // Timing windows: deck appears squared at t = 0, unrolls outward from front card, holds cleanly, then tucks away by 1.30 s.
  const spreadDur = Math.min(0.58, Math.max(0.18, 0.36 / speed));
  const stagger = Math.min(0.08, 0.052 / Math.sqrt(speed));
  const tuckStart = 0.94;
  const tuckEnd = 1.29;

  // ---- Curved UI fan-arc guide shelf positioned cleanly below the bottom rim of the fanned deck.
  const bracketW = Math.max(1.35, (half * gap + cw * 1.1) * 1.15);
  const bracketH = Math.max(0.75, 0.62 * scale + arcLift * 0.65);
  const bracketY = -0.14 - ch * 0.72;
  const bracketScaleX = (u: number): number => {
    const open = ease.outCubic(Math.min(1, u / 0.3));
    const close = u < 0.7 ? 1 : 1 - ease.in((u - 0.7) / 0.3);
    return bracketW * (0.32 + 0.68 * open) * close;
  };
  const bracketScaleY = (u: number): number => {
    const close = u < 0.7 ? 1 : 1 - ease.in((u - 0.7) / 0.3);
    return bracketH * close;
  };
  fx.shape(cardFanBracket, {
    name: 'halo',
    facing: 'upright',
    at: 0.02,
    dur: 1.24,
    pos: [0, bracketY, -0.22 * scale],
    size: [bracketScaleX, bracketScaleY],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: flat ? 1 : keys([0, 0.1], [0.14, 0.92], [0.7, 0.88], [1, 0]),
    glow: 0.78,
    p: {
      span: (u) => 0.22 + 0.66 * ease.outCubic(Math.min(1, u / (spreadDur + 0.12))),
      width: (u) => (flat ? 0.088 : 0.068) * (flat ? 1 : keys([0, 0.3], [0.14, 1], [0.74, 0.95], [1, 0])(u)),
      arch: Math.min(0.46, 0.16 + arcLift * 0.45),
      ticks: count,
    },
  });

  // ---- Two symmetric sweeping UI motion-guide ribbons arching cleanly ABOVE the unrolling card fan.
  if (!calm) {
    const ribDur = Math.min(0.9, spreadDur + 0.42);
    const ribW = (flat ? 0.095 : 0.082) * Math.sqrt(scale);
    for (const dir of [-1, 1] as const) {
      fx.ribbon({
        name: 'arcSweep',
        at: 0.04,
        dur: ribDur,
        path: (s: number): Vec3 => {
          const offset = dir * s * maxOff;
          const pose = fanPose(offset, maxOff, gap, fanAngle, arcLift, 1);
          return [pose.x, pose.y + ch * 0.92 + 0.06, (0.28 - Math.abs(offset) * 0.22) * scale];
        },
        head: (u) => ease.outCubic(Math.min(1, u * 1.45)),
        tail: (u) => ease.in(Math.max(0, (u - 0.22) / 0.78)),
        width: (u) => ribW * keys([0, 0], [0.15, 1], [0.68, 0.88], [1, 0])(u),
        taper: (s) => Math.sin(s * Math.PI),
        color: ['core', 'accent', 'primary'],
        alpha: flat ? keys([0, 1], [0.92, 1], [1, 0]) : keys([0, 0.9], [0.7, 0.82], [1, 0]),
        glow: 0.88,
        segments: 18,
      });
    }
  }

  // ---- Draw cards back-to-front around one single featured frontCard so even card counts stay clean.
  const frontIdx = Math.floor(count / 2);
  const slots: number[] = [];
  for (let i = 0; i < count; i += 1) slots.push(i);
  slots.sort((a, b) => Math.abs(b - frontIdx) - Math.abs(a - frontIdx));

  for (const idx of slots) {
    const offset = idx - half;
    const rank = Math.abs(idx - frontIdx);
    const isFront = idx === frontIdx;
    // All cards sit squared at t = 0, then slide outward in staggered order from the front card outward.
    const moveStart = 0.04 + rank * stagger;
    const endT = tuckEnd - rank * 0.014;
    const cardDur = Math.max(0.5, endT);

    const progress = (u: number): number => {
      const t = u * cardDur;
      const openU = Math.max(0, Math.min(1, (t - moveStart) / spreadDur));
      const openP = calm ? ease.outCubic(openU) : ease.outBack(openU);
      if (t <= tuckStart) return openP;
      const closeU = Math.max(0, Math.min(1, (t - tuckStart) / Math.max(0.12, endT - tuckStart)));
      return openP * (1 - 0.65 * ease.in(closeU));
    };

    const cardScaleAt = (u: number): number => {
      const t = u * cardDur;
      const popU = Math.max(0, Math.min(1, t / 0.12));
      const pop = 0.55 + 0.45 * ease.outBack(popU);
      const closeU = t <= tuckStart ? 0 : Math.max(0, Math.min(1, (t - tuckStart) / Math.max(0.12, endT - tuckStart)));
      const shrink = 1 - ease.in(closeU);
      const liftBoost = isFront ? 1.07 : 1 - rank * 0.032;
      return Math.max(0, pop * shrink * liftBoost);
    };

    const sheenCurve = (u: number): number => {
      const t = u * cardDur;
      const landT = moveStart + spreadDur * 0.62;
      const su = Math.max(0, Math.min(1, (t - landT) / 0.36));
      return -1.45 + 2.9 * ease.inOut(su);
    };

    const alphaCurve = flat ? 1 : keys([0, 0.75], [0.06, 1], [0.76, 1], [1, 0]);

    const norm = maxOff > 0 ? offset / maxOff : 0;
    const zCard = (0.26 - rank * 0.22) * scale;
    fx.shape(saveLedgerCard, {
      name: isFront ? 'frontCard' : 'stackCards',
      facing: [norm * 0.34, 0.04, 0.94],
      at: 0,
      dur: cardDur,
      pos: (u) => {
        const p = progress(u);
        const pose = fanPose(offset, maxOff, gap, fanAngle, arcLift, p);
        return [pose.x, pose.y + (isFront ? 0.07 * scale * p : 0), zCard];
      },
      size: [(u) => cw * cardScaleAt(u), (u) => ch * cardScaleAt(u)],
      rot: (u) => fanPose(offset, maxOff, gap, fanAngle, arcLift, progress(u)).rot,
      color: isFront ? 'primary' : 'secondary',
      color2: isFront ? 'core' : 'accent',
      color3: isFront ? 'accent' : 'primary',
      alpha: alphaCurve,
      glow: isFront ? 0.24 : 0.08,
      p: {
        slot: idx,
        front: isFront ? 1 : 0,
        sheen: sheenCurve,
        border: flat ? 1.25 : 1,
        phase,
      },
    });
  }

  // ---- Bright UI confirmation glints hopping upward along the top arc of the card fan.
  if (fx.p.glints > 0) {
    const spanW = Math.max(0.85, half * gap * 1.9);
    fx.sprites({
      name: 'glints',
      at: Math.min(0.32, 0.14 + spreadDur * 0.28),
      sprite: 'flare',
      count: Math.max(2, fx.p.glints * k),
      emit: Math.min(0.3, spreadDur * 0.62),
      life: [0.34, 0.56],
      from: { shape: 'box', w: spanW, h: 0.32 * scale, at: [0, arcLift * 0.65 + ch * 0.78] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.72 * scale,
      dir: UP,
      spread: 0.9,
      speed: [calm ? 0.45 : 0.95, calm ? 0.9 : 1.75],
      gravity: calm ? -0.45 : -1.05,
      drag: 1.6,
      size: [0.11 * Math.sqrt(scale), 0.2 * Math.sqrt(scale)],
      sizeOver: pix ? keys([0, 0.2], [0.3, 1], [0.75, 0.6], [1, 0]) : bump(0.28),
      rot: pix ? 0 : [0, 1.5],
      spin: calm || pix ? 0 : [-3.5, 3.5],
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.35),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });
  }

  // ---- Tactile paper-stack dust motes lifting from the card edges and settling gently under gravity.
  if (fx.p.dust > 0) {
    const spanW = Math.max(0.7, half * gap * 1.75);
    fx.sprites({
      name: 'dust',
      at: 0.06,
      sprite: 'mote',
      count: Math.max(2, fx.p.dust * k),
      emit: Math.min(0.28, spreadDur * 0.55),
      life: [0.42, 0.68],
      from: { shape: 'line', from: [-spanW * 0.5, -0.35 * scale], to: [spanW * 0.5, -0.35 * scale] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.78 * scale,
      dir: UP,
      spread: 1.7,
      speed: [calm ? 0.5 : 1.0, calm ? 1.0 : 1.9],
      gravity: 2.8,
      drag: 1.5,
      size: [0.06 * Math.sqrt(scale), 0.11 * Math.sqrt(scale)],
      sizeOver: flat ? keys([0, 0.4], [0.2, 1], [0.72, 0.55], [1, 0]) : keys([0, 0.35], [0.2, 1], [0.75, 0.7], [1, 0]),
      alphaOver: flat ? fade(0, 0) : fall(0.4),
      color: ['secondary', 'accent', 'primary'],
      glow: 0.65,
    });
  }

  // ---- Subtle UI light pulsing as the save cards fan open.
  fx.light({
    name: 'light',
    at: 0.02,
    dur: 1.24,
    pos: [0, 0.1],
    color: 'primary',
    intensity: keys([0, 0.2], [0.22, 1.15], [0.7, 0.85], [1, 0]),
    radius: Math.max(2.3, half * gap * 1.8 + 1.4),
  });

  // ---- Tactile paper-fan sound and soft UI confirmation chime.
  fx.sound('whoosh', { at: 0.04, volume: 0.55, pitch: 1.15 * Math.sqrt(speed) });
  fx.sound('sparkle', { at: Math.min(0.5, 0.12 + spreadDur * 0.65), volume: 0.48, pitch: 1.1 });
  if (!calm) {
    fx.feel({ at: 0.08, zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'ui.save-slot-card-stack',
  title: 'Save slot card stack',
  category: 'ui',
  kind: 'peel',
  objects: ['stackCards', 'frontCard'],
  use: 'A save menu opens or confirms: stacked save-slot ledger cards slide out of a squared pile and unroll into a shallow arc fan from the front card outward.',
  find: {
    en: [
      'save slot',
      'card stack',
      'ledger cards',
      'card fan',
      'save menu',
      'deck spread',
      'checkpoint cards',
      'file select',
      'ui fan',
    ],
    zh: ['存档槽', '卡片堆叠', '存档菜单', '扇形展开', '账本卡', '档案选择', '菜单展开'],
  },
  events: ['ui.select', 'ui.confirm', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  // At cardCount 7, cardGap 0.85, cardScale 1.4, arcLift 0.72, outer fanned cards reach ~3.85 units horizontally.
  extentMax: 4.2,
  center: [0, 0.08],
  elemental: true,
  source: 'save-slot-card-stack/ledger-card-fan-spread',
  params: {
    fanAngle: {
      default: 0.48,
      min: 0.12,
      max: 0.95,
      about: 'Total tilt angle across the fanned save cards in radians; 0.12 is nearly upright, 0.95 a wide tilted hand.',
    },
    cardGap: {
      default: 0.56,
      min: 0.25,
      max: 0.85,
      about: 'Horizontal spacing between neighbouring fanned save cards, in units.',
    },
    spreadSpeed: {
      default: 1,
      min: 0.5,
      max: 2,
      about: 'How quickly the cards slide out of the squared stack into the fan; 2 snaps open twice as fast.',
    },
    cardCount: {
      default: 5,
      min: 3,
      max: 7,
      about: 'Number of save-slot ledger cards in the fanned stack; rounded to a whole number.',
    },
    cardScale: {
      default: 1,
      min: 0.6,
      max: 1.4,
      about: 'Size of each save-slot card relative to the default ledger card.',
    },
    arcLift: {
      default: 0.36,
      min: 0.08,
      max: 0.72,
      about: 'Curvature height of the shallow fan arc lifting the front centre cards above the outer cards, in units.',
    },
    glints: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Bright UI glints popping along the top of the card fan as it spreads; 0 for none.',
    },
    dust: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Fine paper-edge motes lifting off the deck and settling downward; 0 for none.',
    },
  },
  variants: {
    quickSave: {
      about: 'Compact three-card emerald-and-gold fan that snaps open rapidly for an inline quick-save prompt.',
      colors: ['#2ee59d', '#1b4f6e', '#ffe066'],
      params: { cardCount: 3, spreadSpeed: 1.85, fanAngle: 0.32, cardGap: 0.46 },
      speed: 1.25,
    },
    archiveDeck: {
      about: 'Wide seven-card archival ledger fan in brass gold and deep indigo sweeping across a tall arc with abundant glints.',
      colors: ['#ffbe3b', '#2b3467', '#6be0ff'],
      params: { cardCount: 7, fanAngle: 0.82, cardGap: 0.72, arcLift: 0.58, glints: 24 },
    },
    minimal: {
      about: 'Clean understated slate card stack fanning tightly with no backdrop bracket, glints or paper dust.',
      colors: ['#d8e2ec', '#4a5a6a', '#8aa4bf'],
      params: { fanAngle: 0.2, cardGap: 0.38, arcLift: 0.14 },
      parts: { halo: { off: true }, glints: { off: true }, dust: { off: true } },
      volume: 0.6,
    },
    corrupted: {
      about: 'Steeply tilted crimson-and-violet warning fan snapping open with heavy dust for a damaged save slot.',
      colors: ['#ff3864', '#3b154d', '#ffb830'],
      params: { fanAngle: 0.9, spreadSpeed: 1.7, cardScale: 1.15, dust: 22 },
      pitch: 0.75,
    },
    paperRuffle: {
      about: 'A stack of cream ledger sheets ruffles out like a hand of cards and folds back in.',
      colors: ['#fff9e8', '#e3d8bf', '#ae9978'],
      params: {
        cardCount: 6, cardScale: 1.36, cardGap: 0.25, fanAngle: 0.52,
        arcLift: 0.24, spreadSpeed: 0.5, glints: 0, dust: 5,
      },
      parts: { frontCard: { size: 0.93 }, halo: { off: true }, arcSweep: { off: true }, light: { off: true } },
      speed: 1.55,
      glow: 0,
      volume: 0.35,
    },
    compact: {
      about: 'Small, neat low-arc save card spread scaled down for a compact corner HUD drawer.',
      params: { cardScale: 0.68, cardGap: 0.34, arcLift: 0.18, glints: 6, dust: 4 },
      volume: 0.7,
    },
    noteSlip: {
      about: 'Plain cream paper notes stay nearly upright in a tight overlapping pile and slip apart slowly with the front note lifting free.',
      colors: { primary: '#f5ecd4', accent: '#ece2c6', core: '#e9dec2', secondary: '#efe5cc' },
      params: {
        cardCount: 5, cardGap: 0.4, fanAngle: 0.12, arcLift: 0.08,
        cardScale: 1.05, spreadSpeed: 0.7, glints: 0, dust: 0,
      },
      parts: {
        halo: { off: true },
        arcSweep: { off: true },
        glints: { off: true },
        dust: { off: true },
        light: { off: true },
        frontCard: { offset: [0, 0.14] },
      },
      glow: 0.4,
      volume: 0.5,
    },
    queueSlots: {
      about: 'Six upright ledger cards slide quickly out of the squared deck into a rigid, evenly spaced row of queue positions above a flat ticked slot guide.',
      colors: ['#5cc8ff', '#16264f', '#ffcf5c'],
      params: {
        cardCount: 6, fanAngle: 0.12, arcLift: 0.08, cardGap: 0.76,
        cardScale: 0.86, spreadSpeed: 1.15, glints: 10, dust: 6,
      },
      parts: { arcSweep: { off: true }, halo: { size: 1.12, glow: 1.15 } },
    },
    lamplitPostcards: {
      about: 'Cream postcards fan slowly in a broad arc beneath a warm pool of amber lamplight.',
      colors: { primary: '#f7e2b4', secondary: '#eed4a0', core: '#fff0cc', accent: '#b9793c' },
      params: {
        cardCount: 5, cardGap: 0.58, fanAngle: 0.66, arcLift: 0.44,
        cardScale: 1.08, spreadSpeed: 0.8, glints: 8, dust: 16,
      },
      parts: {
        halo: {
          sprite: 'glow',
          colors: { accent: '#ffb850', core: '#ffe7b0', primary: '#ffd27a' },
          size: 1.7,
          stretch: [1.25, 1.05],
          offset: [0, 0.38],
          glow: 1.7,
          opacity: 0.9,
        },
        light: { colors: { primary: '#ffb850' } },
        frontCard: { glow: 1.25 },
        stackCards: { glow: 1.5 },
        arcSweep: { off: true },
      },
      light: 1.7,
      glow: 1.2,
      speed: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
